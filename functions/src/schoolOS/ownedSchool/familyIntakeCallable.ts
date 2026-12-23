import * as admin from 'firebase-admin';
import {FieldPath,FieldValue} from 'firebase-admin/firestore';
import {HttpsError,onCall} from 'firebase-functions/v2/https';
import {CentreError,getOwnedCentre,resolvePublicOwnedCentre,requireAdmin,type CentreTransaction,type IdentityKeys} from './centreFoundation';
import {buildAuthIdentityId,buildRoleAssignmentId,buildOrganisationMembershipId,buildGuardianRelationshipId} from '../identity/idStrategy';
import {isCurrentDirectorySession} from './directoryRequest';
import {FamilyIntakeError,familyPath,familyRecord,intakeId,parseFamilyProfile,saveFamilyProfile,linkFamilyAdmission,type ParentRole} from './familyIntake';

if(!admin.apps.length)admin.initializeApp();
const keys:IdentityKeys={
  auth:uid=>buildAuthIdentityId('firebase',uid),
  role:(personId,role,organisationId)=>buildRoleAssignmentId({personId,role,scopeType:organisationId?'organisation':'global',scopeId:organisationId??null}),
  membership:(personId,organisationId)=>buildOrganisationMembershipId({personId,organisationId,role:'schoolAdmin'}),
};
function deny():never {throw new FamilyIntakeError('permission-denied');}
function check(ok:unknown):asserts ok {if(!ok)throw new FamilyIntakeError('failed-precondition');}
function fields(value:unknown,allowed:string[]):Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==allowed.length||allowed.some(k=>!Object.prototype.hasOwnProperty.call(value,k)))throw new FamilyIntakeError('invalid-argument');
  return value as Record<string,unknown>;
}
function string(value:unknown):string {if(typeof value!=='string'||!value||value.length>128||/[\/\u0000-\u001f]/.test(value))throw new FamilyIntakeError('invalid-argument');return value;}
function parentGrantPath(personId:string,o:string,id:string){return `people/${string(personId)}/schoolFamilyIntakeAccess/${o}--${id}`;}
async function parentPerson(tx:CentreTransaction,uid:string){
  const authId=keys.auth(uid),a=await tx.get('authIdentities/'+authId);
  if(!a||a.schemaVersion!==1||a.authIdentityId!==authId||a.provider!=='firebase'||a.providerSubject!==uid||a.status!=='active')return deny();
  const personId=string(a.personId),p=await tx.get('people/'+personId);
  const roleId=buildRoleAssignmentId({personId,role:'parent',scopeType:'global',scopeId:null});
  const role=await tx.get('roleAssignments/'+roleId);
  if(!p||p.schemaVersion!==1||p.personId!==personId||p.kind!=='adult'||p.status!=='active'||!role||role.schemaVersion!==1||role.roleAssignmentId!==roleId||role.personId!==personId||role.role!=='parent'||role.scopeType!=='global'||role.scopeId!==null||role.status!=='active')return deny();
  return personId;
}

