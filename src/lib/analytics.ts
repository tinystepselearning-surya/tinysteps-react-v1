// @ts-nocheck
import { isPublicAnalyticsPath } from './publicAnalyticsPathPolicy.js';
import { buildMarketingEventContext } from './analyticsClassification';
import { analyticsPageContext, safeAnalyticsParameters } from './analyticsPrivacy';
import { classifyPublicAcquisition, type PublicAcquisitionContext } from './publicAcquisitionMeasurement';
import {
  ANALYTICS_PREFERENCE_KEY, analyticsConsentSignals, isAnalyticsPermitted,
  persistAnalyticsChoice, readAnalyticsPreference,
  type AnalyticsChoice, type AnalyticsPreference,
} from './analyticsConsent';

// The approved candidate has one fixed web destination. Do not allow a stale
// build variable to silently select the historical stream.
const PRODUCTION_GA_MEASUREMENT_ID = 'G-5RMQVF1HGD';

const DESKTOP_FALLBACK_DELAY_MS = 18000;
const MOBILE_FALLBACK_DELAY_MS = 12000;
const IDLE_LOAD_TIMEOUT_MS = 9000;

// These routes embed playable child-facing activities. Marketing resource hubs
// remain eligible; direct play surfaces do not emit web analytics.
const PLAY_SURFACES = new Set([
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
]);

function isNativeRuntime() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true;
  } catch {
    // Fall back to the protocol check.
  }
  return location.protocol === 'capacitor:' || location.protocol === 'ionic:';
}

function isWebRuntime() {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.webdriver) return false;
  if (!import.meta.env.PROD) return false;
  if (location.hostname !== 'tinystepslearning.com') return false;
  if (isNativeRuntime()) return false;
  return true;
}

function isAllowedPath(path: string) {
  return isPublicAnalyticsPath(path) && !PLAY_SURFACES.has(path.toLowerCase().replace(/\/+$/, '')) && path.toLowerCase().replace(/\/+$/, '') !== '/games/english-excellence';
}

export function isAnalyticsPreferenceSurface() {
  return isWebRuntime() && isPublicAnalyticsPath(location.pathname) && isAllowedPath(location.pathname);
}


let preference: AnalyticsPreference | undefined;
let storageListenerInstalled = false;
const preferenceListeners = new Set<() => void>();
let initialized = false;
let active = false;
let observedAcquisition: PublicAcquisitionContext | undefined;
let analyticsInteractionGeneration = 0;
let observedRouterPath: string | undefined;
let lastTrackedPagePath: string | undefined;
let cancelLoader: (() => void) | undefined;
let scriptLoaded = false;
let scriptStarted = false;
// Only commands created by our pre-load shim are tracked for cancellation.
const ownedCommands = new Set<unknown>();
const disabledKey = 'ga-disable-' + PRODUCTION_GA_MEASUREMENT_ID;

function getStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function getAnalyticsPreference(): AnalyticsPreference {
  if (preference === undefined) preference = typeof window === 'undefined' ? 'undecided' : readAnalyticsPreference(getStorage());
  return preference;
}

function notifyPreference() {
  for (const listener of preferenceListeners) listener();
}

function installStorageListener() {
  if (storageListenerInstalled || !isWebRuntime()) return;
  storageListenerInstalled = true;
  window.addEventListener('storage', (event) => {
    if (event.key !== ANALYTICS_PREFERENCE_KEY && event.key !== null) return;
    if (event.storageArea && event.storageArea !== getStorage()) return;
    const next = readAnalyticsPreference(getStorage());
    if (next !== getAnalyticsPreference()) analyticsInteractionGeneration += 1;
    preference = next;
    refreshAnalyticsBoundary();
    if (isAnalyticsPermitted(preference)) trackPageView(location.pathname + location.search);
    notifyPreference();
  });
}

export function subscribeAnalyticsPreference(listener: () => void) {
  installStorageListener();
  preferenceListeners.add(listener);
  return () => { preferenceListeners.delete(listener); };
}

