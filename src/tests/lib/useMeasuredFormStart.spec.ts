// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ allowed: false, generation: 0 }));
vi.mock('../../lib/analytics', () => ({
  captureAnalyticsInteraction: () => {
    const allowed = state.allowed;
    const generation = state.generation;
    return () => allowed && state.allowed && generation === state.generation;
  },
}));
import { useMeasuredFormStart } from '../../lib/useMeasuredFormStart';

describe('legacy form measurement boundary', () => {
  beforeEach(() => { state.allowed = false; state.generation = 0; });
  it('ignores pre-consent edits, measures once per valid window, and permits a fresh start after regrant', () => {
    const start = vi.fn();
    const { result, rerender } = renderHook(() => useMeasuredFormStart(start));
    result.current();
    expect(start).not.toHaveBeenCalled();
    state.allowed = true;
    state.generation++;
    result.current();
    rerender();
    result.current();
    expect(start).toHaveBeenCalledTimes(1);
    state.allowed = false;
    state.generation++;
    result.current();
    expect(start).toHaveBeenCalledTimes(1);
    state.allowed = true;
    state.generation++;
    result.current();
    expect(start).toHaveBeenCalledTimes(2);
    state.generation++;
    result.current();
    expect(start).toHaveBeenCalledTimes(3);
  });
});
