import {createHmac,randomUUID} from 'node:crypto';
import type {CentreTransaction,IdentityKeys,OwnedCentreSummary,RecordData} from './centreFoundation';

export class EnquiryError extends Error {
 readonly code:'invalid-argument'|'permission-denied'|'failed-precondition'|'already-exists'|'resource-exhausted';
 constructor(code:EnquiryError['code']){super(code);this.code=code;}
}
const programmes=['pre-k','k1','k2','daycare','not-sure'] as const;
const intents=['admissions','campus-visit'] as const;
export const statuses=['new','contacted','follow-up','campus-visit','admission-confirmed','not-interested','closed'] as const;
export type EnquiryStatus=typeof statuses[number];
type Programme=typeof programmes[number];
type Intent=typeof intents[number];
const channels=['google-search','google-business-profile','google-ads','social-media','ai-search','referral','direct','other'] as const;
type Channel=typeof channels[number];
const campaigns:Record<string,Channel>={'google-business-profile':'google-business-profile','google-search-ads':'google-ads','facebook-ads':'social-media','instagram-ads':'social-media','community-qr':'referral','parent-referral':'referral'};
type Attribution={channel:Channel;campaign:string|null};
export type PublicEnquiry={requestId:string;campusSlug:'dundigal';parentName:string;childName:string;phone:string;programmeInterest:Programme;intent:Intent;contactPermission:true;sourcePath:string;attribution?:Attribution};
const paths=new Set(['','/pre-primary','/daycare','/curriculum','/admissions','/contact','/fees'].map(s=>'/schools/dundigal'+s));
const root=(o:string)=>'ownedSchoolCentres/'+o;
const HOUR=3600000,DAY=24*HOUR,RETENTION=180*DAY;
const rec=(v:unknown):v is RecordData=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(d:RecordData,keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
const one=<T extends string>(v:unknown,values:readonly T[]):v is T=>typeof v==='string'&&values.includes(v as T);
const org=(v:unknown):v is string=>typeof v==='string'&&/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(v);
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&!/[\/\u0000-\u001f\u007f]/.test(v)&&v!=='.'&&v!=='..';
const eid=(v:unknown):v is string=>typeof v==='string'&&/^\d{13}-[a-f0-9]{32}$/.test(v);
/** Ascending single-field index yields newest-first, without a descending document key scan.
 * The opaque existing enquiry ID is sufficient to reconstruct the cursor even after deletion.
 * Equal-millisecond submissions are ordered by their unique UUID suffix, not arrival order. */
export function enquiryInboxOrderKey(enquiryId:string):string{
 if(!eid(enquiryId))throw new EnquiryError('invalid-argument');
 return String(9999999999999-Number(enquiryId.slice(0,13))).padStart(13,'0')+enquiryId.slice(13);
}
const valid=(d:RecordData|null,fields:RecordData):d is RecordData=>d!==null&&Object.entries(fields).every(([k,v])=>d[k]===v);
function state(v:boolean):asserts v{if(!v)throw new EnquiryError('failed-precondition');}
function name(v:unknown):string|null{
 if(typeof v!=='string'||v.trim().length<1||v.trim().length>120||/[\u0000-\u001f\u007f<>]/.test(v)||/https?:|www\.|@/i.test(v)||! /[^\d\s\-.'’]/.test(v))return null;
 return v.normalize('NFC').trim().replace(/\s+/g,' ');
}
export function normalizeEnquiryPhone(v:unknown):string|null{
 if(typeof v!=='string'||v.length>24||!/^[+\d ()-]+$/.test(v.trim()))return null;
 const n=v.trim().replace(/[ ()-]/g,'');
 if(/^[6-9]\d{9}$/.test(n))return '+91'+n;
 if(n.startsWith('+91'))return /^\+91[6-9]\d{9}$/.test(n)?n:null;
 return /^\+[1-9]\d{7,14}$/.test(n)?n:null;
}
export function parsePublicSchoolEnquiry(v:unknown):PublicEnquiry|null{
 if(!rec(v))return null;
 const keys=['requestId','campusSlug','parentName','childName','phone','programmeInterest','intent','contactPermission','sourcePath'];
 if(!exact(v,keys)&&!exact(v,[...keys,'attribution']))return null;
 const {requestId,campusSlug,programmeInterest,intent,sourcePath}=v;
 const parentName=name(v.parentName),childName=name(v.childName),phone=normalizeEnquiryPhone(v.phone);
 if(typeof requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId)||campusSlug!=='dundigal'||!parentName||!childName||!phone||!one(programmeInterest,programmes)||!one(intent,intents)||v.contactPermission!==true||typeof sourcePath!=='string'||!paths.has(sourcePath))return null;
 let attribution:Attribution|undefined;
 if(v.attribution!==undefined){
  const a=v.attribution;
  if(!rec(a)||!exact(a,['channel','campaign'])||!one(a.channel,channels)||!(a.campaign===null||typeof a.campaign==='string'&&Object.prototype.hasOwnProperty.call(campaigns,a.campaign)&&campaigns[a.campaign]===a.channel))return null;
  attribution={channel:a.channel,campaign:a.campaign as string|null};
 }
 return {requestId:requestId.toLowerCase(),campusSlug,parentName,childName,phone,programmeInterest,intent,contactPermission:true,sourcePath,...(attribution?{attribution}:{})};
}
export interface EnquiryTransaction extends CentreTransaction{
 listEnquiries(path:string,afterId:string|null,limit:number):Promise<Array<{id:string;data:RecordData}>>;
 listNewEnquiries(path:string,limit:number):Promise<Array<{id:string;data:RecordData}>>;
 listCentreMemberships(organisationId:string,limit:number):Promise<Array<{id:string;data:RecordData}>>;
 delete(path:string):void;
}
export interface EnquiryAuthority{
 keys:IdentityKeys;
 authorize(tx:CentreTransaction,keys:IdentityKeys,uid:string,o:string):Promise<OwnedCentreSummary>;
 resolveCentre(tx:CentreTransaction,o:string):Promise<OwnedCentreSummary>;
 requireAdmin(tx:CentreTransaction,keys:IdentityKeys,uid:string):Promise<string>;
}
function hash(secret:string,value:unknown){return createHmac('sha256',secret).update(JSON.stringify(value)).digest('hex');}
function expiry(ms:number){return {expiresMs:ms,schoolEnquiryExpiresAt:new Date(ms)};}
function live(d:RecordData|null,now:number):boolean{return !!d&&typeof d.expiresMs==='number'&&d.expiresMs>now;}
export async function submitSchoolEnquiry(tx:EnquiryTransaction,authority:EnquiryAuthority,input:PublicEnquiry,secret:string,ip:string,now:number){
 const parsed=parsePublicSchoolEnquiry(input);
 if(!parsed)throw new EnquiryError('invalid-argument');
 state(secret.length>=32&&typeof ip==='string'&&ip.length>0&&ip.length<=128&&Number.isSafeInteger(now)&&now>0);
 // No marketing slug -> synthetic organisation ID inference. Mapping is private and owner-approved.
 const mapping=await tx.get('ownedSchoolPublicCampusMappings/'+parsed.campusSlug);
 state(valid(mapping,{schemaVersion:1,campusSlug:parsed.campusSlug,identityReconciled:true,enabled:true})&&org(mapping.organisationId));
 const o=mapping.organisationId as string;
 const centre=await authority.resolveCentre(tx,o);
 state(centre.organisationId===o&&centre.status==='active'&&centre.operatingModel==='owned');
 state(Array.isArray(mapping.programmeInterests)&&mapping.programmeInterests.every(v=>one(v,programmes))&&mapping.programmeInterests.includes(parsed.programmeInterest));
 const base=root(o),requestPath=base+'/schoolEnquiryRequests/'+hash(secret,['request',parsed.requestId]);
 // Attribution may change after navigation; the original accepted attribution wins on exact content retry.
 const {requestId:_,attribution,...content}=parsed;
 const fingerprint=hash(secret,['payload',content]);
 const claim=await tx.get(requestPath);
 if(claim){
  if(!live(claim,now)||!valid(claim,{schemaVersion:1,organisationId:o,fingerprint})||!eid(claim.enquiryId))throw new EnquiryError('already-exists');
  const existing=await tx.get(base+'/enquiries/'+claim.enquiryId);
  state(valid(existing,{schemaVersion:1,organisationId:o,enquiryId:claim.enquiryId})&&live(existing,now));
  return {enquiryId:claim.enquiryId};
 }
 const bucket=Math.floor(now/HOUR);
 const limits=[{key:['phone',parsed.phone],max:5},{key:['network',ip],max:20},{key:['centre',o],max:200}];
 const rates=await Promise.all(limits.map(async limit=>{
  const path=base+'/schoolEnquiryRateLimits/'+hash(secret,[bucket,...limit.key]);
  const prior=await tx.get(path);
  if(prior)state(valid(prior,{schemaVersion:1,organisationId:o,bucket})&&typeof prior.count==='number'&&Number.isSafeInteger(prior.count)&&prior.count>=0);
  const count=prior?prior.count as number:0;
  if(count>=limit.max)throw new EnquiryError('resource-exhausted');
  return {path,prior,count};
 }));
 const familyPath=base+'/schoolEnquiryDuplicateKeys/'+hash(secret,['family',parsed.phone,parsed.parentName.toLowerCase(),parsed.childName.toLowerCase()]);
 const family=await tx.get(familyPath);
 if(family)state(valid(family,{schemaVersion:1,organisationId:o})&&eid(family.enquiryId));
 const duplicateOf=live(family,now)?family!.enquiryId as string:null;
 const enquiryId=String(now).padStart(13,'0')+'-'+randomUUID().replace(/-/g,'');
 state(eid(enquiryId));
 const end=now+RETENTION,stamp=tx.timestamp();
 tx.create(base+'/enquiries/'+enquiryId,{schemaVersion:1,organisationId:o,enquiryId,inboxOrderKey:enquiryInboxOrderKey(enquiryId),campusSlug:parsed.campusSlug,parentName:parsed.parentName,childName:parsed.childName,phone:parsed.phone,programmeInterest:parsed.programmeInterest,intent:parsed.intent,contactPermission:true,permissionScope:'this-enquiry-only',sourcePath:parsed.sourcePath,attribution:attribution??{channel:'other',campaign:null},status:'new',assignedPersonId:null,followUpDate:null,duplicateOf,revision:0,history:[],createdMs:now,updatedMs:now,createdAt:stamp,updatedAt:stamp,...expiry(end)});
 tx.create(requestPath,{schemaVersion:1,organisationId:o,enquiryId,fingerprint,...expiry(end)});
 const marker={schemaVersion:1,organisationId:o,enquiryId,...expiry(now+DAY)};
 if(family)tx.update(familyPath,marker);else tx.create(familyPath,marker);
 for(const rate of rates){
  const record={schemaVersion:1,organisationId:o,bucket,count:rate.count+1,...expiry((bucket+2)*HOUR)};
  if(rate.prior)tx.update(rate.path,record);else tx.create(rate.path,record);
 }
 return {enquiryId};
}
export type EnquiryList={organisationId:string;afterId:string|null;status:EnquiryStatus|'all';programme:Programme|'all';search:string};
type EventKind='note'|'call'|'whatsapp'|'status';
export type EnquiryUpdate={organisationId:string;enquiryId:string;expectedRevision:number;status:EnquiryStatus;followUpDate:string|null;assignedPersonId:string|null;eventKind:EventKind;note:string};
export type EnquiryErase={organisationId:string;enquiryId:string;expectedRevision:number;confirmErasure:true};
export type ManageEnquiryRequest=({action:'list'}&EnquiryList)|({action:'update'}&EnquiryUpdate)|({action:'erase'}&EnquiryErase);
function day(v:unknown):v is string{if(typeof v!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function note(v:unknown,max:number):v is string{return typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f\u007f<>]/.test(v);}
export function parseManageEnquiry(v:unknown):ManageEnquiryRequest|null{
 if(!rec(v)||!org(v.organisationId))return null;
 const organisationId=v.organisationId;
 if(v.action==='erase'&&exact(v,['action','organisationId','enquiryId','expectedRevision','confirmErasure'])&&eid(v.enquiryId)&&typeof v.expectedRevision==='number'&&Number.isSafeInteger(v.expectedRevision)&&v.expectedRevision>=0&&v.expectedRevision<=100&&v.confirmErasure===true)return {action:'erase',organisationId,enquiryId:v.enquiryId,expectedRevision:v.expectedRevision,confirmErasure:true};
 if(v.action==='list'&&exact(v,['action','organisationId','afterId','status','programme','search'])&&(v.afterId===null||eid(v.afterId))&&(v.status==='all'||one(v.status,statuses))&&(v.programme==='all'||one(v.programme,programmes))&&note(v.search,120))return {action:'list',organisationId,afterId:v.afterId,status:v.status,programme:v.programme,search:v.search.trim()};
 if(v.action==='update'&&exact(v,['action','organisationId','enquiryId','expectedRevision','status','followUpDate','assignedPersonId','eventKind','note'])&&eid(v.enquiryId)&&typeof v.expectedRevision==='number'&&Number.isSafeInteger(v.expectedRevision)&&v.expectedRevision>=0&&v.expectedRevision<100&&one(v.status,statuses)&&(v.followUpDate===null||day(v.followUpDate))&&(v.assignedPersonId===null||id(v.assignedPersonId))&&one(v.eventKind,['note','call','whatsapp','status'] as const)&&note(v.note,500)&&v.note.trim())return {action:'update',organisationId,enquiryId:v.enquiryId,expectedRevision:v.expectedRevision,status:v.status,followUpDate:v.followUpDate,assignedPersonId:v.assignedPersonId,eventKind:v.eventKind,note:v.note.trim()};
 return null;
}
async function manager(tx:CentreTransaction,authority:EnquiryAuthority,uid:string,o:string){
 const centre=await authority.authorize(tx,authority.keys,uid,o);
 state(centre.organisationId===o&&centre.status==='active');
 const identity=await tx.get('authIdentities/'+authority.keys.auth(uid));
 state(identity!==null&&id(identity.personId));return identity.personId as string;
}
function publicRow(raw:RecordData,o:string,enquiryId:string){
 state(valid(raw,{schemaVersion:1,organisationId:o,enquiryId})&&eid(enquiryId)&&one(raw.status,statuses)&&one(raw.programmeInterest,programmes)&&one(raw.intent,intents)&&typeof raw.revision==='number'&&Number.isSafeInteger(raw.revision)&&raw.revision>=0&&raw.revision<=100&&Array.isArray(raw.history)&&raw.history.length===raw.revision);
 state(raw.inboxOrderKey===enquiryInboxOrderKey(enquiryId)&&raw.createdMs===Number(enquiryId.slice(0,13)));
 return {enquiryId,parentName:raw.parentName,childName:raw.childName,phone:raw.phone,programmeInterest:raw.programmeInterest,intent:raw.intent,sourcePath:raw.sourcePath,attribution:raw.attribution,status:raw.status,assignedPersonId:raw.assignedPersonId,followUpDate:raw.followUpDate,duplicateOf:raw.duplicateOf,revision:raw.revision,history:raw.history,createdMs:raw.createdMs,updatedMs:raw.updatedMs};
}
async function eligibleHead(tx:CentreTransaction,keys:IdentityKeys,o:string,p:string){
 const person=await tx.get('people/'+p),rid=keys.role(p,'schoolAdmin',o),mid=keys.membership(p,o);
 const role=await tx.get('roleAssignments/'+rid),membership=await tx.get('organisationMemberships/'+mid);
 if(!valid(person,{schemaVersion:1,personId:p,kind:'adult',status:'active'})||!valid(role,{schemaVersion:1,roleAssignmentId:rid,personId:p,role:'schoolAdmin',scopeType:'organisation',scopeId:o,status:'active'})||!valid(membership,{schemaVersion:1,organisationMembershipId:mid,personId:p,organisationId:o,role:'schoolAdmin',status:'active'}))return null;
 const displayName=name(person.displayName);state(displayName!==null);
 return {personId:p,displayName};
}
export async function listSchoolEnquiries(tx:EnquiryTransaction,authority:EnquiryAuthority,uid:string,input:EnquiryList,now:number){
 const actorPersonId=await manager(tx,authority,uid,input.organisationId);
 const path=root(input.organisationId)+'/enquiries';
 const [rows,newRows,members]=await Promise.all([tx.listEnquiries(path,input.afterId,101),tx.listNewEnquiries(path,501),tx.listCentreMemberships(input.organisationId,101)]);
 state(members.length<=100);
 const managers:Array<{personId:string;displayName:string}>=[];
 for(const member of members){if(member.data.role!=='schoolAdmin'||member.data.status!=='active'||!id(member.data.personId))continue;const p=member.data.personId;if(member.id!==authority.keys.membership(p,input.organisationId))continue;const head=await eligibleHead(tx,authority.keys,input.organisationId,p);if(head&&p!==actorPersonId)managers.push(head);}
 state(rows.length<=101&&newRows.length<=501);
 const results:ReturnType<typeof publicRow>[]=[];
 let scanned=0;
 const needle=input.search.toLowerCase();
 for(const row of rows.slice(0,100)){
  scanned++;
  if(!live(row.data,now))continue;
  const r=publicRow(row.data,input.organisationId,row.id);
  if(input.status!=='all'&&r.status!==input.status||input.programme!=='all'&&r.programmeInterest!==input.programme)continue;
  if(needle&&!([r.parentName,r.childName,r.phone,r.enquiryId].some(v=>typeof v==='string'&&v.toLowerCase().includes(needle))))continue;
  results.push(r);
  if(results.length===25)break;
 }
 return {organisationId:input.organisationId,actorPersonId,managers,newCount:newRows.slice(0,500).filter(r=>live(r.data,now)).length,newCountComplete:newRows.length<=500,enquiries:results,nextCursor:scanned&&rows.length>scanned?rows[scanned-1].id:null};
}
const transitions:Record<EnquiryStatus,EnquiryStatus[]>={
 new:['contacted','follow-up','campus-visit','admission-confirmed','not-interested','closed'],
 contacted:['follow-up','campus-visit','admission-confirmed','not-interested','closed'],
 'follow-up':['contacted','campus-visit','admission-confirmed','not-interested','closed'],
 'campus-visit':['contacted','follow-up','admission-confirmed','not-interested','closed'],
 'admission-confirmed':['closed','follow-up'],
 'not-interested':['follow-up','closed'],closed:['follow-up']
};
export async function updateSchoolEnquiry(tx:EnquiryTransaction,authority:EnquiryAuthority,uid:string,input:EnquiryUpdate,now:number){
 const actor=await manager(tx,authority,uid,input.organisationId);
 const path=root(input.organisationId)+'/enquiries/'+input.enquiryId,raw=await tx.get(path);
 state(raw!==null&&live(raw,now));
 const row=publicRow(raw,input.organisationId,input.enquiryId);
 state(row.revision===input.expectedRevision&&row.revision<100);
 state(row.status===input.status||transitions[row.status as EnquiryStatus].includes(input.status));
 if(input.assignedPersonId&&input.assignedPersonId!==actor){
  // Existing assignment may be retained (including a central administrator); a changed assignment must be a current centre head.
  if(input.assignedPersonId!==row.assignedPersonId)state(await eligibleHead(tx,authority.keys,input.organisationId,input.assignedPersonId)!==null);
 }
 const revision=(row.revision as number)+1;
 const event={revision,actorPersonId:actor,atMs:now,kind:input.eventKind,note:input.note,previousStatus:row.status,status:input.status,assignedPersonId:input.assignedPersonId,followUpDate:input.followUpDate};
 tx.update(path,{revision,history:[...(row.history as unknown[]),event],status:input.status,assignedPersonId:input.assignedPersonId,followUpDate:input.followUpDate,updatedMs:now,updatedAt:tx.timestamp()});
 return {enquiryId:input.enquiryId,revision};
}

/** Privacy erasure removes the enquiry including embedded notes. Keep the expiring non-readable request claim to prevent resurrection by replay. */
export async function eraseSchoolEnquiry(tx:EnquiryTransaction,authority:EnquiryAuthority,uid:string,input:EnquiryErase){
 await authority.requireAdmin(tx,authority.keys,uid);
 await manager(tx,authority,uid,input.organisationId);
 if(input.confirmErasure!==true)throw new EnquiryError('invalid-argument');
 const path=root(input.organisationId)+'/enquiries/'+input.enquiryId,raw=await tx.get(path);
 if(!raw)return {enquiryId:input.enquiryId,erased:false};
 const row=publicRow(raw,input.organisationId,input.enquiryId);
 state(row.revision===input.expectedRevision);
 tx.delete(path);
 return {enquiryId:input.enquiryId,erased:true};
}
