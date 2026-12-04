import type {FeeScope,FeeStudentScope,FeePlanInput,FeeItem} from './sisFoundation';
export type FeeRequest=(FeeScope&{action:'list'})|(FeePlanInput&{action:'create'})|(FeeStudentScope&({action:'read'}|{action:'assign';planId:string;reviewConfirmed:true}));
function rec(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function exact(d:Record<string,unknown>,keys:string[]){return Object.keys(d).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));}
function code(v:unknown):v is string{return typeof v==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);}
function id(v:unknown):v is string{return typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&v!=='.'&&v!=='..'&&!/[\/\u0000-\u001f\u007f]/.test(v);}
function text(v:unknown):v is string{return typeof v==='string'&&v.trim().length>0&&v.trim().length<=120&&!/[\u0000-\u001f\u007f]/.test(v);}
function date(v:unknown):v is string{if(typeof v!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function parseFeeRequest(value:unknown):FeeRequest|null{
 if(!rec(value))return null;
 const d=value,{action,organisationId,yearId}=d;
 if(typeof organisationId!=='string'||!/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)||!code(yearId))return null;
 const scope={organisationId,yearId},base=['action','organisationId','yearId'];
 if(action==='list'&&exact(d,base))return {...scope,action};
 if(action==='create'&&exact(d,[...base,'planId','sectionId','label','items'])&&code(d.planId)&&code(d.sectionId)&&text(d.label)&&Array.isArray(d.items)&&d.items.length>=1&&d.items.length<=24){
  const items:FeeItem[]=[],ids=new Set<string>();let total=0;
  for(const item of d.items){
   if(!rec(item)||!exact(item,['itemId','label','kind','dueDate','amountPaise'])||!code(item.itemId)||ids.has(item.itemId)||!text(item.label)||(item.kind!=='admission'&&item.kind!=='tuition'&&item.kind!=='other')||!date(item.dueDate)||typeof item.amountPaise!=='number'||!Number.isSafeInteger(item.amountPaise)||item.amountPaise<1||item.amountPaise>100000000)return null;
   ids.add(item.itemId);total+=item.amountPaise;if(total>100000000)return null;
   items.push({itemId:item.itemId,label:item.label.trim(),kind:item.kind,dueDate:item.dueDate,amountPaise:item.amountPaise});
  }
  return {...scope,action,planId:d.planId,sectionId:d.sectionId,label:d.label.trim(),items};
 }
 if(!id(d.learnerPersonId))return null;
 const student={...scope,learnerPersonId:d.learnerPersonId};
 if(action==='read'&&exact(d,[...base,'learnerPersonId']))return {...student,action};
 if(action==='assign'&&exact(d,[...base,'learnerPersonId','planId','reviewConfirmed'])&&code(d.planId)&&d.reviewConfirmed===true)return {...student,action,planId:d.planId,reviewConfirmed:true};
 return null;
}
