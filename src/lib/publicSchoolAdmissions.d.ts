import type { SchoolPreview } from './publicSchoolPreviewModel.js';
export type SchoolEnquiryIntent = 'admissions' | 'campus-visit';
export type SchoolContactChannel = 'phone' | 'whatsapp' | 'directions';
export function getSchoolEnquiryOptions(campus: SchoolPreview): { key: string; label: string }[];
export function normalizeSchoolContactNumber(value: unknown): string | null;
export function buildSchoolContactActions(campus: SchoolPreview, programme?: string, intent?: SchoolEnquiryIntent): {phoneHref: string | null; whatsappHref: string | null; directionsHref: string | null};
export function buildSchoolContactEvent(campus: SchoolPreview, programme: string, intent: SchoolEnquiryIntent, channel: SchoolContactChannel, placement: 'admissions' | 'visit'): {name: 'school_contact_click'; params: Record<string, string>} | null;
export type SchoolCampaignTarget = 'home' | 'pre-primary' | 'daycare' | 'admissions';
export interface SchoolCampaignReadiness { campaignKey: string; target: SchoolCampaignTarget; path: string; preparedUrl: string; status: 'blocked' | 'ready-for-review'; blockers: string[] }
export function buildSchoolCampaignUrl(campus: SchoolPreview, campaignKey: string, target?: SchoolCampaignTarget): string;
export function getSchoolCampaignReadiness(campus: SchoolPreview, options?: { publishedPaths?: readonly string[]; livePageVerified?: boolean; contactDeliveryVerified?: boolean; measurementVerified?: boolean; businessProfileOwnershipVerified?: boolean }): SchoolCampaignReadiness[];
export const SCHOOL_CAMPAIGN_KEYS: readonly string[];
