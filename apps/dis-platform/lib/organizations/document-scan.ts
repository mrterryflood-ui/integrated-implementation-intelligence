import {createHash} from 'node:crypto';
import {connect, type Socket} from 'node:net';

/** ClamAV's unauthenticated INSTREAM protocol is confined to the local host.
 * The operator owns clamd configuration, signature updates and process custody.
 * No filename, shell command, public host or browser-provided scan result is used.
 * https://docs.clamav.net/manual/Usage/Scanning.html */
export const DOCUMENT_SCAN_MAX_BYTES = 20 * 1024 * 1024;
export const DOCUMENT_SCAN_VALID_MS = 24 * 60 * 60 * 1000;
export const DOCUMENT_SIGNATURE_MAX_AGE_MS = 48 * 60 * 60 * 1000;
export class DocumentScanError extends Error {
  constructor(public code: string, message: string) {super(message);}
}
export type DocumentScanResult = {
  verdict: 'CLEAN' | 'REJECTED'; sha256: string; bytes: number; engine: string;
  signatureVersion: string; signatureUpdatedAt: string; scannedAt: string; expiresAt: string;
  responseSha256: string;
};
type ScannerConfiguration = {host: '127.0.0.1' | '::1'; port: number};
export function documentScannerConfiguration(env: Record<string, string | undefined> = process.env): ScannerConfiguration {
  const host = env.DIS_CLAMAV_HOST, port = Number(env.DIS_CLAMAV_PORT || 3310);
  if (!['127.0.0.1', '::1'].includes(host || '') || !Number.isInteger(port) || port < 1024 || port > 65535) throw new DocumentScanError('SCANNER_NOT_CONFIGURED', 'A reviewed local ClamAV scanner is required. The document remains private and unscanned.');
  return {host: host as ScannerConfiguration['host'], port};
}
function version(response: string, now: number) {
  const match = /^ClamAV ([0-9]+\.[0-9]+\.[0-9]+(?:[.-][A-Za-z0-9.-]+)?)\/([0-9]+)\/([^\r\n\0]+)$/.exec(response);
  if (!match) throw new DocumentScanError('SCANNER_VERSION_INVALID', 'The scanner did not identify its engine and signature database.');
  // A clamd VERSION date has no zone. The scanner process must run in UTC;
  // require the worker's explicit deployment contract before trusting this date.
  const stamp = Date.parse(match[3] + ' UTC');
  if (!Number.isFinite(stamp) || stamp > now + 60_000 || now - stamp > DOCUMENT_SIGNATURE_MAX_AGE_MS) throw new DocumentScanError('SCANNER_SIGNATURES_STALE', 'Current scanner signatures could not be verified. The document stays on hold.');
  return {engine: 'ClamAV ' + match[1], signatureVersion: match[2], signatureUpdatedAt: new Date(stamp).toISOString()};
}
async function command(config: ScannerConfiguration, kind: 'VERSION' | 'INSTREAM', bytes?: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    let socket: Socket, received = Buffer.alloc(0), settled = false;
    const finish = (error?: Error, value?: string) => {if (settled) return; settled = true; clearTimeout(timer); socket?.destroy(); error ? reject(error) : resolve(value!);};
    const timer = setTimeout(() => finish(new DocumentScanError('SCANNER_TIMEOUT', 'The scanner did not finish within 60 seconds.')), 60_000);
    socket = connect(config, () => {
      socket.write(Buffer.from('z' + kind + '\0'));
      if (kind === 'INSTREAM') {
        // Four-byte network-order chunk lengths, terminated by a zero length.
        const send = async () => {for (let offset = 0; offset < bytes!.length; offset += 65536) {
          const chunk = bytes!.subarray(offset, offset + 65536), length = Buffer.alloc(4); length.writeUInt32BE(chunk.length);
          if (settled) return;
          if (!socket.write(Buffer.concat([length, chunk]))) await new Promise<void>((yes, no) => {
            const drained = () => {socket.off('error', failed); socket.off('close', closed); yes();};
            const failed = () => {socket.off('drain', drained); socket.off('close', closed); no(Error('Scanner stream failed'));};
            const closed = () => {socket.off('drain', drained); socket.off('error', failed); no(Error('Scanner stream closed'));};
            socket.once('drain', drained); socket.once('error', failed); socket.once('close', closed);
          });
        } if (!settled) socket.write(Buffer.alloc(4));};
        void send().catch(() => finish(new DocumentScanError('SCANNER_UNAVAILABLE', 'The scanner stream was interrupted.')));
      }
    });
    socket.on('data', chunk => {
      received = Buffer.concat([received, chunk]);
      if (received.length > 4096) return finish(new DocumentScanError('SCANNER_RESPONSE_INVALID', 'The scanner response exceeded its limit.'));
    });
    socket.on('error', () => finish(new DocumentScanError('SCANNER_UNAVAILABLE', 'The local scanner could not be reached.')));
    socket.on('end', () => {
      if (settled) return;
      // Read through EOF: a first OK record cannot hide a later finding in a
      // second TCP segment. INSTREAM must yield exactly one complete record.
      const end = received.indexOf(0);
      if (end < 1 || end !== received.length - 1 || !/^[\x20-\x7e]+$/.test(received.subarray(0, end).toString('latin1'))) return finish(new DocumentScanError('SCANNER_RESPONSE_INVALID', 'The scanner returned no single complete result.'));
      finish(undefined, received.subarray(0, end).toString('ascii'));
    });
  });
}
export async function scanDocumentBytes(bytes: Buffer, options: {env?: Record<string, string | undefined>; now?: () => number; exchange?: (kind: 'VERSION' | 'INSTREAM', bytes?: Buffer) => Promise<string>} = {}): Promise<DocumentScanResult> {
  if (!Buffer.isBuffer(bytes) || bytes.length < 1 || bytes.length > DOCUMENT_SCAN_MAX_BYTES) throw new DocumentScanError('SCAN_SIZE_INVALID', 'Document review accepts complete files of 1 byte to 20 MiB.');
  const env = options.env || process.env;
  if (env.DIS_CLAMAV_TIMEZONE !== 'UTC' || env.DIS_CLAMAV_CONFIG_ACCEPTED !== 'bounded-documents-v1') throw new DocumentScanError('SCANNER_CONFIGURATION_PENDING', 'An operator must verify the bounded-document scanner configuration before review.');
  const config = documentScannerConfiguration(env), exchange = options.exchange || ((kind, body) => command(config, kind, body)), now = options.now || Date.now;
  const before = version(await exchange('VERSION'), now());
  const response = await exchange('INSTREAM', bytes);
  const after = version(await exchange('VERSION'), now());
  if (before.engine !== after.engine || before.signatureVersion !== after.signatureVersion) throw new DocumentScanError('SCANNER_CHANGED', 'Scanner definitions changed during inspection. Repeat the scan against one version.');
  const verdict = response === 'stream: OK' ? 'CLEAN' : /^stream: [A-Za-z0-9_.:/ -]{1,250} FOUND$/.test(response) ? 'REJECTED' : null;
  if (!verdict) throw new DocumentScanError('SCANNER_INCOMPLETE', 'The scanner did not return a complete accepted result. The document stays on hold.');
  const scannedAt = now();
  return {verdict, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, ...after,
    scannedAt: new Date(scannedAt).toISOString(), expiresAt: new Date(Math.min(scannedAt + DOCUMENT_SCAN_VALID_MS, Date.parse(after.signatureUpdatedAt) + DOCUMENT_SIGNATURE_MAX_AGE_MS)).toISOString(), responseSha256: createHash('sha256').update(response).digest('hex')};
}
