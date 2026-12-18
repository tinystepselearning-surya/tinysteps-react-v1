// src/app/routes.tsx
import { lazy, Suspense, useCallback, useEffect, useState, type FC, type MouseEvent } from 'react';
import { SCHOOL_PRODUCTION_RENDERED_PATHS } from '../lib/publicSchoolSeo.js';
import { isLazyModuleLoadError, originalResourceForChunkError } from '../lib/publicResourcePrerenderRecovery.js';
import {
  createBrowserRouter,
  Outlet,
  Navigate,
  useLocation,
  useNavigate,
  redirect,
  useRouteError,
  type LoaderFunctionArgs,
  type RouteObject,
} from 'react-router-dom';

const LoginPage = lazy(() => import('../pages/LoginPage'));
const Login = lazy(() => import('../pages/Login'));
const UnauthorizedPage = lazy(() => import('../pages/UnauthorizedPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

// React Router can catch a failed article import before the root error boundary.
// Preserve verified initial prerendered content only for that matching URL.
const PublicRouteErrorElement = () => {
  const error = useRouteError();
  const staticResourceHtml = typeof window !== 'undefined'
    ? originalResourceForChunkError(error, window.location) : null;
  if (staticResourceHtml) {
    return <div data-ts-static-resource-recovery="router" dangerouslySetInnerHTML={{ __html: staticResourceHtml }} />;
  }
  // Do not attempt a second lazy NotFoundPage import after a chunk failure:
  // the fallback chunk can fail too, replacing valid prerendered content with
  // a generic error and prompting a crawler Soft 404.
  if (isLazyModuleLoadError(error)) {
    return (
      <main role="alert" className="min-h-screen px-6 py-16 text-center">
        <h1 className="text-2xl font-bold">Page temporarily unavailable</h1>
        <p className="mt-3">We could not load this page. Please try again.</p>
        <a className="mt-5 inline-block underline" href={typeof window !== 'undefined' ? window.location.href : '/'}>
          Retry page
        </a>
      </main>
    );
  }
  return <NotFoundPage />;
};
const HomePage = lazy(() => import('../pages/HomePage'));
const CurriculumPage = lazy(() => import('../pages/CurriculumPage'));
const CoursesPage = lazy(() => import('../pages/CoursesPage'));
const CourseDetailPage = lazy(() => import('../pages/CourseDetailPage'));
const BlogPage = lazy(() => import('../pages/BlogPage'));
const ResourcesPage = lazy(() => import('../pages/ResourcesPage'));
const SubjectResourcesPage = lazy(() => import('../pages/SubjectResourcesPage'));
const PhonicsKnowledgePage = lazy(() => import('../pages/PhonicsKnowledgePage'));
const GrammarKnowledgePage = lazy(() => import('../pages/GrammarKnowledgePage'));
const VocabularyHubPage = lazy(() => import('../pages/VocabularyHubPage'));
const VocabularyKnowledgePage = lazy(() => import('../pages/VocabularyKnowledgePage'));
const BlogPostPage = lazy(() => import('../pages/BlogPostPage'));
const PhonicsForParentsResearchPage = lazy(() => import('../pages/blog/PhonicsForParentsResearchPage'));
const Week1SatpinLaunchPage = lazy(() => import('../pages/blog/Week1SatpinLaunchPage'));
const Week7GrammarNounsToParagraphsPage = lazy(() => import('../pages/blog/Week7GrammarNounsToParagraphsPage'));
const Week12SpeakingConfidenceSeedsPage = lazy(() => import('../pages/blog/Week12SpeakingConfidenceSeedsPage'));
const WhatIsJollyPhonicsBestWayPage = lazy(() => import('../pages/blog/WhatIsJollyPhonicsBestWayPage'));
const PricingPage = lazy(() => import('../pages/PricingPage'));
const SitemapPage = lazy(() => import('../pages/SitemapPage'));
const ChristmasTreeDecoratePublic = lazy(() => import('../pages/public/seasonal/ChristmasTreeDecoratePublic'));
const FAQPage = lazy(() => import('../pages/FAQPage'));
const ContactPage = lazy(() => import('../pages/ContactPage'));
const WhyTinyStepsPage = lazy(() => import('../pages/WhyTinyStepsPage'));
const ForSchoolsPage = lazy(() => import('../pages/ForSchoolsPage'));
const TeamPage = lazy(() => import('../pages/TeamPage'));
const FounderPriyaPage = lazy(() => import('../pages/FounderPriyaPage'));
const SummerCampsPage = lazy(() => import('../pages/SummerCampsPage'));
const SummerCampProgramPage = lazy(() => import('../pages/SummerCampProgramPage'));
const ClassSamplesPage = lazy(() => import('../pages/ClassSamplesPage'));
const TestimonialsPage = lazy(() => import('../pages/TestimonialsPage'));

// Course Pages
const PhonicsPage = lazy(() => import('../pages/phonics'));
const PhonicsByAgePage = lazy(() => import('../pages/public/PhonicsByAgePage'));
const GrammarPage = lazy(() => import('../pages/grammar'));
const SpeakingPage = lazy(() => import('../pages/speaking'));
const GroupPhonicsClassesPage = lazy(() => import('../pages/public/GroupPhonicsClassesPage'));
const GroupGrammarClassesPage = lazy(() => import('../pages/public/GroupGrammarClassesPage'));
const GroupPublicSpeakingClassesPage = lazy(() => import('../pages/public/GroupPublicSpeakingClassesPage'));
const SpeakingProgressFrameworkPage = lazy(() => import('../pages/public/SpeakingProgressFrameworkPage'));
const PhonicsClassesForKidsPage = lazy(() => import('../pages/PhonicsClassesForKidsPage'));
const BestOnlinePhonicsClassesIndiaPage = lazy(() => import('../pages/public/BestOnlinePhonicsClassesIndiaPage'));
const PhonicsAppsPreschoolersIndiaPage = lazy(() => import('../pages/public/PhonicsAppsPreschoolersIndiaPage'));
const PhonicsGamesPreschoolersPage = lazy(() => import('../pages/public/PhonicsGamesPreschoolersPage'));
const OnlinePhonicsReadingClassesPage = lazy(() => import('../pages/public/OnlinePhonicsReadingClassesPage'));
const EnglishGrammarWritingClassesPage = lazy(() => import('../pages/public/EnglishGrammarWritingClassesPage'));
const LearningGamesMarketingPage = lazy(() => import('../pages/public/LearningGamesMarketingPage'));
const LegacyFreeGamesHubRedirect = lazy(() => import('../pages/public/LegacyFreeGamesHubRedirect'));
const FreeEnglishGamesHubPage = lazy(() => import('../pages/public/FreeEnglishGamesHubPage'));
const FreeEnglishGamesCategoryPage = lazy(() => import('../pages/public/FreeEnglishGamesCategoryPage'));
const FreeEnglishGameLandingPage = lazy(() => import('../pages/public/FreeEnglishGameLandingPage'));
const FreeLetterTracingGamePage = lazy(() => import('../pages/public/FreeLetterTracingGamePage'));
const LetterTracingWithSoundsGamePage = lazy(() => import('../pages/public/LetterTracingWithSoundsGamePage'));
const FreeBalloonPopGamePage = lazy(() => import('../pages/public/FreeBalloonPopGamePage'));
const BookDemoPage = lazy(() => import('../pages/public/BookDemoPage'));
const CareersPage = lazy(() => import('../pages/public/CareersPage'));
const PreschoolTeacherJobPage = lazy(() => import('../pages/public/PreschoolTeacherJobPage'));
const LearningPartnerPage = lazy(() => import('../pages/public/LearningPartnerPage'));
const ReadingClassesForKidsPage = lazy(() => import('../pages/public/ReadingClassesForKidsPage'));
const SpokenEnglishClassesForKidsPage = lazy(() => import('../pages/public/SpokenEnglishClassesForKidsPage'));
const WritingClassesForKidsPage = lazy(() => import('../pages/public/WritingClassesForKidsPage'));
const PhonicsFeesIndiaPage = lazy(() => import('../pages/public/PhonicsFeesIndiaPage'));
const OnlineEnglishClassesForKidsPage = lazy(() => import('../pages/public/OnlineEnglishClassesForKidsPage'));
const OnlineEnglishClassesHyderabadPage = lazy(() => import('../pages/public/OnlineEnglishClassesHyderabadPage'));
const EnglishClassesFor4YearOldPage = lazy(() => import('../pages/public/EnglishClassesFor4YearOldPage'));
const EnglishClassesFor5YearOldPage = lazy(() => import('../pages/public/EnglishClassesFor5YearOldPage'));
const EnglishClassesFor6YearOldPage = lazy(() => import('../pages/public/EnglishClassesFor6YearOldPage'));
const EnglishClassesFor7To10YearOldPage = lazy(() => import('../pages/public/EnglishClassesFor7To10YearOldPage'));
const ChildNotReadingProperlyPage = lazy(() => import('../pages/public/ChildNotReadingProperlyPage'));
const SlowReaderChildHelpPage = lazy(() => import('../pages/public/SlowReaderChildHelpPage'));
const ShyChildSpeakingConfidencePage = lazy(() => import('../pages/public/ShyChildSpeakingConfidencePage'));
const ReadingFluencyProgramPage = lazy(() => import('../pages/public/ReadingFluencyProgramPage'));
const ConfidenceBuildingProgramKidsPage = lazy(() => import('../pages/public/ConfidenceBuildingProgramKidsPage'));
const EnglishFoundationProgramPage = lazy(() => import('../pages/public/EnglishFoundationProgramPage'));
const SummerCampForKidsIndiaPage = lazy(() => import('../pages/public/SummerCampForKidsIndiaPage'));
const SummerReadingProgramKidsPage = lazy(() => import('../pages/public/SummerReadingProgramKidsPage'));
const SummerSpeakingCampKidsPage = lazy(() => import('../pages/public/SummerSpeakingCampKidsPage'));
const PrivacyPolicyPage = lazy(() => import('../pages/PrivacyPolicyPage'));
const TermsAndConditionsPage = lazy(() => import('../pages/TermsAndConditionsPage'));
const RefundGuaranteePage = lazy(() => import('../pages/RefundGuaranteePage'));
const CometCourierGame = lazy(() => import('../pages/dev/CometCourierGame'));
// Parents / Help hub
const ParentsHubPage = lazy(() => import('../pages/parents/ParentsHubPage'));
const ParentGettingStarted = lazy(() => import('../pages/parents/getting-started'));
const ParentChoosingCourse = lazy(() => import('../pages/parents/choosing-course'));
const ParentScheduling = lazy(() => import('../pages/parents/scheduling'));
const ParentPaymentsPage = lazy(() => import('../pages/parents/payments'));
const ParentTracking = lazy(() => import('../pages/parents/tracking-progress'));
const ParentHomework = lazy(() => import('../pages/parents/helping-with-homework'));
const ParentPhonicsMission = lazy(() => import('../pages/parents/phonics-mission'));
const ParentReading = lazy(() => import('../pages/parents/reading-at-home'));
const ParentSpeaking = lazy(() => import('../pages/parents/speech-confidence'));
const ParentCommonMistakes = lazy(() => import('../pages/parents/common-mistakes'));

// Dashboards
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'));
const FounderDashboard = lazy(() => import('../pages/founder/FounderDashboard'));
const TeacherStudentTopicProgressPage = lazy(() => import('../pages/teacher/TeacherStudentTopicProgressPage'));
const TeacherDashboard = lazy(() => import('../pages/teacher/TeacherDashboard'));
const LessonLibraryPage = lazy(() => import('../pages/teacher/LessonLibraryPage'));
const DebugLessonLibrary = lazy(() => import('../pages/DebugLessonLibrary'));
const ParentDashboard = lazy(() => import('../pages/parent/ParentDashboard'));
const ParentProfile = lazy(() => import('../pages/parent/Profile'));
const ParentPayments = lazy(() => import('../pages/parent/Payments'));
const KidsPortal = lazy(() => import('../pages/KidsPortal'));
const LPDashboard = lazy(() => import('../pages/lp/LPDashboard'));
const SchoolPortalFoundationPage = lazy(
  () => import('../pages/school/SchoolPortalFoundationPage'),
);
const OwnedSchoolParentWorkspace = lazy(() => import('../pages/school/OwnedSchoolParentWorkspace'));
const OwnedSchoolPortalPage = lazy(() => import('../pages/school/OwnedSchoolPortalPage'));
const MessagesPage = lazy(() => import('../pages/messages/MessagesPage'));
const KidsGamesHub = lazy(() => import('../pages/KidsGamesHub'));
const KidsEnglishExcellence = lazy(() => import('../pages/KidsEnglishExcellence'));
const KidsPhonicsLibrary = lazy(() => import('../pages/KidsPhonicsLibrary'));
const KidsPhonicsMission = lazy(() => import('../pages/KidsPhonicsMission'));
const KidsBalloonPop = lazy(() => import('../pages/KidsBalloonPop'));
const SoundDetectiveGame = lazy(() => import('../pages/kids/games/phonics/SoundDetectiveGame'));
const LetterTracingGame = lazy(() => import('../pages/kids/games/phonics/LetterTracingGame'));
const LetterTracingWithSounds = lazy(() => import('../pages/kids/games/phonics/LetterTracingWithSounds'));
const Blend2LettersGame = lazy(() => import('../pages/kids/games/phonics/MyFirstWords/MyFirstWordsGame'));
const CvcWordReaderGame = lazy(() => import('../pages/kids/games/phonics/CvcWordReader/CvcWordReaderGame'));
const MakeAWordRimeGame = lazy(() => import('../pages/kids/games/phonics/CvcWordReader/MakeAWordRimeGame'));
const SentenceStepperStage4 = lazy(() => import('../pages/kids/games/phonics/SentenceStepperStage4'));
const BuildBetterSentencesReorder = lazy(() => import('../pages/kids/games/grammar/BuildBetterSentencesReorder'));
const BuildBetterSentencesFillBlank = lazy(() => import('../pages/kids/games/grammar/BuildBetterSentencesFillBlank'));
const BuildBetterSentencesChooseBetter = lazy(() => import('../pages/kids/games/grammar/BuildBetterSentencesChooseBetter'));
const BuildBetterSentencesExpandSentence = lazy(() => import('../pages/kids/games/grammar/BuildBetterSentencesExpandSentence'));
const GrammarFixSpotOneError = lazy(() => import('../pages/kids/games/grammar/GrammarFixSpotOneError'));
const GrammarFixFixOneError = lazy(() => import('../pages/kids/games/grammar/GrammarFixFixOneError'));
const GrammarFixFixFullSentence = lazy(() => import('../pages/kids/games/grammar/GrammarFixFixFullSentence'));
const GrammarFixTimedCorrection = lazy(() => import('../pages/kids/games/grammar/GrammarFixTimedCorrection'));
const CollocationBuilderMatchPairs = lazy(() => import('../pages/kids/games/grammar/CollocationBuilderMatchPairs'));
const CollocationBuilderChooseNaturalPair = lazy(() => import('../pages/kids/games/grammar/CollocationBuilderChooseNaturalPair'));
const CollocationBuilderFillSentence = lazy(() => import('../pages/kids/games/grammar/CollocationBuilderFillSentence'));
const StoryReadingGame = lazy(() => import('../pages/kids/games/reading/StoryReading/StoryReadingGame'));
const ComprehensionGame = lazy(() => import('../pages/kids/games/reading/ComprehensionGame/ComprehensionGame'));
const NewWordsFromReading = lazy(() => import('../pages/kids/games/reading/NewWordsFromReading/NewWordsFromReading'));
const WordMeaningFlashcards = lazy(() => import('../pages/kids/games/reading/WordMeaningFlashcards'));

// Payment Components (all used in /parent routes - made eager to eliminate #426)
const PaymentCallback = lazy(() => import('../pages/parent/Payments/PaymentCallback'));
const PhonePeCheckout = lazy(() => import('../pages/payments/PhonePeCheckout'));
const PhonePeCallback = lazy(() => import('../pages/payments/PhonePeCallback'));

// Layout
import Header from '../components/common/Header';
const Footer = lazy(() => import('../components/common/Footer'));
const RoleGate = lazy(() => import('../components/common/RoleGate'));
import type { Role } from '../components/common/RoleGate';
const AnalyticsTracker = lazy(() => import('../components/common/AnalyticsTracker'));
import { syncAnalyticsRoute } from '../lib/analytics';
const BackToTopButton = lazy(() => import('../components/common/BackToTopButton'));
const ConversionTracker = lazy(() => import('../components/common/ConversionTracker'));
import ScrollToTop from '../components/common/ScrollToTop';
const AssessmentRequestModal = lazy(() => import('../components/common/AssessmentRequestModal'));
import {
  buildBaseConversionParams,
  isHighIntentCtaLabel,
  isHighIntentPath,
  sanitizeLabel,
  trackBookDemoClick,
  trackConversionEvent,
} from '../lib/conversionTracking';
import { isAuthEntryRoute, isProtectedAppRoute, normalizePathname, shouldShowPublicSupportWidgets } from '../utils/publicRouteGuards';
const FloatingAssistant = lazy(() => import('../components/common/FloatingAssistant'));
const routeLoaderFallback = <div className="px-6 py-10 text-sm text-gray-600">Loading…</div>;

type DeferredIdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

const scheduleDeferredActivation = (
  activate: () => void,
  delayMs: number,
  idleTimeoutMs: number,
) => {
  const idleWindow = window as DeferredIdleWindow;
  let idleId: number | undefined;
  const timeoutId = window.setTimeout(() => {
    if (typeof idleWindow.requestIdleCallback === 'function') {
      idleId = idleWindow.requestIdleCallback(activate, { timeout: idleTimeoutMs });
      return;
    }
    activate();
  }, delayMs);

  return () => {
    window.clearTimeout(timeoutId);
    if (idleId !== undefined && typeof idleWindow.cancelIdleCallback === 'function') {
      idleWindow.cancelIdleCallback(idleId);
    }
  };
};

const isNativeCapacitorRuntime = () => {
  if (typeof window === 'undefined') return false;

  const cap = (window as any).Capacitor;
  if (cap && typeof cap.isNativePlatform === 'function') {
    try {
      return Boolean(cap.isNativePlatform());
    } catch {
      // Ignore runtime bridge errors and fall back to protocol checks.
    }
  }

  const protocol = window.location.protocol;
  return protocol === 'capacitor:' || protocol === 'ionic:';
};

const isNativeIOSCapacitorRuntime = () => {
  if (!isNativeCapacitorRuntime()) return false;
  if (typeof window === 'undefined') return false;

  const cap = (window as any).Capacitor;
  if (!cap || typeof cap.getPlatform !== 'function') return false;

  try {
    return String(cap.getPlatform()).toLowerCase() === 'ios';
  } catch {
    return false;
  }
};

const rootLandingElement = isNativeCapacitorRuntime()
  ? <Navigate to="/login" replace />
  : <HomePage />;

const ENGLISH_EXCELLENCE_SHELL_PATH = '/kids/games/english-excellence';

const resolveKidIdFromStorage = () => {
  try {
    const stored = localStorage.getItem('ts_active_kid_v1');
    return stored ? stored.trim() : '';
  } catch {
    return '';
  }
};

const buildMissionShellTarget = (
  currentSearch: string,
  explicitKidId?: string,
) => {
  const params = new URLSearchParams(currentSearch);
  const nextKidId = explicitKidId || params.get('kidId') || resolveKidIdFromStorage();
  if (nextKidId) params.set('kidId', nextKidId);
  const search = params.toString();
  return search ? `${ENGLISH_EXCELLENCE_SHELL_PATH}?${search}` : ENGLISH_EXCELLENCE_SHELL_PATH;
};

const missionShellRedirectLoader = ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  return redirect(buildMissionShellTarget(url.search));
};

const legacyKidDashboardRedirectLoader = ({ request, params }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const childId = typeof params.childId === 'string' ? params.childId : undefined;
  return redirect(buildMissionShellTarget(url.search, childId));
};

const withRoleGate = (allowedRoles: Role[], loginPath: string) => (
  <Suspense fallback={routeLoaderFallback}>
    <RoleGate
      allowedRoles={allowedRoles}
      loginPath={loginPath}
    />
  </Suspense>
);

const teacherRouteChildren: RouteObject[] = [
  { index: true, element: <TeacherDashboard /> },
  { path: 'demo-assignments', element: <Navigate to="/teacher?tab=demo-assignments" replace /> },
  { path: 'lessons', element: <Navigate to="/teacher?tab=lessons" replace /> },
  {
    path: 'students/:kidId/topic-progress',
    element: <TeacherStudentTopicProgressPage />,
  },
];

const devOnlyRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      { path: 'dev/seed-test', element: <div style={{ padding: 20 }}>Dev route working — seed-test</div> },
      { path: 'debug-lessons', element: <DebugLessonLibrary /> },
      { path: 'teacher/lessons-test', element: <LessonLibraryPage /> },
    ]
  : [];

