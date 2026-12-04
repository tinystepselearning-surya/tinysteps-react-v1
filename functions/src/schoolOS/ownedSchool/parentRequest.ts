import type {SchoolProfileScope,SchoolParentGrantInput} from './sisFoundation';
export type ParentRequest=({action:'fees'}&SchoolProfileScope)|({action:'receipt';operationId:string}&SchoolProfileScope)|({action:'attendance';month:string}&SchoolProfileScope)|{action:'list'}|({action:'child'|'approvals'}&SchoolProfileScope)|({action:'set'}&SchoolParentGrantInput);
function id(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
export function parseParentRequest(raw:unknown):ParentRequest|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const d=raw as Record<string,unknown>,{action,organisationId,yearId,learnerPersonId}=d;
 const exact=(keys:string[])=>Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
 if(action==='list'&&exact(['action']))return {action};
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)||typeof yearId!=='string'||! /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(yearId)||!id(learnerPersonId))return null;
 const scope={organisationId,yearId,learnerPersonId},base=['action','organisationId','yearId','learnerPersonId'];
 if(action==='fees'&&exact(base))return {...scope,action};
 if(action==='receipt'&&exact([...base,'operationId'])&&typeof d.operationId==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(d.operationId))return {...scope,action,operationId:d.operationId};
 if(action==='attendance'&&exact([...base,'month'])&&typeof d.month==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(d.month))return {...scope,action,month:d.month};
 if((action==='child'||action==='approvals')&&exact(base))return {...scope,action};
 if(action==='set'&&exact([...base,'guardianPersonId','relationshipType','active','reviewConfirmed'])&&id(d.guardianPersonId)&&(d.relationshipType==='parent'||d.relationshipType==='guardian')&&typeof d.active==='boolean'&&d.reviewConfirmed===true)return {...scope,action,guardianPersonId:d.guardianPersonId,relationshipType:d.relationshipType,active:d.active,reviewConfirmed:true};
 return null;
}
