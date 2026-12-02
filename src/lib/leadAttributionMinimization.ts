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
