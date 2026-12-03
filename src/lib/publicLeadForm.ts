import { classifyLeadAcquisition, type AcquisitionChannel } from './leadAcquisition';
import { captureLeadAttribution } from './leadAttribution';
import { safeCampaign } from './leadAttributionMinimization';

export type InterestOption = 'Phonics' | 'Reading' | 'Grammar' | 'Speaking';
export type ClassFormatPreference = 'one_to_one' | 'small_group' | 'unsure';
export type EnquiryContactPreference = 'phone' | 'whatsapp' | 'either';
export type MainConcernOption =
  | 'Starting to read words after learning ABC/sounds'
  | 'Blending sounds to read words'
  | 'Reading speed and word accuracy'
  | 'Spelling while reading and writing'
  | 'Understanding what they read'
  | 'Grammar while speaking or writing'
  | 'Answering in full sentences'
  | 'Speaking English with confidence'
  | 'Confidence for speaking / presentations'
  | 'Not sure where to start';

export const PUBLIC_MAIN_CONCERN_OPTIONS: MainConcernOption[] = [
  'Starting to read words after learning ABC/sounds',
  'Blending sounds to read words',
  'Reading speed and word accuracy',
  'Spelling while reading and writing',
  'Understanding what they read',
  'Grammar while speaking or writing',
  'Answering in full sentences',
  'Speaking English with confidence',
  'Confidence for speaking / presentations',
  'Not sure where to start',
];

export type PublicAssessmentFormState = {
  parentName: string;
  childName: string;
  whatsapp: string;
  childAge: string;
  mainConcern: MainConcernOption | '';
  classFormatPreference?: ClassFormatPreference;
  // Chosen by the parent for this enquiry only; no opt-in is preselected.
  contactPreference?: EnquiryContactPreference | '';
  urgency: '' | 'Today' | 'This week' | 'This month' | 'Just exploring';
};

export type PublicLeadAttribution = {
  sourcePath: string;
  landingPage?: string;
  submittedFromPath?: string;
  submittedFromUrl?: string;
  firstSeenAt?: string;
  sourceEvidence?: 'expired';
  referrer?: string;
  referrerDomain?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  msclkid?: string;
  acquisitionChannel?: AcquisitionChannel;
  acquisitionSource?: string;
  acquisitionLabel?: string;
};

export type PublicLeadAttributionEnrichment = {
  landingPage: string;
  conversionPage: string;
  submittedFromUrl?: string;
  firstSeenAt?: string;
  sourceEvidence?: 'expired';
  referrer?: string;
  referrerDomain?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  msclkid?: string;
};

const INTEREST_TRACK_BY_OPTION: Partial<Record<InterestOption, 'phonics' | 'grammar' | 'public_speaking'>> = {
  Phonics: 'phonics',
  Grammar: 'grammar',
  Speaking: 'public_speaking',
};

function deriveInterestFromConcern(mainConcern: MainConcernOption | ''): InterestOption | null {
  switch (mainConcern) {
    case 'Starting to read words after learning ABC/sounds':
    case 'Blending sounds to read words':
      return 'Phonics';
    case 'Reading speed and word accuracy':
    case 'Spelling while reading and writing':
    case 'Understanding what they read':
    case 'Not sure where to start':
      return 'Reading';
    case 'Grammar while speaking or writing':
      return 'Grammar';
    case 'Answering in full sentences':
    case 'Speaking English with confidence':
    case 'Confidence for speaking / presentations':
      return 'Speaking';
    default:
      return null;
  }
}

export function getPublicLeadAttribution(): PublicLeadAttribution {
  const attribution = captureLeadAttribution();
  const acquisition = classifyLeadAcquisition({
    sourceEvidence: attribution.sourceEvidence,
    referrer: attribution.referrer,
    referrerDomain: attribution.referrerDomain,
    utmSource: attribution.utmSource,
    utmMedium: attribution.utmMedium,
    utmCampaign: attribution.utmCampaign,
    gclid: attribution.gclid,
    fbclid: attribution.fbclid,
    msclkid: attribution.msclkid,
  });

  return {
    sourcePath: attribution.submittedFromPath || '/',
    landingPage: attribution.landingPage,
    submittedFromPath: attribution.submittedFromPath,
    submittedFromUrl: attribution.submittedFromUrl,
    firstSeenAt: attribution.firstSeenAt,
    ...(attribution.sourceEvidence === 'expired' ? { sourceEvidence: 'expired' as const } : {}),
    referrer: attribution.referrer,
    referrerDomain: attribution.referrerDomain,
    utm_source: attribution.utmSource,
    utm_medium: attribution.utmMedium,
    utm_campaign: attribution.utmCampaign,
    utm_content: attribution.utmContent,
    utm_term: attribution.utmTerm,
    gclid: attribution.gclid,
    fbclid: attribution.fbclid,
    msclkid: attribution.msclkid,
    acquisitionChannel: acquisition.channel,
    acquisitionSource: acquisition.source,
    acquisitionLabel: acquisition.label,
  };
}

