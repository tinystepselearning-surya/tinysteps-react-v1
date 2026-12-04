import type {AttendanceScope,AttendanceChange} from './sisFoundation';
export type AttendanceRequest=AttendanceScope&({action:'read';afterId:string|null}|{action:'save';day:string;changes:AttendanceChange[];correctionReason:string|null});
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function exact(d:Record<string,unknown>,keys:string[]){return Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));}
function code(v:unknown):v is string{return typeof v==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);}
function id(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
function date(v:unknown):v is string{if(typeof v!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function parseAttendanceRequest(value:unknown):AttendanceRequest|null{
 if(!record(value))return null;
 const d=value,{action,organisationId,yearId,sectionId,mode}=d;
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)||!code(yearId)||!code(sectionId)||(mode!=='teacher'&&mode!=='management'))return null;
 const base=['action','organisationId','yearId','sectionId','mode'],scope:AttendanceScope={organisationId,yearId,sectionId,mode};
 if(action==='read'&&exact(d,[...base,'afterId'])&&(d.afterId===null||id(d.afterId)))return {...scope,action,afterId:d.afterId};
 if(action!=='save'||!exact(d,[...base,'day','changes','correctionReason'])||!date(d.day)||!Array.isArray(d.changes)||d.changes.length<1||d.changes.length>25)return null;
 if(d.correctionReason!==null&&(typeof d.correctionReason!=='string'||!d.correctionReason.trim()||d.correctionReason.length>120||/[\u0000-\u001f\u007f]/.test(d.correctionReason)))return null;
 const changes:AttendanceChange[]=[],seen=new Set<string>();
 for(const item of d.changes){
  if(!record(item)||!exact(item,['learnerPersonId','status','expectedRevision'])||!id(item.learnerPersonId)||(item.status!=='present'&&item.status!=='absent')||typeof item.expectedRevision!=='number'||!Number.isSafeInteger(item.expectedRevision)||item.expectedRevision<0||item.expectedRevision>=Number.MAX_SAFE_INTEGER||seen.has(item.learnerPersonId))return null;
  seen.add(item.learnerPersonId);changes.push({learnerPersonId:item.learnerPersonId,status:item.status,expectedRevision:item.expectedRevision});
 }
 return {...scope,action,day:d.day,changes,correctionReason:d.correctionReason===null?null:d.correctionReason.trim()};
}
