import type {ClassroomScope} from './centreFoundation';
export type TeacherRequest={action:'centres'}|{action:'years';organisationId:string}|{action:'classrooms';organisationId:string;yearId:string}|({action:'roster';afterId:string|null}&ClassroomScope);
function code(v:unknown):v is string{return typeof v==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);}
function id(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
export function parseTeacherRequest(value:unknown):TeacherRequest|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const d=value as Record<string,unknown>,{action,organisationId,yearId,sectionId,afterId}=d;
 const exact=(keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
 if(action==='centres'&&exact(['action']))return {action};
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId))return null;
 if(action==='years'&&exact(['action','organisationId']))return {action,organisationId};
 if(!code(yearId))return null;
 if(action==='classrooms'&&exact(['action','organisationId','yearId']))return {action,organisationId,yearId};
 if(action==='roster'&&exact(['action','organisationId','yearId','sectionId','afterId'])&&code(sectionId)&&(afterId===null||id(afterId)))return {action,organisationId,yearId,sectionId,afterId};
 return null;
}
