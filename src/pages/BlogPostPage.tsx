// @ts-nocheck
import { isAnalyticsMeasurementEligible } from '../lib/analyticsConsent';
import { lazy, Suspense, useEffect, useMemo, useState, useRef, useSyncExternalStore } from 'react';
import { getAnalyticsPreference, isAnalyticsPreferenceSurface, subscribeAnalyticsPreference } from '../lib/analytics';
import { applySeo } from '../lib/seo';
import { shouldNoindexBlogSlug } from '../lib/blogIndexingPolicy.js';
import { formatBlogDate, isoDateFromYMD } from '../lib/date';
import type { FC } from 'react';
import { useParams, Link } from 'react-router-dom';
import { blogPosts } from '../content/blog';
import {
  buildBlogAuthorSchema,
  getBlogEvidenceSummary,
  resolveBlogAuthor,
} from '../content/blog/shared/editorialTrust';
import { resolveBlogHero } from '../content/blog/shared/heroFamilies';
import {
  BLOG_ID,
  buildBlogAboutSchema,
  buildBlogKeywords,
  extractExternalCitationUrls,
  getBlogArticleId,
  getBlogTechnicalAuthority,
  getBlogWebPageId,
} from '../content/blog/shared/technicalAuthority';
import { getBlogConversionConfig } from '../content/blog/shared/conversionFamilies';
import { ORGANIZATION_ID, PUBLIC_FACTS, SITE_ORIGIN } from '../lib/schemas';
import { buildBlogDemoPath, captureBlogArticleContext, captureBlogCtaContext } from '../lib/blogLeadAttribution';
import { trackBlogArticleView, trackBlogCtaClick, trackBlogProgramClick } from '../lib/blogConversionTracking';
import AboutAuthor from '../components/AboutAuthor';
import ParentsAlsoAsk from '../components/ParentsAlsoAsk';
import BlogConversionCard from '../components/blog/BlogConversionCard';
import ResearchArticleHero from '../components/blog/ResearchArticleHero';
import AuthorityBlogExperience from '../components/blog/AuthorityBlogExperience';
import AuthorityBlogSidebar from '../components/blog/AuthorityBlogSidebar';
import SatpinGuideSidebar from '../components/blog/SatpinGuideSidebar';
import KnowledgeBreadcrumbs from '../components/common/KnowledgeBreadcrumbs';
import { buildBreadcrumbListSchema, buildSpeakableSpecification, getBreadcrumbTrail } from '../lib/breadcrumbAeoGeoRegistry.js';

const SatpinGuideExperience = lazy(() => import('../components/blog/SatpinGuideExperience'));
// Meta removed — use applySeo as single source of truth

const CATEGORY_ARTICLE_CONFIG = {
  Phonics: {
    primaryAction: { label: 'Explore Tiny Steps phonics classes', to: '/phonics' },
    secondaryAction: { label: 'Book a free phonics assessment', to: '/book-demo' },
    learningPathIntro:
      'Continue with a structured phonics pathway, or review the full learning roadmap before choosing the next program.',
    learningPathLinks: [
      { label: 'Structured phonics program', to: '/phonics' },
      { label: 'Full learning roadmap', to: '/curriculum' },
      { label: 'Choose the right course', to: '/courses' },
    ],
    searchPainPoints: [
      'My child knows letters but still cannot blend words.',
      'I need a simple phonics routine that fits real home life.',
      'Reading practice feels harder than it should at this stage.',
      'I want to know what progress should look like next.',
    ],
    heroPoints: [
      {
        label: 'Best for',
        value: 'Decoding and blending support',
        detail: 'Useful for parents working on sounds, CVC words, tricky words, and calmer reading routines.',
      },
      {
        label: 'Use this when',
        value: 'Reading feels stuck',
        detail: 'A practical route for families who want progress without turning phonics into pressure.',
      },
      {
        label: 'Next best route',
        value: 'Phonics Mission',
        detail: 'Pair this article with the 7-day home phonics plan if you want a stronger weekly routine.',
      },
    ],
    sidebarTitle: 'Need a home phonics plan?',
    sidebarDescription:
      'Use the Parents Hub playbooks for a calmer weekly routine, progress checkpoints, and low-pressure support.',
    sidebarLinks: [
      { label: 'Open phonics mission', to: '/parents/phonics-mission' },
      { label: 'Read at home routine', to: '/parents/reading-at-home' },
      { label: 'Browse phonics classes', to: '/phonics' },
    ],
  },
  Grammar: {
    primaryAction: { label: 'Explore Tiny Steps grammar classes', to: '/grammar' },
    secondaryAction: { label: 'Book a free grammar assessment', to: '/book-demo' },
    learningPathIntro:
      'Move from grammar confusion to clearer sentence-building with the right grammar path and a stage-wise curriculum view.',
    learningPathLinks: [
      { label: 'Grammar learning path', to: '/grammar' },
      { label: 'Full learning roadmap', to: '/curriculum' },
      { label: 'Choose the right course', to: '/courses' },
    ],
    searchPainPoints: [
      'My child speaks well but struggles to write clearly.',
      'Grammar practice feels repetitive and does not transfer into writing.',
      'I need a calmer way to improve sentences and paragraph structure.',
      'I want to know what grammar support is worth doing at home.',
    ],
    heroPoints: [
      {
        label: 'Best for',
        value: 'Writing clarity and grammar transfer',
        detail: 'Built for parents supporting sentence construction, tenses, editing, and paragraph habits.',
      },
      {
        label: 'Use this when',
        value: 'Writing feels messy or inconsistent',
        detail: 'Helpful when speaking confidence is stronger than written accuracy or structure.',
      },
      {
        label: 'Next best route',
        value: 'Parents Hub playbooks',
        detail: 'Use the parent guides when you want support routines without nagging or over-correcting.',
      },
    ],
    sidebarTitle: 'Need a steadier writing routine?',
    sidebarDescription:
      'Use the parent support guides when homework, grammar practice, or writing confidence needs structure.',
    sidebarLinks: [
      { label: 'Help with homework', to: '/parents/helping-with-homework' },
      { label: 'Track progress at home', to: '/parents/tracking-progress' },
      { label: 'Browse grammar classes', to: '/grammar' },
    ],
  },
  'Public Speaking': {
    primaryAction: { label: 'Explore Tiny Steps speaking classes', to: '/speaking' },
    secondaryAction: { label: 'Book a free speaking assessment', to: '/book-demo' },
    learningPathIntro:
      'Support communication confidence with a speaking-focused route, then map the next stage in the wider curriculum.',
    learningPathLinks: [
      { label: 'Speaking confidence program', to: '/speaking' },
      { label: 'Full learning roadmap', to: '/curriculum' },
      { label: 'Choose the right course', to: '/courses' },
    ],
    searchPainPoints: [
      'My child talks at home but freezes in class or with relatives.',
      'Speaking practice turns into pressure too quickly.',
      'I need a calm plan for confidence, not forced performance.',
      'I want to help without making my child more self-conscious.',
    ],
    heroPoints: [
      {
        label: 'Best for',
        value: 'Confidence, fluency, and voice structure',
        detail: 'Designed for shy speakers, reluctant responders, and children building presentation habits.',
      },
      {
        label: 'Use this when',
        value: 'Speaking feels uneven',
        detail: 'Useful when a child can talk in some settings but goes quiet in others.',
      },
      {
        label: 'Next best route',
        value: 'Speaking confidence support',
        detail: 'Pair this with the parent confidence playbook if you want gentle scripts and low-pressure follow-through.',
      },
    ],
    sidebarTitle: 'Need calmer speaking support?',
    sidebarDescription:
      'Use the parent playbooks when your child needs confidence-building routines, scripts, and realistic practice.',
    sidebarLinks: [
      { label: 'Open speaking confidence guide', to: '/parents/speech-confidence' },
      { label: 'Read the Parents Hub', to: '/parents' },
      { label: 'Browse speaking classes', to: '/speaking' },
    ],
  },
  'Parent Tips': {
    primaryAction: { label: 'Explore the Parents Hub', to: '/parents' },
    secondaryAction: { label: 'Book one free 35-minute 1:1 online demo assessment class', to: '/book-demo' },
    learningPathIntro:
      'When you are deciding the next step, use the course chooser and curriculum roadmap to match support to your child’s current need.',
    learningPathLinks: [
      { label: 'Choose the right course', to: '/courses' },
      { label: 'Full learning roadmap', to: '/curriculum' },
    ],
    searchPainPoints: [
      'I want a routine that actually works in a busy family schedule.',
      'I need practical next steps instead of more generic parenting advice.',
      'I want to help at home without turning practice into conflict.',
      'I need clarity on what to do this week, not a long theory lesson.',
    ],
    heroPoints: [
      {
        label: 'Best for',
        value: 'Real home routines',
        detail: 'Built for families juggling reading, school, grammar, speaking, and screen-time decisions.',
      },
      {
        label: 'Use this when',
        value: 'You need the next right move',
        detail: 'Helpful for busy parents who want a realistic plan they can use this week.',
      },
      {
        label: 'Next best route',
        value: 'Parents Help Hub',
        detail: 'Use the broader parent guides when you want age-based routines and route-specific support.',
      },
    ],
    sidebarTitle: 'Need a more guided next step?',
    sidebarDescription:
      'Use the parent support hub for routines, progress guidance, and the most relevant next playbook.',
    sidebarLinks: [
      { label: 'Open the Parents Hub', to: '/parents' },
      { label: 'Track progress at home', to: '/parents/tracking-progress' },
      { label: 'Book one free 35-minute 1:1 online demo assessment class', to: '/book-demo' },
    ],
  },
  Research: {
    primaryAction: { label: 'Explore the Parents Hub', to: '/parents' },
    secondaryAction: { label: 'Book one free 35-minute 1:1 online demo assessment class', to: '/book-demo' },
    learningPathIntro:
      'Turn research takeaways into action with a clear course-selection route and a connected curriculum pathway.',
    learningPathLinks: [
      { label: 'Choose the right course', to: '/courses' },
      { label: 'Full learning roadmap', to: '/curriculum' },
    ],
    searchPainPoints: [
      'I want the research summary, not just general advice.',
      'I need guidance that still works in real homes and classrooms.',
      'I am comparing what evidence says with what parents can actually do.',
      'I want a route that is practical, calm, and measurable.',
    ],
    heroPoints: [
      {
        label: 'Best for',
        value: 'Evidence-backed parent guidance',
        detail: 'Useful when you want research translated into home actions and realistic class decisions.',
      },
      {
        label: 'Use this when',
        value: 'You want depth with clarity',
        detail: 'A stronger fit for parents looking for explanations, routines, and decision support together.',
      },
      {
        label: 'Next best route',
        value: 'Parents Hub + roadmap posts',
        detail: 'Use the guides and route-specific articles when you want to turn research into a weekly plan.',
      },
    ],
    sidebarTitle: 'Need the practical route after the research?',
    sidebarDescription:
      'Use the Parents Hub and weekly roadmaps when you want to apply the ideas in a calmer weekly routine.',
    sidebarLinks: [
      { label: 'Explore the Parents Hub', to: '/parents' },
      { label: 'Read the phonics guide', to: '/blog/phonics-for-parents-guide' },
      { label: 'Book one free 35-minute 1:1 online demo assessment class', to: '/book-demo' },
    ],
  },
};

