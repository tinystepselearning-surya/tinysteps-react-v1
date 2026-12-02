// Both capture implementations generate UTC ISO timestamps. A missing,
// malformed or future-dated timestamp is not a usable first observation.
// This validates provenance, not consent or a retention duration.
export function isUsableFirstSeenAt(value: unknown, now = Date.now()): value is string {
  if (typeof value !== 'string' || !Number.isFinite(now)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms <= now && new Date(ms).toISOString() === value;
}

// Proposed non-sliding ceiling for first-party acquisition evidence only.
// This does not control Google Analytics or historical CRM data retention.
export const FIRST_TOUCH_MAX_AGE_MS = 28 * 24 * 60 * 60 * 1000;
export function isExpiredFirstSeenAt(value: unknown, now = Date.now()): boolean {
  return isUsableFirstSeenAt(value, now) && now - Date.parse(value) >= FIRST_TOUCH_MAX_AGE_MS;
}
