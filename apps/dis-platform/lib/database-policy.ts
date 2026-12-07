/** Owner-directed provider exit. Recovery tooling is separate from application access. */
export class DatabasePolicyError extends Error {
  constructor(readonly code: 'DATABASE_UNAVAILABLE' | 'RETIRED_DATABASE_PROVIDER' | 'DATABASE_DESTINATION_NOT_APPROVED') {
    super(code==='DATABASE_UNAVAILABLE'?'Database unavailable':code); this.name = 'DatabasePolicyError';
  }
}

export function approvedDatabaseUrl(value: unknown, env: Record<string, string | undefined> = process.env): string {
  if (typeof value !== 'string' || !value.trim()) throw new DatabasePolicyError('DATABASE_UNAVAILABLE');
  let url: URL;
  try { url = new URL(value); } catch { throw new DatabasePolicyError('DATABASE_UNAVAILABLE'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.hash)
    throw new DatabasePolicyError('DATABASE_UNAVAILABLE');
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (/(^|\.)(neon\.tech|neon\.build|neon\.com)$/.test(host))
    throw new DatabasePolicyError('RETIRED_DATABASE_PROVIDER');
  // libpq host query parameters can override the authority in a connection URL.
  // A reviewed destination must not be bypassed through an alternate socket/host.
  if ([...url.searchParams.keys()].some(key => /^(host|hostaddr|port|dbname|user|password|service|servicefile)$/i.test(key)))
    throw new DatabasePolicyError('DATABASE_DESTINATION_NOT_APPROVED');
  const approvedHost = env.DIS_DATABASE_APPROVED_HOST?.toLowerCase().replace(/\.$/, '');
  const production=['1','true'].includes(env.DIS_HOST_PRODUCTION||'')||env.NODE_ENV==='production'||env.VERCEL_ENV==='production';
  if ((production && !approvedHost) || (approvedHost && host !== approvedHost))
    throw new DatabasePolicyError('DATABASE_DESTINATION_NOT_APPROVED');
  return value;
}