const SCHOOL_RESEARCH_SEARCH_PAIN_POINTS = [
  'How can our school implement phonics consistently across classrooms?',
  'How should teachers assess decoding rather than memorisation?',
  'What support helps teachers apply a structured literacy progression?',
  'How can we turn research guidance into a practical school routine?',
];

const SATPIN_HERO_POINTS = [
  {
    label: 'Learn',
    value: '6 SATPIN sounds',
    detail: 'See the starter sound–print correspondences in one clear view.',
  },
  {
    label: 'Practise',
    value: 'First words & blending',
    detail: 'Build simple matched words and know when blending can begin.',
  },
  {
    label: 'Progress',
    value: 'Know when to move forward',
    detail: 'Use retrieval, fresh-word decoding, spelling and transfer instead of arbitrary mastery scores.',
  },
];

const AUTHORITY_BLOG_PILOT_SLUGS = new Set([
  'what-is-phonics-for-kids',
  'how-to-teach-paragraph-writing-to-kids',
  'how-to-teach-storytelling-to-kids',
  'child-understands-english-but-does-not-speak',
  'phonics-for-parents-guide',
]);

const AUTHORITY_BLOG_BATCH_2_SLUGS = new Set([
  'grammar-tenses',
  'grammar-conjunctions',
  'long-vowel-sounds-for-kids',
  'why-child-knows-letter-sounds-but-cannot-read-words',
  'child-gives-one-word-answers',
]);

const AUTHORITY_BLOG_BATCH_3_SLUGS = new Set([
  'phonics-tricky-words',
  'grammar-editing-camp',
  'cvc-words-explained-for-parents',
  'phonics-blending-club',
  'how-children-recognise-words-automatically-after-phonics',
]);

const AUTHORITY_PILOT_HERO_POINTS: Record<string, Array<{ label: string; value: string; detail: string }>> = {
  'what-is-phonics-for-kids': [
    { label: 'Understand', value: 'Sound → print', detail: 'See how phonemes, graphemes and blending fit together in one parent-friendly model.' },
    { label: 'Apply', value: 'Blend and spell', detail: 'Connect sound–print knowledge to fresh-word decoding, spelling and matched reading.' },
    { label: 'Check', value: 'Look for transfer', detail: 'Use independent recall and fresh-word reading instead of memorised examples alone.' },
  ],
  'how-to-teach-paragraph-writing-to-kids': [
    { label: 'Focus', value: 'One main idea', detail: 'Help the child decide what the paragraph is really about before adding sentences.' },
    { label: 'Build', value: 'Relevant details', detail: 'Choose details that explain or develop the main idea instead of simply adding more sentences.' },
    { label: 'Revise', value: 'Clarity + cohesion', detail: 'Reread for order, connections and meaning before correcting surface conventions.' },
  ],
  'how-to-teach-storytelling-to-kids': [
    { label: 'Organise', value: 'Sequence the story', detail: 'Make the people, situation, important change and ending easy for a listener to follow.' },
    { label: 'Develop', value: 'Choose useful detail', detail: 'Add enough information for clarity without burying the central event.' },
    { label: 'Progress', value: 'Retell independently', detail: 'Look for flexible retelling, less prompting and better adjustment for a fresh listener.' },
  ],
  'child-understands-english-but-does-not-speak': [
    { label: 'Separate', value: 'Understanding vs speaking', detail: 'Treat comprehension, formulation and independent response as different observations.' },
    { label: 'Observe', value: 'Prompts + settings', detail: 'Compare modelled, prompted and independent speaking across comfortable and classroom settings.' },
    { label: 'Support', value: 'Fade prompts gently', detail: 'Use the smallest scaffold needed, then reduce support as independent communication grows.' },
  ],
  'phonics-for-parents-guide': [
    { label: 'Reinforce', value: 'The taught sequence', detail: 'Support the sound–spelling knowledge the child is actually learning rather than adding random rules.' },
    { label: 'Prompt', value: 'Use the print', detail: 'Bring attention back to the complete printed word instead of relying on picture guessing.' },
    { label: 'Transfer', value: 'Read • spell • reread', detail: 'Check that taught knowledge carries into fresh words, spelling and connected reading.' },
  ],
};

