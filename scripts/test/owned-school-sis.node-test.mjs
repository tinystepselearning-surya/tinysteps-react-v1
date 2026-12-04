import test from 'node:test';
import assert from 'node:assert/strict';
import { createOwnedCentre, setCentreHead, getOwnedCentre } from '../../functions/src/schoolOS/ownedSchool/centreFoundation.ts';
import { createSchoolYear, closeSchoolYear, createSchoolSection, registerExistingLearner, getRegisteredLearner } from '../../functions/src/schoolOS/ownedSchool/sisFoundation.ts';

const keys = {auth: uid=>`auth_${uid}`, role:(p,r,o)=>`role_${p}_${r}_${o??'global'}`,membership:(p,o)=>`member_${p}_${o}`};
const authority={keys,authorize:getOwnedCentre,guardianKey:(g,l,t)=>`guardian_${g}_${l}_${t}`};
const org='owned-school-ts01', other='owned-school-ts02', yearId='2026-27', sectionId='NUR-A';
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
    const tx={get:async path=>{assert(!written,'read after write');return draft.get(path)??null;},create:(path,v)=>{written=true;assert(!draft.has(path));draft.set(path,v);},update:(path,v)=>{written=true;assert(draft.has(path));draft.set(path,{...draft.get(path),...v});},timestamp:()=> 'server-time'};
    const result=await fn(tx);data.clear();for(const [k,v] of draft)data.set(k,v);return result;
  };
  for(const centreCode of ['TS01','TS02'])await run(tx=>createOwnedCentre(tx,keys,'admin',{centreCode,name:'Synthetic School'}));
  await run(tx=>setCentreHead(tx,keys,'admin',{organisationId:org,targetUid:'head',active:true}));
  const op=(fn,uid,input)=>run(tx=>fn(tx,authority,uid,input));
  return {data,guardianPath,op,createYear:(uid='head',input=year)=>op(createSchoolYear,uid,input),createSection:(uid='head',input=section)=>op(createSchoolSection,uid,input),register:(uid='admin',input=admission)=>op(registerExistingLearner,uid,input),get:(uid='head',input=lookup)=>op(getRegisteredLearner,uid,input),close:(uid='head')=>op(closeSchoolYear,uid,{organisationId:org,yearId})};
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
test('only registered students can be read; lookup returns a field-minimized canonical profile',async()=>{const f=await ready();await assert.rejects(f.get(),{code:'not-found'});await f.register();const v=await f.get();assert.deepEqual(v,{organisationId:org,yearId,sectionId,learnerPersonId:'child',admissionDate:'2026-12-04',status:'registered',displayName:'Synthetic Learner',className:'Nursery',sectionName:'A'});});
test('closing a year is idempotent, preserves historical lookup and blocks further registrations and sections',async()=>{const f=await ready();await f.register();assert.deepEqual(await f.close(),{changed:true});assert.deepEqual(await f.close(),{changed:false});assert.equal((await f.get()).displayName,'Synthetic Learner');await assert.rejects(f.createSection('head',{...section,sectionId:'NUR-B'}),failed);await assert.rejects(f.register(),failed);});
test('revocation, inactive centres and forged records fail closed on subsequent reads',async()=>{const f=await ready();await f.register();const path=`organisationMemberships/${keys.membership('headP',org)}`;f.data.set(path,{...f.data.get(path),status:'inactive'});await assert.rejects(f.get(),denied);f.data.set(`${base}/yearRegistrations/child`,{...f.data.get(`${base}/yearRegistrations/child`),organisationId:other});await assert.rejects(f.get('admin'),failed);f.data.set(`organisations/${org}`,{...f.data.get(`organisations/${org}`),status:'paused'});await assert.rejects(f.get('admin'),denied);});
