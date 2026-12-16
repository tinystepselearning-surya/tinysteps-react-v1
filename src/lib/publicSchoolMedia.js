// Only editorially approved, locally hosted photographs of the actual campus.
// Approval must include publishing rights and any required consent.
export function getApprovedSchoolMedia(campus) {
  if (!campus || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(campus.slug) || !Array.isArray(campus.media)) return [];
  const prefix = '/images/schools/' + campus.slug + '/';
  const seen = new Set();
  const result = [];
  for (const asset of campus.media) {
    if (!asset || asset.publication !== 'approved' || asset.kind !== 'campus-photo' ||
        asset.publicationRightsConfirmed !== true || asset.depictsActualCampus !== true ||
        !['hero','gallery','leadership'].includes(asset.placement) || typeof asset.src !== 'string' ||
        !asset.src.startsWith(prefix) ||
        !/^[a-z0-9][a-z0-9_-]*\.(?:webp|avif|jpg|jpeg|png)$/i.test(asset.src.slice(prefix.length)) ||
        typeof asset.alt !== 'string' || !asset.alt.trim() ||
        !Number.isInteger(asset.width) || !Number.isInteger(asset.height) ||
        asset.width < 320 || asset.height < 240 || asset.width > 8000 || asset.height > 8000 ||
        seen.has(asset.src)) continue;
    seen.add(asset.src);
    result.push({ src: asset.src, alt: asset.alt.trim(), width: asset.width, height: asset.height, placement: asset.placement });
  }
  return result;
}
