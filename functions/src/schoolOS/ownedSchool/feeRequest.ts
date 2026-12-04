import type {FeeScope,FeeStudentScope,FeePlanInput,FeeItem,FeeLedgerCommand,FeeReversalInput,FeeReportScope,FeeAllocatedPaymentCommand,FeeAllocation,FeeOpeningInput,FeeOpeningItem,FeeRefundInput} from './sisFoundation';
export type FeeRequest=(FeeRefundInput&{action:'refund-v4'})|(FeeOpeningInput&({action:'opening-preview'}|{action:'opening-commit';fingerprint:string}))|(FeeAllocatedPaymentCommand&{action:'allocate-payment'|'allocate-payment-v3'|'allocate-payment-v4'})|(FeeScope&{action:'summary'|'summary-v3'|'summary-v4'})|(FeeReportScope&{action:'report'|'report-v3'|'report-v4'})|(FeeScope&{action:'list'})|(FeePlanInput&{action:'create'})|(FeeStudentScope&({action:'read'}|{action:'assign';planId:string;reviewConfirmed:true}|{action:'ledger'|'ledger-v2'|'ledger-v3'|'ledger-v4'}))|(FeeLedgerCommand&{action:'post'|'post-v2'|'post-v3'|'post-v4'})|(FeeReversalInput&{action:'reverse'|'reverse-v2'|'reverse-v3'|'reverse-v4'})|(FeeStudentScope&{action:'receipt'|'receipt-v2'|'receipt-v3'|'receipt-v4';operationId:string});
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
 if((action==='list'||action==='summary'||action==='summary-v3'||action==='summary-v4')&&exact(d,base))return {...scope,action};
 if((action==='report'||action==='report-v3'||action==='report-v4')&&exact(d,[...base,'afterId'])&&(d.afterId===null||id(d.afterId)))return {...scope,action,afterId:d.afterId};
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
 if(action==='refund-v4'&&exact(d,[...base,'learnerPersonId','operationId','originalOperationId','allocations','refundedDate','method','reference','reason','reviewConfirmed'])&&code(d.operationId)&&code(d.originalOperationId)&&d.operationId!==d.originalOperationId&&date(d.refundedDate)&&text(d.reason)&&d.reviewConfirmed===true&&(d.method==='cash'||d.method==='upi'||d.method==='bank-transfer')&&(d.method==='cash'?d.reference===null:typeof d.reference==='string'&&/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(d.reference))&&Array.isArray(d.allocations)&&d.allocations.length>=1&&d.allocations.length<=24){
  const allocations:FeeAllocation[]=[],seen=new Set<string>();let total=0;
  for(const a of d.allocations){
   if(!rec(a)||!exact(a,['itemId','amountPaise'])||!code(a.itemId)||seen.has(a.itemId)||typeof a.amountPaise!=='number'||!Number.isSafeInteger(a.amountPaise)||a.amountPaise<1||a.amountPaise>100000000)return null;
   seen.add(a.itemId);total+=a.amountPaise;if(total>100000000)return null;
   allocations.push({itemId:a.itemId,amountPaise:a.amountPaise});
  }
  return {...student,action,operationId:d.operationId,originalOperationId:d.originalOperationId,allocations,refundedDate:d.refundedDate,method:d.method,reference:d.reference as string|null,reason:d.reason.trim(),reviewConfirmed:true};
 }
 if((action==='opening-preview'||action==='opening-commit')&&exact(d,[...base,'learnerPersonId','cutoffDate','sourceReference','items','reviewConfirmed',...(action==='opening-commit'?['fingerprint']:[])])&&date(d.cutoffDate)&&code(d.sourceReference)&&d.reviewConfirmed===true&&Array.isArray(d.items)&&d.items.length>=1&&d.items.length<=24){
  const items:FeeOpeningItem[]=[],ids=new Set<string>();
  for(const i of d.items){
   if(!rec(i)||!exact(i,['itemId','historicalPaidPaise','historicalConcessionPaise'])||!code(i.itemId)||ids.has(i.itemId)||typeof i.historicalPaidPaise!=='number'||typeof i.historicalConcessionPaise!=='number'||!Number.isSafeInteger(i.historicalPaidPaise)||!Number.isSafeInteger(i.historicalConcessionPaise)||i.historicalPaidPaise<0||i.historicalConcessionPaise<0||i.historicalPaidPaise+i.historicalConcessionPaise>100000000)return null;
   ids.add(i.itemId);items.push({itemId:i.itemId,historicalPaidPaise:i.historicalPaidPaise,historicalConcessionPaise:i.historicalConcessionPaise});
  }
  const common={...student,cutoffDate:d.cutoffDate,sourceReference:d.sourceReference,items,reviewConfirmed:true as const};
  if(action==='opening-preview')return {...common,action};
  if(typeof d.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(d.fingerprint))return {...common,action,fingerprint:d.fingerprint};
  return null;
 }
 if((action==='read'||action==='ledger'||action==='ledger-v2'||action==='ledger-v3'||action==='ledger-v4')&&exact(d,[...base,'learnerPersonId']))return {...student,action};
 if((action==='receipt'||action==='receipt-v2'||action==='receipt-v3'||action==='receipt-v4')&&exact(d,[...base,'learnerPersonId','operationId'])&&code(d.operationId))return {...student,action,operationId:d.operationId};
 if((action==='reverse'||action==='reverse-v2'||action==='reverse-v3'||action==='reverse-v4')&&exact(d,[...base,'learnerPersonId','operationId','originalOperationId','reason','reviewConfirmed'])&&code(d.operationId)&&code(d.originalOperationId)&&d.operationId!==d.originalOperationId&&text(d.reason)&&d.reviewConfirmed===true)return {...student,action,operationId:d.operationId,originalOperationId:d.originalOperationId,reason:d.reason.trim(),reviewConfirmed:true};
 if((action==='allocate-payment'||action==='allocate-payment-v3'||action==='allocate-payment-v4')&&exact(d,[...base,'learnerPersonId','operationId','kind','allocations','receivedDate','method','reference','reviewConfirmed'])&&code(d.operationId)&&d.kind==='payment'&&d.reviewConfirmed===true&&date(d.receivedDate)&&(d.method==='cash'||d.method==='upi'||d.method==='bank-transfer')&&(d.method==='cash'?d.reference===null:typeof d.reference==='string'&&/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(d.reference))&&Array.isArray(d.allocations)&&d.allocations.length>=2&&d.allocations.length<=24){
  const allocations:FeeAllocation[]=[],seen=new Set<string>();let total=0;
  for(const a of d.allocations){
   if(!rec(a)||!exact(a,['itemId','amountPaise'])||!code(a.itemId)||seen.has(a.itemId)||typeof a.amountPaise!=='number'||!Number.isSafeInteger(a.amountPaise)||a.amountPaise<1||a.amountPaise>100000000)return null;
   seen.add(a.itemId);total+=a.amountPaise;if(total>100000000)return null;
   allocations.push({itemId:a.itemId,amountPaise:a.amountPaise});
  }
  return {...student,action,operationId:d.operationId,kind:'payment',allocations,receivedDate:d.receivedDate,method:d.method,reference:d.reference as string|null,reviewConfirmed:true};
 }
 if((action==='post'||action==='post-v2'||action==='post-v3'||action==='post-v4')&&code(d.operationId)&&code(d.itemId)&&typeof d.amountPaise==='number'&&Number.isSafeInteger(d.amountPaise)&&d.amountPaise>=1&&d.amountPaise<=100000000&&d.reviewConfirmed===true){
  const common={...student,action:action as 'post'|'post-v2'|'post-v3'|'post-v4',operationId:d.operationId,itemId:d.itemId,amountPaise:d.amountPaise,reviewConfirmed:true as const};
  const keys=[...base,'learnerPersonId','operationId','itemId','amountPaise','reviewConfirmed','kind'];
  if(d.kind==='concession'&&exact(d,[...keys,'reason'])&&text(d.reason))return {...common,kind:'concession',reason:d.reason.trim()};
  if(d.kind==='payment'&&exact(d,[...keys,'receivedDate','method','reference'])&&date(d.receivedDate)&&(d.method==='cash'||d.method==='upi'||d.method==='bank-transfer')&&(d.method==='cash'?d.reference===null:typeof d.reference==='string'&&/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(d.reference))){
   return {...common,kind:'payment',receivedDate:d.receivedDate,method:d.method,reference:d.reference as string|null};
  }
 }
 if(action==='assign'&&exact(d,[...base,'learnerPersonId','planId','reviewConfirmed'])&&code(d.planId)&&d.reviewConfirmed===true)return {...student,action,planId:d.planId,reviewConfirmed:true};
 return null;
}