function shouldRunAnalytics() {
  return isAnalyticsPreferenceSurface() &&
    (observedRouterPath === undefined || isAllowedPath(observedRouterPath)) &&
    isAnalyticsPermitted(getAnalyticsPreference()) &&
    readAnalyticsPreference(getStorage()) === 'granted';
}

// Optional analytics eligibility is separate from enquiry permission.
export function canCollectPublicAnalytics(): boolean {
  return shouldRunAnalytics();
}

// An asynchronous outcome may only be measured if the initiating action
// was eligible, the permission/navigation window remained unchanged, and
// the same route is still eligible. Never replay a pre-consent submission.
export function captureAnalyticsInteraction(): () => boolean {
  const allowed = shouldRunAnalytics();
  const generation = analyticsInteractionGeneration;
  const path = allowed ? location.pathname : '';
  return () => allowed && generation === analyticsInteractionGeneration &&
    shouldRunAnalytics() && location.pathname === path;
}

// Current allowed route owns the reporting classification; an explicit
// reviewed programme may describe a selected course on a generic page.
function withMarketingContext(params?: Record<string, any>) {
  return buildMarketingEventContext(location.pathname, params || {});
}

function clearPendingCommands() {
  if (!scriptLoaded && Array.isArray(window.dataLayer)) {
    for (let i = window.dataLayer.length - 1; i >= 0; i--) {
      if (ownedCommands.has(window.dataLayer[i])) window.dataLayer.splice(i, 1);
    }
  }
  ownedCommands.clear();
}

function suspendAnalytics() {
  window[disabledKey] = true;
  observedAcquisition = undefined;
  lastTrackedPagePath = undefined;
  cancelLoader?.();
  cancelLoader = undefined;
  if (!active) return;
  active = false;
  if (!scriptLoaded) {
    // Drop unsent event/config commands; do not replay after withdrawal.
    clearPendingCommands();
    initialized = false;
  }
  window.gtag?.('consent', 'update', analyticsConsentSignals('denied'));
}

// Router-level gate is called even when the marketing tracker is unmounted.
// The pathname argument protects pending transitions before the next view renders.
function refreshAnalyticsBoundary() {
  if (!isWebRuntime()) return;
  installStorageListener();
  if (!shouldRunAnalytics()) suspendAnalytics();
  else window[disabledKey] = false;
}

export function syncAnalyticsRoute(path: string) {
  if (observedRouterPath !== undefined && observedRouterPath !== path) analyticsInteractionGeneration += 1;
  observedRouterPath = path;
  refreshAnalyticsBoundary();
}

export function setAnalyticsPreference(choice: AnalyticsChoice): boolean {
  if (!isAnalyticsPreferenceSurface() || (observedRouterPath !== undefined && !isAllowedPath(observedRouterPath)) || (choice !== 'granted' && choice !== 'denied')) return false;
  const storage = getStorage();
  const saved = persistAnalyticsChoice(storage, choice);
  const effectiveChoice = choice === 'granted' && !saved ? 'undecided' : choice;
  if (effectiveChoice !== getAnalyticsPreference()) analyticsInteractionGeneration += 1;
  preference = effectiveChoice;
  if (!saved && choice === 'denied') {
    try { storage?.removeItem(ANALYTICS_PREFERENCE_KEY); } catch { /* in-memory denial remains effective */ }
  }
  refreshAnalyticsBoundary();
  if (effectiveChoice === 'granted') trackPageView(location.pathname + location.search);
  notifyPreference();
  return saved;
}

