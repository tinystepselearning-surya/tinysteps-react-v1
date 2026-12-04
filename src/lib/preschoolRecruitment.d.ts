export const PRESCHOOL_RECRUITMENT: Readonly<{status: 'open' | 'closed'; role: string; campusSlug: string; schoolName: string; locality: string; workMode: 'On-site'; category: 'pre-primary-teaching'; subject: string}>;
export const CAREERS_SEO: Readonly<{title: string; description: string; canonicalPath: string; ogType: 'website'}>;
export function buildPreschoolRecruitmentMailto(email: unknown): string | null;
