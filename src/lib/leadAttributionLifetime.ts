// Both capture implementations generate UTC ISO timestamps. A missing,
// malformed or future-dated timestamp is not a usable first observation.
// This validates provenance, not consent or a retention duration.
export function isUsableFirstSeenAt(value: unknown, now = Date.now()): value is string {
  if (typeof value !== 'string' || !Number.isFinite(now)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms <= now && new Date(ms).toISOString() === value;
}
