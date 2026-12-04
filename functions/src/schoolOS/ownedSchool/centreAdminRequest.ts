/** Explicit, centrally reviewed create-only centre provisioning and scoped head management. */
export type CentreAdminRequest =
  | {action:'create'; centreCode:string; name:string; inventoryReviewed:true}
  | {action:'setHead'; organisationId:string; targetUid:string; active:boolean};

export function parseCentreAdminRequest(value:unknown):CentreAdminRequest|null {
  if(!value || typeof value!=='object' || Array.isArray(value))return null;
  const d=value as Record<string,unknown>;
  const exact=(keys:string[])=>Object.keys(d).length===keys.length && keys.every(k=>Object.prototype.hasOwnProperty.call(d,k));
  if(d.action==='create' && exact(['action','centreCode','name','inventoryReviewed']) &&
     typeof d.centreCode==='string' && /^[A-Z0-9][A-Z0-9-]{1,31}$/.test(d.centreCode) &&
     typeof d.name==='string' && d.name.trim().length>0 && d.name.trim().length<=160 &&
     !/[\u0000-\u001f\u007f]/.test(d.name) && d.inventoryReviewed===true) {
    return {action:'create',centreCode:d.centreCode,name:d.name.trim(),inventoryReviewed:true};
  }
  if(d.action==='setHead' && exact(['action','organisationId','targetUid','active']) &&
     typeof d.organisationId==='string' && /^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(d.organisationId) &&
     typeof d.targetUid==='string' && d.targetUid.length>0 && d.targetUid.length<=128 &&
     d.targetUid===d.targetUid.trim() && d.targetUid!=='.' && d.targetUid!=='..' &&
     !/[\/\u0000-\u001f\u007f]/.test(d.targetUid) && typeof d.active==='boolean') {
    return {action:'setHead',organisationId:d.organisationId,targetUid:d.targetUid,active:d.active};
  }
  return null;
}
