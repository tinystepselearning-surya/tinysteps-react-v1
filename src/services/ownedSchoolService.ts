import callFunction from '../lib/callFunctions';

export type OwnedSchoolMode = 'admin' | 'head';
export interface OwnedSchoolCentreSummary {
  organisationId: string;
  name: string;
  centreCode: string;
  status: 'active' | 'paused' | 'archived';
  operatingModel: 'owned';
}
export async function listOwnedSchoolCentres(mode: OwnedSchoolMode): Promise<OwnedSchoolCentreSummary[]> {
  const response = await callFunction<{centres: OwnedSchoolCentreSummary[]}, {mode: OwnedSchoolMode}>('ownedSchoolListCentres', {mode});
  if (!Array.isArray(response.centres)) throw new Error('Invalid school directory response');
  return response.centres;
}

export interface SchoolYearSummary {
  organisationId: string; yearId: string; label: string; startDate: string; endDate: string; status: 'open' | 'closed';
}
export interface SchoolSectionSummary {
  organisationId: string; yearId: string; sectionId: string; className: string; sectionName: string; status: 'active';
}
export interface SchoolStudentSummary {
  organisationId: string; yearId: string; sectionId: string; learnerPersonId: string; admissionDate: string;
  status: 'registered' | 'withdrawn'; displayName: string; className: string; sectionName: string;
  admissionNumber?: string; revision?: number;
}
export interface SchoolRoster {
  year: SchoolYearSummary; sections: SchoolSectionSummary[]; students: SchoolStudentSummary[];
  nextCursor:string|null;scannedCount:number;
}
export async function listOwnedSchoolYears(organisationId: string): Promise<SchoolYearSummary[]> {
  const response = await callFunction<{years: SchoolYearSummary[]}>('ownedSchoolReadSis', {action: 'years', organisationId});
  if (!Array.isArray(response?.years) || response.years.some(item => item.organisationId !== organisationId)) throw new Error('Invalid academic year response');
  return response.years;
}
export type SchoolRosterFilters={afterId:string|null;sectionId:string|null;status:'all'|'registered'|'withdrawn';search:string};
export async function readOwnedSchoolRoster(organisationId: string, yearId: string,filters:SchoolRosterFilters={afterId:null,sectionId:null,status:'all',search:''}): Promise<SchoolRoster> {
  const response = await callFunction<SchoolRoster>('ownedSchoolReadSis', {action: 'roster', organisationId, yearId,...filters});
  const inScope = (item: {organisationId: string; yearId: string}) => item.organisationId === organisationId && item.yearId === yearId;
  if (!response?.year || !inScope(response.year) || !Array.isArray(response.sections) || !Array.isArray(response.students) || !response.sections.every(inScope) || !response.students.every(inScope) || response.students.length>25 || (response.nextCursor!==null&&typeof response.nextCursor!=='string') || !Number.isSafeInteger(response.scannedCount) || response.scannedCount<response.students.length || response.scannedCount>100) throw new Error('Invalid school roster response');
  return response;
}

export async function createOwnedSchoolYear(input: {organisationId: string; yearId: string; label: string; startDate: string; endDate: string}): Promise<SchoolYearSummary> {
  const response = await callFunction<{year: SchoolYearSummary}>('ownedSchoolSetupSis', {...input, action: 'createYear'});
  if (!response?.year || response.year.organisationId !== input.organisationId || response.year.yearId !== input.yearId) throw new Error('Invalid setup response');
  return response.year;
}
export async function createOwnedSchoolSection(input: {organisationId: string; yearId: string; sectionId: string; className: string; sectionName: string}): Promise<SchoolSectionSummary> {
  const response = await callFunction<{section: SchoolSectionSummary}>('ownedSchoolSetupSis', {...input, action: 'createSection'});
  if (!response?.section || response.section.organisationId !== input.organisationId || response.section.yearId !== input.yearId || response.section.sectionId !== input.sectionId) throw new Error('Invalid setup response');
  return response.section;
}

export type OwnedSchoolAdmissionApproval = {
  organisationId: string; yearId: string; sectionId: string; learnerPersonId: string;
  guardianPersonId: string; relationshipType: 'parent' | 'guardian'; admissionDate: string;
  approvalId: string;
};
export type OwnedSchoolRegistrationChange = {
  organisationId: string; yearId: string; learnerPersonId: string; expectedRevision: number;
  effectiveDate: string; reason: string;
} & ({action: 'transfer'; targetSectionId: string} | {action: 'withdraw'});
export async function approveOwnedSchoolAdmission(input: OwnedSchoolAdmissionApproval): Promise<string> {
  const result = await callFunction<{approvalId: string}>('ownedSchoolManageAdmission', {...input, action: 'approve'});
  if (result?.approvalId !== input.approvalId) throw new Error('Invalid approval response');
  return result.approvalId;
}
export async function completeOwnedSchoolAdmission(organisationId: string, approvalId: string): Promise<{yearId: string; admissionNumber: string}> {
  const result = await callFunction<{yearId: string; admissionNumber: string}>('ownedSchoolManageAdmission', {action: 'complete', organisationId, approvalId});
  if (!result || typeof result.yearId !== 'string' || typeof result.admissionNumber !== 'string') throw new Error('Invalid admission response');
  return result;
}
export async function revokeOwnedSchoolAdmission(organisationId: string, approvalId: string): Promise<void> {
  const result = await callFunction<{changed: boolean}>('ownedSchoolManageAdmission', {action: 'revoke', organisationId, approvalId});
  if (typeof result?.changed !== 'boolean') throw new Error('Invalid revocation response');
}
export async function changeOwnedSchoolRegistration(input: OwnedSchoolRegistrationChange): Promise<void> {
  const result = await callFunction<{revision: number; status: string; sectionId: string}>('ownedSchoolManageAdmission', input);
  if (result?.revision !== input.expectedRevision + 1 || result.status !== (input.action === 'withdraw' ? 'withdrawn' : 'registered') || (input.action === 'transfer' && result.sectionId !== input.targetSectionId)) throw new Error('Invalid registration response');
}

export interface OwnedSchoolFamily {
  parent: {accountUid: string; personId: string; displayName: string};
  learners: Array<{personId: string; displayName: string; relationshipType: 'parent' | 'guardian'; eligible: boolean}>;
}
export async function reviewOwnedSchoolFamily(organisationId: string,email: string): Promise<OwnedSchoolFamily | null> {
  const result = await callFunction<{family: OwnedSchoolFamily | null}>('ownedSchoolReviewFamily',{organisationId,email});
  if (!result || (result.family !== null && (!result.family?.parent || !Array.isArray(result.family.learners)))) throw new Error('Invalid family review response');
  return result.family;
}

export async function createOwnedSchoolCentre(input: {centreCode:string;name:string;inventoryReviewed:true}):Promise<OwnedSchoolCentreSummary>{
  const result=await callFunction<{centre:OwnedSchoolCentreSummary}>('ownedSchoolManageCentre',{action:'create',...input});
  if(!result?.centre || result.centre.centreCode!==input.centreCode || result.centre.operatingModel!=='owned')throw new Error('Invalid centre response');
  return result.centre;
}
export async function setOwnedSchoolHead(input:{organisationId:string;targetUid:string;active:boolean}):Promise<{changed:boolean;projectionSynced:boolean}>{
  const result=await callFunction<{changed:boolean;projectionSynced:boolean}>('ownedSchoolManageCentre',{action:'setHead',...input});
  if(typeof result?.changed!=='boolean' || typeof result.projectionSynced!=='boolean')throw new Error('Invalid head assignment response');
  return result;
}

