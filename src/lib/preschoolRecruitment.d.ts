export const PRESCHOOL_RECRUITMENT: Readonly<{status: 'open' | 'closed'; datePosted: string; role: string; campusSlug: string; schoolName: string; locality: string; streetAddress: string; employmentType: 'OTHER'; employmentLabel: string; workMode: 'On-site'; category: 'pre-primary-teaching'; vacancyCount: number; monthlySalaryINR: number; workingHours: string; workingDays: string; joining: string; qualification: string; subject: string}>;
export const CAREERS_SEO: Readonly<{title: string; description: string; canonicalPath: string; ogType: 'website'}>;
export function buildPreschoolRecruitmentMailto(email: unknown): string | null;

export const PRESCHOOL_RECRUITMENT_MESSAGE: string;

export const SCHOOL_CAREERS_PATH: string;
export const SCHOOL_CAREERS_SEO: typeof CAREERS_SEO;
export const PRESCHOOL_JOB_PATH: string;
export const PRESCHOOL_JOB_SEO: typeof CAREERS_SEO;
export const PRESCHOOL_RESPONSIBILITIES: readonly string[];
export const PRESCHOOL_QUALITIES: readonly string[];
export const PRESCHOOL_LOCAL_CATCHMENT: readonly string[];
export const PRESCHOOL_HYDERABAD_CATCHMENT: readonly string[];
export const PRESCHOOL_COMMUTE_GUIDANCE: string;
export const PRESCHOOL_JOB_FAQS: readonly {question: string; answer: string}[];
export function buildPreschoolJobSchema(): Record<string, unknown> | null;
