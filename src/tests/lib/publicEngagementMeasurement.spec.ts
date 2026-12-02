// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  preference: 'granted',
  eligible: true,
  trackEvent: vi.fn(),
}));
vi.mock('../../lib/analytics', () => ({
  getAnalyticsPreference: () => mocks.preference,
  isAnalyticsPreferenceSurface: () => mocks.eligible,
  trackEvent: mocks.trackEvent,
}));

import {
  createScrollMilestoneTracker, isPublicScrollSurface, observePublicScroll,
  scrollPercentage, trackClassSampleOpen,
} from '../../lib/publicEngagementMeasurement';

describe('controlled public engagement measurement', () => {
  beforeEach(() => {
    mocks.preference = 'granted';
    mocks.eligible = true;
    mocks.trackEvent.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('limits scroll coverage to eligible commercial, editorial and trust routes', () => {
    for (const path of ['/pricing', '/blog/satpin-phonics-guide', '/class-samples', '/courses/phonics-foundation']) {
      expect(isPublicScrollSurface(path)).toBe(true);
    }
    for (const path of ['/teacher/dashboard', '/parent/profile', '/kids/games', '/free-letter-tracing-game-for-kids', '/resources/phonics', '/careers', '/unknown']) {
      expect(isPublicScrollSurface(path)).toBe(false);
    }
  });

  it('uses scrollable distance and does not count a short page as completed', () => {
    expect(scrollPercentage(100, 800, 800)).toBeNull();
    expect(scrollPercentage(500, 2000, 1000)).toBe(50);
    expect(scrollPercentage(1200, 2000, 1000)).toBe(100);
    expect(scrollPercentage(-20, 2000, 1000)).toBe(0);
    expect(scrollPercentage(NaN, 2000, 1000)).toBeNull();
  });

  it('emits each threshold once during an eligible observation window', () => {
    const update = createScrollMilestoneTracker(0);
    expect(update(49)).toEqual([]);
    expect(update(50)).toEqual([50]);
    expect(update(20)).toEqual([]);
    expect(update(95)).toEqual([90]);
    expect(update(100)).toEqual([]);
  });

  it('does not backfill milestones already reached before consent', () => {
    const update = createScrollMilestoneTracker(65);
    expect(update(30)).toEqual([]);
    expect(update(70)).toEqual([]);
    expect(update(92)).toEqual([90]);
    const initiallyShort = createScrollMilestoneTracker(null);
    expect(initiallyShort(60)).toEqual([]);
    expect(initiallyShort(95)).toEqual([90]);
  });

  it('does not start scroll measurement when permission or route eligibility is absent', () => {
    mocks.preference = 'denied';
    expect(observePublicScroll('/pricing')).toBeUndefined();
    mocks.preference = 'granted';
    mocks.eligible = false;
    expect(observePublicScroll('/pricing')).toBeUndefined();
    mocks.eligible = true;
    expect(observePublicScroll('/free-letter-tracing-game-for-kids')).toBeUndefined();
    expect(mocks.trackEvent).not.toHaveBeenCalled();
  });

  it('reports only approved gallery categories without video identifiers or playback claims', () => {
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/class-samples'));
    trackClassSampleOpen('phonics');
    trackClassSampleOpen('synthetic-private-name');
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/teacher/dashboard'));
    trackClassSampleOpen('grammar');
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
    expect(mocks.trackEvent).toHaveBeenCalledWith('class_sample_open', { page_path: '/class-samples', category: 'phonics' });
  });
});
