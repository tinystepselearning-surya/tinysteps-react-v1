import type {ClassroomScope} from './centreFoundation';
export type StaffRequest=
 {action:'setStaff';organisationId:string;targetUid:string;active:boolean}|
 ({action:'list'}&ClassroomScope)|
 ({action:'assign';teacherPersonId:string;active:boolean}&ClassroomScope);
function id(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
function code(v:unknown):v is string{return typeof v==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);}
export function parseStaffRequest(value:unknown):StaffRequest|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const d=value as Record<string,unknown>,{action,organisationId}=d;
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId))return null;
 const exact=(keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
 if(action==='setStaff'&&exact(['action','organisationId','targetUid','active'])&&id(d.targetUid)&&typeof d.active==='boolean')return {action,organisationId,targetUid:d.targetUid,active:d.active};
 if(!code(d.yearId)||!code(d.sectionId))return null;
 const scope={organisationId,yearId:d.yearId,sectionId:d.sectionId};
 const base=['action','organisationId','yearId','sectionId'];
 if(action==='list'&&exact(base))return {action,...scope};
 if(action==='assign'&&exact([...base,'teacherPersonId','active'])&&id(d.teacherPersonId)&&typeof d.active==='boolean')return {action,...scope,teacherPersonId:d.teacherPersonId,active:d.active};
 return null;
}
