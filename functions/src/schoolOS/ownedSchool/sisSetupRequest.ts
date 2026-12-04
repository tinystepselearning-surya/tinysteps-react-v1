import type {YearEditInput,SectionEditInput} from './sisFoundation';
/** Academic setup; identity and admission mutation are deliberately excluded. */
export type SisSetupRequest =
  | {action: 'createYear'; organisationId: string; yearId: string; label: string; startDate: string; endDate: string}
  | {action: 'createSection'; organisationId: string; yearId: string; sectionId: string; className: string; sectionName: string}
  | ({action:'editYear'}&YearEditInput)
  | ({action:'editSection'}&SectionEditInput);

export function parseSisSetupRequest(value: unknown): SisSetupRequest | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const d = value as Record<string, unknown>;
  const {organisationId, yearId} = d;
  if (typeof organisationId !== 'string' || !/^owned-school-[a-z0-9][a-z0-9-]{1,31}$/.test(organisationId)) return null;
  if (!validCode(yearId)) return null;
  const exact = (keys: string[]) => Object.keys(d).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(d, key));
  if (d.action === 'createYear' && exact(['action','organisationId','yearId','label','startDate','endDate']) && validLabel(d.label) && validDate(d.startDate) && validDate(d.endDate) && d.startDate <= d.endDate) {
    return {action: 'createYear', organisationId, yearId, label: d.label.trim(), startDate: d.startDate, endDate: d.endDate};
  }
  if (d.action === 'createSection' && exact(['action','organisationId','yearId','sectionId','className','sectionName']) && validCode(d.sectionId) && validLabel(d.className) && validLabel(d.sectionName)) {
    return {action: 'createSection', organisationId, yearId, sectionId: d.sectionId, className: d.className.trim(), sectionName: d.sectionName.trim()};
  }
  if(d.action==='editYear'&&exact(['action','organisationId','yearId','label','startDate','endDate','expectedLabel','expectedStartDate','expectedEndDate'])&&validLabel(d.label)&&validDate(d.startDate)&&validDate(d.endDate)&&d.startDate<=d.endDate&&validLabel(d.expectedLabel)&&validDate(d.expectedStartDate)&&validDate(d.expectedEndDate)&&d.expectedStartDate<=d.expectedEndDate){
    return {action:'editYear',organisationId,yearId,label:d.label.trim(),startDate:d.startDate,endDate:d.endDate,expectedLabel:d.expectedLabel.trim(),expectedStartDate:d.expectedStartDate,expectedEndDate:d.expectedEndDate};
  }
  if(d.action==='editSection'&&exact(['action','organisationId','yearId','sectionId','className','sectionName','expectedClassName','expectedSectionName'])&&validCode(d.sectionId)&&validLabel(d.className)&&validLabel(d.sectionName)&&validLabel(d.expectedClassName)&&validLabel(d.expectedSectionName)){
    return {action:'editSection',organisationId,yearId,sectionId:d.sectionId,className:d.className.trim(),sectionName:d.sectionName.trim(),expectedClassName:d.expectedClassName.trim(),expectedSectionName:d.expectedSectionName.trim()};
  }
  return null;
}
function validCode(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v);
}
function validLabel(v: unknown): v is string {
  return typeof v === 'string' && v.length <= 120 && v.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(v);
}
function validDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(v + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === v;
}