const AUTHORITY_BATCH_2_HERO_POINTS: Record<string, Array<{ label: string; value: string; detail: string }>> = {
  'grammar-tenses': [
    { label: 'Understand', value: 'Past • present • future', detail: 'Anchor tense choices to when an event happens before adding more verb forms.' },
    { label: 'Choose', value: 'Meaning before the verb form', detail: 'Use the timeline and sentence meaning together instead of relying on time words mechanically.' },
    { label: 'Transfer', value: 'Say → write → fresh context', detail: 'Check that the child can move the same tense idea into new spoken and written examples.' },
  ],
  'grammar-conjunctions': [
    { label: 'Connect', value: 'Add • contrast • reason • result', detail: 'Treat conjunctions as meaning relationships between ideas, not a list of joining words.' },
    { label: 'Choose', value: 'Meaning before connector', detail: 'Decide what the second idea is doing before choosing and, but, because or so.' },
    { label: 'Transfer', value: 'Two ideas → one clear sentence', detail: 'Check that children can combine fresh ideas without changing the intended meaning.' },
  ],
  'long-vowel-sounds-for-kids': [
    { label: 'Group', value: 'Pattern families', detail: 'Teach long-vowel spellings in controlled families instead of presenting one giant long-vowel rule.' },
    { label: 'Compare', value: 'Read + spell', detail: 'Check the pattern in both decoding and encoding so memorised reading does not hide a spelling gap.' },
    { label: 'Progress', value: 'One pattern at a time', detail: 'Add another spelling family only when the current one transfers into fresh examples.' },
  ],
  'why-child-knows-letter-sounds-but-cannot-read-words': [
    { label: 'Diagnose', value: 'Sounds → blending', detail: 'Find the exact step where isolated sound knowledge stops becoming successful word reading.' },
    { label: 'Practise', value: 'Known sounds + CVC words', detail: 'Use words built from already-known correspondences before adding harder patterns.' },
    { label: 'Check', value: 'Fresh-word transfer', detail: 'Look for independent blending on new regular words rather than repeated-card recognition.' },
  ],
  'child-gives-one-word-answers': [
    { label: 'Separate', value: 'Idea vs response length', detail: 'Check whether the child lacks an idea, vocabulary, sentence structure or simply needs more processing time.' },
    { label: 'Expand', value: 'One idea at a time', detail: 'Build fuller responses with a reason, example or detail instead of demanding a long answer immediately.' },
    { label: 'Fade', value: 'Smallest prompt → independence', detail: 'Use temporary scaffolds, then reduce them as the child begins to respond more independently.' },
  ],
};

const AUTHORITY_BATCH_3_HERO_POINTS: Record<string, Array<{ label: string; value: string; detail: string }>> = {
  'phonics-tricky-words': [
    { label: 'Separate', value: 'Regular parts • tricky parts', detail: 'Analyse what the spelling already explains and isolate only the unexpected part instead of treating the whole word as a visual exception.' },
    { label: 'Teach', value: 'Map the print, do not guess', detail: 'Keep attention on the complete spelling, pronunciation and meaning so familiarity grows from accurate word reading.' },
    { label: 'Check', value: 'Read • spell • fresh context', detail: 'Look for independent recognition and spelling beyond the original practice card or sentence.' },
  ],
  'grammar-editing-camp': [
    { label: 'Find', value: 'One editing target', detail: 'Narrow attention to the most useful grammar or punctuation pattern before asking the child to correct a whole paragraph.' },
    { label: 'Explain', value: 'Why the change works', detail: 'Build editing judgement by naming the sentence-level reason rather than simply replacing the error.' },
    { label: 'Transfer', value: 'Fix → reread → fresh writing', detail: 'Check whether the same editing decision appears independently in a new sentence or paragraph.' },
  ],
  'cvc-words-explained-for-parents': [
    { label: 'Decode', value: 'Sound → blend → word', detail: 'Use secure sound–spelling knowledge to read the complete short word from left to right.' },
    { label: 'Practise', value: 'Short vowels + fresh words', detail: 'Vary consonants and vowels so a memorised word family does not hide a blending gap.' },
    { label: 'Progress', value: 'Read • spell • transfer', detail: 'Move beyond CVC words when decoding and encoding remain accurate on new examples and matched text.' },
  ],
  'phonics-blending-club': [
    { label: 'Prepare', value: 'Secure the sounds first', detail: 'Check the required correspondences before treating a recall problem as a blending problem.' },
    { label: 'Blend', value: 'See → sound → sweep → say', detail: 'Keep attention moving through the printed word with as little pause between sounds as the child needs.' },
    { label: 'Transfer', value: 'Fresh words + matched text', detail: 'Use new regular words and short connected reading to check that blending is becoming usable beyond practice.' },
  ],
  'how-children-recognise-words-automatically-after-phonics': [
    { label: 'Decode', value: 'Use the complete print', detail: 'Accurate grapheme–phoneme analysis gives an unfamiliar word a reliable route into spoken language.' },
    { label: 'Map', value: 'Spelling ↔ pronunciation ↔ meaning', detail: 'Repeated accurate encounters strengthen specific word knowledge rather than a vague visual shape.' },
    { label: 'Automate', value: 'Accuracy → familiarity → fluency', detail: 'Look for familiar words becoming quicker while fresh words still remain controlled by phonics and complete print.' },
  ],
};

const AUTHORITY_PILOT_TOC_PREFIXES: Record<string, string[]> = {
  'what-is-phonics-for-kids': [
    'Quick answer:',
    'Six terms make phonics',
    'The Tiny Steps phonics learning chain',
    'What systematic and cumulative phonics means',
    'What should parents see in a good phonics lesson?',
    'How to tell whether phonics is working',
    'Evidence and source boundary',
    'Tiny Steps next step',
  ],
  'how-to-teach-paragraph-writing-to-kids': [
    'Quick answer:',
    'What changes when a child moves from sentences to paragraphs?',
    'The Tiny Steps paragraph routine:',
    'Worked example:',
    'Five practical paragraph activities for home',
    'What progress should parents look for?',
    'Evidence and curriculum boundary',
    'What to use next',
  ],
  'how-to-teach-storytelling-to-kids': [
    'Quick answer:',
    'Retelling and creating a story',
    'The Tiny Steps oral story map:',
    'A worked retelling example',
    'Five storytelling activities for home',
    'Storytelling progress is increasing independence',
    'Evidence and curriculum boundary',
    'What to use next',
  ],
  'child-understands-english-but-does-not-speak': [
    'Quick answer:',
    'Why a child may understand English',
    'A four-step check for moving from understanding to speaking',
    'Confidence, language or both?',
    'A low-pressure home routine',
    'How to measure progress',
    'How Tiny Steps fits',
    'Evidence and references',
  ],
  'phonics-for-parents-guide': [
    'Quick answer:',
    'How phonics works:',
    'The Tiny Steps home-support loop:',
    'When your child gets stuck on a word:',
    'Decodable books and rich read-alouds',
    'How to tell whether phonics is transferring',
    'Where Tiny Steps fits for parents',
    'Evidence and sources reviewed',
  ],
};

const AUTHORITY_BATCH_2_TOC_PREFIXES: Record<string, string[]> = {
  'grammar-tenses': [
    'Quick answer:',
    'The Tiny Steps timeline:',
    'Simple present tense for kids:',
    'Simple past tense for kids:',
    'Future time for kids:',
    'The Tiny Steps tense pathway:',
    'How to know whether a tense pattern is becoming secure',
    'Evidence and sources reviewed',
  ],
  'grammar-conjunctions': [
    'Quick answer:',
    'The Tiny Steps conjunction framework:',
    'Because vs so:',
    'From two short sentences to one stronger sentence',
    'The Tiny Steps conjunction ladder:',
    'Five conjunction activities that build meaning',
    'How to know whether conjunction use is secure',
    'Evidence and sources reviewed',
  ],
  'long-vowel-sounds-for-kids': [
    'Quick answer:',
    'The main long-vowel pattern families',
    'What order should parents use?',
    'The Tiny Steps long-vowel learning chain',
    'Common long-vowel mix-ups',
    'Reading and spelling should be checked together',
    'When is a child ready for another long-vowel pattern?',
    'Evidence and references',
  ],
  'why-child-knows-letter-sounds-but-cannot-read-words': [
    'Quick answer:',
    'Is this the right guide for your child?',
    'The Tiny Steps six-stage decoding check',
    'Six common reasons a child knows sounds but still cannot read words',
    'A practical home routine:',
    'What to say when your child gets stuck',
    'What progress should look like',
    'Evidence and references',
  ],
  'child-gives-one-word-answers': [
    'Quick answer:',
    'First check whether your child struggles to start speaking or to expand an answer',
    'The Tiny Steps six-question cause map for one-word answers',
    'A three-step check for building fuller answers',
    'Use the smallest prompt that works',
    'A short home routine that keeps conversation natural',
    'How to measure progress without counting words alone',
    'Evidence and references',
  ],
};