const Layout: FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const normalizedPath = normalizePathname(location.pathname);
  const isNativeRuntime = isNativeCapacitorRuntime();
  const hideNativeAuthChrome = isNativeRuntime && isAuthEntryRoute(normalizedPath);
  // Both public spelling play variants are immersive, distraction-free games.
  // Keep global site chrome on the canonical landing page only.
  const focusParams = new URLSearchParams(location.search);
  const isSpellingPlayFocus =
    normalizedPath === '/free-spelling-game-for-kids' &&
    focusParams.get('play') === '1';
  // Keep the protected/public theme boundary independent of the optional
  // public spelling focus view; only its chrome is suppressed during play.
  const hideMarketingChrome = isProtectedAppRoute(normalizedPath) || hideNativeAuthChrome;
  const suppressMarketingChrome = hideMarketingChrome || isSpellingPlayFocus;
  const hideSupportWidgets =
    !shouldShowPublicSupportWidgets(normalizedPath) || hideNativeAuthChrome || isSpellingPlayFocus;
  const isContactPage = normalizedPath === '/contact';
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  // The booking form owns the interaction surface while it is open. The
  // standalone /book-demo page always displays that form, so floating
  // assistance must not overlap its inputs or submit button either.
  const assessmentOwnsViewport = normalizedPath === '/book-demo' || isAssessmentModalOpen;
  const [showDeferredChrome, setShowDeferredChrome] = useState(false);
  const [showDeferredSupportWidgets, setShowDeferredSupportWidgets] = useState(false);
  const [hideHomepageBottomWidgets, setHideHomepageBottomWidgets] = useState(false);

  useEffect(() => {
    if (suppressMarketingChrome || normalizedPath === '/book-demo') {
      setIsAssessmentModalOpen(false);
      return;
    }

    const params = new URLSearchParams(location.search);
    if (params.get('book') === '1') {
      setIsAssessmentModalOpen(true);
    }
  }, [suppressMarketingChrome, location.search, normalizedPath]);

  useEffect(() => {
    if (suppressMarketingChrome) {
      setShowDeferredChrome(false);
      return;
    }

    const isMobileViewport = window.matchMedia('(max-width: 767px)').matches;
    const connection = (navigator as any)?.connection;
    const effectiveType =
      typeof connection?.effectiveType === 'string' ? connection.effectiveType.toLowerCase() : '';
    const isConstrainedNetwork =
      Boolean(connection?.saveData) || effectiveType === 'slow-2g' || effectiveType === '2g';
    const activationDelayMs = isMobileViewport
      ? isConstrainedNetwork ? 8200 : 6200
      : isConstrainedNetwork ? 14000 : 11000;

    return scheduleDeferredActivation(
      () => setShowDeferredChrome(true),
      activationDelayMs,
      2500,
    );
  }, [suppressMarketingChrome]);

  useEffect(() => {
    if (suppressMarketingChrome || hideSupportWidgets) {
      setShowDeferredSupportWidgets(false);
      return;
    }

    const isDesktopViewport = window.matchMedia('(min-width: 768px)').matches;
    const fallbackDelayMs = isDesktopViewport ? 16000 : 22000;
    const connection = (navigator as any)?.connection;
    const effectiveType =
      typeof connection?.effectiveType === 'string' ? connection.effectiveType.toLowerCase() : '';
    const isConstrainedNetwork =
      Boolean(connection?.saveData) || effectiveType === 'slow-2g' || effectiveType === '2g';
    const activationDelayMs = isConstrainedNetwork ? fallbackDelayMs + 8000 : fallbackDelayMs;

    return scheduleDeferredActivation(
      () => setShowDeferredSupportWidgets(true),
      activationDelayMs,
      4000,
    );
  }, [suppressMarketingChrome, hideSupportWidgets]);

  // Keep fixed support controls away from the final homepage booking CTA and footer.
  // This is homepage-only: specialist pages retain their existing support widgets.
  useEffect(() => {
    if (normalizedPath !== '/' || hideMarketingChrome) {
      setHideHomepageBottomWidgets(false);
      return;
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const bookingSection = document.getElementById('homepage-final-invitation');
      const nearFinalBooking = Boolean(
        bookingSection && bookingSection.getBoundingClientRect().top < window.innerHeight - 48,
      );
      setHideHomepageBottomWidgets((wasHidden) =>
        wasHidden === nearFinalBooking ? wasHidden : nearFinalBooking
      );
    };
    const onScrollOrResize = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    onScrollOrResize();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [suppressMarketingChrome, normalizedPath]);

  const closeAssessmentModal = useCallback(() => {
    setIsAssessmentModalOpen(false);
    const params = new URLSearchParams(location.search);
    if (params.get('book') === '1') {
      params.delete('book');
      navigate(
        {
          pathname: location.pathname,
          search: params.toString() ? `?${params.toString()}` : '',
        },
        { replace: true }
      );
    }
  }, [location.pathname, location.search, navigate]);

  // The shared commercial floating CTA is mounted on document.body, outside
  // React's click-capture boundary. Give it an explicit, tracked modal action.
  useEffect(() => {
    if (suppressMarketingChrome || normalizedPath === '/book-demo') return;

    const handleFloatingAssessmentRequest = (event: Event) => {
      event.preventDefault();
      const label = 'Book free assessment';
      trackBookDemoClick(label);
      if (isHighIntentPath(location.pathname) && isHighIntentCtaLabel(label)) {
        trackConversionEvent('high_intent_page_cta_click', {
          ...buildBaseConversionParams(location.pathname),
          cta_label: label,
          destination_path: '/book-demo',
        });
      }
      setIsAssessmentModalOpen(true);

      const params = new URLSearchParams(location.search);
      if (params.get('book') !== '1') {
        params.set('book', '1');
        navigate(
          { pathname: location.pathname, search: `?${params.toString()}` },
          { replace: true }
        );
      }
    };

    window.addEventListener('tinysteps:open-assessment', handleFloatingAssessmentRequest);
    return () => window.removeEventListener('tinysteps:open-assessment', handleFloatingAssessmentRequest);
  }, [suppressMarketingChrome, location.pathname, location.search, navigate, normalizedPath]);

  const handlePublicBookingIntercept = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (suppressMarketingChrome || normalizedPath === '/book-demo') return;

      const target = event.target;
      if (!(target instanceof HTMLElement)) return;

      const node = target.closest('a,button') as HTMLElement | null;
      if (!node) return;
      if (node.getAttribute('data-no-booking-intercept') === '1') return;
      if (node.closest('[data-floating-assistant="1"]')) return;
      if (node.closest('form')) return;

      const label = sanitizeLabel(node.getAttribute('data-cta-label') || node.getAttribute('aria-label') || node.textContent || '');
      const href = node instanceof HTMLAnchorElement ? (node.getAttribute('href') || '') : '';
      const normalizedHref = href.toLowerCase();

      // Group-class registration has its own preselected form and must navigate
      // to /book-demo?format=small_group&program=..., not open the generic
      // one-to-one booking modal. Honour this even if a CTA loses its opt-out.
      if (node instanceof HTMLAnchorElement && href) {
        const destination = new URL(href, window.location.origin);
        if (
          destination.origin === window.location.origin
          && destination.pathname.replace(/\/+$/, '') === '/book-demo'
          && destination.searchParams.get('format') === 'small_group'
        ) return;
      }

      const bookingByHref =
        normalizedHref.includes('/book-demo') ||
        normalizedHref.includes('book=1') ||
        normalizedHref.includes('#book-assessment');
      const bookingByLabel = /book\s*(free\s*)?(assessment|demo)|book assessment|book demo|get in touch/i.test(label);

      if (!bookingByHref && !bookingByLabel) return;

      event.preventDefault();
      event.stopPropagation();

      if (!href && bookingByLabel) {
        const baseParams = buildBaseConversionParams(location.pathname);

        trackBookDemoClick(label || 'book_assessment');

        if (isHighIntentPath(location.pathname) && isHighIntentCtaLabel(label || '')) {
          trackConversionEvent('high_intent_page_cta_click', {
            ...baseParams,
            cta_label: label || 'Book assessment',
            destination_path: '/book-demo',
          });
        }
      }

      setIsAssessmentModalOpen(true);

      const params = new URLSearchParams(location.search);
      if (params.get('book') !== '1') {
        params.set('book', '1');
        navigate(
          {
            pathname: location.pathname,
            search: `?${params.toString()}`,
          },
          { replace: true }
        );
      }
    },
    [suppressMarketingChrome, location.pathname, location.search, navigate, normalizedPath]
  );

  return (
    <div
      onClickCapture={handlePublicBookingIntercept}
      data-ts-surface={hideMarketingChrome ? 'app' : isContactPage ? undefined : 'public'}
      className={`min-h-screen ${isContactPage ? 'bg-[#060a16]' : 'bg-[#F4F8FF]'}`}
    >
      {!suppressMarketingChrome ? (
        <Suspense fallback={null}>
          {showDeferredChrome ? <ConversionTracker /> : null}
        </Suspense>
      ) : null}
      <ScrollToTop />
      {!suppressMarketingChrome ? <Header /> : null}
      <main
        className={
          isSpellingPlayFocus
            ? 'min-h-screen bg-[#05010f] p-0'
            : isContactPage
              ? `${suppressMarketingChrome ? '' : 'pt-0'} pb-0 min-h-0`
            : normalizedPath === '/'
              ? 'min-h-screen bg-[#F4F8FF] pb-0 pt-0'
              : `min-h-screen pb-16 ${suppressMarketingChrome ? '' : 'pt-8 md:pt-12 lg:pt-16'}`
        }
      >
        <Suspense fallback={routeLoaderFallback}>
          <Outlet />
        </Suspense>
      </main>
      {!suppressMarketingChrome ? (
        <Suspense fallback={null}><AnalyticsTracker /></Suspense>
      ) : null}
      {!suppressMarketingChrome && showDeferredChrome ? (
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      ) : null}
      {!hideSupportWidgets && showDeferredSupportWidgets && !assessmentOwnsViewport ? (
        <Suspense fallback={null}>
          <FloatingAssistant suppressDock={hideHomepageBottomWidgets} />
          {!hideHomepageBottomWidgets ? <BackToTopButton /> : null}
        </Suspense>
      ) : null}
      {!suppressMarketingChrome && normalizedPath !== '/book-demo' && isAssessmentModalOpen ? (
        <Suspense fallback={null}>
          <AssessmentRequestModal isOpen={isAssessmentModalOpen} onClose={closeAssessmentModal} />
        </Suspense>
      ) : null}
    </div>
  );
};

