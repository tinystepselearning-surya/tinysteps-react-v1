import type { SchoolProfileScope, EmergencyContact, SchoolGuardianChoice, SchoolHealthDetails } from './sisFoundation';
export type SisProfileRequest=SchoolProfileScope&(
 {action:'read'}|
 {action:'update-health';expectedRevision:number;health:SchoolHealthDetails;healthPermissionConfirmed:true}|
 {action:'update';expectedRevision:number;preferredLanguage:string|null;emergencyContact:EmergencyContact|null;contactPermissionConfirmed:true}|
 {action:'nominate';expectedRevision:number;contactGuardian:SchoolGuardianChoice|null;reviewConfirmed:true});
function record(v:unknown):v is Record<string,unknown>{return typeof v==='object'&&v!==null&&!Array.isArray(v);}
function exact(d:Record<string,unknown>,keys:string[]){return Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));}
function person(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
function text(v:unknown,max=120):v is string{return typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);}
function parseSchoolHealthDetails(value:unknown):SchoolHealthDetails|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const d=value as Record<string,unknown>;
 if(Object.keys(d).length!==3||!['bloodGroup','allergyStatus','allergyDetails'].every(k=>Object.prototype.hasOwnProperty.call(d,k)))return null;
 if(d.bloodGroup!==null&&!['A+','A-','B+','B-','AB+','AB-','O+','O-'].includes(d.bloodGroup as string))return null;
 if(!['unknown','none-reported','reported'].includes(d.allergyStatus as string))return null;
 if(d.allergyStatus==='reported'){
  if(typeof d.allergyDetails!=='string'||!d.allergyDetails.trim()||d.allergyDetails.length>500||/[\u0000-\u001f\u007f]/.test(d.allergyDetails))return null;
 }else if(d.allergyDetails!==null)return null;
 return {bloodGroup:d.bloodGroup as SchoolHealthDetails['bloodGroup'],allergyStatus:d.allergyStatus as SchoolHealthDetails['allergyStatus'],allergyDetails:typeof d.allergyDetails==='string'?d.allergyDetails.trim():null};
}
export function parseSisProfileRequest(value:unknown):SisProfileRequest|null{
 if(!record(value))return null;
 const d=value,{organisationId,yearId,learnerPersonId,action,expectedRevision}=d;
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)||typeof yearId!=='string'||! /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(yearId)||!person(learnerPersonId))return null;
 const base=['action','organisationId','yearId','learnerPersonId'],scope={organisationId,yearId,learnerPersonId};
 if(action==='read'&&exact(d,base))return {...scope,action};
 if(typeof expectedRevision!=='number'||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=Number.MAX_SAFE_INTEGER)return null;
 if(action==='update'&&exact(d,[...base,'expectedRevision','preferredLanguage','emergencyContact','contactPermissionConfirmed'])&&d.contactPermissionConfirmed===true&&(d.preferredLanguage===null||text(d.preferredLanguage,60))){
  const e=d.emergencyContact;
  if(e===null)return {...scope,action,expectedRevision,preferredLanguage:d.preferredLanguage?.trim()??null,emergencyContact:null,contactPermissionConfirmed:true};
  if(record(e)&&exact(e,['name','phone','relationship'])&&text(e.name)&&text(e.relationship)&&typeof e.phone==='string'&&/^\+[1-9]\d{7,14}$/.test(e.phone))return {...scope,action,expectedRevision,preferredLanguage:d.preferredLanguage?.trim()??null,emergencyContact:{name:e.name.trim(),phone:e.phone,relationship:e.relationship.trim()},contactPermissionConfirmed:true};
 }
 if(action==='update-health'&&exact(d,[...base,'expectedRevision','health','healthPermissionConfirmed'])&&d.healthPermissionConfirmed===true){
  const health=parseSchoolHealthDetails(d.health);
  if(health)return {...scope,action,expectedRevision,health,healthPermissionConfirmed:true};
 }
 if(action==='nominate'&&exact(d,[...base,'expectedRevision','contactGuardian','reviewConfirmed'])&&d.reviewConfirmed===true){
  const g=d.contactGuardian;
  if(g===null)return {...scope,action,expectedRevision,contactGuardian:null,reviewConfirmed:true};
  if(record(g)&&exact(g,['guardianPersonId','relationshipType'])&&person(g.guardianPersonId)&&g.guardianPersonId!==learnerPersonId&&(g.relationshipType==='parent'||g.relationshipType==='guardian'))return {...scope,action,expectedRevision,contactGuardian:{guardianPersonId:g.guardianPersonId,relationshipType:g.relationshipType},reviewConfirmed:true};
 }
 return null;
}

