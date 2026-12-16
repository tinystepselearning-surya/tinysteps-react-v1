import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createOwnedCentre,setCentreHead,getOwnedCentre,requireAdmin,resolvePublicOwnedCentre} from '../../functions/src/schoolOS/ownedSchool/centreFoundation.ts';
import {parsePublicSchoolEnquiry,parseManageEnquiry,normalizeEnquiryPhone,enquiryInboxOrderKey,submitSchoolEnquiry,listSchoolEnquiries,updateSchoolEnquiry,eraseSchoolEnquiry} from '../../functions/src/schoolOS/ownedSchool/enquiryFoundation.ts';
const o='owned-school-test-a',other='owned-school-test-b',now=Date.parse('2026-12-04T12:00:00Z'),secret='synthetic-test-key-only-not-a-live-secret-000000';
const payload={requestId:'f90e4c97-dfaa-4b12-90b7-473b65eebd1b',campusSlug:'dundigal',parentName:'Synthetic Parent',childName:'Synthetic Child',phone:'9876543210',programmeInterest:'pre-k',intent:'admissions',contactPermission:true,sourcePath:'/schools/dundigal/admissions'};
const list={organisationId:o,afterId:null,status:'all',programme:'all',search:''};
const keys={auth:u=>'auth-'+u,role:(p,r,o)=>[p,r,o??'global'].join('-'),membership:(p,o)=>[p,'head',o].join('-')};
const authority={keys,authorize:getOwnedCentre,resolveCentre:resolvePublicOwnedCentre,requireAdmin};
const mapping='ownedSchoolPublicCampusMappings/dundigal',root='ownedSchoolCentres/'+o;
const denied={code:'permission-denied'},failed={code:'failed-precondition'},duplicate={code:'already-exists'};
async function fixture(){
 const data=new Map();
 for(const u of ['admin','head','otherHead','outsider']){
  const p=u+'P',authIdentityId=keys.auth(u);
  data.set('authIdentities/'+authIdentityId,{schemaVersion:1,authIdentityId,provider:'firebase',providerSubject:u,personId:p,status:'active'});
  data.set('people/'+p,{schemaVersion:1,personId:p,kind:'adult',status:'active',displayName:'Synthetic '+u});
 }
 const roleAssignmentId=keys.role('adminP','admin');
 data.set('roleAssignments/'+roleAssignmentId,{schemaVersion:1,roleAssignmentId,personId:'adminP',role:'admin',scopeType:'global',scopeId:null,status:'active'});
 async function run(fn){
  const d=new Map(structuredClone([...data]));let wrote=false;
  const rows=(path)=>[...d].filter(([k])=>k.startsWith(path+'/')&&!k.slice(path.length+1).includes('/')).map(([k,data])=>({id:k.slice(path.length+1),data}));
  const read=()=>assert(!wrote,'transaction read after write');
  const tx={get:async path=>{read();return d.get(path)??null;},
   listEnquiries:async(path,cursor,limit)=>{read();return rows(path).filter(r=>typeof r.data.inboxOrderKey==='string'&&(cursor===null||r.data.inboxOrderKey>enquiryInboxOrderKey(cursor))).sort((a,b)=>a.data.inboxOrderKey.localeCompare(b.data.inboxOrderKey)).slice(0,limit);},
   listNewEnquiries:async(path,limit)=>{read();return rows(path).filter(r=>r.data.status==='new').slice(0,limit);},
   listCentreMemberships:async(organisationId,limit)=>{read();return rows('organisationMemberships').filter(r=>r.data.organisationId===organisationId).slice(0,limit);},
   create:(path,record)=>{wrote=true;assert(!d.has(path));d.set(path,record);},update:(path,record)=>{wrote=true;assert(d.has(path));d.set(path,{...d.get(path),...record});},
   delete:path=>{wrote=true;d.delete(path);},timestamp:()=>new Date(now)};
  const r=await fn(tx);data.clear();for(const [k,v] of d)data.set(k,v);return r;
 }
 await run(tx=>createOwnedCentre(tx,keys,'admin',{centreCode:'TEST-A',name:'Synthetic centre A'}));
 await run(tx=>createOwnedCentre(tx,keys,'admin',{centreCode:'TEST-B',name:'Synthetic centre B'}));
 await run(tx=>setCentreHead(tx,keys,'admin',{organisationId:o,targetUid:'head',active:true}));
 await run(tx=>setCentreHead(tx,keys,'admin',{organisationId:other,targetUid:'otherHead',active:true}));
 const submit=(p=payload,when=now,ip='192.0.2.1')=>run(tx=>submitSchoolEnquiry(tx,authority,p,secret,ip,when));
 const op=(fn,uid,input,when=now)=>run(tx=>fn(tx,authority,uid,input,when));
 const enable=()=>data.set(mapping,{schemaVersion:1,campusSlug:'dundigal',identityReconciled:true,enabled:true,organisationId:o,programmeInterests:['pre-k','k1','k2','daycare','not-sure']});
 return {data,submit,op,enable};
}
test('public contract normalizes phones and rejects forged authority, PII-bearing paths and invalid attribution',()=>{
 assert.equal(normalizeEnquiryPhone('(98765) 43210'),'+919876543210');
 assert.equal(normalizeEnquiryPhone('+91 1234567890'),null);
 assert.equal(parsePublicSchoolEnquiry(payload).phone,'+919876543210');
 for(const p of [{...payload,organisationId:o},{...payload,status:'new'},{...payload,contactPermission:false},{...payload,programmeInterest:'nursery'},{...payload,campusSlug:'unknown'},{...payload,sourcePath:'/schools/dundigal?phone=9876543210'},{...payload,sourcePath:'/school-preview/dundigal'},{...payload,requestId:'fake'},{...payload,parentName:'https://spam.example'},{...payload,attribution:{channel:'google-ads',campaign:'private-parent-name'}}])assert.equal(parsePublicSchoolEnquiry(p),null);
 assert.deepEqual(parsePublicSchoolEnquiry({...payload,attribution:{channel:'google-ads',campaign:'google-search-ads'}}).attribution,{channel:'google-ads',campaign:'google-search-ads'});
});
test('no public submission without reconciled enabled mapping and active canonical owned school',async()=>{
 const f=await fixture(),before=structuredClone([...f.data]);await assert.rejects(f.submit(),failed);assert.deepEqual([...f.data],before);
 f.enable();f.data.set(mapping,{...f.data.get(mapping),identityReconciled:false});await assert.rejects(f.submit(),failed);
 f.enable();f.data.set(mapping,{...f.data.get(mapping),programmeInterests:['k1']});await assert.rejects(f.submit(),failed);
 f.enable();f.data.set('organisations/'+o,{...f.data.get('organisations/'+o),status:'paused'});await assert.rejects(f.submit(),denied);
 assert(![...f.data.keys()].some(k=>k.startsWith(root+'/enquiries/')));
});
test('exact retries return persisted receipt; distinct siblings and repeated enquiries are separate records',async()=>{
 const f=await fixture();f.enable();
 const a=await f.submit(),before=structuredClone([...f.data]);
 assert.deepEqual(Object.keys(a),['enquiryId']);assert.deepEqual(await f.submit({...payload,phone:'+919876543210'}),a);assert.deepEqual([...f.data],before);
 await assert.rejects(f.submit({...payload,childName:'Changed'}),duplicate);
 const sibling=await f.submit({...payload,requestId:randomUUID(),childName:'Synthetic Sibling'});
 const repeat=await f.submit({...payload,requestId:randomUUID()});
 assert.notEqual(a.enquiryId,sibling.enquiryId);assert.notEqual(a.enquiryId,repeat.enquiryId);
 assert.equal(f.data.get(root+'/enquiries/'+sibling.enquiryId).duplicateOf,null);
 assert.equal(f.data.get(root+'/enquiries/'+repeat.enquiryId).duplicateOf,a.enquiryId);
 assert.equal(f.data.get(root+'/enquiries/'+a.enquiryId).permissionScope,'this-enquiry-only');
 assert.equal([...f.data.keys()].filter(k=>k.startsWith(root+'/enquiries/')).length,3);
 assert(![...f.data.keys()].some(k=>k.startsWith('leads/')||k.includes('/yearRegistrations/')));
});
test('transactional per-phone throttling cannot block exact retries; throttled requests create no record',async()=>{
 const f=await fixture();f.enable();const first=await f.submit();
 for(let i=0;i<4;i++)await f.submit({...payload,requestId:randomUUID(),childName:'Synthetic Child '+i});
 const before=structuredClone([...f.data]);await assert.rejects(f.submit({...payload,requestId:randomUUID()}),{code:'resource-exhausted'});
 assert.deepEqual(await f.submit(),first);assert.deepEqual([...f.data],before);
 assert(![...f.data.keys()].some(k=>k.includes('9876543210')||k.includes('192.0.2.1')));
});
test('inbox isolation, status updates, assignment and stale revision protection',async()=>{
 const f=await fixture();f.enable();const a=await f.submit();
 const r=await f.op(listSchoolEnquiries,'head',list);
 assert.equal(r.newCount,1);assert.equal(r.enquiries[0].enquiryId,a.enquiryId);
 assert.equal((await f.op(listSchoolEnquiries,'admin',list)).managers[0].personId,'headP');
 await assert.rejects(f.op(listSchoolEnquiries,'otherHead',list),denied);
 await assert.rejects(f.op(listSchoolEnquiries,'outsider',list),denied);
 assert.deepEqual((await f.op(listSchoolEnquiries,'admin',{...list,organisationId:other})).enquiries,[]);
 const update={organisationId:o,enquiryId:a.enquiryId,expectedRevision:0,status:'contacted',followUpDate:'2026-12-06',assignedPersonId:'headP',eventKind:'call',note:'Synthetic follow-up'};
 await assert.rejects(f.op(updateSchoolEnquiry,'admin',{...update,assignedPersonId:'otherHeadP'}),failed);
 await f.op(updateSchoolEnquiry,'admin',update);
 await assert.rejects(f.op(updateSchoolEnquiry,'head',update),failed);
 const saved=await f.op(listSchoolEnquiries,'head',{...list,status:'contacted',search:'synthetic child'});
 assert.equal(saved.newCount,0);assert.equal(saved.enquiries[0].history[0].actorPersonId,'adminP');
 await f.op(updateSchoolEnquiry,'head',{...update,expectedRevision:1,status:'admission-confirmed',eventKind:'status',note:'Family confirmed interest; separate admission review required'});
 assert(![...f.data.keys()].some(k=>k.includes('/admissionApprovals/')||k.includes('/yearRegistrations/')||k.startsWith('leads/')));
});
test('pagination retains older records and admin erasure prevents replay',async()=>{
 const f=await fixture();f.enable();const a=await f.submit();
 const erasure={organisationId:o,enquiryId:a.enquiryId,expectedRevision:0,confirmErasure:true};
 await assert.rejects(f.op(eraseSchoolEnquiry,'head',erasure),denied);
 await f.op(eraseSchoolEnquiry,'admin',erasure);
 assert.equal(f.data.has(root+'/enquiries/'+a.enquiryId),false);
 await assert.rejects(f.submit(),failed);
 for(let i=0;i<27;i++)await f.submit({...payload,requestId:randomUUID(),phone:'+91987654'+String(4000+i),childName:'Synthetic '+i},now+i+1,'192.0.2.'+(i+2));
 const first=await f.op(listSchoolEnquiries,'head',list,now+100);
 const second=await f.op(listSchoolEnquiries,'head',{...list,afterId:first.nextCursor},now+100);
 assert.equal(first.newCount,27);assert.equal(first.enquiries.length,25);assert.equal(second.enquiries.length,2);assert.equal(second.nextCursor,null);
 assert.equal(new Set([...first.enquiries,...second.enquiries].map(e=>e.enquiryId)).size,27);
 const ordered=[...first.enquiries,...second.enquiries].map(e=>e.createdMs);assert.deepEqual(ordered,[...ordered].sort((a,b)=>b-a));
 const later=now+730*86400000;
 const retained=await f.op(listSchoolEnquiries,'head',list,later);
 assert.deepEqual(retained,first);
 assert.deepEqual(await f.op(listSchoolEnquiries,'head',{...list,afterId:first.nextCursor},later),second);
});

