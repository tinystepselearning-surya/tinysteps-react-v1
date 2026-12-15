import type { SchoolPreview } from './publicSchoolPreviewModel.js';
export interface SchoolSearchIntent { intent: string; path: string; topics: string[] }
export function getSchoolSearchIntents(campus: SchoolPreview): SchoolSearchIntent[];
export function getSchoolCitationReview(campus: unknown, options?: { publishedPaths?: readonly string[]; ownershipVerified?: boolean }): {campus: string; officialWebsite: string; publicBrand: string; managementName: string; observedListingName: string; locality: string; region: string; postalCode: string; country: string; approvedAddress: string | null; approvedPhone: string | null; mapsShareUrl: string; status: string; blockers: string[]};
export function schoolVisitGuidance(campus: SchoolPreview): [string, string][];

export function getSchoolBusinessProfileDraft(campus: unknown, options?: { publishedPaths?: readonly string[]; ownershipVerified?: boolean; livePageVerified?: boolean }): { campus: string; mode: 'manual-owner-review'; existingListingName: string; mapsShareUrl: string | null; preserveExistingProfile: true; proposedDescription: string; categoryCandidates: string[]; primaryCategoryCandidate: string | null; approvedAddress: string | null; approvedPhone: string | null; businessHours: null; canonicalWebsite: string; campaignWebsite: string; websiteLinkStatus: 'blocked' | 'ready-for-owner-review'; websiteBlockers: string[]; reviewRequestLink: null; approvedCampusPhotos: SchoolPreview['media']; identityBlockers: string[] } | null;

export function getSchoolSearchBenchmark(campus: SchoolPreview): { area: string; query: string; targetPath: string; status: 'not-measured' }[];
