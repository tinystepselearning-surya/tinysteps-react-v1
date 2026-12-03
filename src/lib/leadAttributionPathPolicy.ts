import { isPublicAnalyticsPath } from './publicAnalyticsPathPolicy.js';

// First-party acquisition eligibility is not permission to emit optional GA.
// Reuse the reviewed public allowlist, excluding direct child-play surfaces
// already excluded by the current GA collector. Keep these two reviewed
// exclusions aligned; changing one never authorises the other.
const CHILD_PLAY_PATHS = new Set([
  '/free-letter-sounds-game-for-kids',
  '/free-sound-listening-game-for-kids',
  '/free-word-building-game-for-kids',
  '/free-spelling-game-for-kids',
  '/free-sentence-making-game-for-kids',
  '/free-reading-fluency-game-for-kids',
  '/free-grammar-practice-game-for-kids',
  '/free-speaking-practice-game-for-kids',
  '/free-letter-tracing-game-for-kids',
  '/letter-tracing-with-sounds-game',
  '/free-balloon-pop-phonics-game-for-kids',
  '/free-games/word-meaning-flashcards',
  '/seasonal/christmas-tree',
  '/games/english-excellence',
]);

export function isLeadAttributionPath(pathname: unknown): boolean {
  if (typeof pathname !== 'string' || !pathname.startsWith('/') ||
      pathname.startsWith('//') || /[?#\\%]/.test(pathname)) return false;
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return isPublicAnalyticsPath(path) && !CHILD_PLAY_PATHS.has(path);
}
