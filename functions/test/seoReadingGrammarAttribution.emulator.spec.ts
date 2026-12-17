// Isolated emulator integration: never connect to a live Firebase project.
import * as admin from 'firebase-admin';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { buildPublicLeadPayload } from '../../src/lib/publicLeadForm';
import { afterEach, describe, expect, it } from 'vitest';
import { enrichPublicLeadAttribution } from '../src/enrichPublicLeadAttribution';
import { buildWebsiteLeadIdentityKey, onWebsiteLeadIdentityWrite } from '../src/websiteLeadDeduplication';
import { classifyLeadAcquisition, type AcquisitionInput } from '../../src/lib/leadAcquisition';
import { FIRST_PARTY_ACQUISITION_PRECEDENCE_CASES } from '../../src/tests/fixtures/firstPartyAcquisitionPrecedence';

const project = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || '';
if (!process.env.FIRESTORE_EMULATOR_HOST || !project.startsWith('demo-')) {
  throw new Error('SEO attribution integration requires a demo- Firestore emulator project.');
}

const db = admin.firestore();
const leadIds = new Set<string>();
const redirectIds = new Set<string>();
const identityKeys = new Set<string>();

async function seedWebsiteEnquiry(id: string, programInterest: string) {
  const ref = db.collection('leads').doc(id);
  leadIds.add(id);
  await ref.set({
    source: 'website',
    sourcePath: '/book-demo',
    sourceDetail: 'book_demo_page',
    parentName: 'Synthetic Test Parent',
    childName: 'Synthetic Test Child',
    programInterest,
    mainConcern: programInterest === 'Reading' ? 'Reading speed and word accuracy' : 'Grammar while speaking or writing',
    createdAt: admin.firestore.Timestamp.now(),
  });
  return ref;
}

function enrich(id: string, landingPage: string) {
  return enrichPublicLeadAttribution.run({
    data: {
      leadId: id,
      attribution: {
        landingPage,
        conversionPage: '/book-demo',
        referrer: 'https://www.google.co.in/search?q=online+classes+for+kids',
        referrerDomain: 'google.co.in',
        utm_source: 'google',
        utm_medium: 'organic',
        utm_campaign: 'synthetic-emulator-verification',
      },
    },
  } as never);
}

afterEach(async () => {
  for (const leadId of leadIds) {
    await db.recursiveDelete(db.collection('leads').doc(leadId));
  }
  leadIds.clear();
  for (const id of redirectIds) await db.collection('leadMergeRedirects').doc(id).delete();
  redirectIds.clear();
  for (const key of identityKeys) await db.collection('leadIdentityIndex').doc(key).delete();
  identityKeys.clear();
});

describe('Reading/Grammar search-to-enquiry server enrichment (demo Firestore emulator)', () => {
  it.each([
    { id: 'AAAAAAAAAAAAAAAAAAAA', landingPage: '/reading-classes-for-kids', programInterest: 'Reading' },
    { id: 'BBBBBBBBBBBBBBBBBBBB', landingPage: '/grammar', programInterest: 'Grammar' },
  ])('persists $landingPage first touch separately from the booking conversion', async ({
    id, landingPage, programInterest,
  }) => {
    const ref = await seedWebsiteEnquiry(id, programInterest);
    const result = await enrich(id, landingPage);
    expect(result).toMatchObject({
      ok: true,
      alreadyEnriched: false,
      acquisitionChannel: 'google_organic',
      canonicalLeadId: id,
    });

    const saved = (await ref.get()).data();
    expect(saved).toMatchObject({
      source: 'website',
      sourcePath: '/book-demo',
      programInterest,
      landingPage,
      conversionPage: '/book-demo',
      acquisitionChannel: 'google_organic',
      attribution: {
        landingPage,
        conversionPage: '/book-demo',
        referrerDomain: 'google.co.in',
        utm_source: 'google',
        utm_medium: 'organic',
      },
    });
    expect(saved?.attributionEnrichedAt).toBeInstanceOf(admin.firestore.Timestamp);

    const inquiry = (await ref.collection('inquiries').doc(id).get()).data();
    expect(inquiry).toMatchObject({
      sourceLeadId: id,
      landingPage,
      conversionPage: '/book-demo',
      acquisitionChannel: 'google_organic',
    });

    // A repeat call must not replace the original first-touch attribution.
    const again = await enrich(id, '/unrelated-page');
    expect(again).toMatchObject({ ok: true, alreadyEnriched: true });
    expect((await ref.get()).data()?.landingPage).toBe(landingPage);
  });

  it('refuses to enrich non-website leads', async () => {
    const id = 'CCCCCCCCCCCCCCCCCCCC';
    const ref = await seedWebsiteEnquiry(id, 'Reading');
    await ref.update({ source: 'staff_entry' });

    await expect(enrich(id, '/reading-classes-for-kids')).rejects.toThrow();
    const saved = (await ref.get()).data();
    expect(saved?.landingPage).toBeUndefined();
    expect(saved?.attributionEnrichedAt).toBeUndefined();
  });
});

