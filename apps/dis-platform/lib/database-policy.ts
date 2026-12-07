/** Owner-directed provider exit. Recovery tooling is separate from application access. */
import {domainToASCII} from 'node:url';
export class DatabasePolicyError extends Error {
  constructor(readonly code: 'DATABASE_UNAVAILABLE' | 'RETIRED_DATABASE_PROVIDER' | 'DATABASE_DESTINATION_NOT_APPROVED') {
    super(code==='DATABASE_UNAVAILABLE'?'Database unavailable':code); this.name = 'DatabasePolicyError';
  }
}

export function approvedDatabaseUrl(value: unknown, env: Record<string, string | undefined> = process.env): string {
  if (typeof value !== 'string' || !value.trim()) throw new DatabasePolicyError('DATABASE_UNAVAILABLE');
  const connectionString = value.trim();
  let url: URL;
  try { url = new URL(connectionString); } catch { throw new DatabasePolicyError('DATABASE_UNAVAILABLE'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.hash)
    throw new DatabasePolicyError('DATABASE_UNAVAILABLE');
  // pg-connection-string decodes the authority once; a raw URL hostname alone
  // would let an encoded retired hostname pass this boundary.
  const normalizeHost=(value:string)=>{try{const host=domainToASCII(decodeURIComponent(value)).toLowerCase().replace(/\.+$/, '');if(!host)throw Error();return host;}catch{throw new DatabasePolicyError('DATABASE_UNAVAILABLE');}};
  const host = normalizeHost(url.hostname);
  if (/(^|\.)(neon\.tech|neon\.build|neon\.com)$/.test(host))
    throw new DatabasePolicyError('RETIRED_DATABASE_PROVIDER');
  // libpq host query parameters can override the authority in a connection URL.
  // A reviewed destination must not be bypassed through an alternate socket/host.
  if ([...url.searchParams.keys()].some(key => /^(host|hostaddr|port|dbname|database|user|password|service|servicefile|connectionstring)$/i.test(key)))
    throw new DatabasePolicyError('DATABASE_DESTINATION_NOT_APPROVED');
  const approvedHost = env.DIS_DATABASE_APPROVED_HOST?normalizeHost(env.DIS_DATABASE_APPROVED_HOST):undefined;
  const production=['1','true'].includes(env.DIS_HOST_PRODUCTION||'')||env.NODE_ENV==='production'||env.VERCEL_ENV==='production';
  if ((production && !approvedHost) || (approvedHost && host !== approvedHost))
    throw new DatabasePolicyError('DATABASE_DESTINATION_NOT_APPROVED');
  // pg parses raw surrounding spaces differently from WHATWG URL. Hand the
  // driver the exact string whose destination was checked above.
  return connectionString;
}
