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
}
export async function listOwnedSchoolYears(organisationId: string): Promise<SchoolYearSummary[]> {
  const response = await callFunction<{years: SchoolYearSummary[]}>('ownedSchoolReadSis', {action: 'years', organisationId});
  if (!Array.isArray(response?.years) || response.years.some(item => item.organisationId !== organisationId)) throw new Error('Invalid academic year response');
  return response.years;
}
export async function readOwnedSchoolRoster(organisationId: string, yearId: string): Promise<SchoolRoster> {
  const response = await callFunction<SchoolRoster>('ownedSchoolReadSis', {action: 'roster', organisationId, yearId});
  const inScope = (item: {organisationId: string; yearId: string}) => item.organisationId === organisationId && item.yearId === yearId;
  if (!response?.year || !inScope(response.year) || !Array.isArray(response.sections) || !Array.isArray(response.students) || !response.sections.every(inScope) || !response.students.every(inScope)) throw new Error('Invalid school roster response');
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