describe('LG-02C1 persisted first-party source classification parity', () => {
  it.each(FIRST_PARTY_ACQUISITION_PRECEDENCE_CASES)('$n', async ({ input, channel, source }) => {
    const evidence: AcquisitionInput = input;
    const id = db.collection('leads').doc().id;
    const ref = await seedWebsiteEnquiry(id, 'Reading');
    const result = await enrichPublicLeadAttribution.run({
      data: {
        leadId: id,
        attribution: {
          landingPage: '/reading-classes-for-kids',
          conversionPage: '/book-demo',
          referrerDomain: evidence.referrerDomain,
          utm_source: evidence.utmSource,
          utm_medium: evidence.utmMedium,
          gclid: evidence.gclid,
          msclkid: evidence.msclkid,
          fbclid: evidence.fbclid,
        },
      },
    } as never);

    const client = classifyLeadAcquisition(evidence);
    expect(client).toMatchObject({ channel, source });
    expect(result).toMatchObject({ ok: true, acquisitionChannel: channel });
    expect((await ref.get()).data()).toMatchObject({
      acquisitionChannel: client.channel, acquisitionSource: client.source,
      programInterest: 'Reading', source: 'website',
    });
    expect((await ref.collection('inquiries').doc(id).get()).data()).toMatchObject({
      acquisitionChannel: client.channel, acquisitionSource: client.source,
    });
  });
});

async function createMergePair(earlierDuplicate: boolean, enrichOriginal = true) {
  const canonicalId = db.collection('leads').doc().id;
  const duplicateId = db.collection('leads').doc().id;
  const phone = '0000000000';
  const childName = 'Synthetic ' + canonicalId;
  const identityKey = buildWebsiteLeadIdentityKey(phone, childName);
  if (!identityKey) throw new Error('Synthetic identity invalid');
  identityKeys.add(identityKey);
  redirectIds.add(duplicateId);
  const now = Date.now();
  const canonical = await seedWebsiteEnquiry(canonicalId, 'Reading');
  const duplicate = await seedWebsiteEnquiry(duplicateId, 'Reading');
  for (const [ref, offset] of [
    [canonical, earlierDuplicate ? -1000 : -2000],
    [duplicate, earlierDuplicate ? -2000 : -1000],
  ] as const) {
    const timestamp = admin.firestore.Timestamp.fromMillis(now + offset);
    await ref.update({
      childName, phoneNormalized: phone, primaryPhone: phone,
      createdAt: timestamp, receivedAt: timestamp, requestedAt: timestamp, status: 'new',
    });
  }
  const initialize = async (ref: FirebaseFirestore.DocumentReference) => {
    const after = await ref.get();
    await onWebsiteLeadIdentityWrite.run({
      params: { leadId: ref.id },
      data: { before: { exists: false, data: () => undefined }, after },
    } as never);
  };
  if (enrichOriginal) await enrich(canonicalId, '/reading-classes-for-kids');
  await initialize(canonical);
  return {
    canonical, duplicate, duplicateId,
    append: async (offset: number, programInterest: string) => {
      const id = db.collection('leads').doc().id;
      redirectIds.add(id);
      const ref = await seedWebsiteEnquiry(id, programInterest);
      const timestamp = admin.firestore.Timestamp.fromMillis(now + offset);
      await ref.update({
        childName, phoneNormalized: phone, primaryPhone: phone,
        createdAt: timestamp, receivedAt: timestamp, requestedAt: timestamp,
        status: 'new', contactPreference: 'phone', contactPermission: true,
      });
      await initialize(ref);
      expect((await ref.get()).exists).toBe(false);
      return { id, timestamp, inquiry: canonical.collection('inquiries').doc(id) };
    },
    merge: async () => {
      await initialize(duplicate);
      expect((await duplicate.get()).exists).toBe(false);
      expect((await db.collection('leadMergeRedirects').doc(duplicateId).get()).data())
        .toMatchObject({ canonicalLeadId: canonicalId, promoteFirstTouch: earlierDuplicate });
      return canonical.collection('inquiries').doc(duplicateId);
    },
  };
}

