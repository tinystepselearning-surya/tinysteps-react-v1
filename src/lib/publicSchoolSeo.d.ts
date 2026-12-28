import type { SchoolPreview } from './publicSchoolPreviewModel.js';

export interface SchoolPageSeo {
  title: string;
  description: string;
  canonicalPath: string;
  canonical: string;
  robots: string;
  ogType: 'website';
  ogImage?: string;
  jsonLd: Record<string, unknown>[];
}
export function schoolCampusSummary(campus: SchoolPreview): string;
export function schoolCampusFaq(campus: SchoolPreview): [string, string][];
export function buildSchoolDirectorySeo(options?: { preview?: boolean; campuses?: SchoolPreview[] }): SchoolPageSeo;
export function buildSchoolFrameworkSeo(path: string, options?: { preview?: boolean }): SchoolPageSeo;
export function buildSchoolCampusSeo(campus: SchoolPreview, options?: { preview?: boolean }): SchoolPageSeo;
export function buildSchoolDetailSeo(campus: SchoolPreview, segment: string, options?: { preview?: boolean }): SchoolPageSeo;
export function assertSchoolPublicationParity(requestedPaths: readonly string[], renderedPaths: readonly string[]): void;
export function createPublishedSchoolSeo(options: { requestedPaths: readonly string[]; renderedPaths: readonly string[]; campuses: SchoolPreview[] }): Record<string, Omit<SchoolPageSeo, 'canonical' | 'jsonLd'>>;
export function resolveSchoolProductionPaths(requestedPaths: readonly string[], campuses: SchoolPreview[]): string[];
export const SCHOOL_PRODUCTION_RENDERED_PATHS: readonly string[];
export const PUBLIC_SCHOOL_INDEXABLE_PATHS: readonly string[];
export const PUBLIC_SCHOOL_SEO: Readonly<Record<string, Omit<SchoolPageSeo, 'canonical' | 'jsonLd'>>>;
