import type { SchoolPreview } from './publicSchoolPreviewModel.js';
export interface SchoolSearchIntent { intent: string; path: string; topics: string[] }
export function getSchoolSearchIntents(campus: SchoolPreview): SchoolSearchIntent[];
export function getSchoolCitationReview(campus: unknown, options?: { publishedPaths?: readonly string[]; ownershipVerified?: boolean }): {campus: string; officialWebsite: string; publicBrand: string; managementName: string; observedListingName: string; locality: string; region: string; postalCode: string; country: string; approvedAddress: string | null; approvedPhone: string | null; mapsShareUrl: string; status: string; blockers: string[]};
export function schoolVisitGuidance(campus: SchoolPreview): [string, string][];
