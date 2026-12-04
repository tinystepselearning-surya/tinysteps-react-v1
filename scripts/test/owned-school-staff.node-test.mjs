import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnedCentre,setCentreHead,setSchoolTeacher,setClassroomTeacher,listSchoolTeachers,requireClassroomTeacher,getOwnedCentre} from '../../functions/src/schoolOS/ownedSchool/centreFoundation.ts';
import {parseStaffRequest} from '../../functions/src/schoolOS/ownedSchool/staffRequest.ts';
const keys={auth:u=>'auth-'+u,role:(p,r,o)=>[p,r,o??'global'].join('-'),membership:(p,o)=>[p,'head',o].join('-'),teacherRole:(p,o)=>[p,'teacher',o].join('-'),teacherMembership:(p,o)=>[p,'teacher-member',o].join('-')};
const org='owned-school-c1',other='owned-school-c2',yearId='2026-27',sectionId='NUR-A';
const scope={organisationId:org,yearId,sectionId},otherScope={...scope,organisationId:other},secondScope={...scope,sectionId:'LKG-A'};
const grant={organisationId:org,targetUid:'teacher',active:true};
const assign={...scope,teacherPersonId:'teacherP',active:true};
const denied={code:'permission-denied'},failed={code:'failed-precondition'};
async function fixture(){
 const data=new Map();
 for(const uid of ['admin','head','teacher','outsider']){
  const p=uid+'P',authIdentityId=keys.auth(uid);
  data.set('authIdentities/'+authIdentityId,{schemaVersion:1,authIdentityId,provider:'firebase',providerSubject:uid,personId:p,status:'active'});
  data.set('people/'+p,{schemaVersion:1,personId:p,kind:'adult',status:'active',displayName:'Synthetic '+uid});
 }
 const roleAssignmentId=keys.role('adminP','admin');
 data.set('roleAssignments/'+roleAssignmentId,{schemaVersion:1,roleAssignmentId,personId:'adminP',role:'admin',scopeType:'global',scopeId:null,status:'active'});
 const run=async fn=>{
  const draft=new Map(structuredClone([...data]));let written=false;
  const tx={get:async path=>{assert(!written,'read after write');return draft.get(path)??null;},
   listChildren:async(path,limit)=>{assert(!written,'read after write');return [...draft].filter(([key])=>key.startsWith(path+'/')&&!key.slice(path.length+1).includes('/')).slice(0,limit).map(([key,data])=>({id:key.slice(path.length+1),data}));},
   create:(path,value)=>{written=true;assert(!draft.has(path));draft.set(path,value);},
   update:(path,value)=>{written=true;assert(draft.has(path));draft.set(path,{...draft.get(path),...value});},
   timestamp:()=> 'server-time'};
  const result=await fn(tx);data.clear();for(const [k,v] of draft)data.set(k,v);return result;
 };
 const op=(fn,uid,input)=>run(tx=>fn(tx,keys,uid,input));
 for(const centreCode of ['C1','C2']){
  const centre=await op(createOwnedCentre,'admin',{centreCode,name:'Synthetic centre'});
  const o=centre.organisationId,path='ownedSchoolCentres/'+o+'/academicYears/'+yearId;
  data.set(path,{schemaVersion:1,organisationId:o,yearId,status:'open'});
  for(const s of ['NUR-A','LKG-A'])data.set(path+'/sections/'+s,{schemaVersion:1,organisationId:o,yearId,sectionId:s,status:'active'});
 }
 await op(setCentreHead,'admin',{organisationId:org,targetUid:'head',active:true});
 return {data,op};
}
test('only central admin can approve an existing teacher; global account and online roles remain unchanged',async()=>{
 const f=await fixture();
 await assert.rejects(f.op(setSchoolTeacher,'head',grant),denied);
 await assert.rejects(f.op(setSchoolTeacher,'outsider',grant),denied);
 assert.deepEqual(await f.op(setSchoolTeacher,'admin',grant),{changed:true});
 assert.deepEqual(await f.op(setSchoolTeacher,'admin',grant),{changed:false});
 assert(!f.data.has('roleAssignments/'+keys.role('teacherP','teacher')));
 const scoped=f.data.get('roleAssignments/'+keys.teacherRole('teacherP',org));
 assert.equal(scoped.scopeType,'organisation');assert.equal(scoped.scopeId,org);
 await assert.rejects(f.op(getOwnedCentre,'teacher',org),denied);
});
test('class allocation requires scoped approved staff, not just an existing account',async()=>{
 const f=await fixture();
 await assert.rejects(f.op(setClassroomTeacher,'head',assign),denied);
 await f.op(setSchoolTeacher,'admin',grant);
 await assert.rejects(f.op(setClassroomTeacher,'outsider',assign),denied);
 await assert.rejects(f.op(setClassroomTeacher,'teacher',assign),denied);
 await assert.rejects(f.op(setClassroomTeacher,'head',{...assign,organisationId:other}),denied);
 await assert.rejects(f.op(setClassroomTeacher,'admin',{...assign,organisationId:other}),denied);
 assert.deepEqual(await f.op(setClassroomTeacher,'head',assign),{changed:true});
 assert.deepEqual(await f.op(setClassroomTeacher,'head',assign),{changed:false});
 assert.equal(await f.op(requireClassroomTeacher,'teacher',scope),'teacherP');
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',secondScope),denied);
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',otherScope),denied);
});
test('staff directory is school scoped and shows current classroom allocations without global discovery',async()=>{
 const f=await fixture();await f.op(setSchoolTeacher,'admin',grant);await f.op(setClassroomTeacher,'head',assign);
 const first=await f.op(listSchoolTeachers,'head',scope);
 assert.deepEqual(first.teachers,[{personId:'teacherP',displayName:'Synthetic teacher',active:true,assigned:true}]);
 assert.equal((await f.op(listSchoolTeachers,'head',secondScope)).teachers[0].assigned,false);
 assert.deepEqual((await f.op(listSchoolTeachers,'admin',otherScope)).teachers,[]);
 await assert.rejects(f.op(listSchoolTeachers,'teacher',scope),denied);
});
test('revocation invalidates every classroom assignment and reactivation never revives old grants',async()=>{
 const f=await fixture();await f.op(setSchoolTeacher,'admin',grant);await f.op(setClassroomTeacher,'head',assign);await f.op(setClassroomTeacher,'head',{...assign,...secondScope});
 await f.op(setSchoolTeacher,'admin',{...grant,active:false});
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',scope),denied);
 const inactive=(await f.op(listSchoolTeachers,'head',scope)).teachers[0];
 assert.equal(inactive.active,false);assert.equal(inactive.assigned,false);
 await f.op(setSchoolTeacher,'admin',grant);
 assert.equal((await f.op(listSchoolTeachers,'head',scope)).teachers[0].assigned,false);
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',scope),denied);
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',secondScope),denied);
 await f.op(setClassroomTeacher,'head',assign);
 assert.equal(await f.op(requireClassroomTeacher,'teacher',scope),'teacherP');
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',secondScope),denied);
 await f.op(setClassroomTeacher,'head',{...assign,active:false});
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',scope),denied);
});
test('suspended identity, inactive centre and closed year fail closed',async()=>{
 const f=await fixture();await f.op(setSchoolTeacher,'admin',grant);await f.op(setClassroomTeacher,'head',assign);
 const person=f.data.get('people/teacherP');f.data.set('people/teacherP',{...person,status:'suspended'});
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',scope),denied);
 f.data.set('people/teacherP',person);
 const yearPath='ownedSchoolCentres/'+org+'/academicYears/'+yearId;
 f.data.set(yearPath,{...f.data.get(yearPath),status:'closed'});
 await assert.rejects(f.op(requireClassroomTeacher,'teacher',scope),failed);
 await assert.rejects(f.op(setClassroomTeacher,'head',assign),failed);
 assert.equal((await f.op(listSchoolTeachers,'head',scope)).yearOpen,false);
 f.data.set('organisations/'+org,{...f.data.get('organisations/'+org),status:'paused'});
 await assert.rejects(f.op(listSchoolTeachers,'head',scope),denied);
 await f.op(setSchoolTeacher,'admin',{...grant,active:false});
});
test('inconsistent canonical membership cannot be silently overwritten',async()=>{
 const f=await fixture();
 const rid=keys.teacherRole('teacherP',org);
 f.data.set('roleAssignments/'+rid,{schemaVersion:1,roleAssignmentId:rid,personId:'teacherP',role:'teacher',scopeType:'organisation',scopeId:org,status:'active'});
 const before=structuredClone([...f.data]);
 await assert.rejects(f.op(setSchoolTeacher,'admin',grant),failed);
 assert.deepEqual([...f.data],before);
});
test('staff request accepts exact scoped requests and rejects forged identity and role fields',()=>{
 for(const value of [{...grant,action:'setStaff'},{...scope,action:'list'},{...assign,action:'assign'}])assert.deepEqual(parseStaffRequest(value),value);
 for(const value of [null,[],{...grant,action:'setStaff',role:'admin'},{...grant,action:'setStaff',targetUid:'../bad'},{...assign,action:'assign',callerUid:'admin'},{...assign,action:'assign',generation:1},{...scope,action:'list',sectionId:'../bad'},{...assign,action:'assign',active:'true'}])assert.equal(parseStaffRequest(value),null);
});
