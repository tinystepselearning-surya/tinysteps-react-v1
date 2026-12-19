import {submitSchoolEnquiry,enquiryInboxOrderKey,listSchoolEnquiries,updateSchoolEnquiry,eraseSchoolEnquiry,type EnquiryAuthority,type EnquiryTransaction} from './enquiryFoundation';
import type * as admin from 'firebase-admin';
import { FieldValue, FieldPath } from 'firebase-admin/firestore';
import { buildAuthIdentityId, buildRoleAssignmentId, buildOrganisationMembershipId, buildGuardianRelationshipId } from '../identity/idStrategy';
import { createOwnedCentre, resolvePublicOwnedCentre, getOwnedCentre, setCentreHead, listOwnedCentres, requireAdmin, setSchoolTeacher, setClassroomTeacher, listSchoolTeachers, listTeacherCentres, requireSchoolTeacher, hasCurrentClassroomAssignment, requireClassroomTeacher, type StaffKeys, type CentreDirectoryMode, type CentreDirectoryTransaction } from './centreFoundation';

import { createSchoolYear, closeSchoolYear, createSchoolSection, registerExistingLearner, getRegisteredLearner, approveSchoolAdmission, completeSchoolAdmission, revokeSchoolAdmission, changeSchoolRegistration, listSchoolYears, listSchoolRoster, reviewSchoolFamily, submitSchoolIntake, cancelSchoolIntake, approveSchoolIntake, listSchoolIntakes, readSchoolStudentProfile, updateSchoolStudentDetails, updateSchoolStudentHealth, nominateSchoolGuardian, editSchoolYear, editSchoolSection, importSchoolIntakes, listTeacherYears, listTeacherClassrooms, readTeacherRoster, readDailyAttendance, saveDailyAttendance, readSchoolAttendanceDay, readStudentAttendanceMonth, readAttendanceHistory, correctHistoricalAttendance, createSchoolFeePlan, listSchoolFeePlans, readSchoolFeeAssessment, assignSchoolFeePlan, readSchoolFeeLedger, postSchoolFeeEntry, reverseSchoolFeePayment, readSchoolPaymentReceipt, readSchoolFeeReport, readSchoolFeeSummary, prepareSchoolFeeOpening, recordSchoolFeeRefund, setSchoolParentAccess, readSchoolParentChild, readSchoolParentAttendance, readSchoolParentFees, readSchoolParentReceipt, listSchoolParentChildren, listSchoolParentApprovals, type SchoolParentAuthority, type TeacherAuthority, type TeacherRosterTransaction, type AcademicEditTransaction, type SchoolProfileTransaction, type SisIntakeTransaction, type SisFamilyTransaction, type SisReadTransaction } from './sisFoundation';