export interface OwnedSchoolIntakeRow {
  intakeId:string;organisationId:string;yearId:string;sectionId:string;admissionDate:string;
  status:'submitted'|'cancelled'|'approved'|'consumed'|'revoked';
  learnerName?:string;guardianName?:string;guardianEmail?:string;approvalId?:string;sourceReference?:string;
}
export async function listOwnedSchoolIntakes(organisationId:string,yearId:string,afterId:string|null):Promise<{rows:OwnedSchoolIntakeRow[];nextCursor:string|null}>{
 const response=await callFunction<{rows:OwnedSchoolIntakeRow[];nextCursor:string|null}>('ownedSchoolManageIntake',{action:'list',organisationId,yearId,afterId});
 if(!response||!Array.isArray(response.rows)||response.rows.length>25||response.rows.some(row=>row.organisationId!==organisationId||row.yearId!==yearId)||(response.nextCursor!==null&&typeof response.nextCursor!=='string'))throw new Error('Invalid intake response');
 return response;
}
export async function submitOwnedSchoolIntake(input:{organisationId:string;yearId:string;intakeId:string;sectionId:string;admissionDate:string;learnerName:string;guardianName:string;guardianEmail:string;contactPermissionConfirmed:true}):Promise<string>{
 const result=await callFunction<{intakeId:string;changed:boolean}>('ownedSchoolManageIntake',{action:'submit',...input});
 if(result?.intakeId!==input.intakeId||typeof result.changed!=='boolean')throw new Error('Invalid intake response');
 return result.intakeId;
}
export async function cancelOwnedSchoolIntake(input:{organisationId:string;yearId:string;intakeId:string}):Promise<void>{
 const result=await callFunction<{changed:boolean}>('ownedSchoolManageIntake',{action:'cancel',...input});
 if(typeof result?.changed!=='boolean')throw new Error('Invalid intake response');
}
export async function approveOwnedSchoolIntake(input:{organisationId:string;yearId:string;intakeId:string;learnerPersonId:string;guardianPersonId:string;relationshipType:'parent'|'guardian';reviewConfirmed:true}):Promise<string>{
 const result=await callFunction<{approvalId:string}>('ownedSchoolManageIntake',{action:'approve',...input});
 if(result?.approvalId!==input.intakeId)throw new Error('Invalid intake approval response');
 return result.approvalId;
}

/** Reuse the existing central canonical writer, with no password or school-specific role. */
export async function createReviewedSchoolParent(input:{email:string;displayName:string;phoneCountryCode?:string;phoneLocal?:string}):Promise<{email:string;resetLink:string|null}>{
 const email=input.email.trim().toLowerCase();
 const result=await callFunction<{success:boolean;code?:string;uid?:string;email?:string;role?:string;resetLink?:string|null}>('adminCreateUser',{
  email,displayName:input.displayName.trim(),role:'parent',status:'active',
  ...(input.phoneCountryCode&&input.phoneLocal?{phoneCountryCode:input.phoneCountryCode,phoneLocal:input.phoneLocal}:{})
 });
 if(result?.success===false){
  const code=result.code==='already-exists'?'already-exists':result.code==='permission-denied'?'permission-denied':'unconfirmed';
  throw Object.assign(new Error('Parent creation not confirmed'),{code});
 }
 if(result?.success!==true||typeof result.uid!=='string'||result.email!==email||result.role!=='parent')throw new Error('Parent creation not confirmed');
 return {email,resetLink:typeof result.resetLink==='string'&&result.resetLink.startsWith('https://')?result.resetLink:null};
}

export type OwnedSchoolProfileScope={organisationId:string;yearId:string;learnerPersonId:string};
export type OwnedSchoolEmergencyContact={name:string;phone:string;relationship:string};
export type OwnedSchoolGuardianChoice={guardianPersonId:string;relationshipType:'parent'|'guardian'};
export type OwnedSchoolGuardianDisplay=OwnedSchoolGuardianChoice&{displayName:string};
export type OwnedSchoolHealthDetails={bloodGroup:'A+'|'A-'|'B+'|'B-'|'AB+'|'AB-'|'O+'|'O-'|null;allergyStatus:'unknown'|'none-reported'|'reported';allergyDetails:string|null};
export interface OwnedSchoolStudentProfile {
 student:SchoolStudentSummary;
 details:{revision:number;preferredLanguage:string|null;emergencyContact:OwnedSchoolEmergencyContact|null;health?:OwnedSchoolHealthDetails}|null;
 contactGuardian:OwnedSchoolGuardianDisplay|null;
 guardianNeedsReview:boolean;
 eligibleGuardians:OwnedSchoolGuardianDisplay[];
 canNominate:boolean;
}
export async function readOwnedSchoolProfile(scope:OwnedSchoolProfileScope):Promise<OwnedSchoolStudentProfile>{
 const response=await callFunction<OwnedSchoolStudentProfile>('ownedSchoolManageProfile',{...scope,action:'read'});
 if(!response?.student||response.student.organisationId!==scope.organisationId||response.student.yearId!==scope.yearId||response.student.learnerPersonId!==scope.learnerPersonId||!Array.isArray(response.eligibleGuardians)||typeof response.canNominate!=='boolean'||typeof response.guardianNeedsReview!=='boolean')throw new Error('Invalid profile response');
 return response;
}
export async function updateOwnedSchoolProfile(scope:OwnedSchoolProfileScope,input:{expectedRevision:number;preferredLanguage:string|null;emergencyContact:OwnedSchoolEmergencyContact|null;contactPermissionConfirmed:true}):Promise<void>{
 const result=await callFunction<{revision:number}>('ownedSchoolManageProfile',{...scope,...input,action:'update'});
 if(result?.revision!==input.expectedRevision+1)throw new Error('Invalid profile revision');
}
export async function updateOwnedSchoolHealth(scope:OwnedSchoolProfileScope,input:{expectedRevision:number;health:OwnedSchoolHealthDetails;healthPermissionConfirmed:true}):Promise<void>{
 const result=await callFunction<{revision:number}>('ownedSchoolManageProfile',{...scope,...input,action:'update-health'});
 if(result?.revision!==input.expectedRevision+1)throw new Error('Invalid profile revision');
}
export async function nominateOwnedSchoolGuardian(scope:OwnedSchoolProfileScope,input:{expectedRevision:number;contactGuardian:OwnedSchoolGuardianChoice|null;reviewConfirmed:true}):Promise<void>{
 const result=await callFunction<{revision:number}>('ownedSchoolManageProfile',{...scope,...input,action:'nominate'});
 if(result?.revision!==input.expectedRevision+1)throw new Error('Invalid profile revision');
}

export async function editOwnedSchoolYear(input:{organisationId:string;yearId:string;label:string;startDate:string;endDate:string;expectedLabel:string;expectedStartDate:string;expectedEndDate:string}):Promise<SchoolYearSummary>{
 const response=await callFunction<{year:SchoolYearSummary}>('ownedSchoolSetupSis',{...input,action:'editYear'});
 if(!response?.year||response.year.organisationId!==input.organisationId||response.year.yearId!==input.yearId)throw new Error('Invalid academic correction response');
 return response.year;
}
export async function editOwnedSchoolSection(input:{organisationId:string;yearId:string;sectionId:string;className:string;sectionName:string;expectedClassName:string;expectedSectionName:string}):Promise<SchoolSectionSummary>{
 const response=await callFunction<{section:SchoolSectionSummary}>('ownedSchoolSetupSis',{...input,action:'editSection'});
 if(!response?.section||response.section.organisationId!==input.organisationId||response.section.yearId!==input.yearId||response.section.sectionId!==input.sectionId)throw new Error('Invalid academic correction response');
 return response.section;
}

