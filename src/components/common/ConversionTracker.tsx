import { isAnalyticsMeasurementEligible } from '../../lib/analyticsConsent';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { getAnalyticsPreference, isAnalyticsPreferenceSurface, subscribeAnalyticsPreference } from '../../lib/analytics';
import { useLocation } from 'react-router-dom';
import { isLeadAttributionPath } from '../../lib/leadAttributionPathPolicy';
import {
  buildBaseConversionParams,
  captureLeadAttribution,
  extractDestinationPathFromHref,
  inferProgramFromPath,
  isBookDemoDestination,
  isBookDemoLabel,
  isFreeResourcePath,
  isFunnelLandingPath,
  isHighIntentCtaLabel,
  isHighIntentPath,
  isMarketingPath,
  isProgramPagePath,
  isWhatsAppDestination,
  sanitizeLabel,
  trackBookDemoClick,
  trackCtaClick,
  trackConversionEvent,
  trackEmailClick,
  trackFreeResourceToTrialClick,
  trackLandingPageView,
  trackPhoneClick,
  trackPricingCtaClick,
  trackProgramCtaClick,
  trackWhatsappClick,
} from '../../lib/conversionTracking';
import { isCommercialC5OwnerPath } from '../../lib/commercialC5ConversionFlow';
import {
  trackCommercialC5DecisionClick,
  trackCommercialC5OwnerView,
} from '../../lib/commercialC5Tracking';
import {
  isCommercialC7MeasuredKnowledgePath,
  trackCommercialC7HandoffClick,
  trackCommercialC7KnowledgeView,
} from '../../lib/commercialC7KnowledgeMeasurement';
import { captureLeadAttribution as capturePublicLeadAttribution } from '../../lib/leadAttribution';
import {
  getResourceMeasurementContext,
  isPhonicsResourcePath,
  trackResourceAssistClick,
  trackResourceExternalAssist,
  trackResourceNavigationClick,
  trackResourcePageView,
} from '../../lib/resourceMeasurement';

function getCtaLabelFromElement(element: HTMLElement): string {
  const explicit =
    element.getAttribute('data-cta-label') ||
    element.getAttribute('aria-label') ||
    element.getAttribute('title');
  if (explicit) return sanitizeLabel(explicit);

  const text = element.textContent || '';
  return sanitizeLabel(text);
}

function findTrackableNode(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;
  return target.closest('a,button');
}

function inferCtaLocation(node: HTMLElement): string {
  const explicit = node.getAttribute('data-cta-location');
  if (explicit) return sanitizeLabel(explicit).toLowerCase();
  if (node.closest('header')) return 'header';
  if (node.closest('footer')) return 'footer';
  if (node.closest('form')) return 'form';
  if (node.closest('.sticky')) return 'sticky';
  return 'card';
}

