export function parsePreschoolTeacherInquiry(value: unknown): {name: string; phone: string; sourcePath: string} | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== 3 || typeof v.name !== 'string' || typeof v.phone !== 'string' || typeof v.sourcePath !== 'string') return null;
  const name = v.name.trim();
  if (name.length < 2 || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name) || !/\p{L}/u.test(name)) return null;
  if (!/^\+91[6-9]\d{9}$/.test(v.phone)) return null;
  if (v.sourcePath !== '/careers' && v.sourcePath !== '/careers/preschool-teacher-dundigal' && v.sourcePath !== '/schools/dundigal/careers/preschool-teacher') return null;
  return { name, phone: v.phone, sourcePath: v.sourcePath };
}