describe('LG-02C2A merged inquiry enrichment replay protection', () => {
  it.each([false, true])('preserves accepted redirected evidence on retry (first-touch promotion: %s)', async earlier => {
    const pair = await createMergePair(earlier);
    const inquiry = await pair.merge();
    expect(await enrich(pair.duplicateId, '/grammar')).toMatchObject({
      ok: true, redirected: true, alreadyEnriched: false,
    });
    const beforeLead = await pair.canonical.get();
    const beforeInquiry = await inquiry.get();
    expect(beforeInquiry.data()).toMatchObject({
      sourceLeadId: pair.duplicateId, landingPage: '/grammar',
    });
    expect(beforeInquiry.data()?.attributionEnrichedAt).toBeInstanceOf(admin.firestore.Timestamp);
    expect(beforeLead.data()?.landingPage).toBe(earlier ? '/grammar' : '/reading-classes-for-kids');

    expect(await enrich(pair.duplicateId, '/speaking')).toMatchObject({
      ok: true, redirected: true, alreadyEnriched: true,
    });
    expect((await pair.canonical.get()).data()).toEqual(beforeLead.data());
    expect((await inquiry.get()).data()).toEqual(beforeInquiry.data());
  });

  it('recognizes a direct enrichment receipt migrated by real deduplication', async () => {
    const pair = await createMergePair(false);
    await enrich(pair.duplicateId, '/grammar');
    const inquiry = await pair.merge();
    const beforeLead = (await pair.canonical.get()).data();
    const beforeInquiry = (await inquiry.get()).data();
    expect(beforeInquiry?.attributionEnrichedAt).toBeInstanceOf(admin.firestore.Timestamp);
    expect(beforeInquiry?.landingPage).toBe('/grammar');
    expect(await enrich(pair.duplicateId, '/speaking')).toMatchObject({
      ok: true, redirected: true, alreadyEnriched: true,
    });
    expect((await pair.canonical.get()).data()).toEqual(beforeLead);
    expect((await inquiry.get()).data()).toEqual(beforeInquiry);
  });

  it('serializes concurrent enrichment attempts for one merged inquiry', async () => {
    const pair = await createMergePair(false);
    const inquiry = await pair.merge();
    const results = await Promise.all([
      enrich(pair.duplicateId, '/grammar'),
      enrich(pair.duplicateId, '/speaking'),
    ]);
    expect(results.filter(result => result.alreadyEnriched === false)).toHaveLength(1);
    expect(results.filter(result => result.alreadyEnriched === true)).toHaveLength(1);
    const saved = (await inquiry.get()).data();
    expect(saved?.landingPage).toBe(results[0].alreadyEnriched ? '/speaking' : '/grammar');
    expect((await pair.canonical.get()).data()?.lastInquiryLandingPage).toBe(saved?.landingPage);
    expect((await pair.canonical.get()).data()?.landingPage).toBe('/reading-classes-for-kids');
  });

  it('fails closed if redirect exists but its inquiry receipt is missing', async () => {
    const pair = await createMergePair(false);
    const inquiry = await pair.merge();
    await inquiry.delete();
    const before = (await pair.canonical.get()).data();
    await expect(enrich(pair.duplicateId, '/grammar')).rejects.toThrow('Merged lead inquiry is unavailable');
    expect((await pair.canonical.get()).data()).toEqual(before);
    expect((await inquiry.get()).exists).toBe(false);
  });
});