export default function ConversionTracker() {
  const location = useLocation();
  const preference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference, () => 'undecided' as const);
  const lastTrackedLandingPathRef = useRef<string>('');
  const lastTrackedCommercialOwnerPathRef = useRef<string>('');
  const lastTrackedC7KnowledgePathRef = useRef<string>('');
  const lastTrackedResourcePathRef = useRef<string>('');

  // Preserve existing first-party lead attribution independently of optional GA.
  useEffect(() => {
    if (!isLeadAttributionPath(location.pathname)) return;
    captureLeadAttribution(location.pathname);
    capturePublicLeadAttribution();
  }, [location.pathname]);

  useEffect(() => {
    if (!isAnalyticsMeasurementEligible(preference) || !isAnalyticsPreferenceSurface()) {
      lastTrackedLandingPathRef.current = '';
      lastTrackedCommercialOwnerPathRef.current = '';
      lastTrackedC7KnowledgePathRef.current = '';
      lastTrackedResourcePathRef.current = '';
      return;
    }
    const pagePath = location.pathname;
    const isMarketingPage = isMarketingPath(pagePath);
    const isCommercialOwner = isCommercialC5OwnerPath(pagePath);
    const isC7KnowledgePage = isCommercialC7MeasuredKnowledgePath(pagePath);
    const isMeasuredLanding = isFunnelLandingPath(pagePath) || isCommercialOwner;
    const resourceContext = getResourceMeasurementContext(pagePath);

    if (resourceContext && lastTrackedResourcePathRef.current !== resourceContext.pagePath) {
      trackResourcePageView(resourceContext.pagePath);
      lastTrackedResourcePathRef.current = resourceContext.pagePath;
    } else if (!resourceContext) {
      // Leaving the Resources surface ends this route-view dedupe window. If a
      // visitor later returns to the same resource, that is a new measured view.
      lastTrackedResourcePathRef.current = '';
    }

    if (isC7KnowledgePage && lastTrackedC7KnowledgePathRef.current !== pagePath) {
      trackCommercialC7KnowledgeView({
        page_path: pagePath,
        page_title: typeof document !== 'undefined' ? document.title : '',
        source_context: 'conversion_tracker',
      });
      lastTrackedC7KnowledgePathRef.current = pagePath;
    } else if (!isC7KnowledgePage) {
      lastTrackedC7KnowledgePathRef.current = '';
    }

    // Keep all pre-R11 funnel behavior scoped exactly as before. Resource
    // measurement may still run if a future resource route is not classified as
    // a generic marketing route.
    if (isMarketingPage) {
      if (isMeasuredLanding && lastTrackedLandingPathRef.current !== pagePath) {
        trackLandingPageView({
          page_path: pagePath,
          page_title: typeof document !== 'undefined' ? document.title : '',
          funnel_name: 'website_lead_funnel',
          program: inferProgramFromPath(pagePath),
          source_context: 'conversion_tracker',
        });
        lastTrackedLandingPathRef.current = pagePath;
      } else if (!isMeasuredLanding) {
        // A later return to the same commercial landing page should be a fresh
        // route-view observation, not permanently deduped for the browser session.
        lastTrackedLandingPathRef.current = '';
      }

      if (isCommercialOwner && lastTrackedCommercialOwnerPathRef.current !== pagePath) {
        trackCommercialC5OwnerView({
          page_path: pagePath,
          page_title: typeof document !== 'undefined' ? document.title : '',
          source_context: 'conversion_tracker',
        });
        lastTrackedCommercialOwnerPathRef.current = pagePath;
      } else if (!isCommercialOwner) {
        lastTrackedCommercialOwnerPathRef.current = '';
      }
    } else {
      lastTrackedLandingPathRef.current = '';
      lastTrackedCommercialOwnerPathRef.current = '';
    }

    if (!isMarketingPage && !resourceContext && !isC7KnowledgePage) return;

    const clickHandler = (event: MouseEvent) => {
      const node = findTrackableNode(event.target);
      if (!node) return;
      if (node.closest('[data-floating-assistant="1"], [data-analytics-cta-handled]')) return;

      const label = getCtaLabelFromElement(node);
      if (!label) return;

      const href =
        node instanceof HTMLAnchorElement ? node.getAttribute('href') || undefined : undefined;
      const destinationPath = extractDestinationPathFromHref(href || '');
      const isWhatsApp =
        isWhatsAppDestination(href) || label.toLowerCase().includes('whatsapp');
      const isPhone = Boolean(href?.startsWith('tel:'));
      const isEmail = Boolean(href?.startsWith('mailto:'));
      const ctaLocation = inferCtaLocation(node);

      // R11 measures resource discovery separately from downstream assists. A
      // phonics-resource-to-phonics-resource click is navigation only; it is not
      // double-counted as supporting-content assistance. External channels are
      // captured explicitly because they do not always have an internal path.
      if (resourceContext) {
        if (destinationPath) {
          if (isPhonicsResourcePath(destinationPath)) {
            trackResourceNavigationClick(resourceContext.pagePath, destinationPath, label);
          } else {
            trackResourceAssistClick(resourceContext.pagePath, destinationPath, label);
          }
        } else if (isWhatsApp) {
          trackResourceExternalAssist(resourceContext.pagePath, 'whatsapp', label);
        } else if (isPhone) {
          trackResourceExternalAssist(resourceContext.pagePath, 'phone', label);
        } else if (isEmail) {
          trackResourceExternalAssist(resourceContext.pagePath, 'email', label);
        }
      }

      if (isC7KnowledgePage && destinationPath) {
        trackCommercialC7HandoffClick({
          page_path: pagePath,
          destination_path: destinationPath,
          cta_label: label,
          cta_location: ctaLocation,
          source_context: 'conversion_tracker',
        });
      }

      if (!isMarketingPage) return;

      const baseParams = buildBaseConversionParams(pagePath);
      const isBookDemo = isBookDemoDestination(destinationPath) || isBookDemoLabel(label);
      const isLeadIntentCta =
        isWhatsApp ||
        isBookDemo ||
        isPhone ||
        isEmail ||
        destinationPath === '/contact' ||
        destinationPath === '/pricing';
      const isHighIntentFunnelCta =
        isHighIntentPath(pagePath) && destinationPath && isHighIntentCtaLabel(label);

      if (isCommercialOwner) {
        trackCommercialC5DecisionClick({
          page_path: pagePath,
          cta_label: label,
          cta_location: ctaLocation,
          destination_path: destinationPath,
          href,
          source_context: 'conversion_tracker',
        });
      }

      if (isWhatsApp || isBookDemo || isHighIntentFunnelCta) {
        trackCtaClick({
          page_path: pagePath,
          cta_label: label,
          cta_location: ctaLocation,
          destination_path: destinationPath,
          funnel_name: 'website_lead_funnel',
          program: inferProgramFromPath(pagePath),
        });
      }

      if (isProgramPagePath(pagePath) && isLeadIntentCta) {
        trackProgramCtaClick({
          page_path: pagePath,
          cta_label: label,
          cta_location: ctaLocation,
          destination_path: destinationPath,
          program: inferProgramFromPath(pagePath),
        });
      }

      if (pagePath === '/pricing' && isLeadIntentCta) {
        trackPricingCtaClick({
          page_path: pagePath,
          cta_label: label,
          cta_location: ctaLocation,
          destination_path: destinationPath,
          program: inferProgramFromPath(pagePath),
        });
      }

      if (
        isFreeResourcePath(pagePath) &&
        (destinationPath === '/phonics' ||
          destinationPath === '/book-demo' ||
          destinationPath === '/contact')
      ) {
        trackFreeResourceToTrialClick({
          page_path: pagePath,
          cta_label: label,
          cta_location: ctaLocation,
          destination_path: destinationPath,
          program: inferProgramFromPath(pagePath),
        });
      }

      if (isWhatsApp) {
        trackWhatsappClick(`${pagePath}:${label}`);
        return;
      }

      if (isPhone) {
        trackPhoneClick(`${pagePath}:${label}`);
        return;
      }

      if (isEmail) {
        trackEmailClick(`${pagePath}:${label}`);
        return;
      }

      if (isBookDemo && destinationPath) {
        trackBookDemoClick(`${pagePath}:${label}`);
        return;
      }

      if (isHighIntentPath(pagePath) && destinationPath && isHighIntentCtaLabel(label)) {
        trackConversionEvent('high_intent_page_cta_click', {
          ...baseParams,
          cta_label: label,
          destination_path: destinationPath,
        });
      }
    };

    document.addEventListener('click', clickHandler, true);
    return () => document.removeEventListener('click', clickHandler, true);
  }, [location.pathname, preference]);

  return null;
}