export function buildLeadAttributionEnrichment(
  attribution: PublicLeadAttribution,
): PublicLeadAttributionEnrichment {
  return {
    landingPage: attribution.landingPage || attribution.sourcePath || '/',
    conversionPage: attribution.submittedFromPath || attribution.sourcePath || '/',
    submittedFromUrl: attribution.submittedFromUrl,
    firstSeenAt: attribution.firstSeenAt,
    ...(attribution.sourceEvidence === 'expired' ? { sourceEvidence: 'expired' as const } : {}),
    referrer: attribution.referrer,
    referrerDomain: attribution.referrerDomain,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    utm_content: attribution.utm_content,
    utm_term: attribution.utm_term,
    gclid: attribution.gclid,
    fbclid: attribution.fbclid,
    msclkid: attribution.msclkid,
  };
}

export function buildPublicLeadPayload(
  form: PublicAssessmentFormState,
  opts: {
    source?: string;
    attribution?: PublicLeadAttribution;
    timezone?: string;
  } = {},
) {
  // 13+ is an open-ended enquiry category, not an exact 13-year-old age.
  const isOlderChild = form.childAge === '13+';
  const parsedChildAge = isOlderChild ? null : Number(form.childAge);
  const attribution = opts.attribution || getPublicLeadAttribution();
  const normalizedWhatsapp = form.whatsapp.trim();
  const derivedInterest = deriveInterestFromConcern(form.mainConcern);
  const explicitContactPreference = ['phone', 'whatsapp', 'either'].includes(form.contactPreference || '')
    ? form.contactPreference as EnquiryContactPreference : null;

  return {
    parentName: form.parentName.trim(),
    whatsappNumber: normalizedWhatsapp,
    primaryPhone: normalizedWhatsapp,
    phoneNormalized: normalizedWhatsapp.replace(/[^\d+]/g, ''),
    childName: form.childName.trim(),
    childAge: parsedChildAge !== null && Number.isFinite(parsedChildAge) ? parsedChildAge : null,
    ...(isOlderChild ? { childAgeBand: '13+' as const } : {}),
    interestTrack: derivedInterest ? INTEREST_TRACK_BY_OPTION[derivedInterest] ?? null : null,
    programInterest: derivedInterest,
    source: 'website',
    sourceDetail: opts.source || 'public_assessment_form',
    urgency: form.urgency || null,
    initialMessageSnippet: null,
    mainConcern: form.mainConcern,
    classFormatPreference: form.classFormatPreference || 'one_to_one',
    // A parent explicitly requests this method while submitting the enquiry.
    // Never interpret it as WhatsApp account verification or marketing consent.
    ...(explicitContactPreference ? { contactPreference: explicitContactPreference, contactPermission: true } : {}),
    timezone: opts.timezone || null,
    sourcePath: attribution.sourcePath,
    // Keep the anonymous Firestore create schema intentionally narrow.
    // Full first-touch attribution is written server-side after the lead is created.
    attribution: {
      utm_source: safeCampaign(attribution.utm_source, 120) || null,
      utm_medium: safeCampaign(attribution.utm_medium, 120) || null,
      utm_campaign: safeCampaign(attribution.utm_campaign, 160) || null,
      utm_content: safeCampaign(attribution.utm_content, 160) || null,
      utm_term: safeCampaign(attribution.utm_term, 160) || null,
    },
  };
}

export function buildPublicWhatsappMessage(form: PublicAssessmentFormState) {
  const lines = [
    'Hello Tiny Steps,',
    '',
    form.classFormatPreference === 'small_group'
      ? 'I would like to register interest in a suitable small-group online class.'
      : form.classFormatPreference === 'unsure'
        ? 'Please help me choose between one-to-one and small-group classes.'
        : 'I would like to book one free 35-minute 1:1 online demo assessment class.',
    '',
    `Parent name: ${form.parentName || '-'}`,
    `Child name: ${form.childName || '-'}`,
    `${form.contactPreference === 'phone' ? 'Contact number' : 'WhatsApp number'}: ${form.whatsapp || '-'}`,
    `Child age: ${form.childAge || '-'}`,
    `Support area: ${form.mainConcern || '-'}`,
    `Preferred class format: ${form.classFormatPreference === 'small_group' ? 'Small group' : form.classFormatPreference === 'unsure' ? 'Help me choose' : 'Premium one-to-one'}`,
    ...(form.contactPreference ? [`Preferred contact for this enquiry: ${form.contactPreference === 'phone' ? 'Phone callback' : form.contactPreference === 'whatsapp' ? 'WhatsApp reply' : 'Phone or WhatsApp'}`] : []),
    '',
  ];

  if (form.urgency) {
    lines.push(`When do you want to start: ${form.urgency}`, '');
  }

  lines.push('Please share available slots. Thank you.');

  return lines.join('\n');
}
