/** Incomplete school records. These never create Auth identities or school enrolments. */
import type {CentreTransaction} from './centreFoundation';

export class FamilyIntakeError extends Error {
  readonly code:'invalid-argument'|'permission-denied'|'failed-precondition';
  constructor(code:FamilyIntakeError['code']) {super(code);this.code=code;}
}
export type ParentRole='father'|'mother';
export interface IntakeContact {name:string|null;email:string|null;phones:string[]}
export interface FamilyProfile {
  studentName:string;ageYears:number|null;dateOfBirth:string|null;
  father:IntakeContact;mother:IntakeContact;unassignedPhones:string[];
  primaryContactRole:ParentRole|null;primaryPhone:string|null;
}
export function intakeId(value:unknown):string {
  if(typeof value!=='string'||!value.match(/^[A-Z0-9][A-Z0-9-]{0,63}$/))throw new FamilyIntakeError('invalid-argument');
  return value;
}
function object(value:unknown,keys:string[]):Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new FamilyIntakeError('invalid-argument');
  const data=value as Record<string,unknown>;
  if(Object.keys(data).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(data,k)))throw new FamilyIntakeError('invalid-argument');
  return data;
}
function text(value:unknown,max:number,nullable=true):string|null {
  if(value===null&&nullable)return null;
  if(typeof value!=='string'||!value.trim()||value!==value.trim()||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw new FamilyIntakeError('invalid-argument');
  return value;
}
function phones(value:unknown):string[] {
  if(!Array.isArray(value)||value.length>3||value.some(p=>typeof p!=='string'||!/^\+[1-9][0-9]{7,14}$/.test(p))||new Set(value).size!==value.length)throw new FamilyIntakeError('invalid-argument');
  return value;
}
function contact(value:unknown):IntakeContact {
  const d=object(value,['name','email','phones']),email=text(d.email,254);
  if(email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email!==email.toLowerCase()))throw new FamilyIntakeError('invalid-argument');
  return {name:text(d.name,100),email,phones:phones(d.phones)};
}
export function parseFamilyProfile(value:unknown):FamilyProfile {
  const d=object(value,['studentName','ageYears','dateOfBirth','father','mother','unassignedPhones','primaryContactRole','primaryPhone']);
  const studentName=text(d.studentName,100,false) as string;
  if(d.ageYears!==null&&(typeof d.ageYears!=='number'||!Number.isInteger(d.ageYears)||d.ageYears<0||d.ageYears>25))throw new FamilyIntakeError('invalid-argument');
  const dateOfBirth=text(d.dateOfBirth,10);
  if(dateOfBirth&&(!/^20\d{2}-\d{2}-\d{2}$/.test(dateOfBirth)||!Number.isFinite(Date.parse(dateOfBirth))||new Date(dateOfBirth).toISOString().slice(0,10)!==dateOfBirth))throw new FamilyIntakeError('invalid-argument');
  const father=contact(d.father),mother=contact(d.mother),unassignedPhones=phones(d.unassignedPhones);
  if(d.primaryContactRole!==null&&d.primaryContactRole!=='father'&&d.primaryContactRole!=='mother')throw new FamilyIntakeError('invalid-argument');
  const primaryContactRole=d.primaryContactRole as ParentRole|null,primaryPhone=text(d.primaryPhone,16);
  if(primaryContactRole===null?primaryPhone!==null:!({father,mother}[primaryContactRole].name))throw new FamilyIntakeError('invalid-argument');
  if(primaryPhone&&(!primaryContactRole||!{father,mother}[primaryContactRole].phones.includes(primaryPhone)))throw new FamilyIntakeError('invalid-argument');
  return {studentName,ageYears:d.ageYears as number|null,dateOfBirth,father,mother,unassignedPhones,primaryContactRole,primaryPhone};
}
export interface FamilyIntakeRecord {
  schemaVersion:1;organisationId:string;intakeId:string;classLabel:string;sourceNotes:string;
  sourceFingerprint:string;revision:number;profile:FamilyProfile;
  linkedParents:{father:ParentLink|null;mother:ParentLink|null};
  canonicalAdmission?:CanonicalAdmissionLink;
}
export interface ParentLink {personId:string;uid:string}
export function familyRecord(value:unknown,organisationId:string,id:string):FamilyIntakeRecord {
  const d=value as FamilyIntakeRecord|null;
  if(!d||d.schemaVersion!==1||d.organisationId!==organisationId||d.intakeId!==id||!Number.isSafeInteger(d.revision)||d.revision<0||d.revision>=Number.MAX_SAFE_INTEGER||typeof d.classLabel!=='string'||typeof d.sourceNotes!=='string'||!d.linkedParents)throw new FamilyIntakeError('failed-precondition');
  for(const role of ['father','mother'] as const){const v=d.linkedParents[role];if(v!==null&&(!v||typeof v.personId!=='string'||typeof v.uid!=='string'||/[\/]/.test(v.personId+v.uid)))throw new FamilyIntakeError('failed-precondition');}
  return {...d,profile:parseFamilyProfile(d.profile)};
}
export function familyPath(organisationId:string,id:string):string {
  if(!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId))throw new FamilyIntakeError('invalid-argument');
  return `ownedSchoolCentres/${organisationId}/familyIntakes/${intakeId(id)}`;
}
export async function saveFamilyProfile(tx:CentreTransaction,actor:string,organisationId:string,id:string,revision:number,profile:FamilyProfile) {
  const path=familyPath(organisationId,id),old=familyRecord(await tx.get(path),organisationId,id);
  if(old.revision!==revision)throw new FamilyIntakeError('failed-precondition');
  const clean=parseFamilyProfile(profile);
  tx.update(path,{profile:clean,revision:old.revision+1,updatedBy:actor,updatedAt:tx.timestamp()});
  return {...old,profile:clean,revision:old.revision+1};
}
export function missingFamilyFields(p:FamilyProfile):string[] {
  const missing:string[]=[];
  if(p.ageYears===null&&p.dateOfBirth===null)missing.push('Age or date of birth');
  if(!p.primaryContactRole)missing.push('Primary contact person');
  else if(!p[p.primaryContactRole].email)missing.push('Primary contact email');
  if(!p.primaryPhone)missing.push('Primary phone');
  return missing;
}

