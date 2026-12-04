import type {SchoolRosterInput} from './sisFoundation';
/** Exact payload contract: caller identity and authority are never client fields. */
export type SisReadRequest = {action:'years';organisationId:string}|({action:'roster'}&SchoolRosterInput);
function code(v:unknown):v is string{return typeof v==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);}
function id(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
export function parseSisReadRequest(value:unknown):SisReadRequest|null{
 if(typeof value!=='object'||value===null||Array.isArray(value))return null;
 const d=value as Record<string,unknown>,{organisationId,yearId,action}=d;
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId))return null;
 const exact=(keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
 if(action==='years'&&exact(['action','organisationId']))return {action,organisationId};
 if(action!=='roster'||!code(yearId))return null;
 const base=['action','organisationId','yearId'];
 if(exact(base))return {action,organisationId,yearId};
 if(!exact([...base,'afterId','sectionId','status','search']))return null;
 if(!(d.afterId===null||id(d.afterId))||!(d.sectionId===null||code(d.sectionId))||
    (d.status!=='all'&&d.status!=='registered'&&d.status!=='withdrawn')||
    typeof d.search!=='string'||d.search.length>120||/[\u0000-\u001f\u007f]/.test(d.search))return null;
 return {action,organisationId,yearId,afterId:d.afterId,sectionId:d.sectionId,status:d.status,search:d.search.trim()};
}
