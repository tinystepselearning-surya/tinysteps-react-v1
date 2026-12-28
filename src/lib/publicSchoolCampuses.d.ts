export const SCHOOL_DIRECTORY_PATH: '/schools';
export const SCHOOL_FRAMEWORK_PATHS: readonly string[];
export const SCHOOL_SITE_ORIGIN: 'https://tinystepslearning.com';

export interface EarlyYearsClass {
  readonly key: string;
  readonly name: string;
  readonly familiarName: string;
  readonly minAge: number;
  readonly maxAge: number;
  readonly theme: string;
  readonly learningFocus?: string;
}
export interface EarlyYearsProgramme {
  readonly title: string;
  readonly classes: readonly EarlyYearsClass[];
}

export interface PublicSchoolCampus {
  readonly slug: string;
  readonly publication: 'draft' | 'published' | 'planned';
  readonly brandName: string;
  readonly listedBusinessName: string;
  readonly managementName: string;
  readonly locality: string;
  readonly region: string;
  readonly country: string;
  readonly postalCode: string;
  readonly media: readonly unknown[];
  readonly earlyYears?: EarlyYearsProgramme;
  readonly offerings: readonly Readonly<{ key: string; label: string; availability: 'current' | 'planned' }>[];
  readonly location: Readonly<{
    listedAddress: string | null;
    listedPhone: string | null;
    approvedPostalAddress: string | null;
    approvedStreetAddress?: string | null;
    approvedAdmissionsPhone: string | null;
    approvedAdmissionsWhatsApp: string | null;
    verifiedEntranceCoordinates: unknown;
    verifiedPlaceId: string | null;
    mapsShareUrl: string | null;
    mapsEmbedUrl: string | null;
  }>;
  readonly pages: readonly Readonly<{ segment: string; publication: 'draft' | 'published' | 'planned' }>[];
}

export const PUBLIC_SCHOOL_CAMPUSES: readonly PublicSchoolCampus[];
export function getPublicSchoolCampus(slug: string): PublicSchoolCampus | undefined;
export function schoolCampusPath(campus: { readonly slug: string }): string;
export function schoolCampusEntityId(campus: { readonly slug: string }): string;
export function getPublishedSchoolPaths(): string[];

export function getSchoolCatchment(campus: { readonly slug: string }): readonly string[];
export function schoolCatchmentGuidance(campus: { readonly slug: string }): string | null;