export type SchoolImportRow={sourceReference:string;learnerName:string;guardianName:string;guardianEmail:string;sectionId:string;admissionDate:string};
export interface SchoolImportResult {preview:boolean;newCount:number;existingCount:number;rows:Array<{sourceReference:string;intakeId:string;outcome:'new'|'existing'}>}
export async function importOwnedSchoolIntakes(input:{organisationId:string;yearId:string;rows:SchoolImportRow[];contactPermissionConfirmed:true;preview:boolean}):Promise<SchoolImportResult>{
 const response=await callFunction<SchoolImportResult>('ownedSchoolManageIntake',{action:'import',...input});
 if(!response||response.preview!==input.preview||!Array.isArray(response.rows)||response.rows.length!==input.rows.length||!Number.isInteger(response.newCount)||!Number.isInteger(response.existingCount)||response.newCount<0||response.existingCount<0||response.newCount+response.existingCount!==input.rows.length||response.rows.some((row,i)=>row.sourceReference!==input.rows[i].sourceReference||!/^M-[A-F0-9]{30}$/.test(row.intakeId)||(row.outcome!=='new'&&row.outcome!=='existing'))||response.newCount!==response.rows.filter(r=>r.outcome==='new').length)throw new Error('Invalid import result');
 return response;
}

export type SchoolClassroomScope={organisationId:string;yearId:string;sectionId:string};
export type SchoolTeacherSummary={personId:string;displayName:string;active:boolean;assigned:boolean};
export interface SchoolTeacherDirectory extends SchoolClassroomScope {yearOpen:boolean;teachers:SchoolTeacherSummary[]}
export async function setOwnedSchoolTeacher(input:{organisationId:string;targetUid:string;active:boolean}):Promise<{changed:boolean;projectionSynced:boolean}>{
 const response=await callFunction<{changed:boolean;projectionSynced:boolean}>('ownedSchoolManageStaff',{...input,action:'setStaff'});
 if(typeof response?.changed!=='boolean'||typeof response.projectionSynced!=='boolean')throw new Error('Invalid staff response');
 return response;
}
export async function listOwnedSchoolTeachers(scope:SchoolClassroomScope):Promise<SchoolTeacherDirectory>{
 const response=await callFunction<SchoolTeacherDirectory>('ownedSchoolManageStaff',{...scope,action:'list'});
 if(!response||response.organisationId!==scope.organisationId||response.yearId!==scope.yearId||response.sectionId!==scope.sectionId||typeof response.yearOpen!=='boolean'||!Array.isArray(response.teachers)||response.teachers.length>100||response.teachers.some(t=>typeof t.personId!=='string'||typeof t.displayName!=='string'||typeof t.active!=='boolean'||typeof t.assigned!=='boolean'||(t.assigned&&!t.active)))throw new Error('Invalid teacher directory response');
 return response;
}
export async function assignOwnedSchoolClassroomTeacher(scope:SchoolClassroomScope,input:{teacherPersonId:string;active:boolean}):Promise<void>{
 const response=await callFunction<{changed:boolean}>('ownedSchoolManageStaff',{...scope,...input,action:'assign'});
 if(typeof response?.changed!=='boolean')throw new Error('Invalid classroom assignment response');
}

export type TeacherRosterStudent={learnerPersonId:string;displayName:string;admissionNumber?:string};
export interface TeacherClassroomRoster extends SchoolClassroomScope {year:SchoolYearSummary;section:SchoolSectionSummary;students:TeacherRosterStudent[];nextCursor:string|null}
export async function listMyTeacherCentres():Promise<OwnedSchoolCentreSummary[]>{
 const result=await callFunction<{centres:OwnedSchoolCentreSummary[]}>('ownedSchoolTeacherWorkspace',{action:'centres'});
 if(!Array.isArray(result?.centres)||result.centres.some(c=>c.status!=='active'||c.operatingModel!=='owned'))throw new Error('Invalid teacher centres');
 return result.centres;
}
export async function listMyTeacherYears(organisationId:string):Promise<SchoolYearSummary[]>{
 const result=await callFunction<{years:SchoolYearSummary[]}>('ownedSchoolTeacherWorkspace',{action:'years',organisationId});
 if(!Array.isArray(result?.years)||result.years.some(y=>y.organisationId!==organisationId||y.status!=='open'))throw new Error('Invalid teacher years');
 return result.years;
}
export async function listMyTeacherClassrooms(organisationId:string,yearId:string):Promise<SchoolSectionSummary[]>{
 const result=await callFunction<{sections:SchoolSectionSummary[]}>('ownedSchoolTeacherWorkspace',{action:'classrooms',organisationId,yearId});
 if(!Array.isArray(result?.sections)||result.sections.some(s=>s.organisationId!==organisationId||s.yearId!==yearId||s.status!=='active'))throw new Error('Invalid teacher classrooms');
 return result.sections;
}
export async function readMyTeacherRoster(scope:SchoolClassroomScope,afterId:string|null):Promise<TeacherClassroomRoster>{
 const result=await callFunction<TeacherClassroomRoster>('ownedSchoolTeacherWorkspace',{action:'roster',...scope,afterId});
 if(!result||result.organisationId!==scope.organisationId||result.yearId!==scope.yearId||result.sectionId!==scope.sectionId||result.year?.organisationId!==scope.organisationId||result.year?.yearId!==scope.yearId||result.year?.status!=='open'||result.section?.organisationId!==scope.organisationId||result.section?.yearId!==scope.yearId||result.section?.sectionId!==scope.sectionId||!Array.isArray(result.students)||result.students.length>25||result.students.some(s=>typeof s.learnerPersonId!=='string'||typeof s.displayName!=='string')||(result.nextCursor!==null&&typeof result.nextCursor!=='string'))throw new Error('Invalid teacher roster');
 return result;
}

export type SchoolAttendanceStatus='present'|'absent';
export type SchoolAttendanceScope=SchoolClassroomScope&{mode:'teacher'|'management'};
export type SchoolAttendanceStudent=TeacherRosterStudent&{status:SchoolAttendanceStatus|null;revision:number;locked:boolean};
export interface SchoolDailyAttendance extends SchoolClassroomScope {day:string;year:SchoolYearSummary;section:SchoolSectionSummary;students:SchoolAttendanceStudent[];nextCursor:string|null}
export async function readOwnedSchoolAttendance(scope:SchoolAttendanceScope,afterId:string|null):Promise<SchoolDailyAttendance>{
 const result=await callFunction<SchoolDailyAttendance>('ownedSchoolDailyAttendance',{action:'read',...scope,afterId});
 if(!result||result.organisationId!==scope.organisationId||result.yearId!==scope.yearId||result.sectionId!==scope.sectionId||typeof result.day!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(result.day)||result.section?.sectionId!==scope.sectionId||!Array.isArray(result.students)||result.students.length>25||result.students.some(s=>typeof s.learnerPersonId!=='string'||typeof s.displayName!=='string'||(s.status!==null&&s.status!=='present'&&s.status!=='absent')||!Number.isSafeInteger(s.revision)||s.revision<0||typeof s.locked!=='boolean')||(result.nextCursor!==null&&typeof result.nextCursor!=='string'))throw new Error('Invalid attendance response');
 return result;
}
export async function saveOwnedSchoolAttendance(scope:SchoolAttendanceScope,input:{day:string;changes:Array<{learnerPersonId:string;status:SchoolAttendanceStatus;expectedRevision:number}>;correctionReason:string|null}):Promise<{day:string;changed:number}>{
 const result=await callFunction<{day:string;changed:number}>('ownedSchoolDailyAttendance',{action:'save',...scope,...input});
 if(result?.day!==input.day||!Number.isSafeInteger(result.changed)||result.changed<0||result.changed>input.changes.length)throw new Error('Invalid attendance save response');
 return result;
}

