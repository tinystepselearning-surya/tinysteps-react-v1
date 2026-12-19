import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
if(!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST??''))throw Error('Local emulator required; production is forbidden');
const require=createRequire(new URL('../../functions/package.json',import.meta.url));
const admin=require('firebase-admin');
const {familyIntakeService}=require('./lib/schoolOS/ownedSchool/familyIntakeCallable.js');
const {buildAuthIdentityId,buildRoleAssignmentId}=require('./lib/schoolOS/identity/idStrategy.js');
test('real transactions: explicit parent grants, denial across families, stale writes and revocation',async()=>{
 const suffix=randomUUID().slice(0,8),db=admin.firestore();
 assert.equal(admin.app().options.projectId??process.env.GCLOUD_PROJECT,'demo-tinysteps-owned-school');
 const o='owned-school-f-'+suffix,code='F-'+suffix.toUpperCase(),id='TEST-001';
 const uid='staff-'+suffix,parent='parent-'+suffix,other='other-'+suffix;
 const accounts=new Map([[parent,{uid:parent,email:'synthetic@example.test',disabled:false}],[other,{uid:other,email:'other@example.test',disabled:false}]]);
 const execute=familyIntakeService(db,async id=>accounts.get(id));
 const batch=db.batch(),p=uid+'-person',pp=parent+'-person';
 for(const [user,role] of [[uid,'admin'],[parent,'parent'],[other,'parent']]){
  const personId=user+'-person',authIdentityId=buildAuthIdentityId('firebase',user),roleAssignmentId=buildRoleAssignmentId({personId,role,scopeType:'global',scopeId:null});
  batch.create(db.doc('people/'+personId),{schemaVersion:1,personId,kind:'adult',status:'active'});
  batch.create(db.doc('authIdentities/'+authIdentityId),{schemaVersion:1,authIdentityId,personId,provider:'firebase',providerSubject:user,status:'active'});
  batch.create(db.doc('roleAssignments/'+roleAssignmentId),{schemaVersion:1,roleAssignmentId,personId,role,scopeType:'global',scopeId:null,status:'active'});
 }
 batch.create(db.doc('ownedSchoolCentres/'+o),{schemaVersion:1,organisationId:o,centreCode:code,operatingModel:'owned'});
 batch.create(db.doc('organisations/'+o),{schemaVersion:1,organisationId:o,type:'school',status:'active',name:'Synthetic only'});
 const profile={studentName:'Synthetic child',ageYears:null,dateOfBirth:null,father:{name:'Synthetic father',email:'synthetic@example.test',phones:['+919000000001']},mother:{name:null,email:null,phones:[]},unassignedPhones:[],primaryContactRole:null,primaryPhone:null};
 const path=`ownedSchoolCentres/${o}/familyIntakes/${id}`;
 batch.create(db.doc(path),{schemaVersion:1,organisationId:o,intakeId:id,classLabel:'Nursery',sourceNotes:'Synthetic only',sourceFingerprint:'synthetic',revision:0,profile,linkedParents:{father:null,mother:null}});
 await batch.commit();
 const save=(user,revision,profile)=>execute(user,{action:'mySave',organisationId:o,intakeId:id,revision,profile});
 assert.equal((await execute(parent,{action:'myList',afterId:null})).records.length,0);
 await assert.rejects(save(parent,0,profile),{code:'permission-denied'});
 await assert.rejects(execute(other,{action:'list',organisationId:o,afterId:null}),{code:'permission-denied'});
 await assert.rejects(execute(uid,{action:'grant',organisationId:o,intakeId:id,revision:0,role:'father',targetUid:other}),{code:'failed-precondition'});
 await execute(uid,{action:'grant',organisationId:o,intakeId:id,revision:0,role:'father',targetUid:parent});
 const list=await execute(parent,{action:'myList',afterId:null});assert.equal(list.records.length,1);assert.equal(list.records[0].revision,1);
 assert.equal('sourceNotes' in list.records[0],false);assert.equal('linkedParents' in list.records[0],false);
 await assert.rejects(save(other,1,profile),{code:'permission-denied'});
 const attempts=await Promise.allSettled([save(parent,1,{...profile,ageYears:3}),save(parent,1,{...profile,ageYears:4})]);
 assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await db.doc(path).get()).data().revision,2);
 await execute(uid,{action:'grant',organisationId:o,intakeId:id,revision:2,role:'father',targetUid:null});
 await assert.rejects(save(parent,3,profile),{code:'permission-denied'});
 assert.equal((await execute(parent,{action:'myList',afterId:null})).records.length,0);
 assert.equal((await db.doc('people/'+pp).get()).data().kind,'adult');assert.equal((await db.doc('people/'+p).get()).data().kind,'adult');
 // No learner, admission, login, enrolment or online compatibility record is created by this workflow.
 assert.equal((await db.collection('ownedSchoolCentres/'+o+'/academicYears').get()).size,0);
 const rest=await new Promise((resolve,reject)=>{const child=spawn('python3',['-c',`
import importlib.util,json,os
spec=importlib.util.spec_from_file_location('upload','scripts/import-owned-school-families.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
o=os.environ['TEST_CENTRE'];m.CENTRE=o
m.DOCUMENT_ROOT='projects/demo-tinysteps-owned-school/databases/(default)/documents'
m.BASE='http://'+os.environ['FIRESTORE_EMULATOR_HOST']+'/v1/'+m.DOCUMENT_ROOT
r={'intakeId':'REST-001','classLabel':'Nursery','sourceNotes':'Synthetic','profile':json.loads(os.environ['TEST_PROFILE'])}
r['sourceFingerprint']=m.fingerprint(r)
db=m.Firestore('owner')
assert m.upload(db,[r],'synthetic',False)=={'create':1,'preserve_existing':0,'applied':False}
assert m.upload(db,[r],'synthetic',True)=={'create':1,'preserve_existing':0,'applied':True}
assert m.upload(db,[r],'synthetic',True)=={'create':0,'preserve_existing':1,'applied':False}
`],{env:{...process.env,TEST_CENTRE:o,TEST_PROFILE:JSON.stringify(profile)}});
 let stderr='';child.stderr.on('data',chunk=>{stderr+=chunk;});child.on('error',reject);child.on('close',status=>resolve({status,stderr}));});
 assert.equal(rest.status,0,rest.stderr);
});
