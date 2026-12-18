import test from 'node:test';
import assert from 'node:assert/strict';
import { createOwnedCentre, setCentreHead, getOwnedCentre, setSchoolTeacher, setClassroomTeacher, listTeacherCentres, requireSchoolTeacher, hasCurrentClassroomAssignment, requireClassroomTeacher, resolvePublicOwnedCentre } from '../../functions/src/schoolOS/ownedSchool/centreFoundation.ts';
import { createSchoolYear, closeSchoolYear, createSchoolSection, registerExistingLearner, getRegisteredLearner, approveSchoolAdmission, completeSchoolAdmission, revokeSchoolAdmission, changeSchoolRegistration, listSchoolYears, listSchoolRoster, reviewSchoolFamily, submitSchoolIntake, cancelSchoolIntake, approveSchoolIntake, listSchoolIntakes, readSchoolStudentProfile, updateSchoolStudentDetails, nominateSchoolGuardian, editSchoolYear, editSchoolSection, importSchoolIntakes, listTeacherYears, listTeacherClassrooms, readTeacherRoster, readDailyAttendance, saveDailyAttendance, readSchoolAttendanceDay, readStudentAttendanceMonth, readAttendanceHistory, correctHistoricalAttendance, createSchoolFeePlan, listSchoolFeePlans, readSchoolFeeAssessment, assignSchoolFeePlan, readSchoolFeeLedger, postSchoolFeeEntry, reverseSchoolFeePayment, readSchoolPaymentReceipt, readSchoolFeeReport, readSchoolFeeSummary, prepareSchoolFeeOpening, recordSchoolFeeRefund, setSchoolParentAccess, readSchoolParentChild, listSchoolParentChildren, listSchoolParentApprovals, readSchoolParentAttendance, readSchoolParentFees, readSchoolParentReceipt } from '../../functions/src/schoolOS/ownedSchool/sisFoundation.ts';

import { parseSisReadRequest } from '../../functions/src/schoolOS/ownedSchool/sisReadRequest.ts';
import { parseSisFamilyRequest } from '../../functions/src/schoolOS/ownedSchool/sisFamilyRequest.ts';
import {updateSchoolStudentHealth} from '../../functions/src/schoolOS/ownedSchool/sisFoundation.ts';

const keys = {auth: uid=>`auth_${uid}`, role:(p,r,o)=>`role_${p}_${r}_${o??'global'}`,membership:(p,o)=>`member_${p}_${o}`,teacherRole:(p,o)=>`teacher_${p}_${o}`,teacherMembership:(p,o)=>`teacher_member_${p}_${o}`};
const teacherAuthority={...keys,requireSchoolTeacher,hasCurrentClassroomAssignment,requireClassroomTeacher,authorize:getOwnedCentre};
const authority={keys,authorize:getOwnedCentre,guardianKey:(g,l,t)=>`guardian_${g}_${l}_${t}`,parentRoleKey:p=>keys.role(p,'parent'),resolveCentre:resolvePublicOwnedCentre};
const org='owned-school-c1', other='owned-school-c2', yearId='2026-27', sectionId='NUR-A';
const base=`ownedSchoolCentres/${org}/academicYears/${yearId}`;
const year={organisationId:org,yearId,label:'2026–27',startDate:'2026-06-01',endDate:'2027-03-31'};
const section={organisationId:org,yearId,sectionId,className:'Nursery',sectionName:'A'};
const admission={organisationId:org,yearId,sectionId,learnerPersonId:'child',guardianPersonId:'guardian',relationshipType:'parent',admissionDate:'2026-12-04'};
const lookup={organisationId:org,yearId,learnerPersonId:'child'};
const denied={code:'permission-denied'}, invalid={code:'invalid-argument'}, failed={code:'failed-precondition'}, duplicate={code:'already-exists'};
async function fixture() {
  const data=new Map();
  for(const [uid,p] of [['admin','adminP'],['head','headP'],['outsider','outsiderP']]) {
    data.set(`authIdentities/${keys.auth(uid)}`,{schemaVersion:1,authIdentityId:keys.auth(uid),provider:'firebase',providerSubject:uid,status:'active',personId:p});
    data.set(`people/${p}`,{schemaVersion:1,personId:p,kind:'adult',status:'active'});
  }
  const adminRole=keys.role('adminP','admin');
  data.set(`roleAssignments/${adminRole}`,{schemaVersion:1,roleAssignmentId:adminRole,personId:'adminP',role:'admin',scopeType:'global',scopeId:null,status:'active'});
  data.set('people/child',{schemaVersion:1,personId:'child',kind:'learner',status:'active',displayName:'Synthetic Learner',privateNote:'must not leak'});
  data.set('learnerProfiles/child',{schemaVersion:1,personId:'child',learnerProfileId:'child',status:'active'});
  data.set('people/guardian',{schemaVersion:1,personId:'guardian',kind:'adult',status:'active'});
  const guardianPath=`guardianRelationships/${authority.guardianKey('guardian','child','parent')}`;
  data.set(guardianPath,{schemaVersion:1,guardianRelationshipId:authority.guardianKey('guardian','child','parent'),guardianPersonId:'guardian',learnerPersonId:'child',relationshipType:'parent',status:'active'});
  const run=async fn=>{
    const draft=new Map(structuredClone([...data])); let written=false;
    const rows=(path,field,value,limit)=>{assert(!written,'read after write');return [...draft].filter(([key,data])=>key.startsWith(path+'/')&&!key.slice(path.length+1).includes('/')&&data[field]===value).slice(0,limit).map(([key,data])=>({id:key.slice(path.length+1),data}));};
    const tx={listPersonMemberships:async(p,limit)=>rows('organisationMemberships','personId',p,limit),listSectionRegistrations:async(path,s,afterId,limit)=>rows(path,'sectionId',s,Number.MAX_SAFE_INTEGER).filter(row=>afterId===null||row.id>afterId).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).slice(0,limit),listYearApprovals:async(o,y,limit)=>rows('ownedSchoolCentres/'+o+'/admissionApprovals','yearId',y,limit),listLearnerGuardianLinks:async(p,limit)=>rows('guardianRelationships','learnerPersonId',p,limit),listOrderedChildren:async(path,afterId,limit)=>{assert(!written,'read after write');const prefix=path+'/';return [...draft].filter(([key])=>key.startsWith(prefix)&&!key.slice(prefix.length).includes('/')).map(([key,data])=>({id:key.slice(prefix.length),data})).filter(row=>afterId===null||row.id>afterId).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).slice(0,limit);},findUsersByEmail:async(email,limit)=>rows('users','email',email,limit),listGuardianLinks:async(p,limit)=>rows('guardianRelationships','guardianPersonId',p,limit),listChildren:async(path,limit)=>{assert(!written,'read after write');const prefix=path+'/';return [...draft].filter(([key])=>key.startsWith(prefix)&&!key.slice(prefix.length).includes('/')).slice(0,limit).map(([key,data])=>({id:key.slice(prefix.length),data}));},get:async path=>{assert(!written,'read after write');return draft.get(path)??null;},create:(path,v)=>{written=true;assert(!draft.has(path));draft.set(path,v);},update:(path,v)=>{written=true;assert(draft.has(path));draft.set(path,{...draft.get(path),...v});},timestamp:()=> 'server-time'};
    const result=await fn(tx);data.clear();for(const [k,v] of draft)data.set(k,v);return result;
  };
  for(const centreCode of ['C1','C2'])await run(tx=>createOwnedCentre(tx,keys,'admin',{centreCode,name:'Synthetic School'}));
  await run(tx=>setCentreHead(tx,keys,'admin',{organisationId:org,targetUid:'head',active:true}));
  const op=(fn,uid,input,today='2026-12-04')=>run(tx=>fn(tx,authority,uid,input,today));
  return {data,guardianPath,op,staff:(fn,uid,input,today='2026-12-04')=>run(tx=>fn(tx,teacherAuthority,uid,input,today)),createYear:(uid='head',input=year)=>op(createSchoolYear,uid,input),createSection:(uid='head',input=section)=>op(createSchoolSection,uid,input),register:(uid='admin',input=admission)=>op(registerExistingLearner,uid,input),get:(uid='head',input=lookup)=>op(getRegisteredLearner,uid,input),close:(uid='head')=>op(closeSchoolYear,uid,{organisationId:org,yearId})};
}
async function ready(){const f=await fixture();await f.createYear();await f.createSection();return f;}
test('assigned head creates a custom academic year and section; records carry canonical scope and actor audit',async()=>{const f=await ready();assert.equal(f.data.get(base).createdBy,'headP');assert.equal(f.data.get(`${base}/sections/${sectionId}`).className,'Nursery');assert.equal(f.data.get(`${base}/sections/${sectionId}`).organisationId,org);});
test('duplicate year and section IDs cannot overwrite existing data',async()=>{const f=await ready();await assert.rejects(f.createYear(),duplicate);await assert.rejects(f.createSection(),duplicate);});
test('invalid dates, reversed intervals, unsafe IDs and empty names rejected',async()=>{const f=await fixture();for(const input of [{...year,startDate:'2026-02-30'},{...year,startDate:'2028-01-01'},{...year,yearId:'../bad'},{...year,label:'  '}])await assert.rejects(f.createYear('head',input),invalid);});
test('unassigned and cross-centre heads cannot create years, sections or read learners',async()=>{const f=await ready();await assert.rejects(f.createYear('outsider'),denied);await assert.rejects(f.createYear('head',{...year,organisationId:other}),denied);await assert.rejects(f.createSection('head',{...section,organisationId:other}),denied);await assert.rejects(f.get('outsider'),denied);await assert.rejects(f.get('head',{...lookup,organisationId:other}),denied);});
test('registration verifies canonical person, learner profile and active guardian, without creating duplicate identities',async()=>{const f=await ready();const before=structuredClone([...f.data].filter(([k])=>!k.startsWith('ownedSchoolCentres/')));const r=await f.register();assert.equal(r.learnerPersonId,'child');assert.deepEqual([...f.data].filter(([k])=>!k.startsWith('ownedSchoolCentres/')),before);assert.equal(f.data.get(`${base}/yearRegistrations/child`).createdBy,'adminP');assert(!('guardianPersonId' in f.data.get(`${base}/yearRegistrations/child`)));});
test('head cannot use registration to attach or probe arbitrary canonical identities',async()=>{const f=await ready();await assert.rejects(f.register('head'),denied);await assert.rejects(f.register('head',{...admission,learnerPersonId:'unknown'}),denied);assert(!f.data.has(`${base}/yearRegistrations/child`));});
test('duplicate learner-year placement and section change via duplicate registration are rejected',async()=>{const f=await ready();await f.register();await f.createSection('head',{...section,sectionId:'NUR-B',sectionName:'B'});await assert.rejects(f.register('admin',{...admission,sectionId:'NUR-B'}),duplicate);assert.equal((await f.get()).sectionId,sectionId);});
test('unknown learner, missing profile, inactive learner or mismatched profile all deny registration',async()=>{const f=await ready();await assert.rejects(f.register('admin',{...admission,learnerPersonId:'missing'}),failed);const profile=f.data.get('learnerProfiles/child');f.data.delete('learnerProfiles/child');await assert.rejects(f.register(),failed);f.data.set('learnerProfiles/child',{...profile,personId:'wrong'});await assert.rejects(f.register(),failed);f.data.set('learnerProfiles/child',profile);f.data.set('people/child',{...f.data.get('people/child'),status:'archived'});await assert.rejects(f.register(),failed);});
test('missing, ended, forged or wrong guardian relationship cannot authorize registration',async()=>{const f=await ready();const g=f.data.get(f.guardianPath);await assert.rejects(f.register('admin',{...admission,guardianPersonId:'outsiderP'}),failed);f.data.set(f.guardianPath,{...g,status:'ended'});await assert.rejects(f.register(),failed);f.data.set(f.guardianPath,{...g,learnerPersonId:'different'});await assert.rejects(f.register(),failed);f.data.set(f.guardianPath,g);f.data.set('people/guardian',{...f.data.get('people/guardian'),status:'suspended'});await assert.rejects(f.register(),failed);});
test('invalid dates and missing sections cannot create a registration',async()=>{const f=await ready();await assert.rejects(f.register('admin',{...admission,admissionDate:'2027-04-01'}),invalid);await assert.rejects(f.register('admin',{...admission,sectionId:'NUR-Z'}),failed);assert(!f.data.has(`${base}/yearRegistrations/child`));});
test('only registered students can be read; lookup returns a field-minimized canonical profile',async()=>{const f=await ready();await assert.rejects(f.get(),{code:'not-found'});await f.register();const v=await f.get();assert.deepEqual(v,{organisationId:org,yearId,sectionId,learnerPersonId:'child',admissionDate:'2026-12-04',status:'registered',displayName:'Synthetic Learner',className:'Nursery',sectionName:'A',admissionNumber:'TS-C1-0001',revision:0});});
test('closing a year is idempotent, preserves historical lookup and blocks further registrations and sections',async()=>{const f=await ready();await f.register();assert.deepEqual(await f.close(),{changed:true});assert.deepEqual(await f.close(),{changed:false});assert.equal((await f.get()).displayName,'Synthetic Learner');await assert.rejects(f.createSection('head',{...section,sectionId:'NUR-B'}),failed);await assert.rejects(f.register(),failed);});
test('revocation, inactive centres and forged records fail closed on subsequent reads',async()=>{const f=await ready();await f.register();const path=`organisationMemberships/${keys.membership('headP',org)}`;f.data.set(path,{...f.data.get(path),status:'inactive'});await assert.rejects(f.get(),denied);f.data.set(`${base}/yearRegistrations/child`,{...f.data.get(`${base}/yearRegistrations/child`),organisationId:other});await assert.rejects(f.get('admin'),failed);f.data.set(`organisations/${org}`,{...f.data.get(`organisations/${org}`),status:'paused'});await assert.rejects(f.get('admin'),denied);});

