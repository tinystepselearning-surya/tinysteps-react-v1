export function parseSisFamilyRequest(value: unknown): {organisationId:string; email:string} | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string,unknown>;
  if (Object.keys(data).length !== 2 || !Object.prototype.hasOwnProperty.call(data,'organisationId') || !Object.prototype.hasOwnProperty.call(data,'email')) return null;
  if (typeof data.organisationId !== 'string' || !/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(data.organisationId) || typeof data.email !== 'string' || data.email.length > 254) return null;
  const email = data.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /[\u0000-\u001f\u007f]/.test(email)) return null;
  return {organisationId:data.organisationId,email};
}