export type SchoolAttendanceReportScope={organisationId:string;yearId:string};
export interface SchoolAttendanceDayReport extends SchoolAttendanceReportScope {
 day:string;sectionId:string|null;present:number;absent:number;yearOpen:boolean;nextCursor:string|null;
 sections:Array<{sectionId:string;className:string;sectionName:string;present:number;absent:number}>;
 marks:Array<TeacherRosterStudent&{sectionId:string;className:string;sectionName:string;status:SchoolAttendanceStatus;revision:number}>;
}
export interface SchoolAttendanceMonthReport extends SchoolAttendanceReportScope {
 month:string;student:TeacherRosterStudent&{admissionDate:string};present:number;absent:number;recordedDays:number;
 days:Array<{day:string;status:SchoolAttendanceStatus|null;sectionId:string|null}>;
}
export interface SchoolAttendanceHistory extends SchoolAttendanceReportScope {
 learnerPersonId:string;day:string;sectionId:string;status:SchoolAttendanceStatus;revision:number;yearOpen:boolean;
 events:Array<{revision:number;status:SchoolAttendanceStatus;previousStatus:SchoolAttendanceStatus|null;reason:string|null;actorMode:'teacher'|'management';actorPersonId:string}>;
}
export async function readSchoolAttendanceDay(scope:SchoolAttendanceReportScope,day:string,sectionId:string|null,afterId:string|null):Promise<SchoolAttendanceDayReport>{
 const r=await callFunction<SchoolAttendanceDayReport>('ownedSchoolDailyAttendance',{action:'day',...scope,day,sectionId,afterId});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.day!==day||r.sectionId!==sectionId||!Array.isArray(r.sections)||!Array.isArray(r.marks)||r.marks.length>25||(r.nextCursor!==null&&typeof r.nextCursor!=='string'))throw new Error('Invalid attendance report');
 return r;
}
export async function readSchoolAttendanceMonth(scope:OwnedSchoolProfileScope,month:string):Promise<SchoolAttendanceMonthReport>{
 const r=await callFunction<SchoolAttendanceMonthReport>('ownedSchoolDailyAttendance',{action:'month',...scope,month});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.month!==month||r.student?.learnerPersonId!==scope.learnerPersonId||!Array.isArray(r.days)||r.days.length>31||r.recordedDays!==r.present+r.absent)throw new Error('Invalid monthly attendance');
 return r;
}
export async function readSchoolAttendanceHistory(scope:OwnedSchoolProfileScope,day:string):Promise<SchoolAttendanceHistory>{
 const r=await callFunction<SchoolAttendanceHistory>('ownedSchoolDailyAttendance',{action:'history',...scope,day});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.learnerPersonId!==scope.learnerPersonId||r.day!==day||!Array.isArray(r.events)||r.events.length!==r.revision)throw new Error('Invalid attendance history');
 return r;
}
export async function correctSchoolAttendance(scope:OwnedSchoolProfileScope,input:{day:string;status:SchoolAttendanceStatus;expectedRevision:number;reason:string}){
 const r=await callFunction<{day:string;revision:number;changed:boolean}>('ownedSchoolDailyAttendance',{action:'correct',...scope,...input});
 if(!r||r.day!==input.day||typeof r.changed!=='boolean'||r.revision!==input.expectedRevision+(r.changed?1:0))throw new Error('Invalid correction response');
 return r;
}

export type SchoolFeeItem={itemId:string;label:string;kind:'admission'|'tuition'|'other';dueDate:string;amountPaise:number};
export interface SchoolFeePlanInput extends SchoolAttendanceReportScope {planId:string;sectionId:string;label:string;items:SchoolFeeItem[]}
export interface SchoolFeePlan extends SchoolFeePlanInput {currency:'INR';totalPaise:number}
export interface SchoolFeeAssessment extends SchoolFeePlan {learnerPersonId:string;admissionNumber:string;assessedDate:string}
export interface SchoolFeeAssessmentResult extends OwnedSchoolProfileScope {yearOpen:boolean;student:SchoolStudentSummary;assessment:SchoolFeeAssessment|null}
function validSchoolFeePlan(p:SchoolFeePlan,scope:SchoolAttendanceReportScope){
 return !!p&&p.organisationId===scope.organisationId&&p.yearId===scope.yearId&&p.currency==='INR'&&Array.isArray(p.items)&&p.items.length>=1&&p.items.length<=24&&p.items.every(i=>Number.isSafeInteger(i.amountPaise)&&i.amountPaise>0)&&Number.isSafeInteger(p.totalPaise)&&p.totalPaise===p.items.reduce((sum,i)=>sum+i.amountPaise,0);
}
export async function listOwnedSchoolFeePlans(scope:SchoolAttendanceReportScope){
 const r=await callFunction<SchoolAttendanceReportScope&{yearOpen:boolean;plans:SchoolFeePlan[]}>('ownedSchoolManageFees',{action:'list',...scope});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||!Array.isArray(r.plans)||r.plans.length>100||!r.plans.every(p=>validSchoolFeePlan(p,scope))||typeof r.yearOpen!=='boolean')throw new Error('Invalid fee plans');
 return r;
}
export async function createOwnedSchoolFeePlan(input:SchoolFeePlanInput){
 const r=await callFunction<{plan:SchoolFeePlan}>('ownedSchoolManageFees',{action:'create',...input});
 if(!r||!validSchoolFeePlan(r.plan,input)||r.plan.planId!==input.planId||r.plan.sectionId!==input.sectionId)throw new Error('Invalid fee plan');
 return r.plan;
}
export async function readOwnedSchoolFeeAssessment(scope:OwnedSchoolProfileScope):Promise<SchoolFeeAssessmentResult>{
 const r=await callFunction<SchoolFeeAssessmentResult>('ownedSchoolManageFees',{action:'read',...scope});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.learnerPersonId!==scope.learnerPersonId||r.student?.learnerPersonId!==scope.learnerPersonId||typeof r.yearOpen!=='boolean'||(r.assessment!==null&&(!validSchoolFeePlan(r.assessment,scope)||r.assessment.learnerPersonId!==scope.learnerPersonId||r.assessment.admissionNumber!==r.student.admissionNumber)))throw new Error('Invalid fee assessment');
 return r;
}
export async function assignOwnedSchoolFeePlan(scope:OwnedSchoolProfileScope,planId:string){
 const r=await callFunction<{assessment:SchoolFeeAssessment;changed:boolean}>('ownedSchoolManageFees',{action:'assign',...scope,planId,reviewConfirmed:true});
 if(!r||typeof r.changed!=='boolean'||!validSchoolFeePlan(r.assessment,scope)||r.assessment.planId!==planId||r.assessment.learnerPersonId!==scope.learnerPersonId)throw new Error('Invalid assessment result');
 return r;
}