describe('LG-02C2B distinct-time enquiry boundaries', () => {
  it('does not let a middle enquiry regress latest date, programme or contact request', async () => {
    const pair = await createMergePair(false);
    const rootBefore = (await pair.canonical.get()).data();
    await pair.duplicate.update({
      programInterest: 'Phonics', contactPreference: 'whatsapp', contactPermission: true,
    });
    await pair.merge();
    await enrich(pair.duplicateId, '/phonics');
    const latest = (await pair.canonical.get()).data();
    const middle = await pair.append(-1500, 'Grammar');
    await enrich(middle.id, '/grammar');
    const after = (await pair.canonical.get()).data();
    expect(after?.firstInquiryAt.toMillis()).toBe(rootBefore?.firstInquiryAt.toMillis());
    expect(after?.lastInquiryAt.toMillis()).toBe(latest?.lastInquiryAt.toMillis());
    expect(after?.receivedAt.toMillis()).toBe(rootBefore?.receivedAt.toMillis());
    expect(after).toMatchObject({
      inquiryCount: 3, programInterest: 'Phonics', contactPreference: 'whatsapp',
      contactPermission: true, lastInquiryLandingPage: '/phonics',
      landingPage: '/reading-classes-for-kids',
    });
    expect(after?.programInterests).toEqual(expect.arrayContaining(['Reading', 'Phonics', 'Grammar']));
    expect((await middle.inquiry.get()).data()).toMatchObject({
      sourceLeadId: middle.id, landingPage: '/grammar', programInterest: 'Grammar',
    });
  });

  it('rejects stale first-touch promotion after a still-earlier enquiry merges', async () => {
    const pair = await createMergePair(true);
    await pair.merge(); // Earlier than canonical at merge time.
    const earliest = await pair.append(-3000, 'Grammar');
    await enrich(earliest.id, '/grammar');
    const before = (await pair.canonical.get()).data();
    expect(before?.landingPage).toBe('/grammar');
    const delayed = await enrich(pair.duplicateId, '/phonics');
    expect(delayed).toMatchObject({ ok: true, redirected: true, promoteFirstTouch: false });
    const after = (await pair.canonical.get()).data();
    expect(after?.firstInquiryAt.toMillis()).toBe(earliest.timestamp.toMillis());
    expect(after?.lastInquiryAt.toMillis()).toBe(before?.lastInquiryAt.toMillis());
    expect(after?.landingPage).toBe('/grammar');
    expect(after?.lastInquiryLandingPage).toBe(before?.lastInquiryLandingPage);
    expect((await pair.canonical.collection('inquiries').doc(pair.duplicateId).get()).data())
      .toMatchObject({ landingPage: '/phonics' });
  });

  it('keeps an enriched latest enquiry when an older distinct redirect finishes afterward', async () => {
    const pair = await createMergePair(false);
    await pair.merge();
    const newest = await pair.append(-500, 'Speaking');
    await enrich(newest.id, '/speaking');
    await enrich(pair.duplicateId, '/grammar');
    const after = (await pair.canonical.get()).data();
    expect(after?.lastInquiryAt.toMillis()).toBe(newest.timestamp.toMillis());
    expect(after).toMatchObject({
      inquiryCount: 3, programInterest: 'Speaking',
      lastInquiryLandingPage: '/speaking', landingPage: '/reading-classes-for-kids',
    });
    expect((await pair.canonical.collection('inquiries').doc(pair.duplicateId).get()).data())
      .toMatchObject({ landingPage: '/grammar' });
  });
});

