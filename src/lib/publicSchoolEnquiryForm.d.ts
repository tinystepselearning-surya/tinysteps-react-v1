import type { SchoolPreview } from './publicSchoolPreviewModel.js';
import type { SchoolEnquiryIntent } from './publicSchoolAdmissions.js';
export interface SchoolEnquiryChoice { key: string; label: string; description: string; group: string }
export interface SchoolEnquirySubmission {
  requestId: string;
  campusSlug: string;
  parentName: string;
  childName: string;
  phone: string;
  programmeInterest: string;
  intent: SchoolEnquiryIntent;
  contactPermission: true;
  sourcePath: string;
}
export interface SchoolEnquiryReceipt { enquiryId: string }
export type SubmitSchoolEnquiry = (payload: SchoolEnquirySubmission) => Promise<SchoolEnquiryReceipt>;
export function schoolEnquiryChoices(campus: SchoolPreview): SchoolEnquiryChoice[];
export function normalizeSchoolEnquiryPhone(value: unknown): string | null;

export function schoolEnquiryContactGroup(campus: SchoolPreview, selection: string): string;