export type SchoolFeePaymentMethod='cash'|'upi'|'bank-transfer';
export type SchoolFeeAllocation={itemId:string;amountPaise:number};
export type SchoolFeeAllocatedCommand={operationId:string;kind:'payment';allocations:SchoolFeeAllocation[];receivedDate:string;method:SchoolFeePaymentMethod;reference:string|null};
export type SchoolFeeLedgerEntry={allocations?:SchoolFeeAllocation[];operationId:string;itemId:string;amountPaise:number;entryDate:string;revision:number}&({kind:'payment';method:SchoolFeePaymentMethod;reference:string|null;receiptNumber:string}|{kind:'concession';reason:string}|{kind:'reversal';originalOperationId:string;receiptNumber:string;reason:string}|{kind:'refund';originalOperationId:string;receiptNumber:string;method:SchoolFeePaymentMethod;reference:string|null;reason:string});
export type SchoolFeeLedgerCommand={operationId:string;itemId:string;amountPaise:number}&({kind:'payment';receivedDate:string;method:SchoolFeePaymentMethod;reference:string|null}|{kind:'concession';reason:string});
export interface SchoolFeeLedger extends OwnedSchoolProfileScope {
 yearOpen:boolean;admissionNumber:string;currency:'INR';asOf:string;totalPaise:number;paidPaise:number;concessionPaise:number;balancePaise:number;overduePaise:number;revision:number;
 refundedPaise:number;grossValidCollectionsPaise:number;
 historicalPaidPaise:number;historicalConcessionPaise:number;openingCutoffDate:string|null;openingSourceReference:string|null;
 items:Array<SchoolFeeItem&{paidPaise:number;concessionPaise:number;historicalPaidPaise:number;historicalConcessionPaise:number;balancePaise:number}>;
 entries:SchoolFeeLedgerEntry[];
}
export async function readOwnedSchoolFeeLedger(scope:OwnedSchoolProfileScope):Promise<SchoolFeeLedger>{
 const r=await callFunction<SchoolFeeLedger>('ownedSchoolManageFees',{action:'ledger-v4',...scope});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.learnerPersonId!==scope.learnerPersonId||r.currency!=='INR'||!Array.isArray(r.items)||!Array.isArray(r.entries)||r.entries.length>200||r.entries.length!==r.revision||!r.entries.every(validLedgerAllocations)||![r.totalPaise,r.paidPaise,r.concessionPaise,r.historicalPaidPaise,r.historicalConcessionPaise,r.balancePaise,r.overduePaise].every(n=>Number.isSafeInteger(n)&&n>=0)||r.totalPaise!==r.paidPaise+r.concessionPaise+r.historicalPaidPaise+r.historicalConcessionPaise+r.balancePaise||r.overduePaise>r.balancePaise||!validRefundAmounts(r)||r.refundedPaise!==r.entries.reduce((sum,e)=>sum+(e.kind==='refund'?e.amountPaise:0),0))throw new Error('Invalid fee ledger');
 return r;
}
export async function postOwnedSchoolFeeEntry(scope:OwnedSchoolProfileScope,input:SchoolFeeLedgerCommand){
 const r=await callFunction<{entry:SchoolFeeLedgerEntry;changed:boolean}>('ownedSchoolManageFees',{action:'post-v4',...scope,...input,reviewConfirmed:true});
 if(!r||typeof r.changed!=='boolean'||r.entry?.operationId!==input.operationId||r.entry?.kind!==input.kind||r.entry?.itemId!==input.itemId||r.entry?.amountPaise!==input.amountPaise)throw new Error('Invalid financial entry response');
 return r;
}

export async function postOwnedSchoolAllocatedPayment(scope:OwnedSchoolProfileScope,input:SchoolFeeAllocatedCommand){
 const r=await callFunction<{entry:SchoolFeeLedgerEntry;changed:boolean}>('ownedSchoolManageFees',{action:'allocate-payment-v4',...scope,...input,reviewConfirmed:true});
 const expected=[...input.allocations].sort((a,b)=>a.itemId<b.itemId?-1:a.itemId>b.itemId?1:0);
 if(!r||typeof r.changed!=='boolean'||r.entry?.kind!=='payment'||r.entry.operationId!==input.operationId||r.entry.amountPaise!==expected.reduce((sum,a)=>sum+a.amountPaise,0)||!validLedgerAllocations(r.entry)||r.entry.allocations?.length!==expected.length||!expected.every((a,i)=>a.itemId===r.entry.allocations?.[i]?.itemId&&a.amountPaise===r.entry.allocations?.[i]?.amountPaise))throw new Error('Invalid allocated payment response');
 return r;
}
function validLedgerAllocations(e:SchoolFeeLedgerEntry){
 if(!e||!['payment','concession','reversal','refund'].includes(e.kind)||!Number.isSafeInteger(e.amountPaise)||e.amountPaise<=0)return false;
 if(e.allocations===undefined)return true;
 const a=e.allocations;
 return e.kind!=='concession'&&Array.isArray(a)&&a.length>=2&&a.length<=24&&a[0]?.itemId===e.itemId&&a.every((v,i)=>!!v&&typeof v.itemId==='string'&&Number.isSafeInteger(v.amountPaise)&&v.amountPaise>0&&(i===0||a[i-1].itemId<v.itemId))&&a.reduce((sum,v)=>sum+v.amountPaise,0)===e.amountPaise;
}
export type SchoolFeeRefundCommand={operationId:string;originalOperationId:string;allocations:SchoolFeeAllocation[];refundedDate:string;method:SchoolFeePaymentMethod;reference:string|null;reason:string};
export type SchoolFeeRefundEntry=Extract<SchoolFeeLedgerEntry,{kind:'refund'}>;
export async function recordOwnedSchoolRefund(scope:OwnedSchoolProfileScope,input:SchoolFeeRefundCommand){
 const r=await callFunction<{entry:SchoolFeeRefundEntry;changed:boolean}>('ownedSchoolManageFees',{action:'refund-v4',...scope,...input,reviewConfirmed:true});
 const expected=[...input.allocations].sort((a,b)=>a.itemId<b.itemId?-1:a.itemId>b.itemId?1:0);
 const e=r?.entry,actual=e?.allocations??(e?[{itemId:e.itemId,amountPaise:e.amountPaise}]:[]);
 if(!r||typeof r.changed!=='boolean'||e?.kind!=='refund'||e.operationId!==input.operationId||e.originalOperationId!==input.originalOperationId||e.entryDate!==input.refundedDate||e.method!==input.method||e.reference!==input.reference||e.reason!==input.reason.trim()||!validLedgerAllocations(e)||e.amountPaise!==expected.reduce((sum,a)=>sum+a.amountPaise,0)||actual.length!==expected.length||!expected.every((a,i)=>a.itemId===actual[i]?.itemId&&a.amountPaise===actual[i]?.amountPaise))throw new Error('Invalid refund response');
 return r;
}
export type SchoolFeeReversalCommand={operationId:string;originalOperationId:string;reason:string};
export interface SchoolPaymentReceipt extends OwnedSchoolProfileScope {
 centreName:string;yearLabel:string;studentName:string;admissionNumber:string;itemLabel:string;allocationItems?:Array<SchoolFeeAllocation&{label:string}>;currency:'INR';payment:Extract<SchoolFeeLedgerEntry,{kind:'payment'}>;status:'void'|'recorded';reversalDate:string|null;asOf:string;refundedPaise:number;netRetainedPaise:number;refunds:SchoolFeeRefundEntry[];
}
export async function reverseOwnedSchoolPayment(scope:OwnedSchoolProfileScope,input:SchoolFeeReversalCommand){
 const r=await callFunction<{entry:SchoolFeeLedgerEntry;changed:boolean}>('ownedSchoolManageFees',{action:'reverse-v4',...scope,...input,reviewConfirmed:true});
 if(!r||typeof r.changed!=='boolean'||r.entry?.kind!=='reversal'||r.entry.operationId!==input.operationId||r.entry.originalOperationId!==input.originalOperationId||r.entry.reason!==input.reason.trim())throw new Error('Invalid reversal response');
 return r;
}
export async function readOwnedSchoolReceipt(scope:OwnedSchoolProfileScope,operationId:string):Promise<SchoolPaymentReceipt>{
 const r=await callFunction<SchoolPaymentReceipt>('ownedSchoolManageFees',{action:'receipt-v4',...scope,operationId});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.learnerPersonId!==scope.learnerPersonId||r.currency!=='INR'||r.payment?.kind!=='payment'||r.payment.operationId!==operationId||!Number.isSafeInteger(r.payment.amountPaise)||r.payment.amountPaise<=0||(r.status!=='recorded'&&r.status!=='void')||(r.status==='void'?typeof r.reversalDate!=='string':r.reversalDate!==null))throw new Error('Invalid receipt response');
 if(!validLedgerAllocations(r.payment)||(r.payment.allocations?(!Array.isArray(r.allocationItems)||r.allocationItems.length!==r.payment.allocations.length||!r.allocationItems.every((a,i)=>!!a&&typeof a.label==='string'&&a.label.trim().length>0&&a.itemId===r.payment.allocations?.[i]?.itemId&&a.amountPaise===r.payment.allocations?.[i]?.amountPaise)):r.allocationItems!==undefined))throw new Error('Invalid receipt allocations');
 if(!Array.isArray(r.refunds)||r.refunds.length>200||!r.refunds.every(e=>e?.kind==='refund'&&e.originalOperationId===operationId&&e.receiptNumber===r.payment.receiptNumber&&validLedgerAllocations(e))||!Number.isSafeInteger(r.refundedPaise)||r.refundedPaise<0||r.refundedPaise>r.payment.amountPaise||r.refundedPaise!==r.refunds.reduce((sum,e)=>sum+e.amountPaise,0)||r.netRetainedPaise!==(r.status==='void'?0:r.payment.amountPaise-r.refundedPaise)||(r.status==='void'&&r.refundedPaise!==0))throw new Error('Invalid receipt refunds');
 return r;
}

