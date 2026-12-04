import { PUBLIC_SCHOOL_CAMPUSES } from '../src/lib/publicSchoolCampuses.js';
import { toSchoolPreview } from '../src/lib/publicSchoolPreviewModel.js';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../src/lib/publicSchoolSeo.js';
import { getSchoolCitationReview, getSchoolSearchIntents, getSchoolBusinessProfileDraft } from '../src/lib/publicSchoolLocalDiscovery.js';

const campuses = PUBLIC_SCHOOL_CAMPUSES.flatMap(campus => {
  const preview = toSchoolPreview(campus);
  if (!preview) return [];
  return [{ citationReview: getSchoolCitationReview(campus, { publishedPaths: PUBLIC_SCHOOL_INDEXABLE_PATHS }), intents: getSchoolSearchIntents(preview), businessProfileDraft: getSchoolBusinessProfileDraft(campus, { publishedPaths: PUBLIC_SCHOOL_INDEXABLE_PATHS }) }];
});
console.log(JSON.stringify({ mode: 'offline-review', campuses }, null, 2));
