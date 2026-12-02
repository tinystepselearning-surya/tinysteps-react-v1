import { useRef } from 'react';
import { captureAnalyticsInteraction } from './analytics';

// Store only a non-identifying eligibility predicate. The collector invalidates it
// across withdrawal/regrant and route changes; do not store pre-consent activity.
export function useMeasuredFormStart(onStart: () => void): () => void {
  const observed = useRef<(() => boolean) | undefined>(undefined);
  return () => {
    const eligible = captureAnalyticsInteraction();
    if (!eligible() || observed.current?.()) return;
    observed.current = eligible;
    onStart();
  };
}