// Exact published routes only; draft wildcard routes exist solely in local development.
const SchoolWebsitePreviewPage = lazy(() => import('../pages/public/schools/SchoolWebsitePreviewPage'));

const router = createBrowserRouter(
  [
    ...(import.meta.env.DEV ? [
      { path: 'schools', element: <Suspense fallback={null}><SchoolWebsitePreviewPage /></Suspense> },
      { path: 'schools/:campusSlug', element: <Suspense fallback={null}><SchoolWebsitePreviewPage /></Suspense> },
      { path: 'schools/:campusSlug/:section', element: <Suspense fallback={null}><SchoolWebsitePreviewPage /></Suspense> },
    ] : SCHOOL_PRODUCTION_RENDERED_PATHS.map(path => ({
      path: path.slice(1),
      element: <Suspense fallback={null}><SchoolWebsitePreviewPage publishedPath={path} /></Suspense>,
      errorElement: <PublicRouteErrorElement />,
    }))),
    { path: 'schools/dundigal/careers', element: <Suspense fallback={null}><PreschoolTeacherJobPage listing /></Suspense>, errorElement: <PublicRouteErrorElement /> },
    { path: 'schools/dundigal/careers/preschool-teacher', element: <Suspense fallback={null}><PreschoolTeacherJobPage /></Suspense>, errorElement: <PublicRouteErrorElement /> },
    // Public chrome-less seasonal route (renders without main Layout/header)
    { path: 'seasonal/christmas-tree', element: <ChristmasTreeDecoratePublic /> },
    { path: 'dev/comet-courier', element: <CometCourierGame /> },
    {
      element: <Layout />,
      errorElement: <PublicRouteErrorElement />,
      children: [
        // ---------- Public marketing site ----------
        { index: true, element: rootLandingElement },
        { path: 'blog', element: <BlogPage /> },
        { path: 'blog/phonics-for-parents-guide', element: <PhonicsForParentsResearchPage /> },
        { path: 'blog/week-1-phonics-satpin-launch', element: <Week1SatpinLaunchPage /> },
        { path: 'blog/week-7-grammar-nouns-to-paragraphs', element: <Week7GrammarNounsToParagraphsPage /> },
        { path: 'blog/week-12-speaking-confidence-seeds', element: <Week12SpeakingConfidenceSeedsPage /> },
        { path: 'blog/what-is-jolly-phonics-and-is-it-the-best-way-to-teach-reading', element: <WhatIsJollyPhonicsBestWayPage /> },
        { path: 'blog/:slug', element: <BlogPostPage /> },
        { path: 'pricing', element: <PricingPage /> },
        { path: 'sitemap', element: <SitemapPage /> },
        { path: 'contact', element: <ContactPage /> },
        { path: 'why-tiny-steps', element: <WhyTinyStepsPage /> },
        { path: 'learning-partner', element: <LearningPartnerPage /> },
        { path: 'team', element: <TeamPage /> },
        { path: 'team/vannala-ravali-priya', element: <FounderPriyaPage /> },
        { path: 'class-samples', element: <ClassSamplesPage /> },
        { path: 'testimonials', element: <TestimonialsPage /> },
        { path: 'careers', element: <CareersPage /> },
        { path: 'careers/preschool-teacher-dundigal', element: <Navigate to="/schools/dundigal/careers/preschool-teacher" replace /> },
        { path: 'courses', element: <CoursesPage /> },
        { path: 'group-phonics-classes-for-kids', element: <GroupPhonicsClassesPage /> },
        { path: 'group-grammar-classes-for-kids', element: <GroupGrammarClassesPage /> },
        { path: 'group-public-speaking-classes-for-kids', element: <GroupPublicSpeakingClassesPage /> },
        { path: 'courses/phonics-foundations', element: <Navigate to="/courses/phonics-foundation" replace /> },
        { path: 'courses/phonics', element: <Navigate to="/courses/phonics-foundation" replace /> },
        { path: 'courses/phonics/', element: <Navigate to="/courses/phonics-foundation" replace /> },
        { path: 'courses/grammar-essentials', element: <Navigate to="/courses/grammar" replace /> },
        { path: 'courses/basic-grammar', element: <Navigate to="/courses/grammar" replace /> },
        { path: 'courses/advanced-grammar', element: <Navigate to="/courses/grammar-mastery" replace /> },
        { path: 'courses/basic-public-speaking', element: <Navigate to="/courses/public-speaking-foundations" replace /> },
        { path: 'courses/basic-public-speaking/', element: <Navigate to="/courses/public-speaking-foundations" replace /> },
        { path: 'courses/advanced-public-speaking', element: <Navigate to="/courses/public-speaking-excellence" replace /> },
        { path: 'courses/advanced-public-speaking/', element: <Navigate to="/courses/public-speaking-excellence" replace /> },
        { path: 'courses/public-speaking', element: <Navigate to="/courses/public-speaking-foundations" replace /> },
        { path: 'courses/public-speaking/', element: <Navigate to="/courses/public-speaking-foundations" replace /> },
        { path: 'courses/:slug', element: <CourseDetailPage /> },
        { path: 'curriculum', element: <CurriculumPage /> },
        { path: 'privacy-policy', element: <PrivacyPolicyPage /> },
        { path: 'terms-and-conditions', element: <TermsAndConditionsPage /> },
        { path: 'refund-guarantee', element: <RefundGuaranteePage /> },
        { path: 'how-it-works', element: <Navigate to="/curriculum" replace /> },
        // Legacy legal URL aliases -> canonical
        { path: 'privacy', element: <Navigate to="/privacy-policy" replace /> },
        { path: 'privacy.html', element: <Navigate to="/privacy-policy" replace /> },
        { path: 'terms.html', element: <Navigate to="/terms-and-conditions" replace /> },
        { path: 'terms-of-service', element: <Navigate to="/terms-and-conditions" replace /> },
        // Legacy blog short URLs -> canonical slugs
        { path: 'blog/week3', element: <Navigate to="/blog/week-3-phonics-tricky-words" replace /> },
        { path: 'blog/week6', element: <Navigate to="/blog/week-6-phonics-comprehension" replace /> },
        { path: 'blog/week7', element: <Navigate to="/blog/week-7-grammar-nouns-to-paragraphs" replace /> },
        { path: 'blog/week8', element: <Navigate to="/blog/week-8-grammar-tenses" replace /> },
        { path: 'blog/week9', element: <Navigate to="/blog/week-9-grammar-conjunctions" replace /> },
        { path: 'blog/week10', element: <Navigate to="/blog/week-10-grammar-subject-verb" replace /> },
        { path: 'blog/week1', element: <Navigate to="/blog/week-1-phonics-satpin-launch" replace /> },
        { path: 'blog/week2', element: <Navigate to="/blog/week-2-phonics-blending-club" replace /> },
        { path: 'blog/week4', element: <Navigate to="/blog/week-4-phonics-long-vowels" replace /> },
        { path: 'blog/week5', element: <Navigate to="/blog/week-5-phonics-r-controlled" replace /> },
        { path: 'blog/week6.html', element: <Navigate to="/blog/week-6-phonics-comprehension" replace /> },
        { path: 'blog/week8.html', element: <Navigate to="/blog/week-8-grammar-tenses" replace /> },
        // Legacy /main aliases are served as permanent Firebase redirects (no duplicate SPA routes).
        { path: 'resources', element: <ResourcesPage /> },
        { path: 'resources/phonics', element: <SubjectResourcesPage subject="phonics" /> },
        { path: 'resources/phonics/:slug', element: <PhonicsKnowledgePage /> },
        { path: 'resources/grammar', element: <SubjectResourcesPage subject="grammar" /> },
        { path: 'resources/grammar/:slug', element: <GrammarKnowledgePage /> },
        { path: 'resources/vocabulary', element: <VocabularyHubPage /> },
        { path: 'resources/vocabulary/:slug', element: <VocabularyKnowledgePage /> },
        { path: 'resources/speaking', element: <SubjectResourcesPage subject="speaking" /> },
        // Parents / Help hub
        { path: 'parents', element: <ParentsHubPage /> },
        { path: 'parents/getting-started', element: <ParentGettingStarted /> },
        { path: 'parents/choosing-course', element: <ParentChoosingCourse /> },
        { path: 'parents/scheduling', element: <ParentScheduling /> },
        { path: 'parents/payments', element: <ParentPaymentsPage /> },
        { path: 'parents/tracking-progress', element: <ParentTracking /> },
        { path: 'parents/helping-with-homework', element: <ParentHomework /> },
        { path: 'parents/phonics-mission', element: <ParentPhonicsMission /> },
        { path: 'parents/reading-at-home', element: <ParentReading /> },
        { path: 'parents/speech-confidence', element: <ParentSpeaking /> },
        { path: 'parents/common-mistakes', element: <ParentCommonMistakes /> },
        { path: 'why-us', element: <Navigate to="/why-tiny-steps" replace /> },
        { path: 'faq', element: <FAQPage /> },
        { path: 'summer-english-camp-2026', element: <Navigate to="/summer-camps" replace /> },
        { path: 'online-phonics-reading-classes', element: <OnlinePhonicsReadingClassesPage /> },
        { path: 'english-grammar-writing-classes', element: <EnglishGrammarWritingClassesPage /> },
        { path: 'english-grammar-writing-classes/', element: <EnglishGrammarWritingClassesPage /> },
        { path: 'public-speaking-communication-kids', element: <Navigate to="/speaking" replace /> },
        { path: 'public-speaking-communication-kids/', element: <Navigate to="/speaking" replace /> },
        { path: 'best-online-phonics-classes-india', element: <Navigate to="/best-online-phonics-classes-for-kids-in-india" replace /> },
        { path: 'best-online-phonics-classes-for-kids-in-india', element: <BestOnlinePhonicsClassesIndiaPage /> },
        { path: 'phonics-apps-for-preschoolers-india', element: <PhonicsAppsPreschoolersIndiaPage /> },
        { path: 'phonics-games-for-preschoolers', element: <PhonicsGamesPreschoolersPage /> },
        { path: 'phonics-learning-games', element: <LearningGamesMarketingPage /> },
        { path: 'free-games-for-kids', element: <LegacyFreeGamesHubRedirect /> },
        { path: 'free-english-games-for-kids', element: <FreeEnglishGamesHubPage /> },
        { path: 'free-phonics-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-letter-sound-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-word-building-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-sentence-building-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-reading-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-grammar-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-speaking-games-for-kids', element: <FreeEnglishGamesCategoryPage /> },
        { path: 'free-letter-sounds-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-sound-listening-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-word-building-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-spelling-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-sentence-making-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-reading-fluency-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-grammar-practice-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-speaking-practice-game-for-kids', element: <FreeEnglishGameLandingPage /> },
        { path: 'free-letter-tracing-game-for-kids', element: <FreeLetterTracingGamePage /> },
        { path: 'letter-tracing-with-sounds-game', element: <LetterTracingWithSoundsGamePage /> },
        { path: 'free-letter-tracing-with-sounds-game-for-kids', element: <Navigate to="/letter-tracing-with-sounds-game" replace /> },
        { path: 'free-balloon-pop-phonics-game-for-kids', element: <FreeBalloonPopGamePage /> },
        { path: 'free-phonics-balloon-pop-game-for-kids', element: <Navigate to="/free-balloon-pop-phonics-game-for-kids" replace /> },
        { path: 'free-games/word-meaning-flashcards', element: <WordMeaningFlashcards /> },
        { path: 'reading-classes-for-kids', element: <ReadingClassesForKidsPage /> },
        { path: 'spoken-english-classes-for-kids', element: <Navigate to="/spoken-english-classes-for-kids-online" replace /> },
        { path: 'spoken-english-classes-for-kids/', element: <Navigate to="/spoken-english-classes-for-kids-online" replace /> },
        { path: 'spoken-english-classes-for-kids-online', element: <SpokenEnglishClassesForKidsPage /> },
        { path: 'writing-classes-for-kids', element: <WritingClassesForKidsPage /> },
        { path: 'phonics-fees-india', element: <PhonicsFeesIndiaPage /> },
        { path: 'online-english-classes-for-kids', element: <OnlineEnglishClassesForKidsPage /> },
        { path: 'online-english-classes-hyderabad', element: <OnlineEnglishClassesHyderabadPage /> },
        { path: 'english-classes-for-4-year-old', element: <EnglishClassesFor4YearOldPage /> },
        { path: 'english-classes-for-5-year-old', element: <EnglishClassesFor5YearOldPage /> },
        { path: 'english-classes-for-6-year-old', element: <EnglishClassesFor6YearOldPage /> },
        { path: 'english-classes-for-7-10-year-old', element: <EnglishClassesFor7To10YearOldPage /> },
        { path: 'child-not-reading-properly', element: <ChildNotReadingProperlyPage /> },
        { path: 'slow-reader-child-help', element: <SlowReaderChildHelpPage /> },
        { path: 'shy-child-speaking-confidence', element: <ShyChildSpeakingConfidencePage /> },
        { path: 'reading-fluency-program', element: <ReadingFluencyProgramPage /> },
        { path: 'confidence-building-program-kids', element: <ConfidenceBuildingProgramKidsPage /> },
        { path: 'english-foundation-program', element: <EnglishFoundationProgramPage /> },
        { path: 'summer-camp-for-kids-india', element: <SummerCampForKidsIndiaPage /> },
        { path: 'summer-reading-program-kids', element: <SummerReadingProgramKidsPage /> },
        { path: 'summer-speaking-camp-kids', element: <SummerSpeakingCampKidsPage /> },
        { path: 'summer-camps', element: <SummerCampsPage /> },
        { path: 'summer-camps/:programSlug/:batchSlug', element: <SummerCampProgramPage /> },
        { path: 'summer-camps/:programSlug', element: <SummerCampProgramPage /> },
        { path: 'phonics-classes-for-kids', element: <PhonicsClassesForKidsPage /> },
        { path: 'phonics-classes-for-kids/', element: <PhonicsClassesForKidsPage /> },
        { path: 'phonics', element: <PhonicsPage /> },
        { path: 'phonics/age-3', element: <PhonicsByAgePage age={3} /> },
        { path: 'phonics/age-4', element: <PhonicsByAgePage age={4} /> },
        { path: 'phonics/age-5', element: <PhonicsByAgePage age={5} /> },
        { path: 'phonics/age-6', element: <PhonicsByAgePage age={6} /> },
        { path: 'grammar', element: <GrammarPage /> },
        { path: 'speaking', element: <SpeakingPage /> },
        { path: 'speaking-progress-framework', element: <SpeakingProgressFrameworkPage /> },
        { path: 'games', element: <Navigate to="/games/english-excellence" replace /> },
        // Public marketing entry for English Excellence games + subscription plans
        { path: 'games/english-excellence', element: <LearningGamesMarketingPage /> },
        { path: 'for-schools', element: <ForSchoolsPage /> },
        { path: 'book-demo', element: <BookDemoPage /> },

        // ---------- Public auth routes ----------
        { path: 'login', element: <LoginPage /> },
        { path: 'surya/login', element: <Login /> },
        { path: 'founder/login', element: <LoginPage /> },
        { path: 'admin/login', element: <Navigate to="/surya/login" replace /> },
        { path: 'Surya/login', element: <Navigate to="/surya/login" replace /> },

        { path: 'teacher/login', element: <LoginPage /> },
        { path: 'parent/login', element: <LoginPage /> },
        { path: 'learning-partner/login', element: <LoginPage /> },
        { path: 'learningpartner/login', element: <LoginPage /> }, // alias
        { path: 'school/login', element: <LoginPage /> },
        { path: 'school/owned/login', element: <LoginPage /> },

        { path: 'kid/login', element: <Navigate to="/login" replace /> },
        { path: 'unauthorized', element: <UnauthorizedPage /> },

        ...devOnlyRoutes,
        // Canonicalize legacy child entry paths to English Excellence Mission
        { path: '/kids', loader: missionShellRedirectLoader },
        { path: '/kids/games', loader: missionShellRedirectLoader },

        // ---------- Admin area – ONLY under /surya ----------
        {
          path: 'surya',
          element: withRoleGate(['admin'], '/surya/login'),
          children: [
            { index: true, element: <AdminDashboard /> },
            { path: 'analytics', element: <AdminDashboard /> },
            { path: 'attendance-corrections', element: <Navigate to="/surya?tab=attendance-corrections" replace /> },
            { path: 'attendance-validation', element: <Navigate to="/surya?tab=attendance-validation" replace /> },
            { path: 'attendance-validation/advanced', element: <AdminDashboard /> },
            { path: 'attendance-validation/:parentId', element: <AdminDashboard /> },
            { path: 'leads', element: <Navigate to="/surya?tab=leads" replace /> },
            { path: 'class-samples', element: <Navigate to="/surya?tab=class-samples" replace /> },
            { path: 'testimonials', element: <Navigate to="/surya?tab=testimonials" replace /> },
          ],
        },
        { path: 'admin/attendance-corrections', element: <Navigate to="/surya?tab=attendance-corrections" replace /> },
        { path: 'admin/attendance-validation', element: <Navigate to="/surya?tab=attendance-validation" replace /> },
        { path: 'admin', element: <Navigate to="/surya/login" replace /> },
        { path: 'Surya', element: <Navigate to="/surya" replace /> },

        // ---------- Founder portal ----------
        {
          path: 'founder',
          element: withRoleGate(['founder'], '/founder/login'),
          children: [
            { index: true, element: <FounderDashboard /> },
          ],
        },

        // ---------- Internal messaging ----------
        {
          path: 'messages',
          element: withRoleGate(['admin', 'teacher', 'parent', 'learningPartner'], '/login'),
          children: [
            { index: true, element: <MessagesPage /> },
            { path: ':threadId', element: <MessagesPage /> },
          ],
        },

        // ---------- Teacher dashboard ----------
        {
          path: 'teacher',
          element: withRoleGate(['teacher'], '/login'),
          children: teacherRouteChildren,
        },
        // Teacher routes with :teacherId param (supports sidebar links)
        {
          path: 'teacher/:teacherId',
          element: withRoleGate(['teacher'], '/login'),
          children: teacherRouteChildren,
        },
        // Legacy public /teachers URL should resolve to the canonical team page
        { path: 'teachers', element: <Navigate to="/team" replace /> },

        // ---------- Parent dashboard + payments ----------
        {
          path: 'parent',
          element: withRoleGate(['parent'], '/login'),
          children: [
            { index: true, element: <ParentDashboard /> },
            { path: 'profile', element: <ParentProfile /> },
            { path: 'payments', element: <ParentPayments /> },
            { path: 'kids', element: <ParentDashboard /> },
            { path: 'school', element: <OwnedSchoolParentWorkspace /> },
            { path: 'payments/:invoiceId', element: <PhonePeCheckout /> },
            { path: 'payments/callback', element: <PaymentCallback /> },
            { path: 'payments/phonepe-callback', element: <PhonePeCallback /> },
          ],
        },

        // ---------- Kids Portal (standalone, kid-friendly) ----------
        {
          path: 'kids',
          element: withRoleGate(['kid', 'parent'], '/login'),
          children: [
            { index: true, loader: missionShellRedirectLoader },
            // Legacy kids shell paths retained as aliases only.
            { path: 'portal', element: <KidsPortal /> },
            { path: 'games', loader: missionShellRedirectLoader },
            { path: 'games/hub', element: <KidsGamesHub /> },
            { path: 'games/english-excellence', element: <KidsEnglishExcellence /> },
            {
              path: 'games/comet-courier',
              element: isNativeIOSCapacitorRuntime()
                ? <Navigate to="/kids/games/english-excellence" replace />
                : <CometCourierGame />,
            },
            { path: 'games/phonics', element: <KidsPhonicsLibrary /> },
            { path: 'games/phonics/letter-sound', element: <KidsPhonicsMission /> },
            { path: 'games/phonics/balloon-pop', element: <KidsBalloonPop /> },
            { path: 'games/phonics/letter-tracing', element: <LetterTracingGame /> },
            { path: 'games/phonics/letter-tracing-sounds', element: <LetterTracingWithSounds /> },
            { path: 'games/phonics/my-first-words', element: <Blend2LettersGame /> },
            { path: 'games/phonics/cvc-word-reader', element: <CvcWordReaderGame /> },
            { path: 'games/phonics/cvc-word-reader/make-a-word', element: <MakeAWordRimeGame /> },
            { path: 'games/phonics/spelling-practice', element: <MakeAWordRimeGame /> },
            { path: 'games/phonics/sentence-stepper', element: <SentenceStepperStage4 /> },
            { path: 'games/grammar/build-better-sentences', element: <BuildBetterSentencesReorder /> },
            { path: 'games/grammar/build-better-sentences/fill-missing-word', element: <BuildBetterSentencesFillBlank /> },
            { path: 'games/grammar/build-better-sentences/choose-better-sentence', element: <BuildBetterSentencesChooseBetter /> },
            { path: 'games/grammar/build-better-sentences/expand-sentence', element: <BuildBetterSentencesExpandSentence /> },
            { path: 'games/grammar/grammar-fix/spot-one-error', element: <GrammarFixSpotOneError /> },
            { path: 'games/grammar/grammar-fix/fix-one-error', element: <GrammarFixFixOneError /> },
            { path: 'games/grammar/grammar-fix/fix-full-sentence', element: <GrammarFixFixFullSentence /> },
            { path: 'games/grammar/grammar-fix/timed-correction', element: <GrammarFixTimedCorrection /> },
            { path: 'games/grammar/collocation-builder/match-pairs', element: <CollocationBuilderMatchPairs /> },
            { path: 'games/grammar/collocation-builder/choose-natural-pair', element: <CollocationBuilderChooseNaturalPair /> },
            { path: 'games/grammar/collocation-builder/fill-sentence', element: <CollocationBuilderFillSentence /> },
            { path: 'games/reading/story-reading', element: <StoryReadingGame /> },
            { path: 'games/reading/comprehension', element: <ComprehensionGame /> },
            { path: 'games/reading/new-words', element: <NewWordsFromReading /> },
            { path: 'games/reading/word-meaning-flashcards', element: <WordMeaningFlashcards /> },
            { path: 'games/grammar', loader: missionShellRedirectLoader },
            { path: 'games/speaking', loader: missionShellRedirectLoader },
            { path: 'games/phonics/sound-detective', element: <SoundDetectiveGame /> },
          ],
        },

        // ---------- Learning Partner dashboard ----------
        {
          path: 'learning-partner/dashboard',
          element: withRoleGate(['learningPartner'], '/login'),
          children: [{ index: true, element: <LPDashboard /> }],
        },
        { path: 'learningpartner', element: <Navigate to="/learning-partner" replace /> },
        { path: 'learningpartner/dashboard', element: <Navigate to="/learning-partner/dashboard" replace /> },

        // ---------- School Partnership foundation ----------
        {
          path: 'school',
          element: withRoleGate(['schoolAdmin'], '/school/login'),
          children: [
            {
              index: true,
              element: <SchoolPortalFoundationPage />,
            },
          ],
        },

        // Owned-school authority is a scoped canonical membership, not a global portal role.
        { path: 'school/owned', element: <OwnedSchoolPortalPage /> },

        // ---------- Misc aliases ----------
        { path: 'kid', element: <Navigate to="/kids/games/english-excellence" replace /> },
        { path: 'kids/:childId/dashboard', loader: legacyKidDashboardRedirectLoader },

        // Topics seeding page removed from admin routes
      ],
    },
  ],
  {
    future: {
      v7_startTransition: true,
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);

// Observe committed and pending destinations even on chrome-less routes.
router.subscribe((state) => {
  syncAnalyticsRoute(state.navigation.location?.pathname ?? state.location.pathname);
});

export default router;