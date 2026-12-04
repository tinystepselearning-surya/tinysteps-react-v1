// Read-only metadata inventory. Run from the reviewed checkout with existing ADC.
// No account, learner, enquiry, parent, contact or other personal records are read.
import {createRequire} from 'node:module';
const PROJECT='tinysteps-react-v1';
if(process.argv.length!==3||process.argv[2]!==PROJECT||process.env.FIRESTORE_EMULATOR_HOST){
 console.error('Usage: node scripts/audit-owned-school-campus-mapping.mjs tinysteps-react-v1 (real read-only inventory)');process.exit(1);
}
const require=createRequire(new URL('../functions/package.json',import.meta.url));
const admin=require('firebase-admin');
const app=admin.initializeApp({projectId:PROJECT,credential:admin.credential.applicationDefault()},'owned-school-campus-audit');
const db=app.firestore();
const max=200;
try{
 const [orgs,centres,legacy,mapping]=await Promise.all([
  db.collection('organisations').where('type','==','school').select('organisationId','name','status','type').limit(max+1).get(),
  db.collection('ownedSchoolCentres').select('organisationId','centreCode','operatingModel','timeZone').limit(max+1).get(),
  db.collection('schools').select('name','schoolName','status').limit(max+1).get(),
  db.doc('ownedSchoolPublicCampusMappings/dundigal').get()
 ]);
 if([orgs,centres,legacy].some(s=>s.size>max))throw new Error('INVENTORY_LIMIT_EXCEEDED');
 const match=(v)=>typeof v==='string'&&/little\s*champs|dundigal/i.test(v);
 const candidates=orgs.docs.filter(d=>match(d.data().name)).map(d=>{
  const o=d.data(),cfg=centres.docs.find(c=>c.id===d.id)?.data();
  return {organisationId:d.id,name:o.name,status:o.status,ownedConfig:cfg?{organisationId:cfg.organisationId,centreCode:cfg.centreCode,operatingModel:cfg.operatingModel,timeZone:cfg.timeZone}:null,sameIdLegacySchool:legacy.docs.some(l=>l.id===d.id)};
 });
 const m=mapping.data();
 console.log(JSON.stringify({project:PROJECT,scope:'read-only metadata',organisationCount:orgs.size,ownedCentreCount:centres.size,legacySchoolCount:legacy.size,candidates,schoolIdentities:orgs.docs.map(d=>({organisationId:d.id,name:d.data().name??null,status:d.data().status??null,hasOwnedConfig:centres.docs.some(c=>c.id===d.id)})),ownedCentreIdentities:centres.docs.map(d=>({organisationId:d.id,centreCode:d.data().centreCode??null,operatingModel:d.data().operatingModel??null,hasSchoolOrganisation:orgs.docs.some(o=>o.id===d.id)})),legacySchoolIdentities:legacy.docs.map(d=>({schoolId:d.id,name:d.data().name??d.data().schoolName??null,status:d.data().status??null})),legacyCandidates:legacy.docs.filter(d=>match(d.data().name)||match(d.data().schoolName)).map(d=>({schoolId:d.id,name:d.data().name??d.data().schoolName,status:d.data().status??null})),mapping:m?{organisationId:m.organisationId??null,enabled:m.enabled===true,identityReconciled:m.identityReconciled===true}:null,decision:'OWNER_RECONCILIATION_REQUIRED_NO_WRITES'},null,2));
}catch(error){
 console.error(JSON.stringify({project:PROJECT,operation:'read-only campus inventory',code:typeof error.code==='number'||typeof error.code==='string'?error.code:'UNCONFIRMED',message:'Inventory did not complete. Check existing ADC and document-read permission. No writes performed.'}));process.exitCode=1;
}finally{await app.delete();}
