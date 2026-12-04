export const PRESCHOOL_RECRUITMENT: Readonly<{status: 'open' | 'closed'; role: string; campusSlug: string; schoolName: string; locality: string; workMode: 'On-site'; category: 'pre-primary-teaching'; vacancyCount: number; monthlySalaryINR: number; workingHours: string; workingDays: string; joining: string; qualification: string; subject: string}>;
export const CAREERS_SEO: Readonly<{title: string; description: string; canonicalPath: string; ogType: 'website'}>;
export function buildPreschoolRecruitmentMailto(email: unknown): string | null;

export const PRESCHOOL_RECRUITMENT_MESSAGE: string;
