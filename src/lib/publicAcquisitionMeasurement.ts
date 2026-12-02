// Public analytics reporting only. Do not use this conservative projection to
// overwrite canonical first-party lead acquisition or qualify a lead.
export type AcquisitionGroup = 'organic_search' | 'organic_ai' | 'paid' | 'referral' | 'direct_or_unknown';
export type AcquisitionEvidence = 'paid_click_id' | 'paid_medium' | 'reviewed_source' | 'reviewed_referrer' | 'external_referrer' | 'none';
type ReviewedSource = 'google' | 'bing' | 'yahoo' | 'duckduckgo' | 'chatgpt' | 'gemini' | 'perplexity' | 'copilot' | 'claude' | 'facebook' | 'instagram' | 'linkedin' | 'youtube' | 'whatsapp' | 'newsletter' | 'email' | 'school-fair' | 'referral' | 'direct' | 'organic';
export type PublicAcquisitionContext = {
  acquisition_channel: AcquisitionGroup;
  acquisition_source: ReviewedSource | 'unknown';
  acquisition_evidence: AcquisitionEvidence;
};
const SOURCE_ALIASES: Readonly<Record<string, ReviewedSource>> = Object.freeze({
  google: 'google', 'google.com': 'google', 'google.co.in': 'google', google_ads: 'google', 'google-ads': 'google',
  bing: 'bing', 'bing.com': 'bing', microsoft_ads: 'bing', 'microsoft-ads': 'bing',
  yahoo: 'yahoo', duckduckgo: 'duckduckgo',
  chatgpt: 'chatgpt', 'chatgpt.com': 'chatgpt', openai: 'chatgpt', 'chat.openai.com': 'chatgpt',
  gemini: 'gemini', google_gemini: 'gemini', 'google-gemini': 'gemini', 'gemini.google.com': 'gemini',
  perplexity: 'perplexity', perplexity_ai: 'perplexity', 'perplexity-ai': 'perplexity', 'perplexity.ai': 'perplexity',
  copilot: 'copilot', microsoft_copilot: 'copilot', 'microsoft-copilot': 'copilot', 'copilot.microsoft.com': 'copilot', 'copilot.com': 'copilot',
  claude: 'claude', 'claude.ai': 'claude',
  facebook: 'facebook', instagram: 'instagram', linkedin: 'linkedin', youtube: 'youtube',
  whatsapp: 'whatsapp', newsletter: 'newsletter', email: 'email', 'school-fair': 'school-fair',
  referral: 'referral', direct: 'direct', organic: 'organic',
});
const HOSTS: Readonly<Record<string, ReviewedSource>> = Object.freeze({
  'google.com': 'google', 'google.co.in': 'google', 'google.co.uk': 'google', 'google.ca': 'google', 'google.com.au': 'google',
  'bing.com': 'bing', 'search.yahoo.com': 'yahoo', 'duckduckgo.com': 'duckduckgo',
  'chatgpt.com': 'chatgpt', 'chat.openai.com': 'chatgpt', 'gemini.google.com': 'gemini',
  'perplexity.ai': 'perplexity', 'copilot.microsoft.com': 'copilot', 'copilot.com': 'copilot', 'claude.ai': 'claude',
  'facebook.com': 'facebook', 'l.facebook.com': 'facebook', 'instagram.com': 'instagram', 'l.instagram.com': 'instagram',
  'linkedin.com': 'linkedin', 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'wa.me': 'whatsapp', 'whatsapp.com': 'whatsapp',
});
const AI = new Set<ReviewedSource>(['chatgpt', 'gemini', 'perplexity', 'copilot', 'claude']);
const SEARCH = new Set<ReviewedSource>(['google', 'bing', 'yahoo', 'duckduckgo']);
const PAID = new Set(['cpc', 'ppc', 'paid', 'paid_search', 'paid_social', 'display', 'retargeting', 'remarketing']);
const ORGANIC = new Set(['organic', 'seo']);
const get = (map: Readonly<Record<string, ReviewedSource>>, key: string) =>
  Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;

export function normalizeReviewedAcquisitionSource(raw: string): ReviewedSource | undefined {
  return get(SOURCE_ALIASES, raw.trim().toLowerCase());
}

export function reviewedReferrerHost(raw: string): string | undefined {
  const host = raw.trim().toLowerCase().replace(/^(www|m)\./, '');
  return get(HOSTS, host) ? host : undefined;
}

function referrerUrl(raw: string): URL | undefined {
  try {
    const url = new URL(raw);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url;
  } catch { /* malformed referrer is not evidence */ }
}

export function classifyPublicAcquisition(href: string, referrer: string): PublicAcquisitionContext {
  const result = (acquisition_channel: AcquisitionGroup, acquisition_source: PublicAcquisitionContext['acquisition_source'], acquisition_evidence: AcquisitionEvidence): PublicAcquisitionContext =>
    ({ acquisition_channel, acquisition_source, acquisition_evidence });
  const page = referrerUrl(href);
  if (!page) return result('direct_or_unknown', 'unknown', 'none');
  const previous = referrerUrl(referrer);
  const external = previous && previous.origin !== page.origin && previous.hostname !== page.hostname ? previous : undefined;
  const host = external && reviewedReferrerHost(external.hostname);
  const referringSource = host ? get(HOSTS, host) : undefined;
  const tagged = normalizeReviewedAcquisitionSource(page.searchParams.get('utm_source') || '');
  const medium = (page.searchParams.get('utm_medium') || '').trim().toLowerCase();
  // Click IDs are used as local evidence only, never exported. fbclid alone
  // identifies a Meta click, not necessarily an advertisement.
  if (page.searchParams.get('gclid')) return result('paid', 'google', 'paid_click_id');
  if (page.searchParams.get('msclkid')) return result('paid', 'bing', 'paid_click_id');
  if (PAID.has(medium)) return result('paid', tagged || referringSource || 'unknown', 'paid_medium');
  // A reviewed UTM is an observed label, not proof of a specific AI answer.
  if (tagged && AI.has(tagged)) return result('organic_ai', tagged, 'reviewed_source');
  if (referringSource && AI.has(referringSource)) return result('organic_ai', referringSource, 'reviewed_referrer');
  if (tagged && SEARCH.has(tagged) && ORGANIC.has(medium)) return result('organic_search', tagged, 'reviewed_source');
  if (referringSource && SEARCH.has(referringSource) && (!medium || ORGANIC.has(medium))) {
    return result('organic_search', referringSource, 'reviewed_referrer');
  }
  if (tagged && !['direct', 'organic'].includes(tagged)) return result('referral', tagged, 'reviewed_source');
  if (referringSource) return result('referral', referringSource, 'reviewed_referrer');
  if (page.searchParams.get('fbclid')) return result('referral', 'facebook', 'reviewed_source');
  if (external) return result('referral', 'unknown', 'external_referrer');
  return result('direct_or_unknown', 'unknown', 'none');
}
