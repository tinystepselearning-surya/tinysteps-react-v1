// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  preference: 'undecided' as 'undecided' | 'granted' | 'denied' | 'automatic',
  listeners: new Set<() => void>(),
  trackEvent: vi.fn(),
  capturePublicAttribution: vi.fn(),
}));
vi.mock('../../lib/analytics', () => ({
  getAnalyticsPreference: () => mocks.preference,
  isAnalyticsPreferenceSurface: () => true,
  subscribeAnalyticsPreference: (listener: () => void) => {
    mocks.listeners.add(listener);
    return () => { mocks.listeners.delete(listener); };
  },
  trackEvent: mocks.trackEvent,
}));
vi.mock('../../lib/leadAttribution', () => ({
  captureLeadAttribution: mocks.capturePublicAttribution,
}));
import ConversionTracker from '../../components/common/ConversionTracker';

function choose(preference: typeof mocks.preference) {
  act(() => {
    mocks.preference = preference;
    for (const listener of mocks.listeners) listener();
  });
}
function count(event: string) {
  return mocks.trackEvent.mock.calls.filter(([name]) => name === event).length;
}

describe('commercial tracker consent transition', () => {
  beforeEach(() => {
    mocks.preference = 'undecided';
    mocks.trackEvent.mockClear();
    mocks.capturePublicAttribution.mockClear();
    window.localStorage.clear();
  });
  afterEach(cleanup);

  it('preserves first-party attribution, measures the current landing on opt-in and stops on withdrawal', () => {
    const { getByText } = render(
      <MemoryRouter initialEntries={['/pricing']}>
        <ConversionTracker />
        <a href="/book-demo" onClick={event => event.preventDefault()}>Book free assessment</a>
      </MemoryRouter>,
    );
    expect(mocks.capturePublicAttribution).toHaveBeenCalled();
    expect(window.localStorage.getItem('ts_lead_attribution_v1')).not.toBeNull();
    expect(mocks.trackEvent).not.toHaveBeenCalled();
    fireEvent.click(getByText('Book free assessment'));
    expect(mocks.trackEvent).not.toHaveBeenCalled();
    choose('granted');
    expect(count('funnel_landing_page_view')).toBe(1);
    choose('granted');
    expect(count('funnel_landing_page_view')).toBe(1);
    fireEvent.click(getByText('Book free assessment'));
    expect(count('book_assessment_click')).toBe(1);
    choose('denied');
    fireEvent.click(getByText('Book free assessment'));
    expect(count('book_assessment_click')).toBe(1);
    choose('granted');
    expect(count('funnel_landing_page_view')).toBe(2);
  });

  it('measures a new eligible landing under automatic regional defaults', () => {
    mocks.preference = 'automatic';
    render(<MemoryRouter initialEntries={['/pricing']}><ConversionTracker /></MemoryRouter>);
    expect(count('funnel_landing_page_view')).toBe(1);
    expect(mocks.capturePublicAttribution).toHaveBeenCalled();
  });

  it('measures the current resource after consent instead of deduping a suppressed view', () => {
    render(<MemoryRouter initialEntries={['/resources/phonics']}><ConversionTracker /></MemoryRouter>);
    expect(count('resource_page_view')).toBe(0);
    choose('granted');
    expect(count('resource_page_view')).toBe(1);
    choose('granted');
    expect(count('resource_page_view')).toBe(1);
  });
});
