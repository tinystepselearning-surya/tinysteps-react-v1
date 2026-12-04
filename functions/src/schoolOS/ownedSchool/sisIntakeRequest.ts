import type { SchoolIntakeInput, SchoolImportInput, SchoolImportRow } from './sisFoundation';
export type SisIntakeRequest=({action:'submit'}&SchoolIntakeInput)
 | ({action:'import'}&SchoolImportInput)
 | {action:'list';organisationId:string;yearId:string;afterId:string|null}
 | {action:'cancel';organisationId:string;yearId:string;intakeId:string}
 | {action:'approve';organisationId:string;yearId:string;intakeId:string;learnerPersonId:string;guardianPersonId:string;relationshipType:'parent'|'guardian';reviewConfirmed:true};
function code(v:unknown):v is string{return typeof v==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);}
function text(v:unknown):v is string{return typeof v==='string'&&v.length<=120&&v.trim().length>0&&!/[\u0000-\u001f\u007f]/.test(v);}
function person(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
function date(v:unknown):v is string{
 if(typeof v!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;
}
function email(v:unknown):v is string{return typeof v==='string'&&v.length<=254&&!/[\u0000-\u001f\u007f]/.test(v)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());}
export function parseSisIntakeRequest(value:unknown):SisIntakeRequest|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const d=value as Record<string,unknown>,{organisationId,yearId,action}=d;
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)||!code(yearId))return null;
 const exact=(keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
 const base=['action','organisationId','yearId'];
 if(action==='list'&&exact([...base,'afterId'])&&(d.afterId===null||code(d.afterId)))return {action,organisationId,yearId,afterId:d.afterId};
 if(action==='import'&&exact([...base,'rows','contactPermissionConfirmed','preview'])&&d.contactPermissionConfirmed===true&&typeof d.preview==='boolean'&&Array.isArray(d.rows)&&d.rows.length>=1&&d.rows.length<=100){
  const rows:SchoolImportRow[]=[];
  for(const value of d.rows){
   if(!value||typeof value!=='object'||Array.isArray(value))return null;
   const row=value as Record<string,unknown>;
   const keys=['sourceReference','learnerName','guardianName','guardianEmail','sectionId','admissionDate'];
   if(Object.keys(row).length!==keys.length||!keys.every(key=>Object.prototype.hasOwnProperty.call(row,key)))return null;
   if(typeof row.sourceReference!=='string'||! /^[A-Z0-9][A-Z0-9_-]{0,63}$/.test(row.sourceReference)||!text(row.learnerName)||!text(row.guardianName)||!email(row.guardianEmail)||!code(row.sectionId)||!date(row.admissionDate))return null;
   rows.push({sourceReference:row.sourceReference,learnerName:row.learnerName.trim(),guardianName:row.guardianName.trim(),guardianEmail:row.guardianEmail.trim().toLowerCase(),sectionId:row.sectionId,admissionDate:row.admissionDate});
  }
  return {action,organisationId,yearId,rows,contactPermissionConfirmed:true,preview:d.preview};
 }
 if(!code(d.intakeId))return null;
 const common={organisationId,yearId,intakeId:d.intakeId};
 if(action==='cancel'&&exact([...base,'intakeId']))return {...common,action};
 if(action==='submit'&&exact([...base,'intakeId','sectionId','admissionDate','learnerName','guardianName','guardianEmail','contactPermissionConfirmed'])&&code(d.sectionId)&&date(d.admissionDate)&&text(d.learnerName)&&text(d.guardianName)&&email(d.guardianEmail)&&d.contactPermissionConfirmed===true){
 return {...common,action,sectionId:d.sectionId,admissionDate:d.admissionDate,learnerName:d.learnerName.trim(),guardianName:d.guardianName.trim(),guardianEmail:d.guardianEmail.trim().toLowerCase(),contactPermissionConfirmed:true};
 }
 if(action==='approve'&&exact([...base,'intakeId','learnerPersonId','guardianPersonId','relationshipType','reviewConfirmed'])&&person(d.learnerPersonId)&&person(d.guardianPersonId)&&d.learnerPersonId!==d.guardianPersonId&&(d.relationshipType==='parent'||d.relationshipType==='guardian')&&d.reviewConfirmed===true){
 return {...common,action,learnerPersonId:d.learnerPersonId,guardianPersonId:d.guardianPersonId,relationshipType:d.relationshipType,reviewConfirmed:true};
 }
 return null;
}