const approval={...admission,approvalId:'APP-01'};
const consume={organisationId:org,approvalId:approval.approvalId};
const lifecycle={...lookup,expectedRevision:0,effectiveDate:'2026-12-04',reason:'Reviewed school record'};
const approve=(f,uid='admin',input=approval)=>f.op(approveSchoolAdmission,uid,input);
const complete=(f,uid='head',input=consume)=>f.op(completeSchoolAdmission,uid,input);
const revoke=(f,uid='admin',input=consume)=>f.op(revokeSchoolAdmission,uid,input);
const change=(f,input,uid='head')=>f.op(changeSchoolRegistration,uid,input);
const approvalDoc=`ownedSchoolCentres/${org}/admissionApprovals/APP-01`;
const registrationDoc=`${base}/yearRegistrations/child`;
async function admitted(){const f=await ready();await approve(f);await complete(f);return f;}
test('reviewed approval is admin-only; the assigned head consumes the exact selection once',async()=>{const f=await ready();await assert.rejects(approve(f,'head'),denied);await approve(f);const result=await complete(f);assert.equal(result.admissionNumber,'TS-C1-0001');assert.equal(f.data.get(approvalDoc).status,'consumed');assert.equal(f.data.get(registrationDoc).createdBy,'headP');await assert.rejects(complete(f),failed);});
test('approval is scoped to centre, cannot be consumed by unrelated actors, and ignores extra identity fields',async()=>{const f=await ready();await approve(f);await assert.rejects(complete(f,'outsider'),denied);await assert.rejects(complete(f,'head',{...consume,organisationId:other}),denied);const r=await complete(f,'head',{...consume,learnerPersonId:'forged',sectionId:'FAKE'});assert.equal(r.learnerPersonId,'child');assert.equal(r.sectionId,sectionId);});
test('revoked approval cannot be consumed; head cannot revoke; duplicate approval cannot overwrite',async()=>{const f=await ready();await approve(f);await assert.rejects(approve(f),duplicate);await assert.rejects(revoke(f,'head'),denied);assert.deepEqual(await revoke(f),{changed:true});assert.deepEqual(await revoke(f),{changed:false});await assert.rejects(complete(f),failed);assert(!f.data.has(registrationDoc));});
test('approval rechecks live guardian and centre head authority at consumption',async()=>{const f=await ready();await approve(f);const g=f.data.get(f.guardianPath);f.data.set(f.guardianPath,{...g,status:'ended'});await assert.rejects(complete(f),failed);assert.equal(f.data.get(approvalDoc).status,'approved');f.data.set(f.guardianPath,g);const m=`organisationMemberships/${keys.membership('headP',org)}`;f.data.set(m,{...f.data.get(m),status:'inactive'});await assert.rejects(complete(f),denied);assert(!f.data.has(registrationDoc));});
test('automatic sequential admission numbers have matching immutable indexes',async()=>{const f=await admitted();const n=f.data.get(`ownedSchoolCentres/${org}/admissionNumbers/TS-C1-0001`);assert.equal(n.learnerPersonId,'child');assert.equal(f.data.get(`ownedSchoolCentres/${org}/learnerAdmissionNumbers/child`).admissionNumber,'TS-C1-0001');f.data.set('people/child2',{...f.data.get('people/child'),personId:'child2'});f.data.set('learnerProfiles/child2',{...f.data.get('learnerProfiles/child'),personId:'child2',learnerProfileId:'child2'});const g=authority.guardianKey('guardian','child2','parent');f.data.set(`guardianRelationships/${g}`,{...f.data.get(f.guardianPath),guardianRelationshipId:g,learnerPersonId:'child2'});await approve(f,'admin',{...approval,approvalId:'APP-02',learnerPersonId:'child2'});const result=await complete(f,'head',{organisationId:org,approvalId:'APP-02'});assert.equal(result.admissionNumber,'TS-C1-0002');assert.equal(f.data.get(`ownedSchoolCentres/${org}/admissionCounters/student`).lastSequence,2);assert.equal(n.admissionNumber,'TS-C1-0001');});
test('subsequent year uses same admission number; original registration remains unchanged',async()=>{const f=await admitted();const before=structuredClone(f.data.get(registrationDoc));const next='2027-28';await f.createYear('head',{...year,yearId:next,startDate:'2027-06-01',endDate:'2028-03-31'});await f.createSection('head',{...section,yearId:next});const a={...approval,yearId:next,approvalId:'APP-02',admissionDate:'2027-06-01'};await approve(f,'admin',a);await complete(f,'head',{organisationId:org,approvalId:a.approvalId});assert.deepEqual(f.data.get(registrationDoc),before);assert.equal(f.data.get(`ownedSchoolCentres/${org}/academicYears/${next}/yearRegistrations/child`).admissionNumber,'TS-C1-0001');});
test('partial number index and intervening duplicate registration fail closed without consuming approval',async()=>{const f=await ready();await approve(f);f.data.set(`ownedSchoolCentres/${org}/admissionNumbers/TS-C1-0001`,{schemaVersion:1,organisationId:org,learnerPersonId:'child',admissionNumber:'TS-C1-0001'});await assert.rejects(complete(f),failed);f.data.delete(`ownedSchoolCentres/${org}/admissionNumbers/TS-C1-0001`);await f.register();await assert.rejects(complete(f),duplicate);assert.equal(f.data.get(approvalDoc).status,'approved');});
test('closed year blocks pending approval completion',async()=>{const f=await ready();await approve(f);await f.close();await assert.rejects(complete(f),failed);assert(!f.data.has(registrationDoc));});
test('transfer updates only school registration and writes immutable history with actor and revision',async()=>{const f=await admitted();await f.createSection('head',{...section,sectionId:'NUR-B'});const prior=structuredClone(f.data.get('people/child'));const r=await change(f,{...lifecycle,action:'transfer',targetSectionId:'NUR-B'});assert.deepEqual(r,{revision:1,status:'registered',sectionId:'NUR-B'});assert.equal(f.data.get(`${registrationDoc}/registrationEvents/1`).previousSectionId,sectionId);assert.equal(f.data.get(`${registrationDoc}/registrationEvents/1`).createdBy,'headP');assert.deepEqual(f.data.get('people/child'),prior);assert.equal((await f.get()).sectionId,'NUR-B');assert.equal((await f.get()).revision,1);assert.equal((await f.get()).admissionNumber,'TS-C1-0001');});
test('withdrawal preserves registration lookup and canonical learner; cannot transfer or withdraw again',async()=>{const f=await admitted();await change(f,{...lifecycle,action:'withdraw'});assert.equal((await f.get()).status,'withdrawn');assert.equal(f.data.get('people/child').status,'active');assert.equal(f.data.get(`${registrationDoc}/registrationEvents/1`).status,'withdrawn');await assert.rejects(change(f,{...lifecycle,expectedRevision:1,action:'withdraw'}),failed);await assert.rejects(f.register(),duplicate);});
test('lifecycle rejects stale revisions, invalid dates, nonexistent target and unrelated actors',async()=>{const f=await admitted();await f.createSection('head',{...section,sectionId:'NUR-B'});await assert.rejects(change(f,{...lifecycle,action:'withdraw'},'outsider'),denied);await assert.rejects(change(f,{...lifecycle,action:'withdraw',expectedRevision:1}),failed);await assert.rejects(change(f,{...lifecycle,action:'withdraw',effectiveDate:'2026-12-03'}),invalid);await assert.rejects(change(f,{...lifecycle,action:'transfer',targetSectionId:'NUR-Z'}),failed);await assert.rejects(change(f,{...lifecycle,action:'transfer',targetSectionId:sectionId}),invalid);await change(f,{...lifecycle,action:'transfer',targetSectionId:'NUR-B'});await assert.rejects(change(f,{...lifecycle,action:'withdraw'}),failed);});
test('closed academic year disallows lifecycle changes; pre-existing unversioned registrations support revision zero',async()=>{const f=await ready();await f.register();await change(f,{...lifecycle,action:'withdraw'});assert.equal(f.data.get(registrationDoc).revision,1);const g=await admitted();await g.close();await assert.rejects(change(g,{...lifecycle,action:'withdraw'}),failed);});

test('future-effective lifecycle change is denied rather than applied immediately',async()=>{const f=await admitted();await assert.rejects(change(f,{...lifecycle,action:'withdraw',effectiveDate:'2026-12-05'}),invalid);assert.equal((await f.get()).status,'registered');});

test('SIS directory request rejects unexpected role, caller identity, and scope fields',()=>{
  assert.deepEqual(parseSisReadRequest({action:'years',organisationId:org}),{action:'years',organisationId:org});
  assert.deepEqual(parseSisReadRequest({action:'roster',organisationId:org,yearId}),{action:'roster',organisationId:org,yearId});
  for(const input of [null,[],{action:'years',organisationId:org,uid:'admin'},{action:'roster',organisationId:org,yearId,role:'admin'},{action:'years',organisationId:'../bad'},{action:'roster',organisationId:org,yearId:'../bad'},{action:'roster',organisationId:org},{action:'write',organisationId:org}]) assert.equal(parseSisReadRequest(input),null);
});
test('paged roster request accepts exact filters and rejects cursor and authority injection',()=>{
 const input={action:'roster',organisationId:org,yearId,afterId:'child',sectionId,status:'registered',search:'  student  '};
 assert.deepEqual(parseSisReadRequest(input),{...input,search:'student'});
 for(const value of [{...input,afterId:'../bad'},{...input,status:'all-users'},{...input,sectionId:'../bad'},{...input,search:'x'.repeat(121)},{...input,role:'admin'},{...input,limit:1000}])assert.equal(parseSisReadRequest(value),null);
});
test('directory lists only authorised centre years, and blocks unrelated actors',async()=>{
  const f=await ready();
  await f.createYear('admin',{...year,organisationId:other});
  assert.deepEqual((await f.op(listSchoolYears,'head',org)).map(y=>y.yearId),[yearId]);
  await assert.rejects(f.op(listSchoolYears,'head',other),denied);
  await assert.rejects(f.op(listSchoolYears,'outsider',org),denied);
});
test('roster returns real school registrations only and excludes private canonical fields',async()=>{
  const f=await admitted();
  f.data.set('people/unregistered',{schemaVersion:1,personId:'unregistered',kind:'learner',status:'active',displayName:'Other child'});
  const result=await f.op(listSchoolRoster,'head',{organisationId:org,yearId});
  assert.equal(result.students.length,1);
  assert.equal(result.students[0].displayName,'Synthetic Learner');
  assert.equal(result.students[0].admissionNumber,'TS-C1-0001');
  assert.equal(result.sections[0].sectionId,sectionId);
  assert(!('privateNote' in result.students[0]));
  assert(!('guardianPersonId' in result.students[0]));
});
test('closed year and withdrawn student remain visible without global identity edits',async()=>{
  const f=await admitted();await change(f,{...lifecycle,action:'withdraw'});await f.close();
  const result=await f.op(listSchoolRoster,'head',{organisationId:org,yearId});
  assert.equal(result.year.status,'closed');assert.equal(result.students[0].status,'withdrawn');
});
test('revoked head and cross-centre roster requests deny before returning student data',async()=>{
  const f=await admitted();
  await assert.rejects(f.op(listSchoolRoster,'head',{organisationId:other,yearId}),denied);
  const m='organisationMemberships/'+keys.membership('headP',org);
  f.data.set(m,{...f.data.get(m),status:'inactive'});
  await assert.rejects(f.op(listSchoolRoster,'head',{organisationId:org,yearId}),denied);
});
test('directory fails closed on mismatched registration scope or missing section',async()=>{
  const f=await admitted();const original=f.data.get(registrationDoc);
  f.data.set(registrationDoc,{...original,organisationId:other});
  await assert.rejects(f.op(listSchoolRoster,'head',{organisationId:org,yearId}),failed);
  f.data.set(registrationDoc,{...original,sectionId:'MISSING'});
  await assert.rejects(f.op(listSchoolRoster,'head',{organisationId:org,yearId}),failed);
});
function populateRoster(f,count){
  const registration=f.data.get(registrationDoc),person=f.data.get('people/child');
  for(let i=0;i<count;i++){
    const learnerPersonId='student-'+String(i).padStart(4,'0');
    f.data.set('people/'+learnerPersonId,{...person,personId:learnerPersonId,displayName:i===count-1?'Last unique match':'Student '+i});
    f.data.set(base+'/yearRegistrations/'+learnerPersonId,{...registration,learnerPersonId,admissionNumber:'TS-C1-'+String(i+2).padStart(4,'0')});
  }
}
test('roster pages beyond 200 registrations without gaps, duplicates or false totals',async()=>{
  const f=await admitted();populateRoster(f,230);
  const seen=[];let afterId=null;let pages=0;
  do{
    const page=await f.op(listSchoolRoster,'head',{organisationId:org,yearId,afterId});
    assert(page.students.length<=25);assert(page.scannedCount<=25);
    seen.push(...page.students.map(s=>s.learnerPersonId));afterId=page.nextCursor;pages++;
    assert(pages<=10);
  }while(afterId!==null);
  assert.equal(seen.length,231);assert.equal(new Set(seen).size,231);assert.equal(seen.at(-1),'student-0229');
});
test('bounded canonical-name search continues after empty batches and reaches the final match',async()=>{
  const f=await admitted();populateRoster(f,230);
  const filter={organisationId:org,yearId,search:'last unique'};
  const p1=await f.op(listSchoolRoster,'head',{...filter,afterId:null});
  assert.equal(p1.students.length,0);assert.equal(p1.scannedCount,100);assert(p1.nextCursor);
  const p2=await f.op(listSchoolRoster,'head',{...filter,afterId:p1.nextCursor});
  assert.equal(p2.students.length,0);assert.equal(p2.scannedCount,100);assert(p2.nextCursor);
  const p3=await f.op(listSchoolRoster,'head',{...filter,afterId:p2.nextCursor});
  assert.equal(p3.students.length,1);assert.equal(p3.students[0].learnerPersonId,'student-0229');assert.equal(p3.nextCursor,null);
});
test('filtered page cursor advances from last displayed match without skipping later matches',async()=>{
 const f=await admitted();populateRoster(f,70);
 const filter={organisationId:org,yearId,search:'student',status:'registered',sectionId};
 const p1=await f.op(listSchoolRoster,'head',filter);
 assert.equal(p1.students.length,25);assert.equal(p1.scannedCount,26);assert.equal(p1.nextCursor,'student-0024');
 const p2=await f.op(listSchoolRoster,'head',{...filter,afterId:p1.nextCursor});
 assert.equal(p2.students[0].learnerPersonId,'student-0025');
 const p3=await f.op(listSchoolRoster,'head',{...filter,afterId:p2.nextCursor});
 assert.equal(p3.students.length,19);assert.equal(p3.nextCursor,null);
});
test('roster filters are scoped and invalid cursor, section or status are rejected',async()=>{
 const f=await admitted();
 const filter={organisationId:org,yearId};
 assert.equal((await f.op(listSchoolRoster,'head',{...filter,search:'ts-c1-0001'})).students.length,1);
 assert.equal((await f.op(listSchoolRoster,'head',{...filter,status:'withdrawn'})).students.length,0);
 await assert.rejects(f.op(listSchoolRoster,'head',{...filter,sectionId:'MISSING'}),invalid);
 await assert.rejects(f.op(listSchoolRoster,'head',{...filter,afterId:'../bad'}),invalid);
 await assert.rejects(f.op(listSchoolRoster,'head',{...filter,status:'forged'}),invalid);
 await assert.rejects(f.op(listSchoolRoster,'head',{...filter,organisationId:other,afterId:'child'}),denied);
});

const familyInput={organisationId:org,email:'guardian@example.test'};
async function familyReady(){
  const f=await ready();
  f.data.set('users/guardianUid',{uid:'guardianUid',userId:'guardianUid',email:familyInput.email,role:'parent',status:'active',canonicalPersonId:'guardian',phone:'private'});
  f.data.set('people/guardian',{...f.data.get('people/guardian'),displayName:'Synthetic Guardian'});
  const authId=keys.auth('guardianUid'),roleId=authority.parentRoleKey('guardian');
  f.data.set('authIdentities/'+authId,{schemaVersion:1,authIdentityId:authId,provider:'firebase',providerSubject:'guardianUid',personId:'guardian',status:'active'});
  f.data.set('roleAssignments/'+roleId,{schemaVersion:1,roleAssignmentId:roleId,personId:'guardian',role:'parent',scopeType:'global',scopeId:null,status:'active'});
  return f;
}
test('family request uses exact email and centre and rejects extra authority fields',()=>{
  assert.deepEqual(parseSisFamilyRequest({...familyInput,email:' Guardian@Example.Test '}),familyInput);
  for(const input of [null,[],{...familyInput,uid:'admin'},{...familyInput,role:'admin'},{...familyInput,email:'guardian'},{...familyInput,organisationId:'../bad'},{...familyInput,email:'a@example.test\u0000'}])assert.equal(parseSisFamilyRequest(input),null);
});
test('family review resolves a decoupled parent UID and canonical person, returning only linked learners',async()=>{
  const f=await familyReady();
  f.data.set('people/unrelated',{schemaVersion:1,personId:'unrelated',kind:'learner',status:'active',displayName:'Unrelated'});
  const before=structuredClone([...f.data]);
  const result=await f.op(reviewSchoolFamily,'admin',familyInput);
  assert.deepEqual(result,{parent:{accountUid:'guardianUid',personId:'guardian',displayName:'Synthetic Guardian'},learners:[{personId:'child',displayName:'Synthetic Learner',relationshipType:'parent',eligible:true}]});
  assert.deepEqual([...f.data],before);
});
test('family discovery is central admin only even when a head has the exact email',async()=>{
  const f=await familyReady();
  await assert.rejects(f.op(reviewSchoolFamily,'head',familyInput),denied);
  await assert.rejects(f.op(reviewSchoolFamily,'outsider',familyInput),denied);
  const roleId=keys.role('adminP','admin');
  f.data.set('roleAssignments/'+roleId,{...f.data.get('roleAssignments/'+roleId),status:'inactive'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),denied);
});
test('exact no-match returns null and ambiguous or inconsistent parent mappings fail closed',async()=>{
  const f=await familyReady();
  assert.equal(await f.op(reviewSchoolFamily,'admin',{...familyInput,email:'missing@example.test'}),null);
  const user=f.data.get('users/guardianUid');
  f.data.set('users/duplicate',{...user,uid:'duplicate',userId:'duplicate'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),failed);
  f.data.delete('users/duplicate');
  f.data.set('users/guardianUid',{...user,canonicalPersonId:'different'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),failed);
});
test('disabled canonical parent or revoked parent role prevents review',async()=>{
  const f=await familyReady();const a='authIdentities/'+keys.auth('guardianUid'),r='roleAssignments/'+authority.parentRoleKey('guardian');
  const auth=f.data.get(a);f.data.set(a,{...auth,status:'disabled'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),failed);
  f.data.set(a,auth);f.data.set(r,{...f.data.get(r),status:'inactive'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),failed);
});
test('ended guardian links are excluded and inactive learners cannot be selected for admission',async()=>{
  const f=await familyReady();const link=f.data.get(f.guardianPath);
  f.data.set(f.guardianPath,{...link,status:'ended'});
  assert.deepEqual((await f.op(reviewSchoolFamily,'admin',familyInput)).learners,[]);
  f.data.set(f.guardianPath,link);
  for(const key of ['people/child','learnerProfiles/child'])f.data.set(key,{...f.data.get(key),status:'archived'});
  assert.equal((await f.op(reviewSchoolFamily,'admin',familyInput)).learners[0].eligible,false);
});
test('forged guardian links and excessive family size fail closed',async()=>{
  const f=await familyReady();
  f.data.set(f.guardianPath,{...f.data.get(f.guardianPath),learnerPersonId:'wrong'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),failed);
  for(let i=0;i<50;i++)f.data.set('guardianRelationships/extra'+i,{guardianPersonId:'guardian'});
  await assert.rejects(f.op(reviewSchoolFamily,'admin',familyInput),failed);
});

