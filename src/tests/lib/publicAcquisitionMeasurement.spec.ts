import { describe, expect, it } from 'vitest';
import { classifyPublicAcquisition, normalizeReviewedAcquisitionSource, reviewedReferrerHost } from '../../lib/publicAcquisitionMeasurement';

const site = 'https://tinystepslearning.com/phonics';

describe('coarse public acquisition reporting', () => {
  it.each([
    ['chatgpt.com', 'chatgpt'],
    ['gemini.google.com', 'gemini'],
    ['perplexity.ai', 'perplexity'],
    ['copilot.microsoft.com', 'copilot'],
    ['claude.ai', 'claude'],
  ])('recognizes reviewed AI source %s without forwarding its original value', (input, source) => {
    expect(classifyPublicAcquisition(site + '?utm_source=' + input, '')).toEqual({
      acquisition_channel: 'organic_ai', acquisition_source: source, acquisition_evidence: 'reviewed_source',
    });
    expect(classifyPublicAcquisition(site, 'https://' + input + '/private-conversation?token=fixture')).toEqual({
      acquisition_channel: 'organic_ai', acquisition_source: source, acquisition_evidence: 'reviewed_referrer',
    });
  });

  it('separates organic search from AI referrals and unconfirmed search source labels', () => {
    expect(classifyPublicAcquisition(site, 'https://www.google.co.in/search?q=fixture')).toMatchObject({
      acquisition_channel: 'organic_search', acquisition_source: 'google',
    });
    expect(classifyPublicAcquisition(site + '?utm_source=bing&utm_medium=organic', '')).toMatchObject({
      acquisition_channel: 'organic_search', acquisition_source: 'bing',
    });
    expect(classifyPublicAcquisition(site + '?utm_source=google', '').acquisition_channel).toBe('referral');
  });

  it('uses stronger paid evidence without transmitting a click identifier', () => {
    expect(classifyPublicAcquisition(site + '?gclid=private-id&utm_source=chatgpt.com', 'https://chatgpt.com/')).toEqual({
      acquisition_channel: 'paid', acquisition_source: 'google', acquisition_evidence: 'paid_click_id',
    });
    expect(classifyPublicAcquisition(site + '?msclkid=private-id', '')).toMatchObject({
      acquisition_channel: 'paid', acquisition_source: 'bing',
    });
    expect(classifyPublicAcquisition(site + '?utm_source=instagram&utm_medium=paid_social', '')).toEqual({
      acquisition_channel: 'paid', acquisition_source: 'instagram', acquisition_evidence: 'paid_medium',
    });
    expect(classifyPublicAcquisition(site + '?fbclid=private-id', '').acquisition_channel).not.toBe('paid');
  });

  it('does not promote fabricated hostnames or arbitrary labels into AI or organic traffic', () => {
    for (const host of ['chatgpt.com.example.test', 'google.com.example.test', 'private.chatgpt.com', 'google.xyz']) {
      expect(reviewedReferrerHost(host)).toBeUndefined();
      expect(classifyPublicAcquisition(site, 'https://' + host + '/private')).toEqual({
        acquisition_channel: 'referral', acquisition_source: 'unknown', acquisition_evidence: 'external_referrer',
      });
    }
    expect(normalizeReviewedAcquisitionSource('constructor')).toBeUndefined();
    expect(normalizeReviewedAcquisitionSource('private-name')).toBeUndefined();
    expect(classifyPublicAcquisition(site + '?utm_source=private-name', '').acquisition_channel).toBe('direct_or_unknown');
  });

  it('keeps direct, internal navigation and malformed referrers unclassified', () => {
    for (const ref of ['', 'https://tinystepslearning.com/parent/profile', 'not a URL', 'javascript:alert(1)']) {
      expect(classifyPublicAcquisition(site, ref)).toEqual({
        acquisition_channel: 'direct_or_unknown', acquisition_source: 'unknown', acquisition_evidence: 'none',
      });
    }
  });
});