export type SchoolEnquiryStatus='new'|'contacted'|'follow-up'|'campus-visit'|'admission-confirmed'|'not-interested'|'closed';
export type SchoolEnquiryProgramme='pre-k'|'k1'|'k2'|'daycare'|'not-sure';
export type SchoolEnquiryEventKind='note'|'call'|'whatsapp'|'status';
export interface SchoolEnquiryEvent {revision:number;actorPersonId:string;atMs:number;kind:SchoolEnquiryEventKind;note:string;previousStatus:SchoolEnquiryStatus;status:SchoolEnquiryStatus;assignedPersonId:string|null;followUpDate:string|null}
export interface SchoolEnquiryRow {
 enquiryId:string;parentName:string;childName:string;phone:string;programmeInterest:SchoolEnquiryProgramme;intent:'admissions'|'campus-visit';sourcePath:string;attribution:{channel:string;campaign:string|null};status:SchoolEnquiryStatus;assignedPersonId:string|null;followUpDate:string|null;duplicateOf:string|null;revision:number;history:SchoolEnquiryEvent[];createdMs:number;updatedMs:number;
}
export type SchoolEnquiryFilters={afterId:string|null;status:SchoolEnquiryStatus|'all';programme:SchoolEnquiryProgramme|'all';search:string};
export interface SchoolEnquiryPage{organisationId:string;actorPersonId:string;managers:Array<{personId:string;displayName:string}>;newCount:number;newCountComplete:boolean;enquiries:SchoolEnquiryRow[];nextCursor:string|null}
export async function listOwnedSchoolEnquiries(organisationId:string,filters:SchoolEnquiryFilters){
 const r=await callFunction<SchoolEnquiryPage>('ownedSchoolManageEnquiries',{action:'list',organisationId,...filters});
 if(!r||r.organisationId!==organisationId||typeof r.actorPersonId!=='string'||!Array.isArray(r.managers)||r.managers.some(m=>typeof m.personId!=='string'||typeof m.displayName!=='string')||!Number.isSafeInteger(r.newCount)||r.newCount<0||typeof r.newCountComplete!=='boolean'||!Array.isArray(r.enquiries)||r.enquiries.length>25||r.enquiries.some(e=>typeof e.enquiryId!=='string'||typeof e.parentName!=='string'||typeof e.childName!=='string'||!/^\+[1-9]\d{7,14}$/.test(e.phone)||!Number.isSafeInteger(e.revision)||!Array.isArray(e.history)||e.history.length!==e.revision)||(r.nextCursor!==null&&typeof r.nextCursor!=='string'))throw new Error('Invalid school enquiry response');
 return r;
}
export async function updateOwnedSchoolEnquiry(organisationId:string,input:{enquiryId:string;expectedRevision:number;status:SchoolEnquiryStatus;assignedPersonId:string|null;followUpDate:string|null;eventKind:SchoolEnquiryEventKind;note:string}){
 const r=await callFunction<{enquiryId:string;revision:number}>('ownedSchoolManageEnquiries',{action:'update',organisationId,...input});
 if(!r||r.enquiryId!==input.enquiryId||r.revision!==input.expectedRevision+1)throw new Error('Invalid enquiry update');
 return r;
}
export async function eraseOwnedSchoolEnquiry(organisationId:string,enquiryId:string,expectedRevision:number){
 const r=await callFunction<{enquiryId:string;erased:boolean}>('ownedSchoolManageEnquiries',{action:'erase',organisationId,enquiryId,expectedRevision,confirmErasure:true});
 if(!r||r.enquiryId!==enquiryId||typeof r.erased!=='boolean')throw new Error('Invalid enquiry erasure');
 return r;
}