const intake={organisationId:org,yearId,sectionId,intakeId:'INT-001',learnerName:'Synthetic Learner',guardianName:'Synthetic Guardian',guardianEmail:'guardian@example.test',admissionDate:'2026-12-04',contactPermissionConfirmed:true};
const intakeKey=base+'/admissionIntakes/'+intake.intakeId;
const intakeRef={organisationId:org,yearId,intakeId:intake.intakeId};
const intakeList={organisationId:org,yearId,afterId:null};
const intakeReview={...intakeRef,learnerPersonId:'child',guardianPersonId:'guardian',relationshipType:'parent',reviewConfirmed:true};
test('centre head can submit a family intake without creating canonical identities or a registration',async()=>{
 const f=await ready();const before=structuredClone([...f.data].filter(([key])=>!key.startsWith('ownedSchoolCentres/')));
 assert.deepEqual(await f.op(submitSchoolIntake,'head',intake),{intakeId:intake.intakeId,changed:true});
 assert.deepEqual(await f.op(submitSchoolIntake,'head',intake),{intakeId:intake.intakeId,changed:false});
 assert.deepEqual([...f.data].filter(([key])=>!key.startsWith('ownedSchoolCentres/')),before);
 assert(!f.data.has(base+'/yearRegistrations/child'));
 assert.equal(f.data.get(intakeKey).createdBy,'headP');
 assert.equal((await f.op(listSchoolIntakes,'admin',intakeList)).rows[0].status,'submitted');
});
test('intake fails on changed duplicate retry, missing consent, invalid placement or closed year',async()=>{
 const f=await ready();
 await assert.rejects(f.op(submitSchoolIntake,'head',{...intake,contactPermissionConfirmed:false}),invalid);
 await assert.rejects(f.op(submitSchoolIntake,'head',{...intake,sectionId:'MISSING'}),failed);
 await assert.rejects(f.op(submitSchoolIntake,'head',{...intake,admissionDate:'2028-01-01'}),failed);
 await f.op(submitSchoolIntake,'head',intake);
 await assert.rejects(f.op(submitSchoolIntake,'head',{...intake,learnerName:'Other name'}),duplicate);
 await f.close();
 await assert.rejects(f.op(submitSchoolIntake,'head',{...intake,intakeId:'INT-002'}),failed);
});
test('intake read, create, cancel and approval enforce centre and current role scope',async()=>{
 const f=await ready();await f.op(submitSchoolIntake,'head',intake);
 for(const [fn,input] of [[submitSchoolIntake,intake],[listSchoolIntakes,intakeList],[cancelSchoolIntake,intakeRef],[approveSchoolIntake,intakeReview]])await assert.rejects(f.op(fn,'outsider',input),denied);
 await assert.rejects(f.op(listSchoolIntakes,'head',{...intakeList,organisationId:other}),denied);
 await assert.rejects(f.op(approveSchoolIntake,'head',intakeReview),denied);
 const roleId=keys.role('headP','schoolAdmin',org);f.data.set('roleAssignments/'+roleId,{...f.data.get('roleAssignments/'+roleId),status:'inactive'});
 await assert.rejects(f.op(listSchoolIntakes,'head',intakeList),denied);
});
test('approval links the submitted placement atomically to current canonical identities and redacts intake contact fields',async()=>{
 const f=await ready();await f.op(submitSchoolIntake,'head',intake);
 assert.deepEqual(await f.op(approveSchoolIntake,'admin',intakeReview),{approvalId:intake.intakeId});
 const record=f.data.get(intakeKey);
 assert.equal(record.status,'linked');assert.equal(record.guardianEmail,null);assert.equal(record.learnerName,null);assert.equal(record.guardianName,null);
 const approval=f.data.get('ownedSchoolCentres/'+org+'/admissionApprovals/'+intake.intakeId);
 assert.equal(approval.sectionId,sectionId);assert.equal(approval.admissionDate,intake.admissionDate);assert.equal(approval.learnerPersonId,'child');
 assert.equal((await f.op(listSchoolIntakes,'head',intakeList)).rows[0].status,'approved');
 await assert.rejects(f.op(approveSchoolIntake,'admin',intakeReview),failed);
 await f.op(completeSchoolAdmission,'head',{organisationId:org,approvalId:intake.intakeId});
 const row=(await f.op(listSchoolIntakes,'head',intakeList)).rows[0];
 assert.equal(row.status,'consumed');assert(!('guardianEmail' in row));
 assert.equal(f.data.get(base+'/yearRegistrations/child').admissionNumber,'TS-C1-0001');
});
test('intake approval rechecks guardian identity, review confirmation and current academic scope',async()=>{
 const f=await ready();await f.op(submitSchoolIntake,'head',intake);
 await assert.rejects(f.op(approveSchoolIntake,'admin',{...intakeReview,reviewConfirmed:false}),invalid);
 f.data.set(f.guardianPath,{...f.data.get(f.guardianPath),status:'ended'});
 await assert.rejects(f.op(approveSchoolIntake,'admin',intakeReview),failed);
 assert.equal(f.data.get(intakeKey).status,'submitted');
 assert(!f.data.has('ownedSchoolCentres/'+org+'/admissionApprovals/'+intake.intakeId));
});
test('cancellation is idempotent, redacts contact details and cannot cancel an approved request',async()=>{
 const f=await ready();await f.op(submitSchoolIntake,'head',intake);
 assert.deepEqual(await f.op(cancelSchoolIntake,'head',intakeRef),{changed:true});
 assert.deepEqual(await f.op(cancelSchoolIntake,'head',intakeRef),{changed:false});
 assert.equal(f.data.get(intakeKey).guardianEmail,null);
 const cancelled=(await f.op(listSchoolIntakes,'head',intakeList)).rows[0];
 assert.equal(cancelled.status,'cancelled');assert(!('learnerName' in cancelled));
 await assert.rejects(f.op(approveSchoolIntake,'admin',intakeReview),failed);
 const next={...intake,intakeId:'INT-002'};
 await f.op(submitSchoolIntake,'head',next);
 await f.op(approveSchoolIntake,'admin',{...intakeReview,intakeId:next.intakeId});
 await assert.rejects(f.op(cancelSchoolIntake,'head',{...intakeRef,intakeId:next.intakeId}),failed);
 await f.op(revokeSchoolAdmission,'admin',{organisationId:org,approvalId:next.intakeId});
 assert.equal((await f.op(listSchoolIntakes,'head',intakeList)).rows[1].status,'revoked');
});
test('intake queue pages without silently truncating history and fails closed on forged scope',async()=>{
 const f=await ready();
 for(let i=0;i<28;i++)await f.op(submitSchoolIntake,'head',{...intake,intakeId:'INT-'+String(i).padStart(3,'0')});
 const first=await f.op(listSchoolIntakes,'head',intakeList);
 assert.equal(first.rows.length,25);assert.equal(first.nextCursor,'INT-024');
 const second=await f.op(listSchoolIntakes,'head',{...intakeList,afterId:first.nextCursor});
 assert.equal(second.rows.length,3);assert.equal(second.nextCursor,null);
 const path=base+'/admissionIntakes/INT-000';
 f.data.set(path,{...f.data.get(path),organisationId:other});
 await assert.rejects(f.op(listSchoolIntakes,'head',intakeList),failed);
});

const schoolProfileScope={organisationId:org,yearId,learnerPersonId:'child'};
const schoolDetailsUpdate={...schoolProfileScope,expectedRevision:0,preferredLanguage:'Telugu',emergencyContact:{name:'Synthetic Contact',phone:'+919876543210',relationship:'Aunt'},contactPermissionConfirmed:true};
const schoolGuardianNomination={...schoolProfileScope,expectedRevision:0,contactGuardian:{guardianPersonId:'guardian',relationshipType:'parent'},reviewConfirmed:true};
async function profileReady(){
 const f=await ready();await f.register();f.data.set('people/guardian',{...f.data.get('people/guardian'),displayName:'Synthetic Guardian'});return f;
}
test('head can save year-local contact details without modifying canonical identity or granting access',async()=>{
 const f=await profileReady();const before=structuredClone([...f.data].filter(([key])=>!key.startsWith('ownedSchoolCentres/')));
 assert.equal((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details.revision,0);
 assert.deepEqual(await f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate),{revision:1});
 const profile=await f.op(readSchoolStudentProfile,'head',schoolProfileScope);
 assert.equal(profile.details.preferredLanguage,'Telugu');assert.deepEqual(profile.details.emergencyContact,schoolDetailsUpdate.emergencyContact);
 assert.deepEqual(profile.eligibleGuardians,[]);assert.equal(profile.canNominate,false);
 assert.deepEqual([...f.data].filter(([key])=>!key.startsWith('ownedSchoolCentres/')),before);
 await assert.rejects(f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate),failed);
 assert.deepEqual(await f.op(updateSchoolStudentDetails,'head',{...schoolDetailsUpdate,expectedRevision:1,emergencyContact:null,preferredLanguage:null}),{revision:2});
 assert.equal((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details.emergencyContact,null);
});
test('central admin alone can nominate an existing active canonical guardian; head sees only nomination',async()=>{
 const f=await profileReady();
 assert.deepEqual((await f.op(readSchoolStudentProfile,'admin',schoolProfileScope)).eligibleGuardians,[{guardianPersonId:'guardian',relationshipType:'parent',displayName:'Synthetic Guardian'}]);
 await assert.rejects(f.op(nominateSchoolGuardian,'head',schoolGuardianNomination),denied);
 await assert.rejects(f.op(nominateSchoolGuardian,'admin',{...schoolGuardianNomination,contactGuardian:{guardianPersonId:'outsiderP',relationshipType:'parent'}}),failed);
 assert.deepEqual(await f.op(nominateSchoolGuardian,'admin',schoolGuardianNomination),{revision:1});
 const profile=await f.op(readSchoolStudentProfile,'head',schoolProfileScope);
 assert.equal(profile.contactGuardian.displayName,'Synthetic Guardian');
 assert.deepEqual(profile.eligibleGuardians,[]);
 assert(!('contactGuardian' in profile.details));
 assert.deepEqual(await f.op(nominateSchoolGuardian,'admin',{...schoolGuardianNomination,expectedRevision:1,contactGuardian:null}),{revision:2});
 assert.equal((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).contactGuardian,null);
});
test('ended guardian relationship invalidates the nomination on read without exposing stale identity',async()=>{
 const f=await profileReady();await f.op(nominateSchoolGuardian,'admin',schoolGuardianNomination);
 f.data.set(f.guardianPath,{...f.data.get(f.guardianPath),status:'ended'});
 const profile=await f.op(readSchoolStudentProfile,'head',schoolProfileScope);
 assert.equal(profile.contactGuardian,null);assert.equal(profile.guardianNeedsReview,true);
 assert.deepEqual((await f.op(readSchoolStudentProfile,'admin',schoolProfileScope)).eligibleGuardians,[]);
});
test('profile requires centre membership and existing registration before contact access',async()=>{
 const f=await ready();
 await assert.rejects(f.op(readSchoolStudentProfile,'head',schoolProfileScope),{code:'not-found'});
 await f.register();
 await assert.rejects(f.op(readSchoolStudentProfile,'outsider',schoolProfileScope),denied);
 await assert.rejects(f.op(readSchoolStudentProfile,'head',{...schoolProfileScope,organisationId:other}),denied);
 const role=keys.role('headP','schoolAdmin',org);f.data.set('roleAssignments/'+role,{...f.data.get('roleAssignments/'+role),status:'inactive'});
 await assert.rejects(f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate),denied);
});
test('closed year keeps registration summary but suppresses operational contacts and edits',async()=>{
 const f=await profileReady();await f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate);await f.close();
 const profile=await f.op(readSchoolStudentProfile,'head',schoolProfileScope);
 assert.equal(profile.details,null);assert.equal(profile.contactGuardian,null);
 await assert.rejects(f.op(updateSchoolStudentDetails,'head',{...schoolDetailsUpdate,expectedRevision:1}),failed);
});
test('profile validates confirmation, phone, and shared optimistic revision across contact and guardian operations',async()=>{
 const f=await profileReady();
 await assert.rejects(f.op(updateSchoolStudentDetails,'head',{...schoolDetailsUpdate,contactPermissionConfirmed:false}),invalid);
 await assert.rejects(f.op(updateSchoolStudentDetails,'head',{...schoolDetailsUpdate,emergencyContact:{...schoolDetailsUpdate.emergencyContact,phone:'123'}}),invalid);
 await f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate);
 await assert.rejects(f.op(nominateSchoolGuardian,'admin',schoolGuardianNomination),failed);
 assert.deepEqual(await f.op(nominateSchoolGuardian,'admin',{...schoolGuardianNomination,expectedRevision:1}),{revision:2});
 assert.equal((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details.preferredLanguage,'Telugu');
});

test('uncompleted approvals do not allocate or consume student numbers',async()=>{
 const f=await ready();await approve(f);assert(!f.data.has('ownedSchoolCentres/'+org+'/admissionCounters/student'));await revoke(f);
 await approve(f,'admin',{...approval,approvalId:'APP-02'});assert.equal((await complete(f,'head',{organisationId:org,approvalId:'APP-02'})).admissionNumber,'TS-C1-0001');
});
test('same canonical learner receives a distinct permanent number in another centre',async()=>{
 const f=await admitted();await f.createYear('admin',{...year,organisationId:other});await f.createSection('admin',{...section,organisationId:other});
 await f.register('admin',{...admission,organisationId:other});
 assert.equal((await f.get('admin',{...lookup,organisationId:other})).admissionNumber,'TS-C2-0001');
 assert.equal((await f.get()).admissionNumber,'TS-C1-0001');
});
test('existing issued number is retained; an unissued legacy approval number is not an allocation instruction',async()=>{
 const f=await ready();const claim={schemaVersion:1,organisationId:org,learnerPersonId:'child',admissionNumber:'LEGACY-77'};
 f.data.set('ownedSchoolCentres/'+org+'/admissionNumbers/LEGACY-77',claim);f.data.set('ownedSchoolCentres/'+org+'/learnerAdmissionNumbers/child',claim);
 await approve(f);assert.equal((await complete(f)).admissionNumber,'LEGACY-77');assert(!f.data.has('ownedSchoolCentres/'+org+'/admissionCounters/student'));
 const g=await ready();await approve(g);g.data.set(approvalDoc,{...g.data.get(approvalDoc),admissionNumber:'UNISSUED-123'});
 assert.equal((await complete(g)).admissionNumber,'TS-C1-0001');
});
test('counter increments beyond four digits and fails closed on malformed or conflicting counters',async()=>{
 const f=await ready();await approve(f);
 const path='ownedSchoolCentres/'+org+'/admissionCounters/student';
 const counter={schemaVersion:1,organisationId:org,prefix:'TS-C1-',lastSequence:9999};
 f.data.set(path,{...counter,prefix:'TS-C2-'});await assert.rejects(complete(f),failed);
 f.data.set(path,{...counter,lastSequence:-1});await assert.rejects(complete(f),failed);
 f.data.set(path,counter);assert.equal((await complete(f)).admissionNumber,'TS-C1-10000');
});