describe('LG-02C2C original enquiry enrichment ownership', () => {
  it('enriches an original receipt despite a later merged enquiry marker on the canonical root', async () => {
    const pair = await createMergePair(false, false);
    await enrich(pair.duplicateId, '/grammar');
    const later = await pair.merge();
    const original = pair.canonical.collection('inquiries').doc(pair.canonical.id);
    // New merges no longer copy the later receipt marker. Inject the legacy
    // historical shape explicitly to preserve the LG-02C2C regression case.
    expect((await pair.canonical.get()).data()?.attributionEnrichedAt).toBeNull();
    const laterEvidence = (await later.get()).data();
    await pair.canonical.update({
      attributionEnrichedAt: laterEvidence?.attributionEnrichedAt,
      acquisitionChannel: laterEvidence?.acquisitionChannel,
      acquisitionSource: laterEvidence?.acquisitionSource,
      landingPage: laterEvidence?.landingPage,
      conversionPage: laterEvidence?.conversionPage,
      attribution: laterEvidence?.attribution,
    });
    expect((await original.get()).data()?.attributionEnrichedAt).toBeUndefined();
    const beforeLater = (await later.get()).data();
    expect(await enrich(pair.canonical.id, '/reading-classes-for-kids'))
      .toMatchObject({ ok: true, alreadyEnriched: false });
    expect((await pair.canonical.get()).data()).toMatchObject({
      landingPage: '/reading-classes-for-kids', lastInquiryLandingPage: '/grammar', inquiryCount: 2,
    });
    expect((await original.get()).data()).toMatchObject({
      sourceLeadId: pair.canonical.id, landingPage: '/reading-classes-for-kids',
    });
    expect((await later.get()).data()).toEqual(beforeLater);
    const before = (await pair.canonical.get()).data();
    expect(await enrich(pair.canonical.id, '/speaking')).toMatchObject({ alreadyEnriched: true });
    expect((await pair.canonical.get()).data()).toEqual(before);
  });

  it('enriches a later original receipt without replacing an earlier promoted acquisition', async () => {
    const pair = await createMergePair(true, false);
    await pair.merge();
    await enrich(pair.duplicateId, '/grammar');
    expect(await enrich(pair.canonical.id, '/reading-classes-for-kids'))
      .toMatchObject({ ok: true, alreadyEnriched: false });
    expect((await pair.canonical.get()).data()).toMatchObject({
      landingPage: '/grammar', lastInquiryLandingPage: '/reading-classes-for-kids', inquiryCount: 2,
    });
    expect((await pair.canonical.collection('inquiries').doc(pair.canonical.id).get()).data())
      .toMatchObject({ sourceLeadId: pair.canonical.id, landingPage: '/reading-classes-for-kids' });
  });

  it('does not project a middle original receipt onto either chronological boundary', async () => {
    const pair = await createMergePair(true, false);
    await pair.merge();
    await enrich(pair.duplicateId, '/grammar');
    const latest = await pair.append(-500, 'Speaking');
    await enrich(latest.id, '/speaking');
    const before = (await pair.canonical.get()).data();
    await enrich(pair.canonical.id, '/reading-classes-for-kids');
    const after = (await pair.canonical.get()).data();
    expect(after).toMatchObject({
      landingPage: '/grammar', lastInquiryLandingPage: '/speaking', inquiryCount: 3,
    });
    expect(after?.firstInquiryAt.toMillis()).toBe(before?.firstInquiryAt.toMillis());
    expect(after?.lastInquiryAt.toMillis()).toBe(before?.lastInquiryAt.toMillis());
    expect((await pair.canonical.collection('inquiries').doc(pair.canonical.id).get()).data())
      .toMatchObject({ landingPage: '/reading-classes-for-kids' });
  });

  it('does not recreate a missing original receipt on an aggregated lead', async () => {
    const pair = await createMergePair(false, false);
    await pair.merge();
    const original = pair.canonical.collection('inquiries').doc(pair.canonical.id);
    await original.delete();
    const before = (await pair.canonical.get()).data();
    await expect(enrich(pair.canonical.id, '/reading-classes-for-kids'))
      .rejects.toThrow('Original lead inquiry is unavailable');
    expect((await pair.canonical.get()).data()).toEqual(before);
    expect((await original.get()).exists).toBe(false);
  });

  it('preserves the legacy no-op for an enriched unmerged root without a receipt', async () => {
    const id = db.collection('leads').doc().id;
    const ref = await seedWebsiteEnquiry(id, 'Reading');
    await enrich(id, '/reading-classes-for-kids');
    await ref.collection('inquiries').doc(id).delete();
    const before = (await ref.get()).data();
    expect(await enrich(id, '/grammar')).toMatchObject({ alreadyEnriched: true });
    expect((await ref.get()).data()).toEqual(before);
    expect((await ref.collection('inquiries').doc(id).get()).exists).toBe(false);
  });
});

