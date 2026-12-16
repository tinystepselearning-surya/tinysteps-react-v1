import type { SchoolPreview } from './publicSchoolPreviewModel.js';
export interface SchoolDetailPage {
  label: string;
  heading: string;
  title: string;
  description: string;
  programme: string;
  introduction: string;
  sections: [string, string][];
  faq: [string, string][];
  segment: string;
  path: string;
}
export const SCHOOL_DETAIL_SEGMENTS: readonly string[];
export function getSchoolDetailPage(campus: SchoolPreview | null, segment: string): SchoolDetailPage | null;
export function getSchoolDetailPages(campus: SchoolPreview): SchoolDetailPage[];

export function getSchoolDecisionLinks(campus: SchoolPreview | null, segment: string): {path:string;label:string}[];