const yearCorrection={...year,label:'Academic year 2026–27',expectedLabel:year.label,expectedStartDate:year.startDate,expectedEndDate:year.endDate};
const sectionCorrection={...section,className:'Nursery',sectionName:'Lotus',expectedClassName:section.className,expectedSectionName:section.sectionName};
test('head can correct unused academic year dates and labels without changing the stable ID',async()=>{
 const f=await ready();
 const result=await f.op(editSchoolYear,'head',{...yearCorrection,startDate:'2026-06-15',endDate:'2027-03-15'});
 assert.equal(result.yearId,yearId);assert.equal(result.label,yearCorrection.label);assert.equal(result.startDate,'2026-06-15');assert.equal(f.data.get(base).updatedBy,'headP');
 await assert.rejects(f.op(editSchoolYear,'head',yearCorrection),failed);
});
test('academic year date expansion preserves existing registration and permanent admission number',async()=>{
 const f=await admitted();const before=structuredClone(f.data.get(registrationDoc));
 await assert.rejects(f.op(editSchoolYear,'head',{...yearCorrection,startDate:'2026-12-05'}),failed);
 const changed=await f.op(editSchoolYear,'head',{...yearCorrection,startDate:'2026-05-01',endDate:'2027-04-01'});
 assert.equal(changed.startDate,'2026-05-01');
 assert.deepEqual(f.data.get(registrationDoc),before);
 assert.equal((await f.get()).admissionNumber,'TS-C1-0001');
});
test('pending intake or approval prevents narrowing academic dates even without enrolled students',async()=>{
 const f=await ready();await f.op(submitSchoolIntake,'head',intake);
 await assert.rejects(f.op(editSchoolYear,'head',{...yearCorrection,endDate:'2027-02-28'}),failed);
 const g=await ready();await approve(g);
 await assert.rejects(g.op(editSchoolYear,'head',{...yearCorrection,endDate:'2027-02-28'}),failed);
 await revoke(g);
 await assert.rejects(g.op(editSchoolYear,'head',{...yearCorrection,endDate:'2027-02-28'}),failed);
});
test('section correction changes labels only, keeps registration identity, and rejects stale corrections',async()=>{
 const f=await admitted();const before=structuredClone(f.data.get(registrationDoc));
 const result=await f.op(editSchoolSection,'head',sectionCorrection);
 assert.equal(result.sectionId,sectionId);assert.equal(result.sectionName,'Lotus');
 assert.equal((await f.get()).sectionName,'Lotus');
 assert.deepEqual(f.data.get(registrationDoc),before);
 await assert.rejects(f.op(editSchoolSection,'head',sectionCorrection),failed);
});
test('academic corrections reject unauthorized scope, closed years and malformed dates',async()=>{
 const f=await ready();
 await assert.rejects(f.op(editSchoolYear,'outsider',yearCorrection),denied);
 await assert.rejects(f.op(editSchoolSection,'head',{...sectionCorrection,organisationId:other}),denied);
 await assert.rejects(f.op(editSchoolYear,'head',{...yearCorrection,endDate:'2026-05-01'}),invalid);
 await f.close();
 await assert.rejects(f.op(editSchoolYear,'admin',yearCorrection),failed);
 await assert.rejects(f.op(editSchoolSection,'head',sectionCorrection),failed);
});

const importedRow={sourceReference:'OLD-001',learnerName:'Synthetic Learner',guardianName:'Synthetic Guardian',guardianEmail:'guardian@example.test',sectionId,admissionDate:'2026-12-04'};
const importInput={organisationId:org,yearId,rows:[importedRow],contactPermissionConfirmed:true,preview:true};
test('migration preview is read-only and staging creates intake only; exact retries skip existing source rows',async()=>{
 const f=await ready(),before=structuredClone([...f.data]);
 const preview=await f.op(importSchoolIntakes,'admin',importInput);
 assert.equal(preview.newCount,1);assert.equal(preview.preview,true);assert.deepEqual([...f.data],before);
 const result=await f.op(importSchoolIntakes,'admin',{...importInput,preview:false});
 assert.equal(result.rows[0].intakeId,preview.rows[0].intakeId);assert.equal(result.newCount,1);
 const added=[...f.data].filter(([path])=>!new Map(before).has(path));
 assert.equal(added.length,1);assert.equal(added[0][1].sourceReference,'OLD-001');assert.equal(added[0][1].status,'submitted');
 const after=structuredClone([...f.data]);
 const retry=await f.op(importSchoolIntakes,'admin',{...importInput,preview:false});
 assert.equal(retry.existingCount,1);assert.equal(retry.newCount,0);assert.deepEqual([...f.data],after);
 assert.equal((await f.op(listSchoolIntakes,'head',{organisationId:org,yearId,afterId:null})).rows[0].sourceReference,'OLD-001');
});
test('migration staging rejects changed source rows and duplicates atomically, permits distinct siblings',async()=>{
 const f=await ready();
 const sibling={...importedRow,sourceReference:'OLD-002',learnerName:'Synthetic Sibling'};
 await f.op(importSchoolIntakes,'admin',{...importInput,rows:[importedRow,sibling],preview:false});
 const before=structuredClone([...f.data]),newRow={...sibling,sourceReference:'OLD-003',learnerName:'Another learner'};
 for(const rows of [[newRow,{...importedRow,learnerName:'Changed'}],[newRow,newRow],[newRow,{...newRow,sourceReference:'OLD-004'}]])await assert.rejects(f.op(importSchoolIntakes,'admin',{...importInput,rows,preview:false}),duplicate);
 assert.deepEqual([...f.data],before);
});
test('migration enforces central admin, school scope, open year, placement, dates and confirmation',async()=>{
 const f=await ready(),before=structuredClone([...f.data]);
 await assert.rejects(f.op(importSchoolIntakes,'head',importInput),denied);
 await assert.rejects(f.op(importSchoolIntakes,'outsider',importInput),denied);
 await assert.rejects(f.op(importSchoolIntakes,'admin',{...importInput,contactPermissionConfirmed:false}),invalid);
 for(const changed of [{sectionId:'MISSING'},{admissionDate:'2027-05-01'}])await assert.rejects(f.op(importSchoolIntakes,'admin',{...importInput,rows:[importedRow,{...importedRow,sourceReference:'OLD-002',learnerName:'Sibling',...changed}],preview:false}),failed);
 assert.deepEqual([...f.data],before);
 await f.close();await assert.rejects(f.op(importSchoolIntakes,'admin',importInput),failed);
});
test('imported rows follow existing approval and registration flow with permanent automatic number and source replay protection',async()=>{
 const f=await ready();
 const staged=await f.op(importSchoolIntakes,'admin',{...importInput,preview:false});
 const intakeId=staged.rows[0].intakeId;
 await f.op(approveSchoolIntake,'admin',{organisationId:org,yearId,intakeId,learnerPersonId:'child',guardianPersonId:'guardian',relationshipType:'parent',reviewConfirmed:true});
 const registered=await f.op(completeSchoolAdmission,'head',{organisationId:org,approvalId:intakeId});
 assert.equal(registered.admissionNumber,'TS-C1-0001');
 const replay=await f.op(importSchoolIntakes,'admin',{...importInput,preview:false});assert.equal(replay.existingCount,1);
 const listed=await f.op(listSchoolIntakes,'head',{organisationId:org,yearId,afterId:null});
 assert.equal(listed.rows[0].status,'consumed');assert.equal(listed.rows[0].sourceReference,'OLD-001');assert.equal(listed.rows[0].guardianEmail,undefined);
});
test('cancelled migration source references are never silently revived',async()=>{
 const f=await ready(),result=await f.op(importSchoolIntakes,'admin',{...importInput,preview:false});
 const intakeId=result.rows[0].intakeId;
 await f.op(cancelSchoolIntake,'head',{organisationId:org,yearId,intakeId});
 const retry=await f.op(importSchoolIntakes,'admin',{...importInput,preview:false});
 assert.equal(retry.existingCount,1);assert.equal((await f.op(listSchoolIntakes,'head',{organisationId:org,yearId,afterId:null})).rows[0].status,'cancelled');
});

const classroomScope={organisationId:org,yearId,sectionId};
const teacherGrant={organisationId:org,targetUid:'outsider',active:true};
const teacherAssign={...classroomScope,teacherPersonId:'outsiderP',active:true};
async function teacherReady(){
 const f=await admitted();
 await f.staff(setSchoolTeacher,'admin',teacherGrant);
 await f.staff(setClassroomTeacher,'head',teacherAssign);
 return f;
}
test('teacher workspace discovers only approved owned centres and open years, with no global role requirement',async()=>{
 const f=await ready();
 assert.deepEqual(await f.staff(listTeacherCentres,'outsider'),[]);
 await f.staff(setSchoolTeacher,'admin',teacherGrant);
 assert.deepEqual((await f.staff(listTeacherCentres,'outsider')).map(c=>c.organisationId),[org]);
 assert.deepEqual((await f.staff(listTeacherYears,'outsider',org)).map(y=>y.yearId),[yearId]);
 await assert.rejects(f.staff(listTeacherYears,'outsider',other),denied);
 await f.close();
 assert.deepEqual(await f.staff(listTeacherYears,'outsider',org),[]);
});
test('teacher sees only assigned classrooms with configured Pre-K, K1 and K2 labels',async()=>{
 const f=await teacherReady();
 await f.createSection('head',{...section,sectionId:'K1-A',className:'K1'});
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 const old=f.data.get(base+'/sections/'+sectionId);
 f.data.set(base+'/sections/'+sectionId,{...old,className:'Pre-K'});
 await f.staff(setClassroomTeacher,'head',{...teacherAssign,sectionId:'K1-A'});
 const classes=await f.staff(listTeacherClassrooms,'outsider',{organisationId:org,yearId});
 assert.deepEqual(classes.map(s=>s.className).sort(),['K1','Pre-K']);
 await assert.rejects(f.staff(readTeacherRoster,'outsider',{...classroomScope,sectionId:'K2-A',afterId:null}),denied);
});
test('teacher roster returns only minimal active student identity for an assigned section',async()=>{
 const f=await teacherReady();
 const result=await f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:null});
 assert.deepEqual(result.students,[{learnerPersonId:'child',displayName:'Synthetic Learner',admissionNumber:'TS-C1-0001'}]);
 assert.equal(result.nextCursor,null);
 await assert.rejects(f.staff(readTeacherRoster,'head',{...classroomScope,afterId:null}),denied);
 const registration=f.data.get(registrationDoc);
 f.data.set(registrationDoc,{...registration,status:'withdrawn'});
 assert.deepEqual((await f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:null})).students,[]);
 f.data.set(registrationDoc,registration);
 f.data.set('people/child',{...f.data.get('people/child'),status:'suspended'});
 assert.deepEqual((await f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:null})).students,[]);
});
test('teacher roster pagination has no duplicate or cross-class students and revocation denies later pages',async()=>{
 const f=await teacherReady();populateRoster(f,40);
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),sectionId:'K2-A'});
 const first=await f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:null});
 assert.equal(first.students.length,25);assert(first.nextCursor);
 const next=await f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:first.nextCursor});
 assert.equal(next.students.length,15);assert.equal(next.nextCursor,null);
 const all=[...first.students,...next.students];
 assert.equal(new Set(all.map(s=>s.learnerPersonId)).size,40);assert(!all.some(s=>s.learnerPersonId==='child'));
 await f.staff(setSchoolTeacher,'admin',{...teacherGrant,active:false});
 assert.deepEqual(await f.staff(listTeacherCentres,'outsider'),[]);
 await assert.rejects(f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:first.nextCursor}),denied);
 await f.staff(setSchoolTeacher,'admin',teacherGrant);
 assert.deepEqual(await f.staff(listTeacherClassrooms,'outsider',{organisationId:org,yearId}),[]);
 await assert.rejects(f.staff(readTeacherRoster,'outsider',{...classroomScope,afterId:null}),denied);
});

const attendanceScope={...classroomScope,mode:'teacher'};
const markPath='ownedSchoolCentres/'+org+'/attendanceDays/2026-12-04/records/child';
const attendanceSave={...attendanceScope,day:'2026-12-04',changes:[{learnerPersonId:'child',status:'present',expectedRevision:0}],correctionReason:null};
test('daily attendance starts unmarked and saves exactly one school-day mark with an immutable event',async()=>{
 const f=await teacherReady();
 const before=await f.staff(readDailyAttendance,'outsider',{...attendanceScope,afterId:null});
 assert.equal(before.students[0].status,null);assert.equal(before.students[0].revision,0);
 assert.deepEqual(await f.staff(saveDailyAttendance,'outsider',attendanceSave),{day:'2026-12-04',changed:1});
 assert.equal(f.data.get(markPath).status,'present');
 assert.equal(f.data.get(markPath+'/events/1').previousStatus,null);
 assert.equal(f.data.get(markPath+'/events/1').createdBy,'outsiderP');
 const after=await f.staff(readDailyAttendance,'head',{...attendanceScope,mode:'management',afterId:null});
 assert.equal(after.students[0].status,'present');assert.equal(after.students[0].revision,1);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',attendanceSave),failed);
 assert.equal((await f.staff(saveDailyAttendance,'outsider',{...attendanceSave,changes:[{...attendanceSave.changes[0],expectedRevision:1}]})).changed,0);
});
test('attendance corrections require a reason and retain old values and actor history',async()=>{
 const f=await teacherReady();await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 const correction={...attendanceSave,mode:'management',changes:[{learnerPersonId:'child',status:'absent',expectedRevision:1}]};
 await assert.rejects(f.staff(saveDailyAttendance,'head',correction),invalid);
 await f.staff(saveDailyAttendance,'head',{...correction,correctionReason:'Confirmed absence with family'});
 assert.equal(f.data.get(markPath).revision,2);assert.equal(f.data.get(markPath).status,'absent');
 assert.equal(f.data.get(markPath+'/events/1').status,'present');
 const event=f.data.get(markPath+'/events/2');assert.equal(event.previousStatus,'present');assert.equal(event.reason,'Confirmed absence with family');assert.equal(event.createdBy,'headP');
 await assert.rejects(f.staff(saveDailyAttendance,'head',{...correction,correctionReason:'stale'}),failed);
});
test('teacher attendance rechecks school and classroom scope, including forged management mode and revoked access',async()=>{
 const f=await teacherReady();
 await assert.rejects(f.staff(readDailyAttendance,'outsider',{...attendanceScope,mode:'management',afterId:null}),denied);
 await assert.rejects(f.staff(saveDailyAttendance,'head',attendanceSave),denied);
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',{...attendanceSave,sectionId:'K2-A'}),denied);
 await f.staff(setSchoolTeacher,'admin',{...teacherGrant,active:false});
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',attendanceSave),denied);
 assert(!f.data.has(markPath));
});
test('attendance batch validates every current student before writing and rejects duplicate or future-day changes',async()=>{
 const f=await teacherReady();
 const before=structuredClone([...f.data]);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',{...attendanceSave,changes:[attendanceSave.changes[0],{learnerPersonId:'unregistered',status:'absent',expectedRevision:0}]}),failed);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',{...attendanceSave,changes:[attendanceSave.changes[0],attendanceSave.changes[0]]}),invalid);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',{...attendanceSave,day:'2026-12-05'}),invalid);
 assert.deepEqual([...f.data],before);
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),admissionDate:'2026-12-05'});
 assert.deepEqual((await f.staff(readDailyAttendance,'outsider',{...attendanceScope,afterId:null})).students,[]);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',attendanceSave),failed);
});
test('same-day classroom transfer cannot create a second attendance record or disclose the original classroom mark',async()=>{
 const f=await teacherReady();await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 await f.staff(setClassroomTeacher,'head',{...teacherAssign,sectionId:'K2-A'});
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),sectionId:'K2-A'});
 const newScope={...attendanceScope,sectionId:'K2-A'};
 const result=await f.staff(readDailyAttendance,'outsider',{...newScope,afterId:null});
 assert.equal(result.students[0].locked,true);assert.equal(result.students[0].status,null);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',{...attendanceSave,...newScope}),failed);
 assert.equal(f.data.get(markPath).status,'present');
});
test('attendance pages are bounded and closed or out-of-range academic years cannot receive marks',async()=>{
 const f=await teacherReady();populateRoster(f,40);
 const page=await f.staff(readDailyAttendance,'outsider',{...attendanceScope,afterId:null});
 assert.equal(page.students.length,25);assert(page.nextCursor);
 const next=await f.staff(readDailyAttendance,'outsider',{...attendanceScope,afterId:page.nextCursor});
 assert.equal(next.students.length,16);assert.equal(next.nextCursor,null);
 await assert.rejects(f.staff(saveDailyAttendance,'outsider',attendanceSave,'2027-05-01'),failed);
 await f.close();
 await assert.rejects(f.staff(saveDailyAttendance,'head',{...attendanceSave,mode:'management'}),failed);
});

