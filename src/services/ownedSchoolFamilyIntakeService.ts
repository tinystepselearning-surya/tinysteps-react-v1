import callFunction from '../lib/callFunctions';
export type ParentRole='father'|'mother';
export interface FamilyContact {name:string|null;email:string|null;phones:string[]}
export interface FamilyProfile {
  studentName:string;ageYears:number|null;dateOfBirth:string|null;
  father:FamilyContact;mother:FamilyContact;unassignedPhones:string[];
  primaryContactRole:ParentRole|null;primaryPhone:string|null;
}
export interface FamilyIntake {
  intakeId:string;organisationId:string;classLabel:string;revision:number;profile:FamilyProfile;
  sourceNotes?:string;linkedParents?:{father:{personId:string;uid:string}|null;mother:{personId:string;uid:string}|null};
}
export async function listFamilyIntakes(organisationId:string|null,afterId:string|null){
  return callFunction<{records:FamilyIntake[];nextCursor:string|null}>('ownedSchoolFamilyIntake',organisationId?{action:'list',organisationId,afterId}:{action:'myList',afterId});
}
export async function saveFamilyIntake(record:FamilyIntake,profile:FamilyProfile,parent:boolean){
  return callFunction('ownedSchoolFamilyIntake',{action:parent?'mySave':'save',organisationId:record.organisationId,intakeId:record.intakeId,revision:record.revision,profile});
}
export async function setFamilyIntakeAccess(record:FamilyIntake,role:ParentRole,targetUid:string|null){
  return callFunction('ownedSchoolFamilyIntake',{action:'grant',organisationId:record.organisationId,intakeId:record.intakeId,revision:record.revision,role,targetUid});
}