test('new and legacy enquiries remain searchable and editable after two years',async()=>{
 const f=await fixture();f.enable();
 const later=now+730*86400000;
 for(const legacy of [false,true]){
  const {enquiryId}=await f.submit({...payload,requestId:randomUUID()},now+Number(legacy));
  const path=root+'/enquiries/'+enquiryId;
  const record=f.data.get(path);
  assert.equal('expiresMs' in record,false);
  assert.equal('schoolEnquiryExpiresAt' in record,false);
  if(legacy)f.data.set(path,{...record,expiresMs:now+180*86400000,schoolEnquiryExpiresAt:new Date(now+180*86400000)});
  const search={...list,search:enquiryId};
  const result=await f.op(listSchoolEnquiries,'head',search,later);
  assert.equal(result.newCount,1);
  assert.equal(result.enquiries[0].enquiryId,enquiryId);
  await f.op(updateSchoolEnquiry,'head',{organisationId:o,enquiryId,expectedRevision:0,status:'contacted',followUpDate:null,assignedPersonId:null,eventKind:'call',note:'Synthetic follow-up'},later);
  const updated=await f.op(listSchoolEnquiries,'head',search,later);
  assert.equal(updated.newCount,0);
  assert.equal(updated.enquiries[0].status,'contacted');
  assert.equal(updated.enquiries[0].history.length,1);
 }
});
test('management parser rejects role injection, unsafe cursors and unconfirmed erasure',()=>{
 assert.deepEqual(parseManageEnquiry({action:'list',...list}),{action:'list',...list});
 for(const p of [{action:'list',...list,uid:'admin'},{action:'list',...list,afterId:'../bad'},{action:'list',...list,programme:'nursery'},{action:'erase',organisationId:o,enquiryId:'1234567890123-00000000000000000000000000000000',expectedRevision:0,confirmErasure:false}])assert.equal(parseManageEnquiry(p),null);
});