export type SchoolFeeReportAmounts=Pick<SchoolFeeLedger,'totalPaise'|'paidPaise'|'concessionPaise'|'historicalPaidPaise'|'historicalConcessionPaise'|'balancePaise'|'overduePaise'|'refundedPaise'|'grossValidCollectionsPaise'>;
export type SchoolFeeReportRow=Pick<SchoolStudentSummary,'learnerPersonId'|'displayName'|'sectionId'|'className'|'sectionName'|'status'>&{admissionNumber:string|null;fees:SchoolFeeReportAmounts|null};
export interface SchoolFeeReport extends SchoolAttendanceReportScope {
 yearOpen:boolean;currency:'INR';asOf:string;students:SchoolFeeReportRow[];nextCursor:string|null;
}
function validRefundAmounts(r:{paidPaise:number;refundedPaise:number;grossValidCollectionsPaise:number}){
 return [r.paidPaise,r.refundedPaise,r.grossValidCollectionsPaise].every(n=>Number.isSafeInteger(n)&&n>=0)&&r.grossValidCollectionsPaise===r.paidPaise+r.refundedPaise;
}
function validFeeReportAmounts(fees:SchoolFeeReportAmounts){
 return !!fees&&[fees.totalPaise,fees.paidPaise,fees.concessionPaise,fees.historicalPaidPaise,fees.historicalConcessionPaise,fees.balancePaise,fees.overduePaise].every(n=>Number.isSafeInteger(n)&&n>=0)&&fees.totalPaise===fees.paidPaise+fees.concessionPaise+fees.historicalPaidPaise+fees.historicalConcessionPaise+fees.balancePaise&&fees.overduePaise<=fees.balancePaise&&validRefundAmounts(fees);
}
export async function readOwnedSchoolFeeReport(scope:SchoolAttendanceReportScope,afterId:string|null):Promise<SchoolFeeReport>{
 const r=await callFunction<SchoolFeeReport>('ownedSchoolManageFees',{action:'report-v4',...scope,afterId});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.currency!=='INR'||typeof r.yearOpen!=='boolean'||typeof r.asOf!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(r.asOf)||!Array.isArray(r.students)||r.students.length>10)throw new Error('Invalid school fee report');
 if(!r.students.every(s=>!!s&&typeof s.learnerPersonId==='string'&&s.learnerPersonId.length>0&&typeof s.displayName==='string'&&typeof s.className==='string'&&typeof s.sectionName==='string'&&typeof s.sectionId==='string'&&(s.status==='registered'||s.status==='withdrawn')&&(s.admissionNumber===null||typeof s.admissionNumber==='string')&&(s.fees===null||validFeeReportAmounts(s.fees)))||new Set(r.students.map(s=>s.learnerPersonId)).size!==r.students.length||(r.nextCursor!==null&&(r.students.length!==10||r.nextCursor!==r.students[9].learnerPersonId||r.nextCursor===afterId)))throw new Error('Invalid school fee report rows');
 return r;
}

export interface SchoolFeeSummary extends SchoolAttendanceReportScope {
 yearOpen:boolean;currency:'INR';asOf:string;registrationCount:number;assessedCount:number;unassessedCount:number;settledCount:number;outstandingCount:number;overdueCount:number;totals:SchoolFeeReportAmounts;
}
export async function readOwnedSchoolFeeSummary(scope:SchoolAttendanceReportScope):Promise<SchoolFeeSummary>{
 const r=await callFunction<SchoolFeeSummary>('ownedSchoolManageFees',{action:'summary-v4',...scope});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.currency!=='INR'||typeof r.yearOpen!=='boolean'||typeof r.asOf!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(r.asOf)||!validFeeReportAmounts(r.totals))throw new Error('Invalid fee summary');
 const counts=[r.registrationCount,r.assessedCount,r.unassessedCount,r.settledCount,r.outstandingCount,r.overdueCount];
 if(!counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100)||r.registrationCount!==r.assessedCount+r.unassessedCount||r.assessedCount!==r.settledCount+r.outstandingCount||r.overdueCount>r.outstandingCount||(r.outstandingCount===0)!==(r.totals.balancePaise===0)||(r.overdueCount===0)!==(r.totals.overduePaise===0)||(r.assessedCount===0)!==(r.totals.totalPaise===0))throw new Error('Invalid fee summary counts');
 return r;
}

export type SchoolOpeningItem={itemId:string;historicalPaidPaise:number;historicalConcessionPaise:number};
export type SchoolOpeningInput={cutoffDate:string;sourceReference:string;items:SchoolOpeningItem[]};
export interface SchoolOpeningResult extends OwnedSchoolProfileScope,SchoolOpeningInput {
 admissionNumber:string;totalPaise:number;historicalPaidPaise:number;historicalConcessionPaise:number;openingOutstandingPaise:number;fingerprint:string;changed:boolean;alreadyRecorded:boolean;
}
export async function reviewOwnedSchoolOpening(scope:OwnedSchoolProfileScope,input:SchoolOpeningInput,fingerprint?:string):Promise<SchoolOpeningResult>{
 const r=await callFunction<SchoolOpeningResult>('ownedSchoolManageFees',{...scope,...input,reviewConfirmed:true,...(fingerprint?{action:'opening-commit',fingerprint}:{action:'opening-preview'})});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.learnerPersonId!==scope.learnerPersonId||r.cutoffDate!==input.cutoffDate||r.sourceReference!==input.sourceReference||!Array.isArray(r.items)||r.items.length!==input.items.length||!input.items.every(i=>r.items.some(j=>i.itemId===j.itemId&&i.historicalPaidPaise===j.historicalPaidPaise&&i.historicalConcessionPaise===j.historicalConcessionPaise))||!(/^[a-f0-9]{64}$/.test(r.fingerprint))||(fingerprint&&r.fingerprint!==fingerprint)||typeof r.changed!=='boolean'||typeof r.alreadyRecorded!=='boolean'||(!fingerprint&&r.changed)||![r.totalPaise,r.historicalPaidPaise,r.historicalConcessionPaise,r.openingOutstandingPaise].every(n=>Number.isSafeInteger(n)&&n>=0)||r.totalPaise!==r.historicalPaidPaise+r.historicalConcessionPaise+r.openingOutstandingPaise||r.historicalPaidPaise!==input.items.reduce((s,i)=>s+i.historicalPaidPaise,0)||r.historicalConcessionPaise!==input.items.reduce((s,i)=>s+i.historicalConcessionPaise,0))throw new Error('Invalid opening balance response');
 return r;
}

export interface OwnedSchoolParentChild {
 child:OwnedSchoolProfileScope&{displayName:string;admissionNumber:string;admissionDate:string;sectionId:string;className:string;sectionName:string};
 schoolName:string;academicYearLabel:string;asOf:string;
}
function validParentChild(v:OwnedSchoolParentChild){
 return !!v&&!!v.child&&[v.child.organisationId,v.child.yearId,v.child.learnerPersonId,v.child.displayName,v.child.admissionNumber,v.child.admissionDate,v.child.sectionId,v.child.className,v.child.sectionName,v.schoolName,v.academicYearLabel,v.asOf].every(s=>typeof s==='string'&&s.length>0)&&/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(v.child.organisationId)&&/^20\d{2}-\d{2}-\d{2}$/.test(v.asOf);
}
export async function listOwnedSchoolParentChildren():Promise<OwnedSchoolParentChild[]>{
 const r=await callFunction<{children:OwnedSchoolParentChild[]}>('ownedSchoolParentWorkspace',{action:'list'});
 if(!r||!Array.isArray(r.children)||r.children.length>50||!r.children.every(validParentChild)||new Set(r.children.map(v=>JSON.stringify([v.child.organisationId,v.child.yearId,v.child.learnerPersonId]))).size!==r.children.length)throw new Error('Invalid child directory');
 return r.children;
}
export async function readOwnedSchoolParentChild(scope:OwnedSchoolProfileScope):Promise<OwnedSchoolParentChild>{
 const r=await callFunction<OwnedSchoolParentChild>('ownedSchoolParentWorkspace',{action:'child',...scope});
 if(!validParentChild(r)||r.child.organisationId!==scope.organisationId||r.child.yearId!==scope.yearId||r.child.learnerPersonId!==scope.learnerPersonId)throw new Error('Invalid child profile');
 return r;
}
export type SchoolParentApproval=OwnedSchoolGuardianChoice&{displayName:string;eligible:boolean;approved:boolean;requiresReview:boolean};
export async function listOwnedSchoolParentApprovals(scope:OwnedSchoolProfileScope):Promise<SchoolParentApproval[]>{
 const r=await callFunction<{approvals:SchoolParentApproval[]}>('ownedSchoolParentWorkspace',{action:'approvals',...scope});
 if(!r||!Array.isArray(r.approvals)||r.approvals.length>50||!r.approvals.every(a=>!!a&&typeof a.guardianPersonId==='string'&&typeof a.displayName==='string'&&(a.relationshipType==='parent'||a.relationshipType==='guardian')&&typeof a.eligible==='boolean'&&typeof a.approved==='boolean'&&typeof a.requiresReview==='boolean'))throw new Error('Invalid school access approvals');
 return r.approvals;
}
export async function setOwnedSchoolParentAccess(scope:OwnedSchoolProfileScope,choice:OwnedSchoolGuardianChoice,active:boolean):Promise<void>{
 const r=await callFunction<{changed:boolean}>('ownedSchoolParentWorkspace',{action:'set',...scope,guardianPersonId:choice.guardianPersonId,relationshipType:choice.relationshipType,active,reviewConfirmed:true});
 if(!r||typeof r.changed!=='boolean')throw new Error('Invalid school access response');
}