export function familyIntakeService(db:admin.firestore.Firestore,lookupAccount:(uid:string)=>Promise<{uid:string;email?:string;disabled:boolean}>=uid=>admin.auth().getUser(uid)){
  return async function execute(uid:string,input:unknown){
    const raw=input as Record<string,unknown>|null;
    const action=raw?.action;
    const allowed=action==='list'?['action','organisationId','afterId']:action==='myList'?['action','afterId']:action==='save'||action==='mySave'?['action','organisationId','intakeId','revision','profile']:action==='grant'?['action','organisationId','intakeId','revision','role','targetUid']:action==='linkAdmission'?['action','organisationId','intakeId','revision','approvalId']:null;
    if(!allowed)throw new FamilyIntakeError('invalid-argument');
    const d=fields(raw,allowed);
    // Auth identity must still be live when staff explicitly authorizes a household login.
    const target=action==='grant'&&d.targetUid!==null?await lookupAccount(string(d.targetUid)):null;
    if(target?.disabled)throw new FamilyIntakeError('failed-precondition');
    return await db.runTransaction(async native=>{
      const tx:CentreTransaction={get:async path=>{const s=await native.get(db.doc(path));return s.exists?s.data()??null:null;},create:(path,data)=>{native.create(db.doc(path),data);},update:(path,data)=>{native.update(db.doc(path),data as admin.firestore.UpdateData<admin.firestore.DocumentData>);},timestamp:()=>FieldValue.serverTimestamp()};
      if(action==='myList'){
        const personId=await parentPerson(tx,uid),after=d.afterId===null?null:string(d.afterId);
        const base=db.collection(`people/${personId}/schoolFamilyIntakeAccess`).orderBy(FieldPath.documentId());
        const result=await native.get((after?base.startAfter(after):base).limit(51));
        const records=[];
        for(const grant of result.docs.slice(0,50)){
          const g=grant.data();
          if(g.status!=='active')continue;
          check(g.schemaVersion===1&&g.personId===personId&&g.uid===uid);
          const o=string(g.organisationId),id=intakeId(g.intakeId),path=familyPath(o,id);
          check(grant.id===o+'--'+id);
          const r=familyRecord(await tx.get(path),o,id);
          await resolvePublicOwnedCentre(tx,o);
          if(!Object.values(r.linkedParents).some(v=>v?.personId===personId&&v.uid===uid))continue;
          records.push({intakeId:id,organisationId:o,classLabel:r.classLabel,revision:r.revision,profile:r.profile});
        }
        return {records,nextCursor:result.docs.length>50?result.docs[49].id:null};
      }
      const o=string(d.organisationId);
      familyPath(o,'VALIDATE');
      if(action==='list'){
        await getOwnedCentre(tx,keys,uid,o);
        const after=d.afterId===null?null:intakeId(d.afterId);
        const base=db.collection(`ownedSchoolCentres/${o}/familyIntakes`).orderBy(FieldPath.documentId());
        const result=await native.get((after?base.startAfter(after):base).limit(51));
        return {records:result.docs.slice(0,50).map(doc=>familyRecord(doc.data(),o,doc.id)),nextCursor:result.docs.length>50?result.docs[49].id:null};
      }
      const id=intakeId(d.intakeId),path=familyPath(o,id);
      if(!Number.isSafeInteger(d.revision)||(d.revision as number)<0)throw new FamilyIntakeError('invalid-argument');
      if(action==='save'||action==='mySave'){
        let actor:string;
        if(action==='save'){await getOwnedCentre(tx,keys,uid,o);actor=uid;}
        else {
          actor=await parentPerson(tx,uid);
          const r=familyRecord(await tx.get(path),o,id),g=await tx.get(parentGrantPath(actor,o,id));
          await resolvePublicOwnedCentre(tx,o);
          if(!g||g.schemaVersion!==1||g.status!=='active'||g.personId!==actor||g.uid!==uid||g.organisationId!==o||g.intakeId!==id||!Object.values(r.linkedParents).some(v=>v?.personId===actor&&v.uid===uid))return deny();
        }
        const profile=parseFamilyProfile(d.profile);
        if(profile.dateOfBirth&&profile.dateOfBirth>new Date().toISOString().slice(0,10))throw new FamilyIntakeError('invalid-argument');
        await saveFamilyProfile(tx,actor,o,id,d.revision as number,profile);
        return {saved:true};
      }
      const actor=await requireAdmin(tx,keys,uid);
      await getOwnedCentre(tx,keys,uid,o);
      if(action==='linkAdmission'){
        const link=await linkFamilyAdmission(tx,actor,o,id,d.revision as number,string(d.approvalId),(guardianPersonId,learnerPersonId)=>buildGuardianRelationshipId({guardianPersonId,learnerPersonId,relationshipType:'parent'}),parentPerson);
        return {linked:true,admissionNumber:link.admissionNumber};
      }
      if(d.role!=='father'&&d.role!=='mother')throw new FamilyIntakeError('invalid-argument');
      const role=d.role as ParentRole,r=familyRecord(await tx.get(path),o,id);
      check(r.revision===d.revision);
      const linkedParents={...r.linkedParents},old=linkedParents[role];
      if(d.targetUid===null){
        check(old);
        const grantPath=parentGrantPath(old.personId,o,id),g=await tx.get(grantPath);
        check(g?.uid===old.uid&&g.personId===old.personId);
        linkedParents[role]=null;
        // One account may be explicitly linked to both contact roles.
        if(!Object.values(linkedParents).some(v=>v?.personId===old.personId&&v.uid===old.uid))tx.update(grantPath,{status:'revoked',updatedBy:actor,updatedAt:tx.timestamp()});
      } else {
        check(target&&r.profile[role].name&&r.profile[role].email&&target.email?.toLowerCase()===r.profile[role].email);
        const personId=await parentPerson(tx,target.uid),grantPath=parentGrantPath(personId,o,id),g=await tx.get(grantPath);
        // Reassignment is explicit: revoke the old role first.
        check(!old||(old.personId===personId&&old.uid===target.uid));
        if(g)check(g.schemaVersion===1&&g.personId===personId&&g.uid===target.uid&&g.organisationId===o&&g.intakeId===id);
        const grant={schemaVersion:1,personId,uid:target.uid,organisationId:o,intakeId:id,status:'active',updatedBy:actor,updatedAt:tx.timestamp()};
        if(g)tx.update(grantPath,grant);else tx.create(grantPath,{...grant,createdBy:actor,createdAt:tx.timestamp()});
        linkedParents[role]={personId,uid:target.uid};
      }
      tx.update(path,{linkedParents,revision:r.revision+1,updatedBy:actor,updatedAt:tx.timestamp()});
      return {saved:true};
    });
  };
}

/** No direct client writes. Staff and parent grants are checked with every protected write. */
export const ownedSchoolFamilyIntake=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:30,invoker:'public'},async request=>{
  if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
  try {
    const account=await admin.auth().getUser(request.auth.uid);
    if(!isCurrentDirectorySession(request.auth.token.auth_time,account))return deny();
    return await familyIntakeService(admin.firestore())(request.auth.uid,request.data);
  }catch(error){
    if(error instanceof HttpsError)throw error;
    if(error instanceof FamilyIntakeError||error instanceof CentreError)throw new HttpsError(error.code,error.code==='permission-denied'?'Access unavailable.':'Refresh the record and review the details before retrying.');
    throw new HttpsError('unavailable','Unable to verify the family record. Refresh before retrying.');
  }
});