test('ascending inbox order key sorts newest first, has deterministic UUID tie-break and survives missing cursor document',async()=>{
 const f=await fixture();f.enable();
 const older=await f.submit(payload,now);
 const same=await f.submit({...payload,requestId:randomUUID(),childName:'Synthetic Sibling'},now);
 const newer=await f.submit({...payload,requestId:randomUUID(),childName:'Synthetic New'},now+1);
 const expected=[older.enquiryId,same.enquiryId,newer.enquiryId].sort((a,b)=>enquiryInboxOrderKey(a).localeCompare(enquiryInboxOrderKey(b)));
 assert.equal(expected[0],newer.enquiryId);
 const r=await f.op(listSchoolEnquiries,'head',list,now+2);
 assert.deepEqual(r.enquiries.map(e=>e.enquiryId),expected);
 const path=root+'/enquiries/'+expected[0];
 assert.equal(f.data.get(path).inboxOrderKey,enquiryInboxOrderKey(expected[0]));
 await f.op(eraseSchoolEnquiry,'admin',{organisationId:o,enquiryId:expected[0],expectedRevision:0,confirmErasure:true});
 assert.deepEqual((await f.op(listSchoolEnquiries,'head',{...list,afterId:expected[0]},now+2)).enquiries.map(e=>e.enquiryId),expected.slice(1));
 assert.throws(()=>enquiryInboxOrderKey('../invalid'),{code:'invalid-argument'});
});
