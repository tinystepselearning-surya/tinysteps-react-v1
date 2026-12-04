import type { SchoolLifecycleInput } from './sisFoundation';

export type SisAdmissionRequest =
  | {action: 'approve'; organisationId: string; yearId: string; sectionId: string; learnerPersonId: string; guardianPersonId: string; relationshipType: 'parent' | 'guardian'; admissionDate: string; approvalId: string; admissionNumber: string}
  | {action: 'complete' | 'revoke'; organisationId: string; approvalId: string}
  | SchoolLifecycleInput;

function validCode(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);
}
function validPersonId(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= 128 && v === v.trim() && !v.includes('/') && v !== '.' && v !== '..' && !/[\u0000-\u001f\u007f]/.test(v);
}
function validDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(v + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === v;
}
function validReason(v: unknown): v is string {
  return typeof v === 'string' && v.length <= 120 && v.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(v);
}
/** Exact request shapes; no caller, role, permission or guardian evidence override. */
export function parseSisAdmissionRequest(value: unknown): SisAdmissionRequest | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const d = value as Record<string, unknown>;
  const {organisationId, action} = d;
  if (typeof organisationId !== 'string' || !/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)) return null;
  const exact = (keys: string[]) => Object.keys(d).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(d,key));
  if ((action === 'complete' || action === 'revoke') && exact(['action','organisationId','approvalId']) && validCode(d.approvalId)) return {action, organisationId, approvalId: d.approvalId};
  if (action === 'approve' && exact(['action','organisationId','yearId','sectionId','learnerPersonId','guardianPersonId','relationshipType','admissionDate','approvalId','admissionNumber']) &&
      validCode(d.yearId) && validCode(d.sectionId) && validPersonId(d.learnerPersonId) && validPersonId(d.guardianPersonId) && d.learnerPersonId !== d.guardianPersonId &&
      (d.relationshipType === 'parent' || d.relationshipType === 'guardian') && validDate(d.admissionDate) && validCode(d.approvalId) && validCode(d.admissionNumber)) {
    return {action, organisationId, yearId: d.yearId, sectionId: d.sectionId, learnerPersonId: d.learnerPersonId, guardianPersonId: d.guardianPersonId, relationshipType: d.relationshipType, admissionDate: d.admissionDate, approvalId: d.approvalId, admissionNumber: d.admissionNumber};
  }
  const fields = ['action','organisationId','yearId','learnerPersonId','expectedRevision','effectiveDate','reason'];
  if ((action === 'transfer' || action === 'withdraw') && exact(action === 'transfer' ? [...fields,'targetSectionId'] : fields) &&
      validCode(d.yearId) && validPersonId(d.learnerPersonId) && typeof d.expectedRevision === 'number' && Number.isSafeInteger(d.expectedRevision) && d.expectedRevision >= 0 && d.expectedRevision < Number.MAX_SAFE_INTEGER &&
      validDate(d.effectiveDate) && validReason(d.reason)) {
    const common = {organisationId, yearId: d.yearId, learnerPersonId: d.learnerPersonId, expectedRevision: d.expectedRevision, effectiveDate: d.effectiveDate, reason: d.reason.trim()};
    if (action === 'withdraw') return {...common, action};
    if (validCode(d.targetSectionId)) return {...common, action, targetSectionId: d.targetSectionId};
  }
  return null;
}
