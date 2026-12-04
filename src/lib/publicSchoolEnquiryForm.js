// Public form contract only. No database, network or analytics dependency.
export function schoolEnquiryChoices(campus) {
  const choices = [];
  if (campus.offerings.some(item => item.key === 'pre-primary')) {
    for (const level of campus.earlyYears?.classes ?? []) {
      choices.push({ key: level.key, label: level.name, description: level.minAge + '–' + level.maxAge + ' years', group: 'pre-primary' });
    }
    if (!choices.length) choices.push({ key: 'pre-primary', label: 'Pre-primary', description: '', group: 'pre-primary' });
  }
  if (campus.offerings.some(item => item.key === 'daycare')) choices.push({ key: 'daycare', label: 'Daycare', description: '', group: 'daycare' });
  choices.push({ key: 'not-sure', label: 'Help me choose', description: '', group: 'not-sure' });
  return choices;
}
export function normalizeSchoolEnquiryPhone(value) {
  if (typeof value !== 'string' || !/^[+\d ()-]+$/.test(value.trim())) return null;
  const compact = value.trim().replace(/[ ()-]/g, '');
  if (/^[6-9]\d{9}$/.test(compact)) return '+91' + compact;
  if (/^\+91\d{10}$/.test(compact)) return /^\+91[6-9]\d{9}$/.test(compact) ? compact : null;
  if (compact.startsWith('+91')) return null;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

/** Keep class-specific form selections separate from existing broad contact event programmes. */
export function schoolEnquiryContactGroup(campus, selection) {
  if (selection === 'pre-primary' && campus.offerings.some(item => item.key === 'pre-primary')) return 'pre-primary';
  return schoolEnquiryChoices(campus).find(item => item.key === selection)?.group ?? 'not-sure';
}