describe('LG-02C2D coherent first-touch merge projection', () => {
  it('keeps missing earliest attribution unknown when a later enriched enquiry merges', async () => {
    const pair = await createMergePair(false, false);
    await enrich(pair.duplicateId, '/grammar');
    const later = await pair.merge();
    const before = (await pair.canonical.get()).data();
    expect(before).toMatchObject({
      acquisitionChannel: null, acquisitionSource: null, landingPage: null,
      conversionPage: null, attribution: null, attributionEnrichedAt: null,
      lastInquiryLandingPage: '/grammar', inquiryCount: 2,
    });
    expect((await later.get()).data()).toMatchObject({ landingPage: '/grammar' });
    await enrich(pair.canonical.id, '/reading-classes-for-kids');
    expect((await pair.canonical.get()).data()).toMatchObject({
      landingPage: '/reading-classes-for-kids', lastInquiryLandingPage: '/grammar',
      acquisitionChannel: 'google_organic',
    });
  });

  it('clears only the first-touch projection when a new earlier un-enriched enquiry merges', async () => {
    const pair = await createMergePair(true);
    const root = pair.canonical.collection('inquiries').doc(pair.canonical.id);
    const original = (await root.get()).data();
    const earlier = await pair.merge();
    expect((await pair.canonical.get()).data()).toMatchObject({
      acquisitionChannel: null, acquisitionSource: null, landingPage: null,
      conversionPage: null, attribution: null, attributionEnrichedAt: null,
      inquiryCount: 2,
    });
    expect((await root.get()).data()).toEqual(original);
    await enrich(pair.duplicateId, '/grammar');
    expect((await pair.canonical.get()).data()).toMatchObject({
      landingPage: '/grammar', acquisitionChannel: 'google_organic',
    });
    expect((await earlier.get()).data()).toMatchObject({ landingPage: '/grammar' });
    expect((await root.get()).data()).toEqual(original);
  });

  it('replaces the earlier attribution map rather than retaining unrelated nested keys', async () => {
    const pair = await createMergePair(true);
    await pair.canonical.update({ 'attribution.legacyOnly': 'synthetic-later-only' });
    await enrich(pair.duplicateId, '/grammar');
    await pair.merge();
    const result = (await pair.canonical.get()).data();
    expect(result?.landingPage).toBe('/grammar');
    expect(result?.attribution).not.toHaveProperty('legacyOnly');
    expect(result?.attribution?.landingPage).toBe('/grammar');
  });
});

describe('L1-02 server attribution minimisation', () => {
  it('stores origin and path only and rejects malformed optional evidence without losing the lead', async () => {
    const id = db.collection('leads').doc().id;
    const ref = await seedWebsiteEnquiry(id, 'Reading');
    await enrichPublicLeadAttribution.run({ data: { leadId: id, attribution: {
      landingPage: '/reading-classes-for-kids', conversionPage: '/book-demo',
      referrer: 'https://www.google.co.in/search?q=PRIVATE',
      referrerDomain: 'unrelated.example', submittedFromUrl: 'https://tinystepslearning.com/book-demo?private=PRIVATE',
      firstSeenAt: '2099-01-01T00:00:00.000Z', utm_term: 'private@example.org', gclid: 'bad id',
    } } } as never);
    const saved = (await ref.get()).data();
    expect(saved?.attribution).toMatchObject({
      referrer: 'https://www.google.co.in', referrerDomain: 'google.co.in', submittedFromUrl: '/book-demo',
      firstSeenAt: null, utm_term: null, gclid: null,
    });
    expect(saved?.acquisitionChannel).toBe('google_organic');
    expect(JSON.stringify(saved?.attribution)).not.toContain('PRIVATE');
  });
});

describe('L1-05 explicit chronological receipt ownership', () => {
  it('keeps the merge-selected latest receipt when another equal-time enrichment arrives later', async () => {
    const pair = await createMergePair(false);
    await pair.merge();
    const first = await pair.append(-500, 'Speaking');
    const second = await pair.append(-500, 'Grammar');
    await enrich(second.id, '/grammar');
    await enrich(first.id, '/speaking');
    const saved = (await pair.canonical.get()).data();
    expect(saved).toMatchObject({
      lastInquirySourceLeadId: second.id, lastInquiryLandingPage: '/grammar',
      landingPage: '/reading-classes-for-kids',
    });
    expect((await first.inquiry.get()).data()).toMatchObject({ landingPage: '/speaking' });
  });
});