const AUTHORITY_BATCH_3_TOC_PREFIXES: Record<string, string[]> = {
  'phonics-tricky-words': [
    'Quick answer:',
    'Tricky words, high-frequency words and sight words are not the same thing',
    'The Tiny Steps six-step tricky-word routine',
    'Worked example: teaching “said”',
    'Choose words by teaching stage',
    'Practice ideas that keep attention on print',
    'The Tiny Steps four-signal mastery check',
    'Sources and evidence behind this approach',
  ],
  'grammar-editing-camp': [
    'Quick answer:',
    'Editing, revising and proofreading are related',
    'The Tiny Steps editing cycle:',
    'Use an editing ladder',
    'Five high-value grammar editing activities',
    'Worked example: edit a short paragraph',
    'How to know whether editing is becoming independent',
    'Evidence and sources reviewed',
  ],
  'cvc-words-explained-for-parents': [
    'Quick answer:',
    'CVC is a word structure',
    'What should be in place before CVC words become useful?',
    'The Tiny Steps six-step CVC decoding ladder',
    'A parent-friendly CVC practice sequence',
    'Common CVC mistakes',
    'How do you know CVC decoding is becoming secure?',
    'Evidence behind this CVC decoding guide',
  ],
  'phonics-blending-club': [
    'Quick answer:',
    'Who this routine is for',
    'First check the sounds before asking the child to blend',
    'The Tiny Steps five-part blending routine',
    'A simple daily routine without a fixed timer or word quota',
    'What to say when blending breaks down',
    'How to know whether the routine is helping',
    'Evidence behind the routine',
  ],
  'how-children-recognise-words-automatically-after-phonics': [
    'Quick answer:',
    'Three different behaviours can look like',
    'What orthographic mapping means in parent-friendly language',
    'Why strong phonics knowledge helps words become familiar',
    'Why repeated reading can help',
    'How parents can support the transition without pushing speed',
    'What parents can observe',
    'Evidence and source boundary',
  ],
};

const SCHOOL_RESEARCH_HERO_POINTS = [
  {
    label: 'Best for',
    value: 'School literacy implementation',
    detail: 'For school leaders and teachers planning structured phonics, decoding assessment, and classroom progression.',
  },
  {
    label: 'Use this when',
    value: 'Consistency matters across classrooms',
    detail: 'Useful when a school needs a shared instructional route rather than isolated activities or one-off training.',
  },
  {
    label: 'Next best route',
    value: 'Tiny Steps for Schools',
    detail: 'Continue to the school partnership route for implementation support, teacher development, and program planning.',
  },
];

const SCHOOL_RESEARCH_SIDEBAR = {
  sidebarTitle: 'Planning a school implementation?',
  sidebarDescription:
    'Explore school partnership support, teacher implementation, and a direct contact route for your leadership team.',
  sidebarLinks: [
    { label: 'Explore Tiny Steps for Schools', to: '/for-schools' },
    { label: 'Contact Tiny Steps about your school', to: '/contact' },
  ],
};

const POST_CTA_OVERRIDES: Record<string, {
  primaryAction?: {
    label: string;
    to: string;
  };
  learningPathIntro?: string;
  learningPathLinks?: Array<{
    label: string;
    to: string;
  }>;
  suppressCoursesFallback?: boolean;
}> = {
  'child-knows-abc-but-cannot-read': {
    primaryAction: { label: 'Explore Tiny Steps phonics classes', to: '/phonics' },
    learningPathIntro:
      'For this decoding gap, start with the structured phonics pathway and keep one steady routine for the next few weeks.',
    learningPathLinks: [{ label: 'Structured phonics program', to: '/phonics' }],
    suppressCoursesFallback: true,
  },
  'what-is-phonics-for-kids': {
    primaryAction: { label: 'Explore Tiny Steps phonics classes', to: '/phonics' },
    learningPathIntro:
      'If you are starting phonics now, use one structured phonics route first before adding broader program decisions.',
    learningPathLinks: [{ label: 'Structured phonics program', to: '/phonics' }],
    suppressCoursesFallback: true,
  },
  'week-23-grammar-speaking-bridge': {
    primaryAction: { label: 'Explore Tiny Steps grammar classes', to: '/grammar' },
    learningPathIntro:
      'When spoken ideas are stronger than writing, the next best move is a grammar path focused on sentence-building and written expression.',
    learningPathLinks: [{ label: 'Grammar learning path', to: '/grammar' }],
    suppressCoursesFallback: true,
  },
  'online-english-classes-for-kids-india': {
    primaryAction: { label: 'Choose the right course', to: '/courses' },
    learningPathIntro:
      'Use the course chooser to match your child’s current bottleneck to the right starting program.',
    learningPathLinks: [{ label: 'Course chooser', to: '/courses' }],
    suppressCoursesFallback: true,
  },
  'engage-children-phonics-grammar-speaking-at-home': {
    primaryAction: { label: 'Choose the right course', to: '/courses' },
    learningPathIntro:
      'If your child needs structured support across phonics, grammar, and speaking, use the course chooser to pick one clear starting route.',
    learningPathLinks: [
      { label: 'Course chooser', to: '/courses' },
      { label: 'Book one free 35-minute 1:1 online demo assessment class', to: '/book-demo' },
    ],
    suppressCoursesFallback: true,
  },
  'june-school-reopening-english-readiness-plan': {
    primaryAction: { label: 'Book a June readiness assessment', to: '/book-demo' },
    learningPathIntro:
      'Before school reopens, use a short structured pathway to refresh phonics, grammar, reading, and speaking with clear weekly goals.',
    learningPathLinks: [
      { label: 'Start 2-week refreshment route', to: '/courses' },
      { label: 'Check English readiness now', to: '/contact' },
    ],
    suppressCoursesFallback: true,
  },
  'phonics-grammar-speaking-connected-english-communication': {
    primaryAction: { label: 'Explore integrated course options', to: '/courses' },
    learningPathIntro:
      'When reading, grammar, and speaking gaps appear together, an integrated English pathway helps children apply all three skills in real communication.',
    learningPathLinks: [
      { label: 'View curriculum roadmap', to: '/curriculum' },
      { label: 'Why parents choose Tiny Steps', to: '/why-tiny-steps' },
    ],
    suppressCoursesFallback: true,
  },
  'how-to-choose-phonics-classes': {
    primaryAction: { label: 'Explore Tiny Steps phonics classes', to: '/phonics' },
    learningPathIntro:
      'For this decision, focus on one phonics pathway with clear stage-fit and measurable decoding progress.',
    learningPathLinks: [{ label: 'Structured phonics program', to: '/phonics' }],
    suppressCoursesFallback: true,
  },
  'week-17-grammar-assessment': {
    primaryAction: { label: 'Explore Tiny Steps grammar classes', to: '/grammar' },
    learningPathIntro:
      'After assessment, move into one grammar pathway that targets sentence accuracy and writing clarity in sequence.',
    learningPathLinks: [{ label: 'Grammar learning path', to: '/grammar' }],
    suppressCoursesFallback: true,
  },
  'week-12-speaking-confidence-seeds': {
    primaryAction: { label: 'Explore Tiny Steps speaking classes', to: '/speaking' },
    learningPathIntro:
      'When confidence is the core gap, continue with one speaking pathway built around guided stages and low-pressure practice.',
    learningPathLinks: [{ label: 'Speaking confidence program', to: '/speaking' }],
    suppressCoursesFallback: true,
  },
  'week-18-speaking-video-feedback': {
    primaryAction: { label: 'Explore Tiny Steps speaking classes', to: '/speaking' },
    learningPathIntro:
      'Use one speaking pathway to turn gentle feedback into steady confidence and clearer speaking habits.',
    learningPathLinks: [{ label: 'Speaking confidence program', to: '/speaking' }],
    suppressCoursesFallback: true,
  },
  'week-21-speaking-competition-prep': {
    primaryAction: { label: 'Explore Tiny Steps speaking classes', to: '/speaking' },
    learningPathIntro:
      'Competition preparation works best with one speaking pathway that builds stage comfort, expression, and confidence step by step.',
    learningPathLinks: [{ label: 'Speaking confidence program', to: '/speaking' }],
    suppressCoursesFallback: true,
  },
  'week-20-grammar-editing-camp': {
    primaryAction: { label: 'Explore Tiny Steps grammar classes', to: '/grammar' },
    learningPathIntro:
      'When editing is the bottleneck, continue with one grammar pathway focused on sentence quality and writing clarity.',
    learningPathLinks: [{ label: 'Grammar learning path', to: '/grammar' }],
    suppressCoursesFallback: true,
  },
};

