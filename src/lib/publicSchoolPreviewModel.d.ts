import type { SchoolMediaAsset } from './publicSchoolMedia.js';

export interface SchoolPreview {
  slug: string;
  path: string;
  brandName: string;
  managementName: string;
  locality: string;
  region: string;
  country: string;
  postalCode: string;
  offerings: { key: string; label: string }[];
  detailSegments: string[];
  media: SchoolMediaAsset[];
  address: string | null;
  admissionsPhone: string | null;
  admissionsWhatsApp: string | null;
  mapsShareUrl: string | null;
  mapsEmbedUrl: string | null;
}
export function getSchoolPreviewDirectory(): SchoolPreview[];
export function getPublishedSchoolDirectory(publishedPaths: readonly string[]): SchoolPreview[];
export function getSchoolPreview(slug: string): SchoolPreview | null;
export function toSchoolPreview(campus: unknown): SchoolPreview | null;