it('CR-02 expired observations are unknown even if a stale campaign is supplied', async () => {
  const id = db.collection('leads').doc().id;
  const ref = await seedWebsiteEnquiry(id, 'Reading');
  await enrichPublicLeadAttribution.run({data:{leadId:id, attribution:{
    landingPage:'/book-demo', conversionPage:'/book-demo', sourceEvidence:'expired', gclid:'stale',
    referrer:'https://google.com', utm_source:'google',
  }}} as never);
  expect((await ref.get()).data()).toMatchObject({
    acquisitionChannel:'unknown', acquisitionSource:'unknown',
    attribution:{sourceEvidence:'expired',gclid:null,referrer:null,utm_source:null},
  });
});

it('L3-04 removes passive evidence for non-public or child-play landing routes', async () => {
  for (const path of ['/admin', '/free-letter-tracing-game-for-kids']) {
    const id = db.collection('leads').doc().id;
    const ref = await seedWebsiteEnquiry(id, 'Reading');
    await enrich(id, path);
    expect((await ref.get()).data()).toMatchObject({
      landingPage:null, conversionPage:'/book-demo', acquisitionChannel:'unknown',
      attribution:{sourceEvidence:'path_unavailable',referrer:null,utm_source:null},
    });
  }
});
it('L3-06 does not renew original receipt eligibility merely because it was recently merged', async () => {
  const pair = await createMergePair(false);
  const receipt = await pair.merge();
  await receipt.update({originalCreatedAt:admin.firestore.Timestamp.fromMillis(Date.now() - 21*60000)});
  await expect(enrich(pair.duplicateId, '/grammar')).rejects.toMatchObject({code:'failed-precondition'});
  expect((await receipt.get()).data()?.attributionEnrichedAt).toBeFalsy();
});

it('L3-04 missing or invalid conversion and submitted path persist null, never undefined', async () => {
  const id = db.collection('leads').doc().id;
  const ref = await seedWebsiteEnquiry(id, 'Reading');
  await enrichPublicLeadAttribution.run({data:{leadId:id, attribution:{landingPage:'/phonics',conversionPage:'/admin'}}} as never);
  expect((await ref.get()).data()).toMatchObject({
    conversionPage:null, acquisitionChannel:'unknown', attribution:{submittedFromUrl:null,conversionPage:null},
  });
});

it('L3-01 recovers a committed anonymous create using the existing callable and real rules, without a duplicate write', async () => {
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  const env = await initializeTestEnvironment({
    projectId: project,
    firestore:{host,port:Number(port),rules:readFileSync(new URL('../../firestore.rules',import.meta.url),'utf8')},
  });
  try {
    const client = env.unauthenticatedContext().firestore();
    const ref = doc(collection(client,'leads'));
    leadIds.add(ref.id);
    const payload = buildPublicLeadPayload({
      parentName:'Synthetic Parent',childName:'Synthetic Child',whatsapp:'0000000000',
      childAge:'7',mainConcern:'Blending sounds to read words',classFormatPreference:'one_to_one',
      contactPreference:'phone',urgency:'',
    },{source:'public_assessment_form',attribution:{sourcePath:'/book-demo'}});
    const data = {...payload,createdAt:serverTimestamp(),requestedAt:serverTimestamp(),updatedAt:serverTimestamp()};
    await assertSucceeds(setDoc(ref,data));
    // Simulate a lost response AFTER the actual commit, not a failed create.
    await assertFails(setDoc(ref,data));
    await assertFails(getDoc(ref));
    const first = await enrich(ref.id,'/phonics');
    const replay = await enrich(ref.id,'/grammar');
    expect(first).toMatchObject({ok:true,alreadyEnriched:false});
    expect(replay).toMatchObject({ok:true,alreadyEnriched:true});
    const saved = db.collection('leads').doc(ref.id);
    expect((await saved.get()).data()?.landingPage).toBe('/phonics');
    expect((await saved.collection('inquiries').get()).size).toBe(1);
  } finally { await env.cleanup(); }
});