const reportScope={organisationId:org,yearId};
const reportDayInput={...reportScope,day:'2026-12-04',sectionId:null,afterId:null};
const reportStudentScope={...reportScope,learnerPersonId:'child'};
const reportHistoryInput={...reportStudentScope,day:'2026-12-04'};
test('centre-wide historical report counts only recorded marks and preserves original section after transfer',async()=>{
 const f=await teacherReady();await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),sectionId:'K2-A'});
 const report=await f.staff(readSchoolAttendanceDay,'head',reportDayInput,'2026-12-05');
 assert.equal(report.present,1);assert.equal(report.absent,0);assert.equal(report.marks.length,1);
 assert.equal(report.marks[0].sectionId,sectionId);
 assert.equal(report.sections.find(s=>s.sectionId==='K2-A').present,0);
 assert.equal((await f.staff(readSchoolAttendanceDay,'head',{...reportDayInput,sectionId:'K2-A'},'2026-12-05')).marks.length,0);
 const empty=await f.staff(readSchoolAttendanceDay,'head',{...reportDayInput,day:'2026-12-05'},'2026-12-05');
 assert.equal(empty.present+empty.absent,0);assert.deepEqual(empty.marks,[]);
});
test('monthly report distinguishes missing records from absence and excludes future/pre-admission days',async()=>{
 const f=await teacherReady();await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 await f.staff(saveDailyAttendance,'outsider',{...attendanceSave,day:'2026-12-05',changes:[{learnerPersonId:'child',status:'absent',expectedRevision:0}]},'2026-12-05');
 const r=await f.staff(readStudentAttendanceMonth,'head',{...reportStudentScope,month:'2026-12'},'2026-12-06');
 assert.equal(r.present,1);assert.equal(r.absent,1);assert.equal(r.recordedDays,2);
 assert.deepEqual(r.days.map(d=>[d.day,d.status]),[['2026-12-04','present'],['2026-12-05','absent'],['2026-12-06',null]]);
});
test('historical corrections preserve original classroom and complete revision chain; stale writes fail',async()=>{
 const f=await teacherReady();await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),sectionId:'K2-A'});
 const change={...reportHistoryInput,status:'absent',expectedRevision:1,reason:'Verified historical correction'};
 assert.deepEqual(await f.staff(correctHistoricalAttendance,'head',change,'2026-12-06'),{day:'2026-12-04',revision:2,changed:true});
 const history=await f.staff(readAttendanceHistory,'admin',reportHistoryInput,'2026-12-06');
 assert.equal(history.sectionId,sectionId);assert.equal(history.status,'absent');
 assert.deepEqual(history.events.map(e=>[e.revision,e.previousStatus,e.status,e.actorPersonId]),[[1,null,'present','outsiderP'],[2,'present','absent','headP']]);
 assert.equal(history.events[1].reason,change.reason);
 await assert.rejects(f.staff(correctHistoricalAttendance,'head',change,'2026-12-06'),failed);
});
test('historical reporting is management scoped and closed years allow read but not correction',async()=>{
 const f=await teacherReady();await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 await assert.rejects(f.staff(readSchoolAttendanceDay,'outsider',reportDayInput),denied);
 await assert.rejects(f.staff(readStudentAttendanceMonth,'head',{...reportStudentScope,organisationId:other,month:'2026-12'}),denied);
 await assert.rejects(f.staff(readSchoolAttendanceDay,'head',{...reportDayInput,day:'2026-12-05'}),invalid);
 await f.close();
 assert.equal((await f.staff(readSchoolAttendanceDay,'head',reportDayInput)).yearOpen,false);
 assert.equal((await f.staff(readAttendanceHistory,'head',reportHistoryInput)).yearOpen,false);
 await assert.rejects(f.staff(correctHistoricalAttendance,'head',{...reportHistoryInput,status:'absent',expectedRevision:1,reason:'Review'}),failed);
});
test('historical correction cannot invent a missing mark or overwrite a corrupt revision event',async()=>{
 const f=await teacherReady();
 const correction={...reportHistoryInput,status:'absent',expectedRevision:1,reason:'Review'};
 await assert.rejects(f.staff(correctHistoricalAttendance,'head',correction),failed);
 await f.staff(saveDailyAttendance,'outsider',attendanceSave);
 f.data.set(markPath+'/events/2',{schemaVersion:1});
 await assert.rejects(f.staff(correctHistoricalAttendance,'head',correction),failed);
 assert.equal(f.data.get(markPath).status,'present');
});
test('daily report totals cover all recorded marks independently of paged student list',async()=>{
 const f=await teacherReady();populateRoster(f,40);
 const regs=[...f.data].filter(([path])=>path.startsWith(base+'/yearRegistrations/'));
 for(const [path] of regs){
  const p=path.split('/').at(-1);
  await f.staff(saveDailyAttendance,'outsider',{...attendanceSave,changes:[{learnerPersonId:p,status:'present',expectedRevision:0}]});
 }
 const first=await f.staff(readSchoolAttendanceDay,'head',reportDayInput);
 const second=await f.staff(readSchoolAttendanceDay,'head',{...reportDayInput,afterId:first.nextCursor});
 assert.equal(first.present,41);assert.equal(second.present,41);assert.equal(first.marks.length,25);assert.equal(second.marks.length,16);assert.equal(second.nextCursor,null);
 assert.equal(new Set([...first.marks,...second.marks].map(m=>m.learnerPersonId)).size,41);
});

const feeScope={organisationId:org,yearId};
const feePlan={...feeScope,planId:'PRE-K-V1',sectionId,label:'Synthetic approved structure',items:[{itemId:'F-01',label:'Admission',kind:'admission',dueDate:'2026-12-04',amountPaise:100000},{itemId:'F-02',label:'Tuition instalment',kind:'tuition',dueDate:'2027-01-04',amountPaise:250050}]};
const feeAssignment={...lookup,planId:feePlan.planId,reviewConfirmed:true};
const feeAccount=registrationDoc+'/finance/assessment';
test('central admin creates immutable INR fee structures with exact integer paise totals',async()=>{
 const f=await ready();
 await assert.rejects(f.op(createSchoolFeePlan,'head',feePlan),denied);
 const p=await f.op(createSchoolFeePlan,'admin',feePlan);
 assert.equal(p.currency,'INR');assert.equal(p.totalPaise,350050);
 assert.deepEqual((await f.op(listSchoolFeePlans,'head',feeScope)).plans,[p]);
 await assert.rejects(f.op(createSchoolFeePlan,'admin',{...feePlan,label:'Overwritten'}),duplicate);
 assert.deepEqual((await f.op(listSchoolFeePlans,'head',feeScope)).plans,[p]);
});
test('fee plan validation rejects malformed, duplicate, fractional, out-of-year or excessive amounts',async()=>{
 const f=await ready();const before=structuredClone([...f.data]);
 for(const items of [[],Array(25).fill(feePlan.items[0]),[feePlan.items[0],feePlan.items[0]],[{...feePlan.items[0],amountPaise:1.5}],[{...feePlan.items[0],amountPaise:0}],[{...feePlan.items[0],dueDate:'2027-05-01'}],[{...feePlan.items[0],kind:'tax'}],[{...feePlan.items[0],amountPaise:100000000},feePlan.items[1]]])await assert.rejects(f.op(createSchoolFeePlan,'admin',{...feePlan,items}),invalid);
 assert.deepEqual([...f.data],before);
});
test('head assigns an approved matching classroom fee assessment once, with permanent student number',async()=>{
 const f=await admitted();
 await f.op(createSchoolFeePlan,'admin',feePlan);
 assert.equal((await f.op(readSchoolFeeAssessment,'head',lookup)).assessment,null);
 const result=await f.op(assignSchoolFeePlan,'head',feeAssignment);
 assert.equal(result.changed,true);assert.equal(result.assessment.admissionNumber,'TS-C1-0001');assert.equal(result.assessment.totalPaise,350050);
 assert.equal(f.data.get(feeAccount).createdBy,'headP');
 assert.equal((await f.op(assignSchoolFeePlan,'head',feeAssignment)).changed,false);
 await f.op(createSchoolFeePlan,'admin',{...feePlan,planId:'PRE-K-V2'});
 await assert.rejects(f.op(assignSchoolFeePlan,'head',{...feeAssignment,planId:'PRE-K-V2'}),duplicate);
 assert.equal((await f.op(readSchoolFeeAssessment,'admin',lookup)).assessment.planId,'PRE-K-V1');
});
test('fee assessment remains unchanged after classroom transfer and plan replacement',async()=>{
 const f=await admitted();await f.op(createSchoolFeePlan,'admin',feePlan);
 await f.op(assignSchoolFeePlan,'head',feeAssignment);
 const before=structuredClone(f.data.get(feeAccount));
 await f.createSection('head',{...section,sectionId:'K1-A',className:'K1'});
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),sectionId:'K1-A'});
 await f.op(createSchoolFeePlan,'admin',{...feePlan,planId:'K1-V1',sectionId:'K1-A'});
 assert.deepEqual(f.data.get(feeAccount),before);
 assert.equal((await f.op(readSchoolFeeAssessment,'head',lookup)).assessment.sectionId,sectionId);
 await assert.rejects(f.op(assignSchoolFeePlan,'head',{...feeAssignment,planId:'K1-V1'}),duplicate);
});
test('fee assignment rejects unauthorized scope, missing registration, wrong class and missing approval',async()=>{
 const f=await ready();await f.op(createSchoolFeePlan,'admin',feePlan);
 await assert.rejects(f.op(assignSchoolFeePlan,'head',feeAssignment),{code:'not-found'});
 await f.register();
 await assert.rejects(f.op(readSchoolFeeAssessment,'outsider',lookup),denied);
 await assert.rejects(f.op(listSchoolFeePlans,'head',{...feeScope,organisationId:other}),denied);
 await assert.rejects(f.op(assignSchoolFeePlan,'head',{...feeAssignment,reviewConfirmed:false}),invalid);
 await f.createSection('head',{...section,sectionId:'K2-A',className:'K2'});
 await f.op(createSchoolFeePlan,'admin',{...feePlan,planId:'K2-V1',sectionId:'K2-A'});
 await assert.rejects(f.op(assignSchoolFeePlan,'head',{...feeAssignment,planId:'K2-V1'}),failed);
 assert(!f.data.has(feeAccount));
});
test('closed year is read-only and fee plan dates cannot be invalidated by shrinking year',async()=>{
 const f=await ready();await f.op(createSchoolFeePlan,'admin',feePlan);
 await assert.rejects(f.op(editSchoolYear,'head',{...yearCorrection,endDate:'2026-12-31'}),failed);
 await f.register();await f.op(assignSchoolFeePlan,'head',feeAssignment);await f.close();
 assert.equal((await f.op(readSchoolFeeAssessment,'head',lookup)).yearOpen,false);
 await assert.rejects(f.op(assignSchoolFeePlan,'head',feeAssignment),failed);
 await assert.rejects(f.op(createSchoolFeePlan,'admin',{...feePlan,planId:'NEW'}),failed);
});

const payment={...lookup,operationId:'PAY-001',itemId:'F-01',kind:'payment',amountPaise:40000,method:'cash',reference:null,receivedDate:'2026-12-04',reviewConfirmed:true};
const concession={...lookup,operationId:'CON-001',itemId:'F-02',kind:'concession',amountPaise:50050,reason:'Approved concession',reviewConfirmed:true};
async function feeReady(){const f=await admitted();await f.op(createSchoolFeePlan,'admin',feePlan);await f.op(assignSchoolFeePlan,'head',feeAssignment);return f;}
test('payment ledger derives exact item balances, receipt numbers and overdue totals without changing assessment',async()=>{
 const f=await feeReady(),before=structuredClone(f.data.get(feeAccount));
 const initial=await f.op(readSchoolFeeLedger,'head',lookup);
 assert.equal(initial.balancePaise,350050);assert.equal(initial.paidPaise,0);assert.equal(initial.overduePaise,0);
 const first=await f.op(postSchoolFeeEntry,'head',payment);
 assert.equal(first.entry.receiptNumber,'TS-C1-R-000001');
 const second=await f.op(postSchoolFeeEntry,'head',{...payment,operationId:'PAY-002',amountPaise:60000});
 assert.equal(second.entry.receiptNumber,'TS-C1-R-000002');
 await f.op(postSchoolFeeEntry,'admin',concession);
 const result=await f.op(readSchoolFeeLedger,'head',lookup);
 assert.equal(result.paidPaise,100000);assert.equal(result.concessionPaise,50050);assert.equal(result.balancePaise,200000);
 assert.equal(result.revision,3);assert.equal(result.items[0].balancePaise,0);assert.equal(result.items[1].balancePaise,200000);
 assert.deepEqual(f.data.get(feeAccount),before);
});
test('exact replay returns the same receipt without another financial write; changed operation IDs cannot overwrite',async()=>{
 const f=await feeReady(),first=await f.op(postSchoolFeeEntry,'head',payment),before=structuredClone([...f.data]);
 assert.deepEqual(await f.op(postSchoolFeeEntry,'head',payment),{entry:first.entry,changed:false});
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...payment,amountPaise:1}),duplicate);
 assert.deepEqual([...f.data],before);
});
test('digital reference claims prevent repeated collections even when method or request ID changes',async()=>{
 const f=await feeReady();
 const digital={...payment,method:'upi',reference:'UPI-12345678'};
 await f.op(postSchoolFeeEntry,'head',digital);
 const before=structuredClone([...f.data]);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...digital,operationId:'PAY-002',method:'bank-transfer'}),duplicate);
 assert.deepEqual([...f.data],before);
});
test('concessions are central-admin only, never receipt-bearing, and cannot exceed remaining item balance',async()=>{
 const f=await feeReady();
 await assert.rejects(f.op(postSchoolFeeEntry,'head',concession),denied);
 await assert.rejects(f.op(postSchoolFeeEntry,'admin',{...concession,reason:' '}),invalid);
 await f.op(postSchoolFeeEntry,'head',payment);
 await assert.rejects(f.op(postSchoolFeeEntry,'admin',{...concession,itemId:'F-01',amountPaise:60001}),failed);
 const result=await f.op(postSchoolFeeEntry,'admin',concession);
 assert.equal(result.entry.kind,'concession');assert.equal(result.entry.receiptNumber,undefined);
 assert.equal((await f.op(postSchoolFeeEntry,'admin',concession)).changed,false);
});
test('rejects overpayment, unsupported methods, future dates and missing references before changing records',async()=>{
 const f=await feeReady(),before=structuredClone([...f.data]);
 for(const input of [{...payment,amountPaise:100001},{...payment,itemId:'MISSING'}])await assert.rejects(f.op(postSchoolFeeEntry,'head',input),failed);
 for(const input of [{...payment,method:'upi'},{...payment,method:'card'},{...payment,amountPaise:0},{...payment,receivedDate:'2026-12-05'},{...payment,reference:'CASH-REF'},{...payment,reviewConfirmed:false}])await assert.rejects(f.op(postSchoolFeeEntry,'head',input),invalid);
 assert.deepEqual([...f.data],before);
});
test('school fee ledger respects live scope and closed academic years, including withdrawn student balances',async()=>{
 const f=await feeReady();
 await assert.rejects(f.op(readSchoolFeeLedger,'outsider',lookup),denied);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...payment,organisationId:other}),denied);
 f.data.set(registrationDoc,{...f.data.get(registrationDoc),status:'withdrawn'});
 await f.op(postSchoolFeeEntry,'head',payment);
 await f.close();
 assert.equal((await f.op(readSchoolFeeLedger,'head',lookup)).yearOpen,false);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...payment,operationId:'PAY-002'}),failed);
});
test('corrupt receipt counter or ledger revision fails closed',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 const root='ownedSchoolCentres/'+org;
 f.data.set(root+'/feeCounters/receipt',{...f.data.get(root+'/feeCounters/receipt'),lastSequence:0});
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...payment,operationId:'PAY-002'}),failed);
 f.data.set(feeAccount+'/controls/ledger',{...f.data.get(feeAccount+'/controls/ledger'),revision:9});
 await assert.rejects(f.op(readSchoolFeeLedger,'head',lookup),failed);
});

