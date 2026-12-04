/** Exact payload contract: caller identity and authority are never client fields. */
export type SisReadRequest = {action: 'years'; organisationId: string} | {action: 'roster'; organisationId: string; yearId: string};
export function parseSisReadRequest(value: unknown): SisReadRequest | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  const organisationId = data.organisationId;
  if (typeof organisationId !== 'string' || !/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)) return null;
  const fields = Object.keys(data);
  if (data.action === 'years' && fields.length === 2 && fields.includes('organisationId') && fields.includes('action')) return {action: 'years', organisationId};
  if (data.action === 'roster' && fields.length === 3 && fields.includes('organisationId') && fields.includes('action') && fields.includes('yearId') && typeof data.yearId === 'string' && /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(data.yearId)) return {action: 'roster', organisationId, yearId: data.yearId};
  return null;
}