const keys: StaffKeys = {
  auth: uid => buildAuthIdentityId('firebase', uid),
  role: (personId, role, organisationId) => buildRoleAssignmentId({personId, role, scopeType: organisationId ? 'organisation' : 'global', scopeId: organisationId ?? null}),
  membership: (personId, organisationId) => buildOrganisationMembershipId({personId, organisationId, role: 'schoolAdmin'}),
  teacherRole:(personId,organisationId)=>buildRoleAssignmentId({personId,role:'teacher',scopeType:'organisation',scopeId:organisationId}),
  teacherMembership:(personId,organisationId)=>buildOrganisationMembershipId({personId,organisationId,role:'teacher'}),
};
function transaction<T>(db: admin.firestore.Firestore, command: (tx: CentreDirectoryTransaction & SisReadTransaction & SisFamilyTransaction & SisIntakeTransaction & SchoolProfileTransaction & AcademicEditTransaction & TeacherRosterTransaction & EnquiryTransaction) => Promise<T>): Promise<T> {
  return db.runTransaction(async native => command({
    get: async path => {
      const snap = await native.get(db.doc(path));
      return snap.exists ? snap.data() ?? null : null;
    },
    findUsersByEmail: async (email, limit) => {
      const snap = await native.get(db.collection('users').where('email','==',email).limit(limit));
      return snap.docs.map(doc => ({id:doc.id,data:doc.data()}));
    },
    listLearnerGuardianLinks: async (learnerId, limit) => {
      const snap=await native.get(db.collection('guardianRelationships').where('learnerPersonId','==',learnerId).limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    listGuardianLinks: async (personId, limit) => {
      const snap = await native.get(db.collection('guardianRelationships').where('guardianPersonId','==',personId).limit(limit));
      return snap.docs.map(doc => ({id:doc.id,data:doc.data()}));
    },
    listSectionRegistrations:async(path,sectionId,afterId,limit)=>{
      const ordered=db.collection(path).where('sectionId','==',sectionId).orderBy(FieldPath.documentId());
      const query=afterId===null?ordered:ordered.startAfter(afterId);
      const snap=await native.get(query.limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    listOrderedChildren: async (path, afterId, limit) => {
      const ordered=db.collection(path).orderBy(FieldPath.documentId());
      const query=afterId===null?ordered:ordered.startAfter(afterId);
      const snap=await native.get(query.limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    listYearApprovals: async (organisationId,yearId,limit)=>{
      const snap=await native.get(db.collection('ownedSchoolCentres/'+organisationId+'/admissionApprovals').where('yearId','==',yearId).limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    listChildren: async (path, limit) => {
      const snap = await native.get(db.collection(path).limit(limit));
      return snap.docs.map(doc => ({id: doc.id, data: doc.data()}));
    },
    listCentreIds: async limit => {
      const snap = await native.get(db.collection('ownedSchoolCentres').limit(limit));
      return snap.docs.map(doc => doc.id);
    },
    listPersonMemberships: async (personId, limit) => {
      const snap = await native.get(db.collection('organisationMemberships').where('personId', '==', personId).limit(limit));
      return snap.docs.map(doc => ({id: doc.id, data: doc.data()}));
    },
    listEnquiries:async(path,afterId,limit)=>{
      const ordered=db.collection(path).orderBy('inboxOrderKey','asc');
      const snap=await native.get((afterId===null?ordered:ordered.startAfter(enquiryInboxOrderKey(afterId))).limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    listNewEnquiries:async(path,limit)=>{
      const snap=await native.get(db.collection(path).where('status','==','new').limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    listCentreMemberships:async(organisationId,limit)=>{
      const snap=await native.get(db.collection('organisationMemberships').where('organisationId','==',organisationId).limit(limit));
      return snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
    },
    delete:path=>{native.delete(db.doc(path));},
    create: (path, data) => { native.create(db.doc(path), data); },
    update: (path, data) => { native.update(db.doc(path), data); },
    timestamp: () => FieldValue.serverTimestamp(),
  }));
}
const enquiryAuthority:EnquiryAuthority={keys,authorize:getOwnedCentre,resolveCentre:resolvePublicOwnedCentre,requireAdmin};
export function ownedSchoolEnquiryService(db:admin.firestore.Firestore){
 return {
  submit:(input:Parameters<typeof submitSchoolEnquiry>[2],secret:string,ip:string)=>transaction(db,tx=>submitSchoolEnquiry(tx,enquiryAuthority,input,secret,ip,Date.now())),
  list:(uid:string,input:Parameters<typeof listSchoolEnquiries>[3])=>transaction(db,tx=>listSchoolEnquiries(tx,enquiryAuthority,uid,input,Date.now())),
  update:(uid:string,input:Parameters<typeof updateSchoolEnquiry>[3])=>transaction(db,tx=>updateSchoolEnquiry(tx,enquiryAuthority,uid,input,Date.now())),
  erase:(uid:string,input:Parameters<typeof eraseSchoolEnquiry>[3])=>transaction(db,tx=>eraseSchoolEnquiry(tx,enquiryAuthority,uid,input)),
 };
}
const teacherAuthority:TeacherAuthority={...keys,requireSchoolTeacher,hasCurrentClassroomAssignment,requireClassroomTeacher,authorize:getOwnedCentre};
export function ownedSchoolAttendanceService(db:admin.firestore.Firestore){
 return {
  read:(uid:string,input:Parameters<typeof readDailyAttendance>[3])=>transaction(db,tx=>readDailyAttendance(tx,teacherAuthority,uid,input,schoolLocalDate())),
  save:(uid:string,input:Parameters<typeof saveDailyAttendance>[3])=>transaction(db,tx=>saveDailyAttendance(tx,teacherAuthority,uid,input,schoolLocalDate())),
  day:(uid:string,input:Parameters<typeof readSchoolAttendanceDay>[3])=>transaction(db,tx=>readSchoolAttendanceDay(tx,teacherAuthority,uid,input,schoolLocalDate())),
  month:(uid:string,input:Parameters<typeof readStudentAttendanceMonth>[3])=>transaction(db,tx=>readStudentAttendanceMonth(tx,teacherAuthority,uid,input,schoolLocalDate())),
  history:(uid:string,input:Parameters<typeof readAttendanceHistory>[3])=>transaction(db,tx=>readAttendanceHistory(tx,teacherAuthority,uid,input,schoolLocalDate())),
  correct:(uid:string,input:Parameters<typeof correctHistoricalAttendance>[3])=>transaction(db,tx=>correctHistoricalAttendance(tx,teacherAuthority,uid,input,schoolLocalDate())),
 };
}
export function ownedSchoolTeacherService(db:admin.firestore.Firestore){
 return {
  centres:(uid:string)=>transaction(db,tx=>listTeacherCentres(tx,keys,uid)),
  years:(uid:string,o:string)=>transaction(db,tx=>listTeacherYears(tx,teacherAuthority,uid,o)),
  classrooms:(uid:string,input:Parameters<typeof listTeacherClassrooms>[3])=>transaction(db,tx=>listTeacherClassrooms(tx,teacherAuthority,uid,input)),
  roster:(uid:string,input:Parameters<typeof readTeacherRoster>[3])=>transaction(db,tx=>readTeacherRoster(tx,teacherAuthority,uid,input)),
 };
}
export function ownedSchoolStaffService(db:admin.firestore.Firestore){
 return {
  verifyAdmin:(uid:string)=>transaction(db,tx=>requireAdmin(tx,keys,uid)),
  setStaff:(uid:string,input:Parameters<typeof setSchoolTeacher>[3])=>transaction(db,tx=>setSchoolTeacher(tx,keys,uid,input)),
  assign:(uid:string,input:Parameters<typeof setClassroomTeacher>[3])=>transaction(db,tx=>setClassroomTeacher(tx,keys,uid,input)),
  list:(uid:string,input:Parameters<typeof listSchoolTeachers>[3])=>transaction(db,tx=>listSchoolTeachers(tx,keys,uid,input)),
 };
}
/** Server-only service. Callables must supply callerUid exclusively from verified request.auth.uid. */
export function ownedCentreService(db: admin.firestore.Firestore) {
  return {
    verifyAdmin: (callerUid: string) => transaction(db, tx => requireAdmin(tx, keys, callerUid)),
    create: (callerUid: string, input: Parameters<typeof createOwnedCentre>[3]) => transaction(db, tx => createOwnedCentre(tx, keys, callerUid, input)),
    setHead: (callerUid: string, input: Parameters<typeof setCentreHead>[3]) => transaction(db, tx => setCentreHead(tx, keys, callerUid, input)),
    list: (callerUid: string, mode: CentreDirectoryMode) => transaction(db, tx => listOwnedCentres(tx, keys, callerUid, mode)),
    get: (callerUid: string, organisationId: string) => transaction(db, tx => getOwnedCentre(tx, keys, callerUid, organisationId)),
  };
}

const sisAuthority: SchoolParentAuthority = {
  resolveCentre: resolvePublicOwnedCentre,
  parentRoleKey: personId => buildRoleAssignmentId({personId, role:'parent', scopeType:'global', scopeId:null}),
  keys,
  authorize: getOwnedCentre,
  guardianKey: (guardianPersonId, learnerPersonId, relationshipType) => buildGuardianRelationshipId({guardianPersonId, learnerPersonId, relationshipType}),
};
// Owned centre provisioning currently fixes Asia/Kolkata. Derive today's date on the server.
function schoolLocalDate(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function ownedSchoolFeeService(db:admin.firestore.Firestore){
 return {
  create:(uid:string,input:Parameters<typeof createSchoolFeePlan>[3])=>transaction(db,tx=>createSchoolFeePlan(tx,sisAuthority,uid,input)),
  list:(uid:string,input:Parameters<typeof listSchoolFeePlans>[3])=>transaction(db,tx=>listSchoolFeePlans(tx,sisAuthority,uid,input)),
  read:(uid:string,input:Parameters<typeof readSchoolFeeAssessment>[3])=>transaction(db,tx=>readSchoolFeeAssessment(tx,sisAuthority,uid,input)),
  assign:(uid:string,input:Parameters<typeof assignSchoolFeePlan>[3])=>transaction(db,tx=>assignSchoolFeePlan(tx,sisAuthority,uid,input,schoolLocalDate())),
  refund:(uid:string,input:Parameters<typeof recordSchoolFeeRefund>[3])=>transaction(db,tx=>recordSchoolFeeRefund(tx,sisAuthority,uid,input,schoolLocalDate())),
  opening:(uid:string,input:Parameters<typeof prepareSchoolFeeOpening>[3],commit=false,fingerprint?:string)=>transaction(db,tx=>prepareSchoolFeeOpening(tx,sisAuthority,uid,input,schoolLocalDate(),commit,fingerprint)),
  ledger:(uid:string,input:Parameters<typeof readSchoolFeeLedger>[3],allowAllocated=true,allowOpening=false,allowRefund=false)=>transaction(db,tx=>readSchoolFeeLedger(tx,sisAuthority,uid,input,schoolLocalDate(),allowAllocated,allowOpening,allowRefund)),
  report:(uid:string,input:Parameters<typeof readSchoolFeeReport>[3],allowOpening=false,allowRefund=false)=>transaction(db,tx=>readSchoolFeeReport(tx,sisAuthority,uid,input,schoolLocalDate(),allowOpening,allowRefund)),
  summary:(uid:string,input:Parameters<typeof readSchoolFeeSummary>[3],allowOpening=false,allowRefund=false)=>transaction(db,tx=>readSchoolFeeSummary(tx,sisAuthority,uid,input,schoolLocalDate(),allowOpening,allowRefund)),
  post:(uid:string,input:Parameters<typeof postSchoolFeeEntry>[3],allowAllocated=true,allowOpening=false,allowRefund=false)=>transaction(db,tx=>postSchoolFeeEntry(tx,sisAuthority,uid,input,schoolLocalDate(),allowAllocated,allowOpening,allowRefund)),
  reverse:(uid:string,input:Parameters<typeof reverseSchoolFeePayment>[3],allowAllocated=true,allowOpening=false,allowRefund=false)=>transaction(db,tx=>reverseSchoolFeePayment(tx,sisAuthority,uid,input,schoolLocalDate(),allowAllocated,allowOpening,allowRefund)),
  receipt:(uid:string,input:Parameters<typeof readSchoolPaymentReceipt>[3],allowAllocated=true,allowOpening=false,allowRefund=false)=>transaction(db,tx=>readSchoolPaymentReceipt(tx,sisAuthority,uid,input,schoolLocalDate(),allowAllocated,allowOpening,allowRefund)),
 };
}
/** Server-only: caller identity must originate from a current verified Firebase session. */
export function ownedSchoolSisService(db: admin.firestore.Firestore) {
  return {
    readProfile: (uid:string,input:Parameters<typeof readSchoolStudentProfile>[3])=>transaction(db,tx=>readSchoolStudentProfile(tx,sisAuthority,uid,input)),
    updateProfile: (uid:string,input:Parameters<typeof updateSchoolStudentDetails>[3])=>transaction(db,tx=>updateSchoolStudentDetails(tx,sisAuthority,uid,input)),
    updateHealth: (uid:string,input:Parameters<typeof updateSchoolStudentHealth>[3])=>transaction(db,tx=>updateSchoolStudentHealth(tx,sisAuthority,uid,input)),
    nominateGuardian: (uid:string,input:Parameters<typeof nominateSchoolGuardian>[3])=>transaction(db,tx=>nominateSchoolGuardian(tx,sisAuthority,uid,input)),
    importIntakes:(uid:string,input:Parameters<typeof importSchoolIntakes>[3])=>transaction(db,tx=>importSchoolIntakes(tx,sisAuthority,uid,input)),
    submitIntake: (uid:string,input:Parameters<typeof submitSchoolIntake>[3])=>transaction(db,tx=>submitSchoolIntake(tx,sisAuthority,uid,input)),
    cancelIntake: (uid:string,input:Parameters<typeof cancelSchoolIntake>[3])=>transaction(db,tx=>cancelSchoolIntake(tx,sisAuthority,uid,input)),
    approveIntake: (uid:string,input:Parameters<typeof approveSchoolIntake>[3])=>transaction(db,tx=>approveSchoolIntake(tx,sisAuthority,uid,input)),
    listIntakes: (uid:string,input:Parameters<typeof listSchoolIntakes>[3])=>transaction(db,tx=>listSchoolIntakes(tx,sisAuthority,uid,input)),
    reviewFamily: (uid: string, input: Parameters<typeof reviewSchoolFamily>[3]) => transaction(db, tx => reviewSchoolFamily(tx, sisAuthority, uid, input)),
    listYears: (uid: string, organisationId: string) => transaction(db, tx => listSchoolYears(tx, sisAuthority, uid, organisationId)),
    listRoster: (uid: string, input: Parameters<typeof listSchoolRoster>[3]) => transaction(db, tx => listSchoolRoster(tx, sisAuthority, uid, input)),
    editYear:(uid:string,input:Parameters<typeof editSchoolYear>[3])=>transaction(db,tx=>editSchoolYear(tx,sisAuthority,uid,input)),
    editSection:(uid:string,input:Parameters<typeof editSchoolSection>[3])=>transaction(db,tx=>editSchoolSection(tx,sisAuthority,uid,input)),
    createYear: (uid: string, input: Parameters<typeof createSchoolYear>[3]) => transaction(db, tx => createSchoolYear(tx, sisAuthority, uid, input)),
    closeYear: (uid: string, input: Parameters<typeof closeSchoolYear>[3]) => transaction(db, tx => closeSchoolYear(tx, sisAuthority, uid, input)),
    createSection: (uid: string, input: Parameters<typeof createSchoolSection>[3]) => transaction(db, tx => createSchoolSection(tx, sisAuthority, uid, input)),
    registerLearner: (uid: string, input: Parameters<typeof registerExistingLearner>[3]) => transaction(db, tx => registerExistingLearner(tx, sisAuthority, uid, input)),
    approveAdmission: (uid: string, input: Parameters<typeof approveSchoolAdmission>[3]) => transaction(db, tx => approveSchoolAdmission(tx, sisAuthority, uid, input)),
    completeAdmission: (uid: string, input: Parameters<typeof completeSchoolAdmission>[3]) => transaction(db, tx => completeSchoolAdmission(tx, sisAuthority, uid, input)),
    revokeAdmission: (uid: string, input: Parameters<typeof revokeSchoolAdmission>[3]) => transaction(db, tx => revokeSchoolAdmission(tx, sisAuthority, uid, input)),
    changeRegistration: (uid: string, input: Parameters<typeof changeSchoolRegistration>[3]) => transaction(db, tx => changeSchoolRegistration(tx, sisAuthority, uid, input, schoolLocalDate())),
    getLearner: (uid: string, input: Parameters<typeof getRegisteredLearner>[3]) => transaction(db, tx => getRegisteredLearner(tx, sisAuthority, uid, input)),
  };
}

export function ownedSchoolParentService(db:admin.firestore.Firestore){return {
 list:(uid:string)=>transaction(db,tx=>listSchoolParentChildren(tx,sisAuthority,uid,schoolLocalDate())),
 child:(uid:string,input:Parameters<typeof readSchoolParentChild>[3])=>transaction(db,tx=>readSchoolParentChild(tx,sisAuthority,uid,input,schoolLocalDate())),
 attendance:(uid:string,input:Parameters<typeof readSchoolParentAttendance>[3])=>transaction(db,tx=>readSchoolParentAttendance(tx,sisAuthority,uid,input,schoolLocalDate())),
 fees:(uid:string,input:Parameters<typeof readSchoolParentFees>[3])=>transaction(db,tx=>readSchoolParentFees(tx,sisAuthority,uid,input,schoolLocalDate())),
 receipt:(uid:string,input:Parameters<typeof readSchoolParentReceipt>[3])=>transaction(db,tx=>readSchoolParentReceipt(tx,sisAuthority,uid,input,schoolLocalDate())),
 approvals:(uid:string,input:Parameters<typeof listSchoolParentApprovals>[3])=>transaction(db,tx=>listSchoolParentApprovals(tx,sisAuthority,uid,input)),
 set:(uid:string,input:Parameters<typeof setSchoolParentAccess>[3])=>transaction(db,tx=>setSchoolParentAccess(tx,sisAuthority,uid,input,schoolLocalDate())),
};}