export interface CanonicalAdmissionLink {
  learnerPersonId:string;guardianPersonId:string;yearId:string;approvalId:string;admissionNumber:string;
}
function canonicalId(value:unknown):string {
  if(typeof value!=='string'||!value||value.length>128||value!==value.trim()||value==='.'||value==='..'||/[\/\u0000-\u001f\u007f]/.test(value))throw new FamilyIntakeError('failed-precondition');
  return value;
}
function admissionCode(value:unknown,max=32):string {
  if(typeof value!=='string'||value.length>max||!/^[A-Z0-9][A-Z0-9-]*$/.test(value))throw new FamilyIntakeError('failed-precondition');
  return value;
}
function matches(data:Record<string,unknown>|null,expected:Record<string,unknown>):boolean {
  return !!data&&Object.entries(expected).every(([key,value])=>data[key]===value);
}
function requireState(ok:unknown):asserts ok {
  if(!ok)throw new FamilyIntakeError('failed-precondition');
}
/** Called only after live central-admin and centre authorization. Finalizes the
 * provenance of an existing canonical admission, never creates identity or enrolment.
 * The intake and unique per-centre learner claim are committed together. */
export async function linkFamilyAdmission(
  tx:CentreTransaction,actor:string,organisationId:string,id:string,revision:number,approvalId:string,
  guardianKey:(guardianPersonId:string,learnerPersonId:string)=>string,
  verifyParent:(tx:CentreTransaction,uid:string)=>Promise<string>
):Promise<CanonicalAdmissionLink> {
  const path=familyPath(organisationId,id),root='ownedSchoolCentres/'+organisationId;
  const record=familyRecord(await tx.get(path),organisationId,id);
  requireState(record.revision===revision);
  admissionCode(approvalId);
  const approval=await tx.get(root+'/admissionApprovals/'+approvalId);
  requireState(matches(approval,{schemaVersion:1,organisationId,approvalId,status:'consumed',relationshipType:'parent'}));
  const learnerPersonId=canonicalId(approval!.learnerPersonId),guardianPersonId=canonicalId(approval!.guardianPersonId);
  const yearId=admissionCode(approval!.yearId),admissionNumber=admissionCode(approval!.admissionNumber,64);
  requireState(learnerPersonId!==guardianPersonId);
  const link={learnerPersonId,guardianPersonId,yearId,approvalId,admissionNumber};
  const claimPath=root+'/familyIntakeLearnerClaims/'+learnerPersonId;
  const claim=await tx.get(claimPath);
  // Never relink a source or claim a learner already mapped from another draft.
  if(record.canonicalAdmission!==undefined){
    requireState(matches(record.canonicalAdmission as unknown as Record<string,unknown>,link as unknown as Record<string,unknown>)&&matches(claim,{schemaVersion:1,organisationId,intakeId:id,...link}));
    return link;
  }
  requireState(claim===null);
  const role=record.profile.primaryContactRole;
  requireState(role&&record.linkedParents[role]?.personId===guardianPersonId);
  const guardian=record.linkedParents[role]!;
  requireState(record.profile[role].email&&record.profile.primaryPhone);
  requireState(await verifyParent(tx,guardian.uid)===guardianPersonId);
  const grant=await tx.get('people/'+guardianPersonId+'/schoolFamilyIntakeAccess/'+organisationId+'--'+id);
  requireState(matches(grant,{schemaVersion:1,personId:guardianPersonId,uid:guardian.uid,organisationId,intakeId:id,status:'active'}));
  const relationshipId=canonicalId(guardianKey(guardianPersonId,learnerPersonId));
  const expectedNumber={schemaVersion:1,organisationId,learnerPersonId,admissionNumber};
  requireState(matches(await tx.get('people/'+guardianPersonId),{schemaVersion:1,personId:guardianPersonId,kind:'adult',status:'active'}));
  const learner=await tx.get('people/'+learnerPersonId);
  requireState(matches(learner,{schemaVersion:1,personId:learnerPersonId,kind:'learner',status:'active'}));
  // Reconcile name differences in the draft before linking; never guess among siblings.
  requireState(typeof learner!.displayName==='string'&&learner!.displayName.trim().toLowerCase()===record.profile.studentName.toLowerCase());
  requireState(matches(await tx.get('learnerProfiles/'+learnerPersonId),{schemaVersion:1,personId:learnerPersonId,learnerProfileId:learnerPersonId,status:'active'}));
  requireState(matches(await tx.get('guardianRelationships/'+relationshipId),{schemaVersion:1,guardianRelationshipId:relationshipId,guardianPersonId,learnerPersonId,relationshipType:'parent',status:'active'}));
  requireState(matches(await tx.get(root+'/academicYears/'+yearId+'/yearRegistrations/'+learnerPersonId),{schemaVersion:1,organisationId,yearId,learnerPersonId,admissionNumber,admissionApprovalId:approvalId,status:'registered'}));
  requireState(matches(await tx.get(root+'/learnerAdmissionNumbers/'+learnerPersonId),expectedNumber));
  requireState(matches(await tx.get(root+'/admissionNumbers/'+admissionNumber),expectedNumber));
  const now=tx.timestamp();
  tx.create(claimPath,{schemaVersion:1,organisationId,intakeId:id,...link,createdBy:actor,createdAt:now});
  tx.update(path,{canonicalAdmission:link,revision:revision+1,updatedBy:actor,updatedAt:now});
  return link;
}