function loadScript() {
  if (!shouldRunAnalytics() || !active || scriptStarted) return;
  scriptStarted = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${PRODUCTION_GA_MEASUREMENT_ID}`;
  script.id = 'ga4-script';
  script.onload = () => {
    scriptLoaded = true;
    ownedCommands.clear();
    if (!shouldRunAnalytics()) suspendAnalytics();
  };
  script.onerror = () => {
    scriptStarted = false;
    script.remove();
  };
  document.head.appendChild(script);
}

// Preserve the existing interaction/idle deferral and constrained-network
// policy. Cancel both the interaction and idle callbacks on withdrawal/exit.
function armInteractionLoader() {
  if (cancelLoader || scriptStarted || !shouldRunAnalytics()) return;
  const events = ['scroll', 'click', 'touchstart', 'pointerdown', 'keydown'];
  let fallback: number | undefined;
  let idle: number | undefined;
  let timeout: number | undefined;
  let cancelled = false;
  const removeListeners = () => {
    for (const name of events) window.removeEventListener(name, onInteraction);
    if (fallback !== undefined) window.clearTimeout(fallback);
  };
  const finish = () => {
    if (cancelled) return;
    cancelLoader = undefined;
    if (shouldRunAnalytics() && active) loadScript();
  };
  const onInteraction = () => {
    removeListeners();
    if (typeof window.requestIdleCallback === 'function') {
      idle = window.requestIdleCallback(finish, { timeout: IDLE_LOAD_TIMEOUT_MS });
    } else {
      timeout = window.setTimeout(finish, 2200);
    }
  };
  cancelLoader = () => {
    cancelled = true;
    removeListeners();
    if (idle !== undefined) window.cancelIdleCallback?.(idle);
    if (timeout !== undefined) window.clearTimeout(timeout);
  };
  for (const name of events) window.addEventListener(name, onInteraction, { once: true, passive: true });
  const connection = navigator.connection;
  const effectiveType = String(connection?.effectiveType || '').toLowerCase();
  if (!connection?.saveData && effectiveType !== 'slow-2g' && effectiveType !== '2g') {
    const mobile = window.matchMedia?.('(max-width: 767px)').matches;
    fallback = window.setTimeout(onInteraction, mobile ? MOBILE_FALLBACK_DELAY_MS : DESKTOP_FALLBACK_DELAY_MS);
  }
}

export const initAnalytics = () => {
  if (!isWebRuntime()) return;
  refreshAnalyticsBoundary();
  if (!shouldRunAnalytics()) return;
  if (!initialized) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
      if (!scriptLoaded) ownedCommands.add(arguments);
      window.dataLayer.push(arguments);
    };
    window.gtag('consent', 'default', analyticsConsentSignals('denied'));
    window.gtag('consent', 'update', analyticsConsentSignals('granted'));
    window.gtag('js', new Date());
    window.gtag('config', PRODUCTION_GA_MEASUREMENT_ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...analyticsPageContext(window.location.href, document.referrer),
    });
    initialized = true;
  } else if (!active) {
    window.gtag('consent', 'update', analyticsConsentSignals('granted'));
  }
  active = true;
  armInteractionLoader();
};

const ensureInit = () => {
  if (!shouldRunAnalytics()) {
    if (isWebRuntime()) suspendAnalytics();
    return false;
  }
  initAnalytics();
  return initialized && active;
};

export const trackPageView = (path: string) => {
  if (!isWebRuntime()) return;
  refreshAnalyticsBoundary();
  if (!shouldRunAnalytics()) return;
  const pathname = location.pathname;
  if (lastTrackedPagePath === pathname) return;
  lastTrackedPagePath = pathname;
  trackEvent('page_view', { page_path: path });
};

export function trackEvent(name: string, params?: Record<string, any>) {
  try {
    if (typeof window === 'undefined') return;
    if (!ensureInit() || !window.gtag) return;
    // Hold a coarse observation for the current eligible consent window, not a cross-session identity.
    observedAcquisition ??= classifyPublicAcquisition(window.location.href, document.referrer);
    window.gtag('event', name, {
      ...safeAnalyticsParameters(withMarketingContext(params), name),
      ...analyticsPageContext(window.location.href, document.referrer),
      ...observedAcquisition,
      send_to: PRODUCTION_GA_MEASUREMENT_ID,
    });
  } catch (err) {
    console.error('[GA ERROR]', err);
  }
}

// Microsoft Clarity is deliberately not loaded in this candidate. Consent
// alone cannot prove replay stops before sensitive SPA content is rendered.