function truncate(s: string, n: number) {
  if (s.length <= n) return s;
  const trimmed = s.slice(0, n);
  const lastSpace = trimmed.lastIndexOf(' ');
  if (lastSpace > Math.floor(n * 0.6)) return trimmed.slice(0, lastSpace) + '…';
  return trimmed + '…';
}

function slugifyHeading(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'section';
}

function renderInlineContent(text: string) {
  if (typeof text !== 'string' || text.length === 0) return text;

  const nodes: any[] = [];
  const pattern = /\[([^\]]+)\]\((\/[a-z0-9][^)\s]*|https?:\/\/[^)\s]+)\)/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const [raw, label, href] = match;
    const start = match.index;

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    if (href.startsWith('/')) {
      nodes.push(
        <Link key={`inline-link-${start}-${href}`} to={href} className="text-slate-900 underline hover:text-sky-700">
          {label}
        </Link>,
      );
    } else {
      nodes.push(
        <a
          key={`inline-link-${start}-${href}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-900 underline hover:text-sky-700"
        >
          {label}
        </a>,
      );
    }

    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length ? nodes : text;
}

function buildHeadingMeta(blocks: Array<{ type: string; content: string }> = []) {
  const counts = new Map<string, number>();

  return blocks
    .filter((block) => block.type === 'h2' || block.type === 'h3')
    .map((block) => {
      const baseId = slugifyHeading(block.content || 'section');
      const currentCount = counts.get(baseId) || 0;
      counts.set(baseId, currentCount + 1);

      return {
        id: currentCount === 0 ? baseId : `${baseId}-${currentCount + 1}`,
        title: block.content,
        level: block.type,
      };
    });
}

function normalizeEyebrowLabel(value: string) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function deriveEyebrowSecondaryLabel(title: string, category: string, isWeekRoadmap: boolean) {
  const safeTitle = String(title || '');
  const safeCategory = String(category || 'Parent Guide');

  if (/parent\s+guide/i.test(safeTitle)) return 'Parent Guide';
  if (/readiness/i.test(safeTitle)) return 'Reading Readiness';
  if (/method\s+comparison|comparison|vs\.?/i.test(safeTitle)) return 'Method Comparison';
  if (/checklist/i.test(safeTitle)) return 'Checklist';
  if (/faq/i.test(safeTitle)) return 'FAQ';
  if (/research/i.test(safeTitle) || /research/i.test(safeCategory)) return 'Research Guide';

  if (isWeekRoadmap) return safeCategory;
  return '';
}

const BlogPostPage: FC = () => {
  const { slug } = useParams();
  const analyticsPreference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference, () => 'undecided' as const);
  const lastMeasuredArticleRef = useRef('');
  const post = useMemo(() => blogPosts.find((p) => p.slug === slug), [slug]);
  const isStoryUnderstandingPillar = slug === 'why-child-reads-words-but-does-not-understand-story';
  const isSatpinGuide = slug === 'satpin-phonics-guide';
  const isAuthorityPilot = Boolean(slug && AUTHORITY_BLOG_PILOT_SLUGS.has(slug));
  const isAuthorityBatch2 = Boolean(slug && AUTHORITY_BLOG_BATCH_2_SLUGS.has(slug));
  const isAuthorityBatch3 = Boolean(slug && AUTHORITY_BLOG_BATCH_3_SLUGS.has(slug));
  const isAuthorityArticle = Boolean(post);
  const useAuthorityLayout = isSatpinGuide || isAuthorityArticle;
  const [MdxComp, setMdxComp] = useState<any>(null);
  const [mdxMeta, setMdxMeta] = useState<any>(null);
  useEffect(() => {
    (async () => {
      if (!post || !slug) return;
      try {
        // const mod: any = await import(`../content/blog/${slug}.mdx`);
        // setMdxComp(() => mod.default);
        // setMdxMeta(mod.meta || {});
      } catch (e) {
        // not mdx
      }
    })();
  }, [slug, post]);

  // hooks must run before any early returns
  const metaSource = useMemo(() => post || mdxMeta || {}, [post, mdxMeta]);
  const resolvedHero = useMemo(
    () => (post ? resolveBlogHero(post) : metaSource.hero),
    [metaSource.hero, post],
  );
  const articleAuthor = useMemo(
    () => resolveBlogAuthor(metaSource.author, metaSource.category),
    [metaSource.author, metaSource.category],
  );
  const evidenceSummary = useMemo(
    () => (post ? getBlogEvidenceSummary(post) : null),
    [post],
  );
  const blogConversionConfig = useMemo(
    () => (post ? getBlogConversionConfig(post) : null),
    [post],
  );

function buildMetaDescription(src: any) {
  if (!src) return '';
  const raw = src.metaDescription || src.excerpt;
  if (raw && typeof raw === 'string' && raw.trim().length > 0) {
    return truncate(raw.trim(), 155);
  }

  // Try to extract first paragraph from body (if present)
  const body = src.body;
  if (Array.isArray(body)) {
    for (const b of body) {
      if (b && (b.type === 'p' || b.type === 'para' || b.type === undefined) && typeof b.content === 'string' && b.content.trim()) {
        return truncate(b.content.trim(), 155);
      }
    }
  }

  // fallback to title
  if (src.title) return truncate(src.title, 155);
  return '';
}

  const canonicalArticleUrl = useMemo(
    () => `${SITE_ORIGIN}/blog/${slug || metaSource.slug || ''}`,
    [metaSource.slug, slug],
  );

  const breadcrumbItems = useMemo(
    () => getBreadcrumbTrail({
      pathname: `/blog/${slug || metaSource.slug || ''}`,
      title: metaSource.title || 'Article',
      category: metaSource.category,
    }),
    [metaSource.category, metaSource.slug, metaSource.title, slug],
  );

  const breadcrumbSchema = useMemo(
    () => buildBreadcrumbListSchema(breadcrumbItems, SITE_ORIGIN),
    [breadcrumbItems],
  );

  const articleSchema = useMemo(() => {
    if (!post && !metaSource) return null;
    const articleSlug = metaSource.slug || slug || '';
    const authorityPost = {
      slug: articleSlug,
      category: metaSource.category || 'Parent Tips',
      audience: metaSource.audience,
      discoveryCategory: metaSource.discoveryCategory,
    };
    const authority = getBlogTechnicalAuthority(authorityPost);
    const resolvedImageUrl = resolvedHero
      ? (resolvedHero.startsWith('http') ? resolvedHero : `${SITE_ORIGIN}${resolvedHero}`)
      : `${SITE_ORIGIN}/og-default.jpg`;
    const externalCitations = post ? extractExternalCitationUrls(post) : [];
    const quickAnswer = metaSource.metaDescription || metaSource.excerpt || buildMetaDescription(metaSource);
    const obj: any = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      '@id': getBlogArticleId(articleSlug),
      headline: metaSource.title,
      author: buildBlogAuthorSchema(articleAuthor),
      url: canonicalArticleUrl,
      // Add dates only when present in metadata (do not invent dates)
      image: resolvedImageUrl,
      thumbnailUrl: resolvedImageUrl,
      description: buildMetaDescription(metaSource) || undefined,
      abstract: quickAnswer || undefined,
      articleSection: authority.discoveryCategory,
      about: buildBlogAboutSchema(authorityPost),
      keywords: buildBlogKeywords(authorityPost),
      audience: {
        '@type': 'Audience',
        audienceType: authority.audienceType,
      },
      isPartOf: { '@id': BLOG_ID },
      mainEntityOfPage: { '@id': getBlogWebPageId(articleSlug) },
      inLanguage: 'en-IN',
      isAccessibleForFree: true,
      citation: externalCitations.length ? externalCitations : undefined,
      wordCount: post && Array.isArray(post.body)
        ? post.body.map((b) => (b.content || '')).join('\n').split(/\s+/).filter(Boolean).length
        : undefined,
      articleBody: post ? post.body.map((b) => b.content).join('\n') : undefined,
    };

    if (metaSource.date) {
      try {
        obj.datePublished = isoDateFromYMD(metaSource.date);
        if (metaSource.modifiedDate) obj.dateModified = isoDateFromYMD(metaSource.modifiedDate);
      } catch (e) {
        // if conversion fails, omit dates rather than inventing
      }
    }

    obj.publisher = {
      '@id': ORGANIZATION_ID,
    };

    obj.speakable = buildSpeakableSpecification(['.ts-answer-title', '.ts-answer-summary']) || undefined;

    return obj;
  }, [articleAuthor, canonicalArticleUrl, metaSource, post, resolvedHero, slug]);

  const webPageSchema = useMemo(() => {
    const articleSlug = metaSource.slug || slug || '';
    if (!articleSlug || !metaSource.title) return null;
    const authorityPost = {
      slug: articleSlug,
      category: metaSource.category || 'Parent Tips',
      audience: metaSource.audience,
      discoveryCategory: metaSource.discoveryCategory,
    };
    const quickAnswer = metaSource.metaDescription || metaSource.excerpt || buildMetaDescription(metaSource);

    return {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': getBlogWebPageId(articleSlug),
      url: canonicalArticleUrl,
      name: metaSource.title,
      description: buildMetaDescription(metaSource) || undefined,
      abstract: quickAnswer || undefined,
      inLanguage: 'en-IN',
      isPartOf: { '@id': BLOG_ID },
      publisher: { '@id': ORGANIZATION_ID },
      mainEntity: { '@id': getBlogArticleId(articleSlug) },
      breadcrumb: { '@id': breadcrumbSchema['@id'] },
      about: buildBlogAboutSchema(authorityPost),
      speakable: buildSpeakableSpecification(['.ts-answer-title', '.ts-answer-summary']),
    };
  }, [breadcrumbSchema, canonicalArticleUrl, metaSource, slug]);

  const faqSchema = useMemo(() => {
    if (!post?.faq?.length) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: post.faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    };
  }, [post]);

  const jsonLd = useMemo(() => {
    const blocks: any[] = [];
    blocks.push(breadcrumbSchema);
    if (webPageSchema) blocks.push(webPageSchema);
    if (articleSchema) blocks.push(articleSchema);
    if (faqSchema) blocks.push(faqSchema);
    return blocks;
  }, [breadcrumbSchema, webPageSchema, articleSchema, faqSchema]);

  useEffect(() => {
    if (!slug) return;
    const canonical = `/blog/${slug}`;
    const source = metaSource || {};
    const isArticle = Boolean(source.title || post);

    if (!isArticle) {
      applySeo({
        title: 'Article not found | Tiny Steps Blog',
        description: 'The article you requested is not available.',
        canonicalPath: canonical,
        robots: 'noindex, follow',
        ogType: 'website',
      });
      return;
    }

    const title = `${source.title} | Tiny Steps Blog`;
    const description = buildMetaDescription(source) || `${PUBLIC_FACTS.brandName} blog post.`;

    applySeo({
      title,
      description,
      canonicalPath: canonical,
      robots: shouldNoindexBlogSlug(slug) ? 'noindex, follow' : undefined,
      ogType: 'article',
      articlePublishedTime: source.date ? isoDateFromYMD(source.date) : undefined,
      articleModifiedTime: source.modifiedDate ? isoDateFromYMD(source.modifiedDate) : undefined,
      jsonLd,
    });

    const metaAuthor = document.head.querySelector('meta[name="author"]');
    if (metaAuthor) metaAuthor.setAttribute('content', articleAuthor.name);
  }, [articleAuthor, slug, metaSource, jsonLd, breadcrumbSchema, post]);

  useEffect(() => {
    if (!post || !slug || !blogConversionConfig) return;
    captureBlogArticleContext({
      slug,
      family: blogConversionConfig.family,
      intentCluster: blogConversionConfig.intentCluster,
      path: `/blog/${slug}`,
    });
  }, [blogConversionConfig, post, slug]);

  useEffect(() => {
    if (!isAnalyticsMeasurementEligible(analyticsPreference) || !isAnalyticsPreferenceSurface() || !post || !slug || !blogConversionConfig) {
      lastMeasuredArticleRef.current = '';
      return;
    }
    if (lastMeasuredArticleRef.current === slug) return;
    lastMeasuredArticleRef.current = slug;
    trackBlogArticleView({
      article_slug: slug,
      conversion_family: blogConversionConfig.family,
      intent_cluster: blogConversionConfig.intentCluster,
      authority_cluster: blogConversionConfig.authorityCluster,
      program: blogConversionConfig.program,
    });
  }, [blogConversionConfig, post, slug, analyticsPreference]);

  const categoryConfig = CATEGORY_ARTICLE_CONFIG[metaSource.category] || CATEGORY_ARTICLE_CONFIG['Parent Tips'];
  const postCtaOverride = slug ? POST_CTA_OVERRIDES[slug] : undefined;
  const primaryAction = postCtaOverride?.primaryAction || categoryConfig.primaryAction;
  const isSchoolConversion = blogConversionConfig?.family === 'schools-partnership';
  const weekMatch = String(metaSource.title || '').match(/^Week\s+(\d+)/i);
  const eyebrowPrimary = weekMatch ? `Week ${weekMatch[1]} Roadmap` : metaSource.category || 'Parent Guide';
  const rawEyebrowSecondary = deriveEyebrowSecondaryLabel(
    String(metaSource.title || ''),
    String(metaSource.category || 'Parent Guide'),
    Boolean(weekMatch),
  );
  const eyebrowSecondary =
    normalizeEyebrowLabel(rawEyebrowSecondary) === normalizeEyebrowLabel(eyebrowPrimary)
      ? ''
      : rawEyebrowSecondary;
  const heroSearchPainPoints =
    Array.isArray(post?.faq) && post.faq.length > 0
      ? post.faq.slice(0, 4).map((item) => item.question)
      : isSchoolConversion
        ? SCHOOL_RESEARCH_SEARCH_PAIN_POINTS
        : categoryConfig.searchPainPoints;
  const articleAuthorLabel = articleAuthor.name;
  const learningPathLinks = Array.isArray(postCtaOverride?.learningPathLinks)
    ? postCtaOverride.learningPathLinks
    : Array.isArray(categoryConfig.learningPathLinks)
      ? categoryConfig.learningPathLinks
      : [];
  const suppressCoursesFallback = Boolean(postCtaOverride?.suppressCoursesFallback);
  const hasCoursesLink = learningPathLinks.some((link) => link?.to === '/courses');
  const heroDescription = metaSource.metaDescription || metaSource.excerpt || buildMetaDescription(metaSource);
  const sidebarConfig = isSchoolConversion ? SCHOOL_RESEARCH_SIDEBAR : categoryConfig;
  const pilotHeroPoints = slug ? AUTHORITY_PILOT_HERO_POINTS[slug] : undefined;
  const batch2HeroPoints = slug ? AUTHORITY_BATCH_2_HERO_POINTS[slug] : undefined;
  const batch3HeroPoints = slug ? AUTHORITY_BATCH_3_HERO_POINTS[slug] : undefined;
  const resolvedHeroPoints = isSatpinGuide
    ? SATPIN_HERO_POINTS
    : isAuthorityPilot && pilotHeroPoints
      ? pilotHeroPoints
      : isAuthorityBatch2 && batch2HeroPoints
        ? batch2HeroPoints
        : isAuthorityBatch3 && batch3HeroPoints
          ? batch3HeroPoints
          : isSchoolConversion
            ? SCHOOL_RESEARCH_HERO_POINTS
            : categoryConfig.heroPoints;
  const recommendedPrimaryAction = isSchoolConversion
    ? blogConversionConfig?.primaryAction
    : blogConversionConfig?.secondaryAction || primaryAction;

  const buildTrackedHeroAction = (action: any, variant?: 'primary' | 'secondary') => {
    if (!action || !slug || !blogConversionConfig) return null;
    const destinationPath = action.kind === 'demo'
      ? buildBlogDemoPath({ slug, family: blogConversionConfig.family, ctaPosition: 'hero' })
      : action.to;
    return {
      label: action.label,
      to: destinationPath,
      variant,
      onClick: () => {
        captureBlogCtaContext({
          slug,
          family: blogConversionConfig.family,
          intentCluster: blogConversionConfig.intentCluster,
          ctaLabel: action.label,
          ctaPosition: 'hero',
          destinationPath,
        });
        const event = {
          article_slug: slug,
          conversion_family: blogConversionConfig.family,
          intent_cluster: blogConversionConfig.intentCluster,
          authority_cluster: blogConversionConfig.authorityCluster,
          program: blogConversionConfig.program,
          cta_position: 'hero',
          cta_label: action.label,
          destination_path: destinationPath,
        };
        trackBlogCtaClick(event);
        if (action.kind === 'program' || action.kind === 'schools') trackBlogProgramClick(event);
      },
    };
  };

  const heroActions = blogConversionConfig
    ? (isSchoolConversion
      ? [
          buildTrackedHeroAction(blogConversionConfig.primaryAction),
          buildTrackedHeroAction(blogConversionConfig.secondaryAction, 'secondary'),
        ]
      : [
          buildTrackedHeroAction(blogConversionConfig.secondaryAction || blogConversionConfig.primaryAction),
          blogConversionConfig.secondaryAction
            ? buildTrackedHeroAction(blogConversionConfig.primaryAction, 'secondary')
            : null,
        ]).filter(Boolean)
    : [primaryAction, categoryConfig.secondaryAction];

  const headingItems = useMemo(() => buildHeadingMeta(post?.body || []), [post]);
  const tocItems = useMemo(() => {
    const h2Items = headingItems.filter((item) => item.level === 'h2');

    if (isSatpinGuide) {
      const priorityPrefixes = [
        'Quick answer:',
        'SATPIN sounds:',
        'SATPIN words:',
        'Do children need to master all six SATPIN sounds before blending?',
        'A parent-friendly SATPIN start sequence',
        'What should SATPIN progress look like?',
        'What comes after SATPIN?',
        'Evidence and references',
      ];

      return priorityPrefixes
        .map((prefix) => h2Items.find((item) => item.title.startsWith(prefix)))
        .filter(Boolean);
    }

    if (isAuthorityPilot && slug) {
      const priorityPrefixes = AUTHORITY_PILOT_TOC_PREFIXES[slug] || [];
      return priorityPrefixes
        .map((prefix) => h2Items.find((item) => item.title.startsWith(prefix)))
        .filter(Boolean);
    }

    if (isAuthorityBatch2 && slug) {
      const priorityPrefixes = AUTHORITY_BATCH_2_TOC_PREFIXES[slug] || [];
      return priorityPrefixes
        .map((prefix) => h2Items.find((item) => item.title.startsWith(prefix)))
        .filter(Boolean);
    }

    if (isAuthorityBatch3 && slug) {
      const priorityPrefixes = AUTHORITY_BATCH_3_TOC_PREFIXES[slug] || [];
      return priorityPrefixes
        .map((prefix) => h2Items.find((item) => item.title.startsWith(prefix)))
        .filter(Boolean);
    }

    return h2Items.slice(0, 9);
  }, [headingItems, isAuthorityBatch2, isAuthorityBatch3, isAuthorityPilot, isSatpinGuide, slug]);
  const articleNodes = useMemo(() => {
    if (!post) return MdxComp ? <MdxComp /> : null;

    const nodes: any[] = [];
    const blocks = post.body || [];
    let headingIndex = 0;

    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];

      if (block.type === 'h2' || block.type === 'h3') {
        const heading = headingItems[headingIndex];
        headingIndex += 1;
        const Tag = block.type;
        nodes.push(
          <Tag
            key={`${block.type}-${i}`}
            id={heading?.id}
            className="scroll-mt-28"
          >
            {block.content}
          </Tag>,
        );
        continue;
      }

      if (block.type === 'li') {
        const items: any[] = [];
        let j = i;

        for (; j < blocks.length && blocks[j].type === 'li'; j += 1) {
          items.push(blocks[j].content);
        }

        const pipeRows = items
          .map((txt) => txt.split('|').map((cell) => cell.trim()))
          .filter((cells) => cells.length > 1);
        const isPipeTable = pipeRows.length === items.length
          && pipeRows.every((cells) => cells.length === pipeRows[0].length);

        if (isPipeTable && pipeRows[0].length === 2) {
          const [header, ...rows] = pipeRows;
          const tableKey = `table-${slug || (post && post.slug) || i}-${i}`;
          nodes.push(
            <div key={tableKey} className="my-8 overflow-x-auto">
              <table className="min-w-full border border-slate-300 text-left text-base">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="border border-slate-300 px-4 py-3 font-semibold text-slate-900">{header[0]}</th>
                    <th className="border border-slate-300 px-4 py-3 font-semibold text-slate-900">{header[1]}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr key={`${tableKey}-row-${idx}`}>
                      <td className="border border-slate-300 px-4 py-3 align-top text-slate-700">{row[0]}</td>
                      <td className="border border-slate-300 px-4 py-3 align-top text-slate-700">{row[1]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
          );
          i = j - 1;
          continue;
        }

        const ulKey = `ul-${slug || (post && post.slug) || i}-${i}`;
        nodes.push(
          <ul key={ulKey}>
            {items.map((txt, k) => {
              const internalPathMatch = txt.match(/^(.+?):\s(\/[a-z0-9][a-z0-9\-\/]*)$/i);
              if (internalPathMatch) {
                const [, label, path] = internalPathMatch;
                return (
                  <li key={`${ulKey}-li-${k}`}>
                    <span>{label}: </span>
                    <Link to={path} className="text-slate-900 underline hover:text-sky-700">
                      {path}
                    </Link>
                  </li>
                );
              }
              return <li key={`${ulKey}-li-${k}`}>{renderInlineContent(txt)}</li>;
            })}
          </ul>,
        );
        i = j - 1;
        continue;
      }

      if (block.type === 'p') {
        const calloutMatch = block.content.match(/^@@card:\s*([^|]+)\|(.+)$/);
        if (calloutMatch) {
          const title = calloutMatch[1].trim();
          const entries = calloutMatch[2]
            .split('|')
            .map((item) => item.trim())
            .filter(Boolean);
          nodes.push(
            <section
              key={`card-${i}`}
              className="not-prose my-8 rounded-[1.4rem] border border-slate-200 bg-[linear-gradient(135deg,#F1EDFC_0%,#E7F3FF_100%)] p-5 shadow-[0_14px_35px_rgba(15,23,42,0.05)] ring-1 ring-slate-200/70 sm:p-6"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-700">{title}</p>
              <ul className="mt-3 space-y-2.5 text-[0.99rem] leading-7 text-slate-700">
                {entries.map((entry, index) => (
                  <li key={`card-${i}-entry-${index}`} className="flex gap-2">
                    <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                    <span>{renderInlineContent(entry)}</span>
                  </li>
                ))}
              </ul>
            </section>,
          );
          continue;
        }
      }

      nodes.push(<p key={`p-${i}`}>{renderInlineContent(block.content)}</p>);
    }

    if (MdxComp) {
      nodes.push(<MdxComp key="mdx-comp" />);
    }

    return nodes;
  }, [MdxComp, headingItems, post, slug]);

  if (!post && !MdxComp) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20">
        <h1 className="text-2xl font-bold">Article not found</h1>
        <p className="mt-2"><Link className="text-primary-600" to="/blog">Back to blog</Link></p>
      </div>
    );
  }

  const reviewLabel = metaSource.modifiedDate
    ? `Updated ${formatBlogDate(metaSource.modifiedDate)}`
    : `Published ${formatBlogDate(metaSource.date)}`;

  return (
    <div className={useAuthorityLayout ? 'min-h-screen bg-[#F4F8FF] text-slate-900' : 'min-h-screen bg-[linear-gradient(180deg,#E7F3FF_0%,#F1EDFC_20%,#FFFFFF_48%,#F4F8FF_100%)] text-slate-900'}>
      <ResearchArticleHero
        eyebrowPrimary={eyebrowPrimary}
        eyebrowSecondary={eyebrowSecondary}
        title={metaSource.title}
        description={heroDescription}
        authorLabel={articleAuthorLabel}
        authorRole={articleAuthor.role}
        authorTo={articleAuthor.profilePath}
        dateLabel={formatBlogDate(metaSource.date)}
        readTimeLabel={metaSource.readTime || '5 min read'}
        actions={heroActions}
        searchPainPoints={heroSearchPainPoints}
        searchLabel={isSchoolConversion ? 'Schools often ask' : 'Parents often search'}
        heroPoints={resolvedHeroPoints}
        compact={useAuthorityLayout}
        heroImage={isAuthorityArticle ? resolvedHero : undefined}
        heroImageAlt={isAuthorityArticle ? metaSource.title : undefined}
      />

      <div className={useAuthorityLayout ? 'mx-auto max-w-[1380px] px-4 py-7 sm:px-6 sm:py-9' : 'mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10'}>
        <div className={useAuthorityLayout ? 'grid items-start gap-7 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)]' : 'grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]'}>
          <div className={useAuthorityLayout ? 'min-w-0 space-y-8 lg:order-2' : 'min-w-0 space-y-8'}>
            <KnowledgeBreadcrumbs items={breadcrumbItems} tone="light" />

            {isSatpinGuide && post ? (
              <Suspense
                fallback={
                  <div className="rounded-[2rem] border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
                    Loading SATPIN learning guide…
                  </div>
                }
              >
                <SatpinGuideExperience
                post={post}
                headingItems={headingItems}
                tocItems={tocItems}
                  resolvedHero={resolvedHero}
                />
              </Suspense>
            ) : isAuthorityArticle && post ? (
              <Suspense
                fallback={
                  <div className="rounded-[2rem] border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
                    Loading article guide…
                  </div>
                }
              >
                <AuthorityBlogExperience
                  post={post}
                  headingItems={headingItems}
                  tocItems={tocItems}
                />
              </Suspense>
            ) : (
              <>
            {resolvedHero ? (
              <div className="self-start overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
                <div className={`aspect-[1.68/1] w-full ${isStoryUnderstandingPillar ? 'xl:aspect-[2.25/1]' : 'xl:aspect-[2.05/1]'}`}>
                  <img
                    src={resolvedHero}
                    alt={metaSource.title}
                    className="h-full w-full bg-slate-100 object-cover object-center"
                    width={1600}
                    height={900}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                  />
                </div>
              </div>
            ) : null}

            <section className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-700">Quick answer</p>
              <h2 className="ts-answer-title ts-blog-hero-title mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-4xl">
                {metaSource.title}
              </h2>
              <p className="ts-answer-summary ts-blog-quick-answer mt-4 max-w-4xl text-lg leading-8 text-slate-700">
                {heroDescription}
              </p>
            </section>

            <article className="rounded-[2rem] border border-slate-200 bg-white px-6 py-8 shadow-[0_24px_60px_rgba(15,23,42,0.06)] sm:px-8">
              <div className={`prose prose-slate prose-lg max-w-none prose-headings:font-black prose-headings:tracking-tight ${isStoryUnderstandingPillar ? 'prose-h2:mt-24 prose-h3:mt-12' : 'prose-h2:mt-20 prose-h3:mt-11'} prose-h2:mb-6 prose-h2:border-b prose-h2:border-slate-200 prose-h2:pb-2 prose-h2:text-3xl sm:prose-h2:text-[2.2rem] prose-h2:text-slate-950 prose-h3:mb-3 prose-h3:text-xl sm:prose-h3:text-[1.55rem] prose-h3:text-slate-900 prose-p:my-5 prose-p:text-[1.04rem] prose-p:leading-8 prose-p:text-slate-700 prose-ul:my-6 prose-li:my-2 prose-li:text-slate-700`}>
                {articleNodes}
              </div>
            </article>


              </>
            )}

            {post?.faq?.length ? <ParentsAlsoAsk items={post.faq} /> : null}

            <AboutAuthor
              author={articleAuthor}
              variant={metaSource.category === 'Research' ? 'research' : 'standard'}
              evidenceLabel={evidenceSummary?.label}
              reviewLabel={reviewLabel}
            />

            {isSatpinGuide ? (
              <section className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
                <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                  <div className="p-6 sm:p-8">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Next step</p>
                    <h2 className="mt-3 max-w-2xl text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                      Not sure what your child should learn next?
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
                      A free phonics assessment can identify the current decoding stage and the most useful next step without adding more random practice.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 border-t border-slate-100 p-6 sm:flex-row lg:border-l lg:border-t-0 lg:p-8">
                    <Link
                      to="/book-demo"
                      className="inline-flex items-center justify-center rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      Book free assessment
                    </Link>
                    <Link
                      to="/phonics"
                      className="inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Explore phonics
                    </Link>
                  </div>
                </div>
              </section>
            ) : blogConversionConfig && slug ? (
              <BlogConversionCard slug={slug} config={blogConversionConfig} />
            ) : null}

            {!useAuthorityLayout ? (
            <section className="rounded-[2rem] border border-slate-200 bg-[linear-gradient(135deg,#F1EDFC_0%,#E7F3FF_100%)] p-6 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-700">
                {isSchoolConversion ? 'Recommended Next for Schools' : 'Recommended Next for Parents'}
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
                {isSchoolConversion ? 'Continue with school implementation resources' : 'Looking for more structured support?'}
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
                {isSchoolConversion
                  ? 'Explore the school partnership route and related implementation guidance.'
                  : 'Explore the most relevant program or compare course options directly.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3 text-sm font-semibold">
                {recommendedPrimaryAction && (
                  <Link to={recommendedPrimaryAction.to} className="inline-flex items-center rounded-full bg-slate-950 px-5 py-3 text-white transition hover:bg-slate-800">
                    {recommendedPrimaryAction.label}
                  </Link>
                )}
                {!isSchoolConversion && !hasCoursesLink && !suppressCoursesFallback ? (
                  <Link to="/courses" className="inline-flex items-center rounded-full border border-slate-200 bg-[#f4f8fc] px-5 py-3 text-slate-900 transition hover:bg-[#e8f1f8]">Explore all courses</Link>
                ) : null}
              </div>
            </section>
            ) : null}
          </div>

          <aside className={useAuthorityLayout ? 'hidden lg:order-1 lg:block lg:sticky lg:top-24 lg:self-start' : 'space-y-4 lg:sticky lg:top-24 lg:self-start'}>
            {isSatpinGuide ? (
              <SatpinGuideSidebar tocItems={tocItems} />
            ) : isAuthorityArticle && slug ? (
              <AuthorityBlogSidebar
                tocItems={tocItems}
                articleSlug={slug}
                articleLabel={(metaSource.category || 'Article') + ' guide'}
              />
            ) : (
              <>

            <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary-700">Article snapshot</p>
              <div className="mt-4 rounded-[1.6rem] border border-slate-200 bg-[linear-gradient(135deg,#FFF5DF,#E7F3FF)] p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Quick answer</p>
                <p className="ts-blog-quick-answer mt-3 text-base leading-8 text-slate-700">
                  {metaSource.excerpt || buildMetaDescription(metaSource)}
                </p>
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Category</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{metaSource.category || 'Parent Tips'}</p>
                </div>
                <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Best next move</p>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{sidebarConfig.sidebarDescription}</p>
                </div>
              </div>
            </div>

            {tocItems.length ? (
              <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">On this page</p>
                <nav className="mt-5 space-y-2">
                  {tocItems.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="block text-sm font-semibold leading-6 text-slate-900 transition hover:text-primary-700"
                    >
                      {item.title}
                    </a>
                  ))}
                </nav>
              </div>
            ) : null}

            <div className="rounded-[2rem] border border-slate-200 bg-[linear-gradient(135deg,#FFF5DF,#E7F3FF)] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">{sidebarConfig.sidebarTitle}</p>
              <p className="mt-3 text-sm leading-7 text-slate-600">{sidebarConfig.sidebarDescription}</p>
              <div className="mt-5 space-y-3">
                {sidebarConfig.sidebarLinks.map((link) => (
                  <Link
                    key={link.label}
                    to={link.to}
                    className="block rounded-[1.25rem] border border-white/80 bg-white/85 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:border-slate-300"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>

              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default BlogPostPage;