export interface SchoolParentAttendance extends OwnedSchoolProfileScope {
 month:string;asOf:string;present:number;absent:number;recordedDays:number;days:Array<{day:string;status:SchoolAttendanceStatus|null}>;
}
export async function readOwnedSchoolParentAttendance(scope:OwnedSchoolProfileScope,month:string):Promise<SchoolParentAttendance>{
 const r=await callFunction<SchoolParentAttendance>('ownedSchoolParentWorkspace',{action:'attendance',...scope,month});
 if(!r||r.organisationId!==scope.organisationId||r.yearId!==scope.yearId||r.learnerPersonId!==scope.learnerPersonId||r.month!==month||typeof r.asOf!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(r.asOf)||!Array.isArray(r.days)||r.days.length>31||!r.days.every((d,i)=>!!d&&typeof d.day==='string'&&d.day.startsWith(month+'-')&&/^20\d{2}-\d{2}-(0[1-9]|[12]\d|3[01])$/.test(d.day)&&d.day<=r.asOf&&(i===0||r.days[i-1].day<d.day)&&(d.status===null||d.status==='present'||d.status==='absent'))||r.present!==r.days.filter(d=>d.status==='present').length||r.absent!==r.days.filter(d=>d.status==='absent').length||r.recordedDays!==r.present+r.absent)throw new Error('Invalid school parent attendance response');
 return r;
}

export interface SchoolParentPayment {operationId:string;receiptNumber:string;receivedDate:string;amountPaise:number;status:'recorded'|'void';refundedPaise:number;netRetainedPaise:number}
export type SchoolParentFeeItem={itemId:string;label:string;dueDate:string;amountPaise:number;historicalPaidPaise:number;historicalConcessionPaise:number;paidPaise:number;concessionPaise:number;balancePaise:number};
export interface SchoolParentFeeStatement extends SchoolFeeReportAmounts {items:SchoolParentFeeItem[];payments:SchoolParentPayment[]}
export interface SchoolParentFees extends OwnedSchoolProfileScope {asOf:string;currency:'INR';statement:SchoolParentFeeStatement|null}
export interface SchoolParentReceipt extends OwnedSchoolProfileScope {asOf:string;currency:'INR';schoolName:string;academicYearLabel:string;studentName:string;admissionNumber:string;payment:SchoolParentPayment;method:SchoolFeePaymentMethod;allocations:Array<{label:string;amountPaise:number}>}
function validParentMoney(n:unknown){return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;}
function validParentPayment(p:SchoolParentPayment){
 return !!p&&typeof p.operationId==='string'&&/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(p.operationId)&&typeof p.receiptNumber==='string'&&typeof p.receivedDate==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(p.receivedDate)&&validParentMoney(p.amountPaise)&&p.amountPaise>0&&validParentMoney(p.refundedPaise)&&p.refundedPaise<=p.amountPaise&&(p.status==='recorded'||p.status==='void')&&p.netRetainedPaise===(p.status==='void'?0:p.amountPaise-p.refundedPaise)&&(p.status!=='void'||p.refundedPaise===0);
}
function validParentFinanceScope(r:OwnedSchoolProfileScope&{asOf:string;currency:string},s:OwnedSchoolProfileScope){
 return !!r&&r.organisationId===s.organisationId&&r.yearId===s.yearId&&r.learnerPersonId===s.learnerPersonId&&r.currency==='INR'&&typeof r.asOf==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(r.asOf);
}
export async function readOwnedSchoolParentFees(scope:OwnedSchoolProfileScope):Promise<SchoolParentFees>{
 const r=await callFunction<SchoolParentFees>('ownedSchoolParentWorkspace',{action:'fees',...scope});
 if(!validParentFinanceScope(r,scope))throw new Error('Invalid parent fee scope');
 const s=r.statement;if(s===null)return r;
 if(!s||!validFeeReportAmounts(s)||!Array.isArray(s.items)||s.items.length<1||s.items.length>24||!s.items.every(i=>!!i&&typeof i.itemId==='string'&&typeof i.label==='string'&&typeof i.dueDate==='string'&&[i.amountPaise,i.historicalPaidPaise,i.historicalConcessionPaise,i.paidPaise,i.concessionPaise,i.balancePaise].every(validParentMoney)&&i.amountPaise===i.historicalPaidPaise+i.historicalConcessionPaise+i.paidPaise+i.concessionPaise+i.balancePaise)||new Set(s.items.map(i=>i.itemId)).size!==s.items.length||!Array.isArray(s.payments)||s.payments.length>200||!s.payments.every(validParentPayment)||new Set(s.payments.map(p=>p.operationId)).size!==s.payments.length||s.payments.reduce((a,p)=>a+p.netRetainedPaise,0)!==s.paidPaise||s.payments.reduce((a,p)=>a+p.refundedPaise,0)!==s.refundedPaise)throw new Error('Invalid parent fee statement');
 for(const k of ['historicalPaidPaise','historicalConcessionPaise','paidPaise','concessionPaise','balancePaise'] as const)if(s.items.reduce((a,i)=>a+i[k],0)!==s[k])throw new Error('Fee amounts do not reconcile');
 if(s.items.reduce((a,i)=>a+i.amountPaise,0)!==s.totalPaise||s.items.filter(i=>i.dueDate<r.asOf).reduce((a,i)=>a+i.balancePaise,0)!==s.overduePaise)throw new Error('Fee totals do not reconcile');
 return r;
}
export async function readOwnedSchoolParentReceipt(scope:OwnedSchoolProfileScope,operationId:string):Promise<SchoolParentReceipt>{
 const r=await callFunction<SchoolParentReceipt>('ownedSchoolParentWorkspace',{action:'receipt',...scope,operationId});
 if(!validParentFinanceScope(r,scope)||!validParentPayment(r.payment)||r.payment.operationId!==operationId||![r.schoolName,r.academicYearLabel,r.studentName,r.admissionNumber].every(v=>typeof v==='string'&&v.length>0)||!['cash','upi','bank-transfer'].includes(r.method)||!Array.isArray(r.allocations)||r.allocations.length<1||r.allocations.length>24||!r.allocations.every(a=>!!a&&typeof a.label==='string'&&validParentMoney(a.amountPaise)&&a.amountPaise>0)||r.allocations.reduce((sum,a)=>sum+a.amountPaise,0)!==r.payment.amountPaise)throw new Error('Invalid parent receipt');
 return r;
}

