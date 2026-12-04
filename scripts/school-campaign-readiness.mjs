import { getSchoolPreviewDirectory } from '../src/lib/publicSchoolPreviewModel.js';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../src/lib/publicSchoolSeo.js';
import { getSchoolCampaignReadiness } from '../src/lib/publicSchoolAdmissions.js';

// Read-only snapshot: live delivery, measurement and ownership cannot be
// inferred by this local script. Intentionally report them as unverified.
const campuses = getSchoolPreviewDirectory().map(campus => ({
  campus: campus.slug,
  campaigns: getSchoolCampaignReadiness(campus, { publishedPaths: PUBLIC_SCHOOL_INDEXABLE_PATHS }),
}));
console.log(JSON.stringify({ mode: 'offline-review', campuses }, null, 2));
