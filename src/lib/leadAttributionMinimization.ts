// Acquisition reporting requires an external origin/host, not the URL path,
// credentials, search terms, query parameters or fragment.
export function externalAttributionOrigin(raw: unknown, currentOrigin: string): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const url = new URL(raw);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') ||
        url.origin === currentOrigin || url.origin.length > 300) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export function safeCampaign(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string' || /[\x00-\x1f\x7f@]/.test(value) ||
      /(?:https?:\/\/|\b\d{10,}\b)/i.test(value)) return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}
export function safeClickId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z0-9._~-]{1,200}$/.test(value) ? value : undefined;
}
