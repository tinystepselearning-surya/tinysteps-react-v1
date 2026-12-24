import { getPublicSchoolCampus, schoolCampusPath } from '../src/lib/publicSchoolCampuses.js';
import { getApprovedSchoolMedia } from '../src/lib/publicSchoolMedia.js';

export function preloadSchoolHero(html, route) {
  const campus = getPublicSchoolCampus('dundigal');
  if (campus?.publication !== 'published' || route !== schoolCampusPath(campus)) return html;
  const hero = getApprovedSchoolMedia(campus).find(asset => asset.placement === 'hero');
  if (!hero || !html.includes(`src="${hero.src}"`)) return html;
  const links = html.match(/<link\b[^>]*>/gi) ?? [];
  if (links.some(link => link.includes('rel="preload"') && link.includes(`href="${hero.src}"`))) return html;
  return html.replace(/<head\b[^>]*>/i, `$&<link rel="preload" as="image" href="${hero.src}" fetchpriority="high">`);
}
