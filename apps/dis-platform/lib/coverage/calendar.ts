/** Coverage records use the existing UTC calendar boundary enforced by SQL and
 * server validation. Browser-local dates must not silently change that contract.
 * This does not convert an appointment time or rewrite a saved calendar date. */
export function coverageUtcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}