const reversal={...lookup,operationId:'REV-001',originalOperationId:payment.operationId,reason:'Duplicate bookkeeping entry',reviewConfirmed:true};
const receiptLookup={...lookup,operationId:payment.operationId};
test('receipt is verified from the original ledger and centre-wide receipt claim',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 const r=await f.op(readSchoolPaymentReceipt,'head',receiptLookup);
 assert.equal(r.centreName,'Synthetic School');assert.equal(r.studentName,'Synthetic Learner');assert.equal(r.admissionNumber,'TS-C1-0001');
 assert.equal(r.payment.receiptNumber,'TS-C1-R-000001');assert.equal(r.payment.amountPaise,40000);
 assert.equal(r.itemLabel,'Admission');assert.equal(r.status,'recorded');assert.equal(r.reversalDate,null);
 await assert.rejects(f.op(readSchoolPaymentReceipt,'outsider',receiptLookup),denied);
 await assert.rejects(f.op(readSchoolPaymentReceipt,'head',{...receiptLookup,organisationId:other}),denied);
 f.data.set('ownedSchoolCentres/'+org+'/feeReceipts/'+r.payment.receiptNumber,{...f.data.get('ownedSchoolCentres/'+org+'/feeReceipts/'+r.payment.receiptNumber),amountPaise:1});
 await assert.rejects(f.op(readSchoolPaymentReceipt,'head',receiptLookup),failed);
});
test('admin reversal restores balance, preserves original payment and receipt claim, and displays void receipt',async()=>{
 const f=await feeReady();const p=await f.op(postSchoolFeeEntry,'head',payment);
 const entryPath=feeAccount+'/entries/'+payment.operationId,receiptPath='ownedSchoolCentres/'+org+'/feeReceipts/'+p.entry.receiptNumber;
 const original=structuredClone(f.data.get(entryPath)),receipt=structuredClone(f.data.get(receiptPath));
 await assert.rejects(f.op(reverseSchoolFeePayment,'head',reversal),denied);
 const result=await f.op(reverseSchoolFeePayment,'admin',reversal);
 assert.equal(result.changed,true);assert.equal(result.entry.kind,'reversal');assert.equal(result.entry.amountPaise,40000);assert.equal(result.entry.receiptNumber,p.entry.receiptNumber);
 assert.deepEqual(f.data.get(entryPath),original);assert.deepEqual(f.data.get(receiptPath),receipt);
 const ledger=await f.op(readSchoolFeeLedger,'head',lookup);
 assert.equal(ledger.paidPaise,0);assert.equal(ledger.balancePaise,350050);assert.equal(ledger.revision,2);
 const r=await f.op(readSchoolPaymentReceipt,'head',receiptLookup);assert.equal(r.status,'void');assert.equal(r.reversalDate,'2026-12-04');
 const next=await f.op(postSchoolFeeEntry,'head',{...payment,operationId:'PAY-002'});
 assert.equal(next.entry.receiptNumber,'TS-C1-R-000002');
});
test('reversal retry is idempotent and different requests cannot reverse the same receipt twice',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 const result=await f.op(reverseSchoolFeePayment,'admin',reversal),before=structuredClone([...f.data]);
 assert.deepEqual(await f.op(reverseSchoolFeePayment,'admin',reversal),{entry:result.entry,changed:false});
 await assert.rejects(f.op(reverseSchoolFeePayment,'admin',{...reversal,reason:'Changed'}),duplicate);
 await assert.rejects(f.op(reverseSchoolFeePayment,'admin',{...reversal,operationId:'REV-002'}),duplicate);
 assert.deepEqual([...f.data],before);
});
test('digital reference remains reserved after reversal and concession history is unaffected',async()=>{
 const f=await feeReady();
 await f.op(postSchoolFeeEntry,'head',{...payment,method:'upi',reference:'UPI-12345678'});
 await f.op(postSchoolFeeEntry,'admin',concession);
 await f.op(reverseSchoolFeePayment,'admin',reversal);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...payment,operationId:'PAY-002',method:'upi',reference:'UPI-12345678'}),duplicate);
 const ledger=await f.op(readSchoolFeeLedger,'head',lookup);
 assert.equal(ledger.concessionPaise,50050);assert.equal(ledger.balancePaise,300000);
 await assert.rejects(f.op(reverseSchoolFeePayment,'admin',{...reversal,operationId:'REV-002',originalOperationId:concession.operationId}),failed);
});
test('reversal requires a reason and confirmation, and a closed year allows receipt reads only',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 await assert.rejects(f.op(reverseSchoolFeePayment,'admin',{...reversal,reason:' '}),invalid);
 await assert.rejects(f.op(reverseSchoolFeePayment,'admin',{...reversal,reviewConfirmed:false}),invalid);
 await f.close();await assert.rejects(f.op(reverseSchoolFeePayment,'admin',reversal),failed);
 assert.equal((await f.op(readSchoolPaymentReceipt,'head',receiptLookup)).status,'recorded');
});
test('ledger rejects a tampered reversal that does not match the original payment',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);await f.op(reverseSchoolFeePayment,'admin',reversal);
 const path=feeAccount+'/entries/'+reversal.operationId;
 f.data.set(path,{...f.data.get(path),amountPaise:1});
 await assert.rejects(f.op(readSchoolFeeLedger,'head',lookup),failed);
});

const feeReportScope={organisationId:org,yearId,afterId:null};
test('fee report derives net paid, concessions and balance from the same ledger without writes or payment details',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);await f.op(postSchoolFeeEntry,'admin',concession);await f.op(reverseSchoolFeePayment,'admin',reversal);
 const before=structuredClone([...f.data]),r=await f.op(readSchoolFeeReport,'head',feeReportScope);
 assert.equal(r.currency,'INR');assert.equal(r.asOf,'2026-12-04');assert.equal(r.nextCursor,null);assert.equal(r.students.length,1);
 assert.deepEqual(r.students[0].fees,{totalPaise:350050,paidPaise:0,concessionPaise:50050,balancePaise:300000,overduePaise:0});
 assert.equal(r.students[0].admissionNumber,'TS-C1-0001');assert(!('entries' in r.students[0]));assert(!('privateNote' in r.students[0]));assert.deepEqual([...f.data],before);
});
test('fee report is centre-scoped and keeps unassessed and withdrawn registrations distinct in closed years',async()=>{
 const f=await admitted();await assert.rejects(f.op(readSchoolFeeReport,'outsider',feeReportScope),denied);
 await assert.rejects(f.op(readSchoolFeeReport,'head',{...feeReportScope,organisationId:other}),denied);
 const path=base+'/yearRegistrations/child';
 f.data.set(path,{...f.data.get(path),status:'withdrawn'});await f.close();
 const r=await f.op(readSchoolFeeReport,'head',feeReportScope);
 assert.equal(r.yearOpen,false);assert.equal(r.students[0].status,'withdrawn');assert.equal(r.students[0].fees,null);
});
test('fee report paginates by registration ID without dropping unassessed students',async()=>{
 const f=await admitted(),reg=f.data.get(base+'/yearRegistrations/child');
 for(let i=0;i<11;i++){const id='synthetic-'+String(i).padStart(2,'0');f.data.set(base+'/yearRegistrations/'+id,{...reg,learnerPersonId:id,admissionNumber:undefined});f.data.set('people/'+id,{schemaVersion:1,personId:id,kind:'learner',status:'active',displayName:id});}
 const first=await f.op(readSchoolFeeReport,'head',feeReportScope),next=await f.op(readSchoolFeeReport,'head',{...feeReportScope,afterId:first.nextCursor});
 assert.equal(first.students.length,10);assert.equal(next.students.length,2);assert.equal(next.nextCursor,null);assert.equal(new Set([...first.students,...next.students].map(s=>s.learnerPersonId)).size,12);
});
test('fee report fails closed for invalid ledger rather than showing a misleading balance',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 const path=feeAccount+'/entries/'+payment.operationId;
 f.data.set(path,{...f.data.get(path),amountPaise:999999});
 await assert.rejects(f.op(readSchoolFeeReport,'head',feeReportScope),failed);
});

test('centre fee summary includes all registrations and derives net totals with no writes or personal details',async()=>{
 const f=await feeReady(),reg=f.data.get(base+'/yearRegistrations/child');
 f.data.set(base+'/yearRegistrations/unassessed',{...reg,learnerPersonId:'unassessed',admissionNumber:undefined});
 f.data.set('people/unassessed',{schemaVersion:1,personId:'unassessed',kind:'learner',status:'active',displayName:'Unassessed'});
 await f.op(postSchoolFeeEntry,'head',payment);await f.op(postSchoolFeeEntry,'admin',concession);
 const before=structuredClone([...f.data]),r=await f.op(readSchoolFeeSummary,'head',feeScope);
 assert.deepEqual(r.totals,{totalPaise:350050,paidPaise:40000,concessionPaise:50050,balancePaise:260000,overduePaise:0});
 assert.equal(r.registrationCount,2);assert.equal(r.assessedCount,1);assert.equal(r.unassessedCount,1);assert.equal(r.outstandingCount,1);assert.equal(r.settledCount,0);assert.equal(r.overdueCount,0);assert(!('students' in r));assert.deepEqual([...f.data],before);
 await f.op(reverseSchoolFeePayment,'admin',reversal);
 const reversed=await f.op(readSchoolFeeSummary,'admin',feeScope);
 assert.equal(reversed.totals.paidPaise,0);assert.equal(reversed.totals.balancePaise,300000);
});
test('centre fee summary distinguishes overdue and settled accounts and includes withdrawals in closed years',async()=>{
 const f=await admitted();
 await f.op(createSchoolFeePlan,'admin',{...feePlan,items:[{...feePlan.items[0],dueDate:'2026-12-03'}]});
 await f.op(assignSchoolFeePlan,'head',feeAssignment);
 let r=await f.op(readSchoolFeeSummary,'head',feeScope);assert.equal(r.overdueCount,1);assert.equal(r.totals.overduePaise,100000);
 await f.op(postSchoolFeeEntry,'head',{...payment,amountPaise:100000});
 const path=base+'/yearRegistrations/child';f.data.set(path,{...f.data.get(path),status:'withdrawn'});await f.close();
 r=await f.op(readSchoolFeeSummary,'head',feeScope);assert.equal(r.yearOpen,false);assert.equal(r.registrationCount,1);assert.equal(r.settledCount,1);assert.equal(r.outstandingCount,0);assert.equal(r.overdueCount,0);assert.equal(r.totals.balancePaise,0);
});
test('centre fee summary requires current centre authority and refuses incomplete oversized totals',async()=>{
 const f=await ready();
 await assert.rejects(f.op(readSchoolFeeSummary,'outsider',feeScope),denied);
 await assert.rejects(f.op(readSchoolFeeSummary,'head',{...feeScope,organisationId:other}),denied);
 const r=await f.op(readSchoolFeeSummary,'head',feeScope);assert.equal(r.registrationCount,0);assert.equal(r.totals.totalPaise,0);
 for(let i=0;i<101;i++)f.data.set(base+'/yearRegistrations/overflow-'+i,{});
 await assert.rejects(f.op(readSchoolFeeSummary,'head',feeScope),failed);
});
test('centre fee summary fails closed on inconsistent ledger records',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 const path=feeAccount+'/entries/'+payment.operationId;f.data.set(path,{...f.data.get(path),amountPaise:999999});
 await assert.rejects(f.op(readSchoolFeeSummary,'head',feeScope),failed);
});

const allocatedPayment={...lookup,operationId:'ALLOC-001',kind:'payment',allocations:[{itemId:'F-02',amountPaise:100000},{itemId:'F-01',amountPaise:40000}],method:'upi',reference:'UPI-ALLOC-001',receivedDate:'2026-12-04',reviewConfirmed:true};
test('allocated payment atomically applies two items with one operation, receipt, and reference',async()=>{
 const f=await feeReady();
 const result=await f.op(postSchoolFeeEntry,'head',allocatedPayment);
 assert.equal(result.changed,true);assert.equal(result.entry.amountPaise,140000);assert.equal(result.entry.receiptNumber,'TS-C1-R-000001');
 assert.deepEqual(result.entry.allocations,[{itemId:'F-01',amountPaise:40000},{itemId:'F-02',amountPaise:100000}]);
 const ledger=await f.op(readSchoolFeeLedger,'head',lookup);
 assert.equal(ledger.revision,1);assert.equal(ledger.paidPaise,140000);assert.equal(ledger.balancePaise,210050);
 assert.equal(ledger.items[0].balancePaise,60000);assert.equal(ledger.items[1].balancePaise,150050);
 const receipt=await f.op(readSchoolPaymentReceipt,'head',{...lookup,operationId:allocatedPayment.operationId});
 assert.equal(receipt.itemLabel,'Multiple fee items');assert.deepEqual(receipt.allocationItems,[{itemId:'F-01',amountPaise:40000,label:'Admission'},{itemId:'F-02',amountPaise:100000,label:'Tuition instalment'}]);
 const next=await f.op(postSchoolFeeEntry,'head',payment);assert.equal(next.entry.receiptNumber,'TS-C1-R-000002');
});
test('allocated payment canonical retry is idempotent; modified amounts and reused digital references are rejected',async()=>{
 const f=await feeReady(),first=await f.op(postSchoolFeeEntry,'head',allocatedPayment),before=structuredClone([...f.data]);
 assert.deepEqual(await f.op(postSchoolFeeEntry,'head',{...allocatedPayment,allocations:[...allocatedPayment.allocations].reverse()}),{entry:first.entry,changed:false});
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...allocatedPayment,allocations:[{itemId:'F-01',amountPaise:40001},allocatedPayment.allocations[0]]}),duplicate);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...payment,method:'upi',reference:allocatedPayment.reference}),duplicate);
 assert.deepEqual([...f.data],before);
});
test('allocated payment rejects invalid or duplicate items and over-allocation without partial writes',async()=>{
 const f=await feeReady(),before=structuredClone([...f.data]);
 for(const allocations of [[],[{itemId:'F-01',amountPaise:1}],[{itemId:'F-01',amountPaise:1},{itemId:'F-01',amountPaise:2}],[{itemId:'F-01',amountPaise:1.5},{itemId:'F-02',amountPaise:1}],[{itemId:'F-01',amountPaise:1},{itemId:'F-02',amountPaise:0}]])await assert.rejects(f.op(postSchoolFeeEntry,'head',{...allocatedPayment,allocations}),invalid);
 for(const allocations of [[{itemId:'F-01',amountPaise:100001},{itemId:'F-02',amountPaise:1}],[{itemId:'F-01',amountPaise:1},{itemId:'F-99',amountPaise:1}]])await assert.rejects(f.op(postSchoolFeeEntry,'head',{...allocatedPayment,allocations}),failed);
 await assert.rejects(f.op(postSchoolFeeEntry,'outsider',allocatedPayment),denied);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...allocatedPayment,organisationId:other}),denied);
 assert.deepEqual([...f.data],before);
});
test('full allocated reversal restores every item, preserves original receipt and leaves digital reference reserved',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',allocatedPayment);await f.op(postSchoolFeeEntry,'admin',concession);
 const receiptPath='ownedSchoolCentres/'+org+'/feeReceipts/TS-C1-R-000001',original=structuredClone(f.data.get(receiptPath));
 const command={...reversal,originalOperationId:allocatedPayment.operationId};
 await assert.rejects(f.op(reverseSchoolFeePayment,'head',command),denied);
 const reversed=await f.op(reverseSchoolFeePayment,'admin',command);assert.equal(reversed.entry.amountPaise,140000);assert.equal(reversed.entry.allocations.length,2);
 assert.deepEqual(f.data.get(receiptPath),original);
 const ledger=await f.op(readSchoolFeeLedger,'head',lookup);assert.equal(ledger.paidPaise,0);assert.equal(ledger.balancePaise,300000);assert.equal(ledger.items[0].balancePaise,100000);assert.equal(ledger.items[1].balancePaise,200000);
 const receipt=await f.op(readSchoolPaymentReceipt,'head',{...lookup,operationId:allocatedPayment.operationId});assert.equal(receipt.status,'void');
 await assert.rejects(f.op(postSchoolFeeEntry,'head',{...allocatedPayment,operationId:'ALLOC-002'}),duplicate);
 assert.equal((await f.op(readSchoolFeeSummary,'head',feeScope)).totals.balancePaise,300000);
});
test('allocated receipt and ledger fail closed if recorded allocation is corrupted',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',allocatedPayment);
 const rp='ownedSchoolCentres/'+org+'/feeReceipts/TS-C1-R-000001',receipt=f.data.get(rp);
 f.data.set(rp,{...receipt,allocations:[{itemId:'F-01',amountPaise:1},{itemId:'F-02',amountPaise:139999}]});
 await assert.rejects(f.op(readSchoolPaymentReceipt,'head',{...lookup,operationId:allocatedPayment.operationId}),failed);
 f.data.set(rp,receipt);
 const ep=feeAccount+'/entries/'+allocatedPayment.operationId,entry=f.data.get(ep);
 f.data.set(ep,{...entry,allocations:[{itemId:'F-01',amountPaise:1},{itemId:'F-02',amountPaise:1}]});
 await assert.rejects(f.op(readSchoolFeeLedger,'head',lookup),failed);
});

