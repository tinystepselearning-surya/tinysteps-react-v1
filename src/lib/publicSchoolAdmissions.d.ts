import type { SchoolPreview } from './publicSchoolPreviewModel.js';
export type SchoolEnquiryIntent = 'admissions' | 'campus-visit';
export type SchoolContactChannel = 'phone' | 'whatsapp' | 'directions';
export function getSchoolEnquiryOptions(campus: SchoolPreview): { key: string; label: string }[];
export function normalizeSchoolContactNumber(value: unknown): string | null;
export function buildSchoolContactActions(campus: SchoolPreview, programme?: string, intent?: SchoolEnquiryIntent): {phoneHref: string | null; whatsappHref: string | null; directionsHref: string | null};
export function buildSchoolContactEvent(campus: SchoolPreview, programme: string, intent: SchoolEnquiryIntent, channel: SchoolContactChannel, placement: 'admissions' | 'visit'): {name: 'school_contact_click'; params: Record<string, string>} | null;
export function buildSchoolCampaignUrl(campus: SchoolPreview, campaignKey: string): string;
export const SCHOOL_CAMPAIGN_KEYS: readonly string[];
