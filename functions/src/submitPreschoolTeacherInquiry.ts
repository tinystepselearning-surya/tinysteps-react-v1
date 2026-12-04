import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { createHmac } from 'node:crypto';
import { parsePreschoolTeacherInquiry } from './preschoolTeacherInquiryInput';

if (!admin.apps.length) admin.initializeApp();
const key = defineSecret('TEACHER_INQUIRY_HMAC_KEY');
// Change together with PRESCHOOL_RECRUITMENT.status when this vacancy closes.
const OPEN = true;
export const submitPreschoolTeacherInquiry = onCall({
  region: 'asia-south1', memory: '256MiB', timeoutSeconds: 30, maxInstances: 5,
  invoker: 'public', secrets: [key],
}, async request => {
  if (!OPEN) throw new HttpsError('failed-precondition', 'Applications are closed.');
  const input = parsePreschoolTeacherInquiry(request.data);
  if (!input) throw new HttpsError('invalid-argument', 'Check name and mobile number.');
  try {
    const secret = key.value();
    const ip = request.rawRequest.ip;
    if (secret.length < 32 || !ip || ip.length > 128) throw new Error('Unavailable');
    const hash = (domain: string, value: string) => createHmac('sha256', secret).update(domain + ':' + value).digest('hex');
    const db = admin.firestore();
    const collection = db.collection('teacherInquiries');
    // Bounded private counter shards: no raw IP, no unbounded per-IP documents.
    const shard = hash('ip', ip).slice(0, 3);
    const counter = collection.doc('_preschoolRate').collection('shards').doc(shard);
    const candidate = collection.doc('preschool-2026-12-' + hash('phone', input.phone));
    const window = Math.floor(Date.now() / 600000);
    await db.runTransaction(async tx => {
      const [limit, existing] = await Promise.all([tx.get(counter), tx.get(candidate)]);
      const count = limit.get('window') === window ? Number(limit.get('count') || 0) : 0;
      if (count >= 10) throw new HttpsError('resource-exhausted', 'Please try again later.');
      tx.set(counter, { window, count: count + 1 });
      if (existing.exists) return; // Never overwrite candidate or review state on retry.
      const now = admin.firestore.FieldValue.serverTimestamp();
      tx.create(candidate, {
        candidateName: input.name, phone: input.phone,
        specialization: 'Preschool / Pre-primary Teacher',
        recruitmentType: 'preschool', campusSlug: 'dundigal',
        stage: 'open', source: 'careers_page', sourcePath: input.sourcePath,
        requestedAt: now, createdAt: now, updatedAt: now,
      });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    // Do not log candidate details, IP, credentials or raw database errors.
    throw new HttpsError('unavailable', 'Unable to confirm application.');
  }
});