test('legacy finance clients fail closed on allocated payment records, with no writes',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',allocatedPayment);
 const before=structuredClone([...f.data]);
 for(const [fn,input] of [[readSchoolFeeLedger,lookup],[postSchoolFeeEntry,payment],[reverseSchoolFeePayment,{...reversal,originalOperationId:allocatedPayment.operationId}],[readSchoolPaymentReceipt,{...lookup,operationId:allocatedPayment.operationId}]]){
  await assert.rejects(f.op((tx,authority,uid,command,today)=>fn(tx,authority,uid,command,today,false),'admin',input),failed);
 }
 assert.deepEqual([...f.data],before);
});

const openingInput={...lookup,cutoffDate:'2026-12-03',sourceReference:'HANDOVER-001',reviewConfirmed:true,items:[{itemId:'F-02',historicalPaidPaise:100000,historicalConcessionPaise:50050},{itemId:'F-01',historicalPaidPaise:60000,historicalConcessionPaise:0}]};
test('opening migration preview reconciles historical amounts and never writes or issues a receipt',async()=>{
 const f=await feeReady(),before=structuredClone([...f.data]);
 const r=await f.op(prepareSchoolFeeOpening,'admin',openingInput);
 assert.equal(r.totalPaise,350050);assert.equal(r.historicalPaidPaise,160000);assert.equal(r.historicalConcessionPaise,50050);assert.equal(r.openingOutstandingPaise,140000);
 assert.equal(r.changed,false);assert.equal(r.alreadyRecorded,false);assert.equal(r.items[0].itemId,'F-01');assert.deepEqual([...f.data],before);
});
test('opening migration rejects unreviewed, unauthorized, invalid date and mismatched item amounts',async()=>{
 const f=await feeReady(),before=structuredClone([...f.data]);
 await assert.rejects(f.op(prepareSchoolFeeOpening,'head',openingInput),denied);
 await assert.rejects(f.op(prepareSchoolFeeOpening,'outsider',openingInput),denied);
 for(const input of [{...openingInput,reviewConfirmed:false},{...openingInput,cutoffDate:'2026-12-05'},{...openingInput,cutoffDate:'2026-05-31'},{...openingInput,sourceReference:'../bad'},{...openingInput,items:[openingInput.items[0]]},{...openingInput,items:[openingInput.items[0],openingInput.items[0]]},{...openingInput,items:[openingInput.items[0],{...openingInput.items[1],historicalPaidPaise:100001}]},{...openingInput,items:[openingInput.items[0],{...openingInput.items[1],historicalConcessionPaise:40001}]},{...openingInput,items:[openingInput.items[0],{...openingInput.items[1],historicalPaidPaise:1.5}]}])await assert.rejects(f.op(prepareSchoolFeeOpening,'admin',input),invalid);
 assert.deepEqual([...f.data],before);
});
test('opening migration cannot be prepared after live ledger postings or for a closed year',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 await assert.rejects(f.op(prepareSchoolFeeOpening,'admin',openingInput),failed);
 const g=await feeReady();await g.close();await assert.rejects(g.op(prepareSchoolFeeOpening,'admin',openingInput),failed);
});
test('opening snapshot commit is immutable, canonical and idempotent; legacy finance fails closed',async()=>{
 const f=await feeReady(),commit=(tx,authority,uid,input,today)=>prepareSchoolFeeOpening(tx,authority,uid,input,today,true);
 const before=structuredClone([...f.data]);
 const r=await f.op(commit,'admin',openingInput);assert.equal(r.changed,true);
 const snapshotPath=registrationDoc+'/finance/openingBalance';
 const persisted=f.data.get(snapshotPath);assert.equal(persisted.sourceReference,'HANDOVER-001');assert.equal(persisted.fingerprint,r.fingerprint);
 assert.deepEqual([...f.data].filter(([k])=>k!==snapshotPath),before);
 const retry=await f.op(commit,'admin',{...openingInput,items:[...openingInput.items].reverse()});assert.equal(retry.changed,false);assert.equal(retry.alreadyRecorded,true);assert.equal(retry.fingerprint,r.fingerprint);
 await assert.rejects(f.op(commit,'admin',{...openingInput,sourceReference:'HANDOVER-002'}),duplicate);
 await assert.rejects(f.op(readSchoolFeeLedger,'head',lookup),failed);
 await assert.rejects(f.op(postSchoolFeeEntry,'head',payment),failed);
 await assert.rejects(f.op(readSchoolFeeReport,'head',feeReportScope),failed);
 await assert.rejects(f.op(readSchoolFeeSummary,'head',feeScope),failed);
 assert.deepEqual(f.data.get(snapshotPath),persisted);
});

test('opening-aware ledger and reports keep historic collections separate from new payments and reversals',async()=>{
 const f=await feeReady(),commit=(tx,authority,uid,input,today)=>prepareSchoolFeeOpening(tx,authority,uid,input,today,true);
 await f.op(commit,'admin',openingInput);
 const ledger=()=>f.op((tx,a,u,i,t)=>readSchoolFeeLedger(tx,a,u,i,t,true,true),'head',lookup);
 const post=(input)=>f.op((tx,a,u,i,t)=>postSchoolFeeEntry(tx,a,u,i,t,true,true),'head',input);
 const r=await ledger();assert.equal(r.historicalPaidPaise,160000);assert.equal(r.historicalConcessionPaise,50050);assert.equal(r.paidPaise,0);assert.equal(r.balancePaise,140000);
 await assert.rejects(post({...payment,receivedDate:'2026-12-03'}),failed);
 await assert.rejects(post({...payment,amountPaise:40001}),failed);
 const p=await post(payment);assert.equal(p.entry.receiptNumber,'TS-C1-R-000001');
 const current=await ledger();assert.equal(current.paidPaise,40000);assert.equal(current.historicalPaidPaise,160000);assert.equal(current.balancePaise,100000);
 const summary=await f.op((tx,a,u,i,t)=>readSchoolFeeSummary(tx,a,u,i,t,true),'head',feeScope);assert.equal(summary.totals.paidPaise,40000);assert.equal(summary.totals.historicalPaidPaise,160000);assert.equal(summary.totals.balancePaise,100000);
 await f.op((tx,a,u,i,t)=>reverseSchoolFeePayment(tx,a,u,i,t,true,true),'admin',reversal);
 assert.equal((await ledger()).balancePaise,140000);assert.equal((await ledger()).historicalPaidPaise,160000);
});
test('opening commit rejects a stale preview fingerprint without any write',async()=>{
 const f=await feeReady(),before=structuredClone([...f.data]);
 await assert.rejects(f.op((tx,a,u,i,t)=>prepareSchoolFeeOpening(tx,a,u,i,t,true,'0'.repeat(64)),'admin',openingInput),failed);
 assert.deepEqual([...f.data],before);
});

const refundInput={...lookup,operationId:'REF-001',originalOperationId:payment.operationId,allocations:[{itemId:'F-01',amountPaise:15000}],refundedDate:'2026-12-04',method:'upi',reference:'REFUND-001',reason:'Verified refund to family',reviewConfirmed:true};
const refundAwareLedger=(tx,a,u,i,t)=>readSchoolFeeLedger(tx,a,u,i,t,true,true,true);
const refundAwareReceipt=(tx,a,u,i,t)=>readSchoolPaymentReceipt(tx,a,u,i,t,true,true,true);
test('partial external refund restores assessed balance and preserves original receipt without issuing a new receipt',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);
 const receiptPath='ownedSchoolCentres/'+org+'/feeReceipts/TS-C1-R-000001',before=structuredClone(f.data.get(receiptPath));
 const r=await f.op(recordSchoolFeeRefund,'admin',refundInput);assert.equal(r.changed,true);assert.equal(r.entry.kind,'refund');assert.equal(r.entry.amountPaise,15000);
 const ledger=await f.op(refundAwareLedger,'head',lookup);assert.equal(ledger.paidPaise,25000);assert.equal(ledger.refundedPaise,15000);assert.equal(ledger.grossValidCollectionsPaise,40000);assert.equal(ledger.balancePaise,325050);
 assert.deepEqual(f.data.get(receiptPath),before);
 const receipt=await f.op(refundAwareReceipt,'head',{...lookup,operationId:payment.operationId});assert.equal(receipt.status,'recorded');assert.equal(receipt.netRetainedPaise,25000);assert.equal(receipt.refundedPaise,15000);
 await assert.rejects(f.op(readSchoolFeeLedger,'head',lookup),failed);
 await assert.rejects(f.op(readSchoolFeeSummary,'head',feeScope),failed);
 await assert.rejects(f.op(readSchoolFeeReport,'head',feeReportScope),failed);
});
test('refund retries are idempotent; conflicting requests and reused references cannot create duplicates',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);const first=await f.op(recordSchoolFeeRefund,'admin',refundInput),before=structuredClone([...f.data]);
 assert.deepEqual(await f.op(recordSchoolFeeRefund,'admin',refundInput),{entry:first.entry,changed:false});
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,reason:'Changed request'}),duplicate);
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,operationId:'REF-002'}),duplicate);
 assert.deepEqual([...f.data],before);
});
test('receipt-specific refund caps prevent using collections from other payments or historical balances',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);await f.op(postSchoolFeeEntry,'head',{...payment,operationId:'PAY-002'});
 const before=structuredClone([...f.data]);
 await assert.rejects(f.op(recordSchoolFeeRefund,'head',refundInput),denied);
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,allocations:[{itemId:'F-01',amountPaise:40001}]}),failed);
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,allocations:[{itemId:'F-02',amountPaise:1}]}),failed);
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,refundedDate:'2026-12-05'}),invalid);
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,reviewConfirmed:false}),invalid);
 assert.deepEqual([...f.data],before);
 await f.op(recordSchoolFeeRefund,'admin',refundInput);
 await assert.rejects(f.op(recordSchoolFeeRefund,'admin',{...refundInput,operationId:'REF-002',reference:'REFUND-002',allocations:[{itemId:'F-01',amountPaise:25001}]}),failed);
 const full=await f.op(recordSchoolFeeRefund,'admin',{...refundInput,operationId:'REF-003',reference:'REFUND-003',allocations:[{itemId:'F-01',amountPaise:25000}]});assert.equal(full.changed,true);
 assert.equal((await f.op(refundAwareLedger,'head',lookup)).paidPaise,40000);
});
test('multi-item refund is atomic and a refunded receipt cannot also be reversed',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',allocatedPayment);
 const input={...refundInput,originalOperationId:allocatedPayment.operationId,allocations:[{itemId:'F-02',amountPaise:100000},{itemId:'F-01',amountPaise:40000}]};
 await f.op(recordSchoolFeeRefund,'admin',input);
 const ledger=await f.op(refundAwareLedger,'head',lookup);assert.equal(ledger.paidPaise,0);assert.equal(ledger.refundedPaise,140000);assert.equal(ledger.balancePaise,350050);
 await assert.rejects(f.op((tx,a,u,i,t)=>reverseSchoolFeePayment(tx,a,u,i,t,true,true,true),'admin',{...reversal,originalOperationId:allocatedPayment.operationId}),duplicate);
});
test('refund rejects void receipts and closed years without modifying the ledger',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);await f.op(reverseSchoolFeePayment,'admin',reversal);
 const before=structuredClone([...f.data]);await assert.rejects(f.op(recordSchoolFeeRefund,'admin',refundInput),duplicate);assert.deepEqual([...f.data],before);
 const g=await feeReady();await g.op(postSchoolFeeEntry,'head',payment);await g.close();await assert.rejects(g.op(recordSchoolFeeRefund,'admin',refundInput),failed);
});
test('refund ledger detects tampered allocation exceeding original receipt',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);await f.op(recordSchoolFeeRefund,'admin',refundInput);
 const path=feeAccount+'/entries/'+refundInput.operationId;f.data.set(path,{...f.data.get(path),amountPaise:40001});
 await assert.rejects(f.op(refundAwareLedger,'head',lookup),failed);
});

test('v4 fee register and summary reconcile gross, refunded and net with no historical double counting',async()=>{
 const f=await feeReady();await f.op(postSchoolFeeEntry,'head',payment);await f.op(recordSchoolFeeRefund,'admin',refundInput);
 const summary=await f.op((tx,a,u,i,t)=>readSchoolFeeSummary(tx,a,u,i,t,true,true),'head',feeScope);
 assert.equal(summary.totals.grossValidCollectionsPaise,40000);assert.equal(summary.totals.refundedPaise,15000);assert.equal(summary.totals.paidPaise,25000);assert.equal(summary.totals.balancePaise,325050);
 const report=await f.op((tx,a,u,i,t)=>readSchoolFeeReport(tx,a,u,i,t,true,true),'head',feeReportScope);
 assert.deepEqual(report.students[0].fees,summary.totals);
 await assert.rejects(f.op((tx,a,u,i,t)=>readSchoolFeeSummary(tx,a,u,i,t,true,false),'head',feeScope),failed);
});
test('v4 refund-aware ledger can accept new payments without altering historical credits or refund receipt',async()=>{
 const f=await feeReady();await f.op((tx,a,u,i,t)=>prepareSchoolFeeOpening(tx,a,u,i,t,true),'admin',openingInput);
 const post=i=>f.op((tx,a,u,i,t)=>postSchoolFeeEntry(tx,a,u,i,t,true,true,true),'head',i);
 await post(payment);await f.op(recordSchoolFeeRefund,'admin',refundInput);
 await post({...payment,operationId:'PAY-003',amountPaise:15000});
 const ledger=await f.op(refundAwareLedger,'head',lookup);
 assert.equal(ledger.historicalPaidPaise,160000);assert.equal(ledger.historicalConcessionPaise,50050);assert.equal(ledger.grossValidCollectionsPaise,55000);assert.equal(ledger.refundedPaise,15000);assert.equal(ledger.paidPaise,40000);assert.equal(ledger.balancePaise,100000);
});

const parentGrant={...lookup,guardianPersonId:'guardian',relationshipType:'parent',active:true,reviewConfirmed:true};
async function parentReady(){
 const f=await admitted();
 f.data.set(f.guardianPath,{...f.data.get(f.guardianPath),updatedAt:{seconds:1796400000,nanoseconds:0}});
 const authId=keys.auth('parent'),roleId=authority.parentRoleKey('guardian');
 f.data.set('authIdentities/'+authId,{schemaVersion:1,authIdentityId:authId,provider:'firebase',providerSubject:'parent',personId:'guardian',status:'active'});
 f.data.set('users/parent',{uid:'parent',canonicalPersonId:'guardian',role:'parent',status:'active'});
 f.data.set('roleAssignments/'+roleId,{schemaVersion:1,roleAssignmentId:roleId,personId:'guardian',role:'parent',scopeType:'global',scopeId:null,status:'active'});
 return f;
}
test('school parent requires explicit scoped grant and current canonical guardian evidence',async()=>{
 const f=await parentReady();
 await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);
 await assert.rejects(f.op(setSchoolParentAccess,'head',parentGrant),denied);
 await assert.rejects(f.op(setSchoolParentAccess,'admin',{...parentGrant,reviewConfirmed:false}),invalid);
 assert.equal((await f.op(setSchoolParentAccess,'admin',parentGrant)).changed,true);
 assert.equal((await f.op(setSchoolParentAccess,'admin',parentGrant)).changed,false);
 const before=structuredClone([...f.data]),r=await f.op(readSchoolParentChild,'parent',lookup);
 assert.equal(r.child.displayName,'Synthetic Learner');assert.equal(r.child.admissionNumber,'TS-C1-0001');assert.equal(r.child.className,'Nursery');
 assert.deepEqual(Object.keys(r.child).sort(),['organisationId','yearId','learnerPersonId','displayName','admissionDate','admissionNumber','sectionId','className','sectionName'].sort());
 assert(!JSON.stringify(r).includes('must not leak'));assert.deepEqual([...f.data],before);
 for(const uid of ['admin','head','outsider'])await assert.rejects(f.op(readSchoolParentChild,uid,lookup),denied);
 await assert.rejects(f.op(readSchoolParentChild,'parent',{...lookup,learnerPersonId:'different'}),denied);
 await assert.rejects(f.op(readSchoolParentChild,'parent',{...lookup,organisationId:other}),denied);
});
test('school parent loses access immediately after relationship, account, identity or role revocation',async()=>{
 const f=await parentReady();await f.op(setSchoolParentAccess,'admin',parentGrant);
 for(const [path,update] of [[f.guardianPath,{status:'ended'}],['users/parent',{status:'inactive'}],['authIdentities/'+keys.auth('parent'),{status:'inactive'}],['roleAssignments/'+authority.parentRoleKey('guardian'),{status:'inactive'}],['people/guardian',{status:'suspended'}]]){
  const prior=f.data.get(path);f.data.set(path,{...prior,...update});await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);f.data.set(path,prior);
 }
 assert.equal((await f.op(setSchoolParentAccess,'admin',{...parentGrant,active:false})).changed,true);
 await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);
 assert.equal((await f.op(setSchoolParentAccess,'admin',{...parentGrant,active:false})).changed,false);
});
test('closed year, withdrawn registration and paused centre deny parent reads; approval does not create a second identity',async()=>{
 const f=await parentReady(),identities=structuredClone([...f.data].filter(([k])=>!k.startsWith('ownedSchoolCentres/')&&!k.startsWith('ownedSchoolParentAccess/')));
 await f.op(setSchoolParentAccess,'admin',parentGrant);
 assert.deepEqual([...f.data].filter(([k])=>!k.startsWith('ownedSchoolCentres/')&&!k.startsWith('ownedSchoolParentAccess/')),identities);
 const reg=f.data.get(registrationDoc);f.data.set(registrationDoc,{...reg,status:'withdrawn'});await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);f.data.set(registrationDoc,reg);
 const centre=f.data.get('organisations/'+org);f.data.set('organisations/'+org,{...centre,status:'paused'});await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);f.data.set('organisations/'+org,centre);
 await f.close();await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);
 assert.equal((await f.op(setSchoolParentAccess,'admin',{...parentGrant,active:false})).changed,true);
});
test('parent grant cannot approve unrelated guardian or bypass an inactive canonical role',async()=>{
 const f=await parentReady(),before=structuredClone([...f.data]);
 await assert.rejects(f.op(setSchoolParentAccess,'admin',{...parentGrant,guardianPersonId:'outsiderP'}),failed);
 assert.deepEqual([...f.data],before);
 const path='roleAssignments/'+authority.parentRoleKey('guardian');f.data.set(path,{...f.data.get(path),status:'inactive'});
 await assert.rejects(f.op(setSchoolParentAccess,'admin',parentGrant),failed);
});

const discover=(tx,a,u,_i,t)=>listSchoolParentChildren(tx,a,u,t);
test('guardian-scoped discovery respects review, revocation and updated relationship version',async()=>{
 const f=await parentReady();assert.deepEqual(await f.op(discover,'parent'),{children:[]});
 await f.op(setSchoolParentAccess,'admin',parentGrant);
 assert.equal((await f.op(discover,'parent')).children.length,1);
 await assert.rejects(f.op(discover,'outsider'),denied);
 f.data.set(f.guardianPath,{...f.data.get(f.guardianPath),updatedAt:{seconds:1796400001,nanoseconds:0}});
 assert.deepEqual(await f.op(discover,'parent'),{children:[]});await assert.rejects(f.op(readSchoolParentChild,'parent',lookup),denied);
 assert.equal((await f.op(listSchoolParentApprovals,'admin',lookup)).approvals[0].requiresReview,true);
 await f.op(setSchoolParentAccess,'admin',parentGrant);assert.equal((await f.op(discover,'parent')).children.length,1);
 await f.op(setSchoolParentAccess,'admin',{...parentGrant,active:false});assert.deepEqual(await f.op(discover,'parent'),{children:[]});
});
test('only central admin can inspect parent approvals',async()=>{
 const f=await parentReady();assert.equal((await f.op(listSchoolParentApprovals,'admin',lookup)).approvals[0].approved,false);
 await f.op(setSchoolParentAccess,'admin',parentGrant);assert.equal((await f.op(listSchoolParentApprovals,'admin',lookup)).approvals[0].approved,true);
 await assert.rejects(f.op(listSchoolParentApprovals,'head',lookup),denied);await assert.rejects(f.op(listSchoolParentApprovals,'parent',lookup),denied);
});

test('parent monthly attendance uses existing marks only, omits pre-admission and future days, and hides staff metadata',async()=>{
 const f=await parentReady(),input={...lookup,month:'2026-12'};
 await assert.rejects(f.op(readSchoolParentAttendance,'parent',input),denied);
 await f.op(setSchoolParentAccess,'admin',parentGrant);
 await f.staff(saveDailyAttendance,'head',{...attendanceSave,mode:'management'});
 await f.staff(saveDailyAttendance,'head',{...attendanceSave,mode:'management',day:'2026-12-05',changes:[{learnerPersonId:'child',status:'absent',expectedRevision:0}]},'2026-12-05');
 const before=structuredClone([...f.data]);
 const r=await f.op(readSchoolParentAttendance,'parent',input,'2026-12-06');
 assert.equal(r.present,1);assert.equal(r.absent,1);assert.equal(r.recordedDays,2);assert.deepEqual(r.days,[{day:'2026-12-04',status:'present'},{day:'2026-12-05',status:'absent'},{day:'2026-12-06',status:null}]);
 assert.deepEqual([...f.data],before);
 await f.staff(correctHistoricalAttendance,'head',{...reportHistoryInput,status:'absent',expectedRevision:1,reason:'Confirmed correction'},'2026-12-06');
 assert.equal((await f.op(readSchoolParentAttendance,'parent',input,'2026-12-06')).absent,2);
});
test('parent attendance rejects unrelated scope, invalid month and revoked approval',async()=>{
 const f=await parentReady(),input={...lookup,month:'2026-12'};
 await f.op(setSchoolParentAccess,'admin',parentGrant);
 for(const v of [{...input,month:'2026-11'},{...input,month:'2027-01'},{...input,month:'2026-13'}])await assert.rejects(f.op(readSchoolParentAttendance,'parent',v),invalid);
 await assert.rejects(f.op(readSchoolParentAttendance,'parent',{...input,learnerPersonId:'unapproved'}),denied);
 await assert.rejects(f.op(readSchoolParentAttendance,'parent',{...input,organisationId:other}),denied);
 await assert.rejects(f.op(readSchoolParentAttendance,'head',input),denied);
 await f.op(setSchoolParentAccess,'admin',{...parentGrant,active:false});
 await assert.rejects(f.op(readSchoolParentAttendance,'parent',input),denied);
});

test('approved parent fee statement separates historical, new, refunded and outstanding amounts and excludes internal details',async()=>{
 const f=await parentReady();await f.op(setSchoolParentAccess,'admin',parentGrant);
 assert.equal((await f.op(readSchoolParentFees,'parent',lookup)).statement,null);
 await f.op(createSchoolFeePlan,'admin',feePlan);await f.op(assignSchoolFeePlan,'head',feeAssignment);
 await f.op((tx,a,u,i,t)=>prepareSchoolFeeOpening(tx,a,u,i,t,true),'admin',openingInput);
 await f.op((tx,a,u,i,t)=>postSchoolFeeEntry(tx,a,u,i,t,true,true,true),'head',payment);
 await f.op(recordSchoolFeeRefund,'admin',refundInput);
 const before=structuredClone([...f.data]),s=(await f.op(readSchoolParentFees,'parent',lookup)).statement;
 assert.equal(s.historicalPaidPaise,160000);assert.equal(s.grossValidCollectionsPaise,40000);assert.equal(s.refundedPaise,15000);assert.equal(s.paidPaise,25000);assert.equal(s.balancePaise,115000);
 assert.equal(s.payments.length,1);assert.equal(s.payments[0].netRetainedPaise,25000);
 const r=await f.op(readSchoolParentReceipt,'parent',{...lookup,operationId:payment.operationId});
 assert.equal(r.payment.refundedPaise,15000);assert.deepEqual(r.allocations,[{label:'Admission',amountPaise:40000}]);
 for(const privateField of ['REFUND-001','HANDOVER-001','Verified refund to family','updatedBy','createdBy'])assert(!JSON.stringify([s,r]).includes(privateField));
 assert.deepEqual([...f.data],before);
});
test('parent fee and receipt access fails closed for unrelated child, revoked grant and tampered receipt',async()=>{
 const f=await parentReady();await f.op(createSchoolFeePlan,'admin',feePlan);await f.op(assignSchoolFeePlan,'head',feeAssignment);await f.op(postSchoolFeeEntry,'head',payment);
 const receipt={...lookup,operationId:payment.operationId};
 await assert.rejects(f.op(readSchoolParentFees,'parent',lookup),denied);
 await f.op(setSchoolParentAccess,'admin',parentGrant);
 await assert.rejects(f.op(readSchoolParentReceipt,'parent',{...receipt,learnerPersonId:'unapproved'}),denied);
 await assert.rejects(f.op(readSchoolParentFees,'head',lookup),denied);
 const path='ownedSchoolCentres/'+org+'/feeReceipts/TS-C1-R-000001',prior=f.data.get(path);
 f.data.set(path,{...prior,amountPaise:1});await assert.rejects(f.op(readSchoolParentReceipt,'parent',receipt),failed);f.data.set(path,prior);
 await f.op(reverseSchoolFeePayment,'admin',reversal);
 const voided=await f.op(readSchoolParentReceipt,'parent',receipt);assert.equal(voided.payment.status,'void');assert.equal(voided.payment.netRetainedPaise,0);
 await f.op(setSchoolParentAccess,'admin',{...parentGrant,active:false});
 await assert.rejects(f.op(readSchoolParentFees,'parent',lookup),denied);await assert.rejects(f.op(readSchoolParentReceipt,'parent',receipt),denied);
});


const healthUpdate={...schoolProfileScope,expectedRevision:0,health:{bloodGroup:'O+',allergyStatus:'reported',allergyDetails:'Peanuts'},healthPermissionConfirmed:true};
const profileDoc=`${base}/yearRegistrations/child/schoolDetails/current`;
test('health details default to unknown, persist with audit, and survive contact and guardian updates',async()=>{
 const f=await profileReady();const identities=structuredClone([...f.data].filter(([k])=>!k.startsWith('ownedSchoolCentres/')));
 assert.deepEqual((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details.health,{bloodGroup:null,allergyStatus:'unknown',allergyDetails:null});
 await f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate);
 const old=f.data.get(profileDoc);delete old.health; // Old production records have no health field.
 assert.equal((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details.health.allergyStatus,'unknown');
 assert.deepEqual(await f.op(updateSchoolStudentHealth,'head',{...healthUpdate,expectedRevision:1}),{revision:2});
 assert.deepEqual((await f.op(readSchoolStudentProfile,'admin',schoolProfileScope)).details.health,healthUpdate.health);
 assert.equal(f.data.get(profileDoc).updatedBy,'headP');assert.equal(f.data.get(profileDoc).updatedAt,'server-time');
 await f.op(updateSchoolStudentDetails,'head',{...schoolDetailsUpdate,expectedRevision:2});
 await f.op(nominateSchoolGuardian,'admin',{...schoolGuardianNomination,expectedRevision:3});
 assert.deepEqual((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details.health,healthUpdate.health);
 assert.deepEqual([...f.data].filter(([k])=>!k.startsWith('ownedSchoolCentres/')),identities);
});
test('health updates share revision checks and clear reported details explicitly',async()=>{
 const f=await profileReady();await f.op(updateSchoolStudentHealth,'admin',healthUpdate);
 await assert.rejects(f.op(updateSchoolStudentHealth,'head',healthUpdate),failed);
 await assert.rejects(f.op(updateSchoolStudentDetails,'head',schoolDetailsUpdate),failed);
 await assert.rejects(f.op(nominateSchoolGuardian,'admin',schoolGuardianNomination),failed);
 await f.op(updateSchoolStudentHealth,'head',{...healthUpdate,expectedRevision:1,health:{bloodGroup:null,allergyStatus:'none-reported',allergyDetails:null}});
 const p=await f.op(readSchoolStudentProfile,'head',schoolProfileScope);assert.equal(p.details.health.allergyDetails,null);assert.equal(p.details.health.allergyStatus,'none-reported');
});
test('health requires current centre authority and cannot be read or written across centres or after revocation',async()=>{
 const f=await profileReady();await f.op(updateSchoolStudentHealth,'head',healthUpdate);
 for(const [uid,input] of [['outsider',{...healthUpdate,expectedRevision:1}],['head',{...healthUpdate,organisationId:other,expectedRevision:1}]])await assert.rejects(f.op(updateSchoolStudentHealth,uid,input),denied);
 const m=`organisationMemberships/${keys.membership('headP',org)}`;f.data.set(m,{...f.data.get(m),status:'inactive'});
 await assert.rejects(f.op(updateSchoolStudentHealth,'head',{...healthUpdate,expectedRevision:1}),denied);
 await assert.rejects(f.op(readSchoolStudentProfile,'head',schoolProfileScope),denied);
});
test('health is hidden for closed years or inactive students, and cannot be changed',async()=>{
 for(const mode of ['closed','withdrawn','inactive']){
  const f=await profileReady();await f.op(updateSchoolStudentHealth,'head',healthUpdate);
  if(mode==='closed')await f.close();
  if(mode==='withdrawn')f.data.set(registrationDoc,{...f.data.get(registrationDoc),status:'withdrawn'});
  if(mode==='inactive')f.data.set('people/child',{...f.data.get('people/child'),status:'archived'});
  assert.equal((await f.op(readSchoolStudentProfile,'head',schoolProfileScope)).details,null);
  await assert.rejects(f.op(updateSchoolStudentHealth,'head',{...healthUpdate,expectedRevision:1}),failed);
 }
});
test('domain rejects malformed health independently of the callable parser without writes',async()=>{
 const f=await profileReady(),before=structuredClone([...f.data]);
 for(const bad of [{...healthUpdate,healthPermissionConfirmed:false},{...healthUpdate,health:{...healthUpdate.health,bloodGroup:'X'}},{...healthUpdate,health:{...healthUpdate.health,allergyDetails:'x'.repeat(501)}},{...healthUpdate,health:{...healthUpdate.health,allergyStatus:'none-reported'}},{...healthUpdate,health:{...healthUpdate.health,allergyDetails:'\u0000'}}])await assert.rejects(f.op(updateSchoolStudentHealth,'head',bad),invalid);
 assert.deepEqual([...f.data],before);
});
