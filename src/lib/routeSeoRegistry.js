import { HOMEPAGE_SEO_META } from './homeSeoMeta.js';
import { SPEAKING_META_DESCRIPTION_EXPERIMENT } from './speakingMetaDescriptionExperiment.js';
import { PUBLIC_COURSE_PAGE_CONFIGS } from './publicCoursePages.js';
import { PHONICS_PUBLISHED_RESOURCE_SEO } from './phonicsPublicationRegistry.js';
import { PHONICS_AGE_PROGRAMME_SEO } from './phonicsAgeProgrammeRegistry.js';
import { GRAMMAR_PROGRAMMATIC_RESOURCE_SEO } from './grammarProgrammaticSeoManifest.js';
import { GRAMMAR_REFERENCE_EXTENSION_RESOURCE_SEO } from './grammarReferenceExtensionSeoManifest.js';
import { VOCABULARY_RESOURCE_SEO } from './vocabularyAuthoritySeoManifest.js';

import { PUBLIC_SCHOOL_SEO } from './publicSchoolSeo.js';

export const ROUTE_SEO_REGISTRY = {
  ...PUBLIC_SCHOOL_SEO,
  ...PHONICS_PUBLISHED_RESOURCE_SEO,
  ...PHONICS_AGE_PROGRAMME_SEO,
  ...GRAMMAR_PROGRAMMATIC_RESOURCE_SEO,
  ...GRAMMAR_REFERENCE_EXTENSION_RESOURCE_SEO,
  ...VOCABULARY_RESOURCE_SEO,
  '/': HOMEPAGE_SEO_META,
  '/courses': {
    title: 'English Courses for Kids: Phonics, Grammar and Public Speaking | Tiny Steps Learning',
    description:
      'Compare Tiny Steps English courses for children aged 3–12 across phonics, reading, grammar, sentence formation, and public speaking. Book one free 35-minute 1:1 demo assessment class.',
    canonicalPath: '/courses',
    ogType: 'website',
  },
  '/curriculum': {
    title: 'English Curriculum for Kids Ages 3–12 | Tiny Steps Learning',
    description:
      'Explore the Tiny Steps English curriculum for kids ages 3–12 across phonics, reading, grammar and sentence building, and speaking and communication, with assessment-led placement.',
    canonicalPath: '/curriculum',
    ogType: 'website',
  },
  '/phonics': {
    title: 'Online Phonics Classes for Kids | Live 1:1 | Tiny Steps',
    description:
      'Live 1:1 online phonics classes for kids ages 3–12 in India and worldwide. Build blending, decoding, spelling and reading fluency with assessment-first placement.',
    canonicalPath: '/phonics',
    ogType: 'website',
    keywords:
      'online phonics classes,online phonics classes for kids,phonics classes for kids,phonics classes in India,live 1:1 phonics classes,1 to 1 phonics classes online,personalised phonics classes for kids,live online phonics classes,structured phonics classes for kids,synthetic phonics classes,phonics classes for struggling readers,phonics tutor online for kids,phonics classes for blending,phonics classes for decoding,phonics classes for ages 3 to 12',
  },
  '/grammar': {
    title: 'Online Grammar Classes for Kids | Live 1:1 | Tiny Steps',
    description:
      'Live 1:1 online grammar classes for kids in India and worldwide. Build sentence formation, tenses, punctuation, grammar accuracy and clearer school answers with assessment-first placement.',
    canonicalPath: '/grammar',
    ogType: 'website',
    keywords:
      'online grammar classes for kids,grammar classes for kids,grammar classes for kids India,English grammar classes for kids,1 to 1 grammar classes online,online grammar tutor for kids,sentence formation classes for kids,grammar classes for sentence formation,grammar classes to improve school answers,grammar correction classes for kids,online grammar classes in India,online grammar classes for kids worldwide',
  },
  '/speaking': {
    title: 'Online Public Speaking Classes for Kids | Live 1:1 | Tiny Steps',
    description: SPEAKING_META_DESCRIPTION_EXPERIMENT.candidateDescription,
    canonicalPath: '/speaking',
    ogType: 'website',
    keywords:
      'public speaking classes for kids online,public speaking classes for kids,public speaking course for kids,public speaking for kids,online speaking classes for kids,communication skills classes for kids online,communication classes for kids,1 to 1 public speaking classes for kids,online public speaking classes for kids India,public speaking classes for kids in India,online communication classes for kids,storytelling classes for kids online,presentation skills classes for kids,show and tell practice for kids,public speaking classes for kids worldwide',
  },
  '/group-phonics-classes-for-kids': {
    title: 'Online Group Phonics Classes for Kids | Tiny Steps',
    description: 'Live online group phonics classes for kids in India, from letter sounds and blending to longer-word decoding. Level-matched learning, ₹250 per child/class.',
    canonicalPath: '/group-phonics-classes-for-kids',
    ogType: 'website',
  },
  '/group-grammar-classes-for-kids': {
    title: 'Online Group Grammar Classes for Kids | Tiny Steps',
    description: 'Live online group grammar classes for kids ages 5–12. Practise sentence building and grammar in speaking and writing. ₹250 per child/class.',
    canonicalPath: '/group-grammar-classes-for-kids',
    ogType: 'website',
  },
  '/group-public-speaking-classes-for-kids': {
    title: 'Online Group Public Speaking Classes for Kids | Tiny Steps',
    description: 'Live online group public speaking classes for kids ages 4–12. Practise storytelling and presentations with teacher guidance. ₹250 per child/class.',
    canonicalPath: '/group-public-speaking-classes-for-kids',
    ogType: 'website',
  },
  '/speaking-progress-framework': {
    title: 'How Tiny Steps Measures Speaking Progress | 10-Skill Framework',
    description:
      'See the Tiny Steps Speaking Progress Framework: 10 observable speaking dimensions, support-to-independence evidence, fresh-task transfer checks, and parent-friendly progress reviews.',
    canonicalPath: '/speaking-progress-framework',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
    keywords:
      'speaking progress for kids,how to measure speaking progress,public speaking progress framework,speaking assessment for children,communication skills progress for kids,public speaking rubric for kids',
  },
  '/book-demo': {
    title: 'Free 35-Minute 1:1 English Assessment | Tiny Steps',
    description:
      'Book one free 35-minute live 1:1 online English assessment for your child. Identify the right phonics, reading, grammar, writing or speaking path before enrolment.',
    canonicalPath: '/book-demo',
    ogType: 'website',
    keywords:
      'free English assessment for kids online,free online English assessment for kids,free English demo class for kids,free online English demo class,free 1 to 1 English demo class,English level assessment for kids,online English assessment for child,free English trial class for kids,book English demo class for kids,free phonics assessment online,free reading assessment for kids,free grammar assessment for kids,free speaking assessment for kids',
  },
  '/resources': {
    title: 'English Learning Resources for Kids, Parents & Educators | Tiny Steps',
    description:
      'Explore phonics and reading, grammar and writing, vocabulary, speaking and communication guides, parent help, free learning activities, and school resources from Tiny Steps.',
    canonicalPath: '/resources',
    ogType: 'website',
  },
  '/resources/phonics': {
    title: 'Phonics & Reading Resource Hub | Tiny Steps Learning',
    description:
      'Browse Tiny Steps phonics and early-reading guides by learning pathway, practice need, and common reading problem. Find existing guides, games, and parent support in one place.',
    canonicalPath: '/resources/phonics',
    ogType: 'website',
  },
  '/resources/grammar': {
    title: 'Grammar & Writing Resource Hub | Tiny Steps Learning',
    description:
      'Browse Tiny Steps grammar and writing resources for sentence formation, grammar accuracy, writing development, common learning problems, and focused practice.',
    canonicalPath: '/resources/grammar',
    ogType: 'website',
  },
  '/resources/speaking': {
    title: 'Speaking & Communication Resource Hub | Tiny Steps Learning',
    description:
      'Browse Tiny Steps speaking and communication resources for fuller sentences, confidence, storytelling, classroom participation, common speaking problems, and practice.',
    canonicalPath: '/resources/speaking',
    ogType: 'website',
  },
  '/blog': {
    title: 'Phonics, Reading, Grammar & Speaking Guides | Tiny Steps',
    description:
      'Read expert articles on English language learning, teaching strategies, and child development. Tips for parents and educators.',
    canonicalPath: '/blog',
    ogType: 'website',
  },
  '/blog/what-is-jolly-phonics-and-is-it-the-best-way-to-teach-reading': {
    title: 'What is Jolly Phonics and is it the best way to teach reading? | Tiny Steps',
    description:
      'Understand what Jolly Phonics is, how it compares with other reading approaches, and how Tiny Steps uses a structured synthetic phonics method for confident reading.',
    canonicalPath: '/blog/what-is-jolly-phonics-and-is-it-the-best-way-to-teach-reading',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'article',
  },
  '/pricing': {
    title: 'Online English Classes for Kids Fees & Pricing | Tiny Steps',
    description:
      'Compare One-to-One Classes at ₹400 per 35-minute class with Group Classes at ₹250 per child for 50 minutes. View fees and programme options.',
    canonicalPath: '/pricing',
    ogType: 'website',
    keywords:
      'online English classes for kids fees,online English classes fees,English classes for kids price,online English classes pricing,online English classes cost India,English classes fees India,1 to 1 English class fees,1 to 1 English classes price,online English tutor fees for kids,small group English class fees,live online English class price,online English course fees for kids',
  },
  '/sitemap': {
    title: 'Sitemap | Tiny Steps Learning',
    description:
      'Browse the public Tiny Steps sitemap, including phonics, grammar, communication, parent resources, blog content, and crawl feeds.',
    canonicalPath: '/sitemap',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/contact': {
    title: 'Contact Tiny Steps Learning | Admissions & Parent Support',
    description:
      'Contact Tiny Steps Learning for admissions, parent support, school partnerships and general enquiries. Reach our team by WhatsApp, phone or email.',
    canonicalPath: '/contact',
    ogType: 'website',
  },
  '/why-tiny-steps': {
    title: 'Why Choose Tiny Steps Learning | Online English Classes for Kids',
    description:
      'See why parents choose Tiny Steps Learning for child-friendly online phonics, reading, grammar, sentence formation, and public speaking classes.',
    canonicalPath: '/why-tiny-steps',
    ogType: 'website',
  },
  '/faq': {
    title: 'Parent FAQ: Classes, Fees & English Learning | Tiny Steps',
    description:
      'Answers for parents about Tiny Steps online English classes for kids: fees, class duration, teachers, progress, scheduling, policies and the free assessment.',
    canonicalPath: '/faq',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/team': {
    title: 'Meet the Tiny Steps Learning Team | Founder-Led English Learning',
    description:
      'Meet the founder-led academic team behind Tiny Steps Learning and discover how structured curriculum, trained teachers and continuous academic support help children build confident English skills.',
    canonicalPath: '/team',
    ogType: 'website',
    ogImage: '/priya-founder-tiny-steps-learning.webp',
  },
  '/team/vannala-ravali-priya': {
    title: 'Vannala Ravali Priya | Founder of Tiny Steps Learning',
    description:
      'Meet Vannala Ravali Priya, Founder of Tiny Steps Learning. Learn about her work in phonics, English curriculum development, teacher development and academic quality.',
    canonicalPath: '/team/vannala-ravali-priya',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
    ogImage: '/priya-founder-tiny-steps-learning.webp',
  },
  '/class-samples': {
    title: 'Real Class Sample Videos for Parents | Tiny Steps Learning',
    description:
      'Watch real Tiny Steps phonics, reading, grammar, and communication class moments so parents can see what our online English classes for kids actually look like before booking a demo.',
    canonicalPath: '/class-samples',
    ogType: 'website',
    keywords:
      'online phonics classes,english classes for kids,real class samples,what Tiny Steps classes look like,online reading classes for kids,grammar classes for children',
  },
  '/testimonials': {
    title: 'Parent Reviews | Tiny Steps Learning',
    description:
      'Read a curated sample of parent feedback across Tiny Steps phonics, grammar, and public speaking programs, with ongoing reviews shared on trusted third-party platforms.',
    canonicalPath: '/testimonials',
    ogType: 'website',
  },
  '/for-schools': {
    title: 'Phonics Program for Schools in India | Tiny Steps',
    description:
      'Research-aligned phonics curriculum, digital classroom content, teacher training, and year-long support for schools in India.',
    canonicalPath: '/for-schools',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
    keywords:
      'phonics program for schools,school phonics curriculum India,phonics teacher training for schools,synthetic phonics program India,phonics partnership for international schools',
  },
  '/careers': {
    title: 'Tiny Steps Learning Careers | Teacher Recruitment Closed',
    description:
      'Tiny Steps Learning teacher positions are filled. Applications closed on 11 October 2026; no new teacher applications are being accepted.',
    canonicalPath: '/careers',
    ogType: 'website',
    keywords:
      'Tiny Steps Learning careers,Tiny Steps Learning teacher recruitment closed,Tiny Steps Learning recruitment update,Tiny Steps Learning teaching team',
  },
  '/learning-partner': {
    title: 'Learning Partner Support | Tiny Steps Learning',
    description:
      'Learn how Tiny Steps Learning Partners support parents, teachers, and children with onboarding, scheduling, and steady progress.',
    canonicalPath: '/learning-partner',
    ogType: 'website',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Tiny Steps Learning',
    description:
      "Read the Tiny Steps Learning privacy policy covering family data collection, children's privacy, cookies, security, retention, and parent rights.",
    canonicalPath: '/privacy-policy',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/terms-and-conditions': {
    title: 'Terms and Conditions | Tiny Steps Learning',
    description:
      'Review the Tiny Steps Learning terms covering enrolment, payments, scheduling, conduct, intellectual property, liability, and governing law.',
    canonicalPath: '/terms-and-conditions',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/refund-guarantee': {
    title: 'Refund and Guarantee Policy | Tiny Steps Learning',
    description:
      'Read the Tiny Steps Learning refund and guarantee policy covering assessments, 7-day refunds, unused classes, mentor fit, and refund processing timelines.',
    canonicalPath: '/refund-guarantee',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/parents': {
    title: 'Parents Hub: Choose the Right Learning Path | Tiny Steps',
    description:
      "Parent hub for choosing the right Tiny Steps path for your child across phonics, reading, grammar, sentence formation, writing, communication, and progress support.",
    canonicalPath: '/parents',
    ogType: 'website',
    ogImage: '/og-parents.png',
  },
  '/parents/getting-started': {
    title: 'Getting Started Guide | Parents Hub | Tiny Steps Learning',
    description:
      'A step-by-step guide for parents to get started with Tiny Steps Learning. Enrollment, first class, and what to expect.',
    canonicalPath: '/parents/getting-started',
    ogType: 'article',
  },
  '/parents/choosing-course': {
    title: 'Choose the Right English Course for Your Child | Tiny Steps',
    description:
      "Use this parent decision guide to choose phonics, reading, grammar, sentence formation, writing, or communication support based on your child’s current level.",
    canonicalPath: '/parents/choosing-course',
    ogType: 'article',
  },
  '/parents/scheduling': {
    title: 'Scheduling Classes | Parents Hub | Tiny Steps Learning',
    description:
      "Tips for scheduling and managing your child's online English classes with flexibility and consistency.",
    canonicalPath: '/parents/scheduling',
    ogType: 'article',
  },
  '/parents/payments': {
    title: 'Payments & Invoicing | Parents Hub | Tiny Steps Learning',
    description: 'Learn about our flexible payment options, billing cycles, and invoicing for English classes.',
    canonicalPath: '/parents/payments',
    ogType: 'article',
  },
  '/parents/tracking-progress': {
    title: "Tracking Your Child's Progress | Parents Hub | Tiny Steps Learning",
    description:
      "Understand how Tiny Steps Learning helps you track your child's English learning progress and celebrate milestones.",
    canonicalPath: '/parents/tracking-progress',
    ogType: 'article',
  },
  '/parents/helping-with-homework': {
    title: 'Helping with Homework | Parents Hub | Tiny Steps Learning',
    description:
      "Tips and strategies for parents to support your child's English practice and homework between classes.",
    canonicalPath: '/parents/helping-with-homework',
    ogType: 'article',
  },
  '/parents/phonics-mission': {
    title: 'Phonics Mission Guide | Parents Hub | Tiny Steps Learning',
    description:
      "A parent's guide to the Phonics Mission program. How to help your child master phonics through engaging practice.",
    canonicalPath: '/parents/phonics-mission',
    ogType: 'article',
  },
  '/parents/reading-at-home': {
    title: 'Reading at Home | Parents Hub | Tiny Steps Learning',
    description:
      "Strategies for parents to encourage reading at home and support your child's literacy development.",
    canonicalPath: '/parents/reading-at-home',
    ogType: 'article',
  },
  '/parents/speech-confidence': {
    title: 'Building Speech Confidence | Parents Hub | Tiny Steps Learning',
    description: 'How to help your shy child build confidence in speaking English. Tips from our expert mentors.',
    canonicalPath: '/parents/speech-confidence',
    ogType: 'article',
  },
  '/parents/common-mistakes': {
    title: 'Common Learning Mistakes | Parents Hub | Tiny Steps Learning',
    description: 'Avoid common pitfalls in English learning. Expert advice from Tiny Steps Learning mentors.',
    canonicalPath: '/parents/common-mistakes',
    ogType: 'article',
  },
  '/summer-english-camp-2026': {
    title: 'Tiny Steps Summer Camp 2026 | 24 Live Classes for Kids | 27 Apr to 13 Jun',
    description:
      'Summer English Camp 2026 now lives under Tiny Steps Summer Camp 2026. Explore the summer season from 27 April to 13 June 2026, with 24 live online classes in 4 weeks, Monday to Saturday batches, Sunday holiday, and limited batch start dates on 27 April, 4 May, 11 May and 18 May 2026.',
    canonicalPath: '/summer-camps',
    robots: 'noindex, follow',
    ogType: 'website',
    keywords:
      'summer camp for kids,online summer camp for kids,summer classes for kids online,phonics summer camp,grammar summer camp for kids,public speaking summer camp for kids,online summer camp india,english summer camp for kids',
  },
  '/summer-camps': {
    title: 'Online Summer English Camp for Kids in India | Tiny Steps Summer Camp 2026',
    description:
      'Join Tiny Steps Summer Camp 2026 for children in India with focused tracks in phonics, grammar, and speaking. Includes 24 live classes in 4 weeks with limited start dates.',
    canonicalPath: '/summer-camps',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
    keywords:
      'summer camp for kids,online summer camp for kids,summer classes for kids online,online summer camp india,summer camp for kids india,phonics summer camp,grammar summer camp for kids,public speaking summer camp for kids,english summer camp for kids,online phonics summer camp mumbai,grammar summer classes for kids delhi ncr,public speaking summer camp bengaluru,best online summer camp for 8 year olds,how do online summer camps work,live online summer camp with recordings,free level assessment for kids summer camp',
  },
  '/summer-camps/phonics-fast-track': {
    title: 'Phonics Fast Track Summer Camp for Kids | Tiny Steps Learning',
    description:
      'Phonics Fast Track is a live online summer camp track for children focused on letter sounds, blending, decoding, reading confidence, and structured phonics practice.',
    canonicalPath: '/summer-camps/phonics-fast-track',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/summer-camps/grammar-fast-track': {
    title: 'Grammar Fast Track Summer Camp for Kids | Tiny Steps Learning',
    description:
      'Grammar Fast Track is a live online summer camp track for children focused on sentence formation, grammar accuracy, punctuation, writing clarity, and confident expression.',
    canonicalPath: '/summer-camps/grammar-fast-track',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/summer-camps/speaking-fast-track': {
    title: 'Speaking Fast Track Summer Camp for Kids | Tiny Steps Learning',
    description:
      'Speaking Fast Track is a live online summer camp track for children focused on communication confidence, vocabulary, structured answers, storytelling, and presentation readiness.',
    canonicalPath: '/summer-camps/speaking-fast-track',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/seasonal/christmas-tree': {
    title: 'Christmas Tree Decorating Game | Tiny Steps Learning',
    description:
      'Decorate a festive Christmas tree in this seasonal Tiny Steps Learning activity for children.',
    canonicalPath: '/seasonal/christmas-tree',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/summer-camp-for-kids-india': {
    title: 'Summer Camp for Kids India (Parent Planning Guide) | Tiny Steps Learning',
    description:
      'Parent planning guide to choose the right online summer camp for kids in India by age, track, and learning outcome, with the current Tiny Steps Summer Camp 2026 format clearly explained.',
    canonicalPath: '/summer-camp-for-kids-india',
    ogType: 'website',
  },
  '/summer-reading-program-kids': {
    title: 'Summer Reading Program for Kids | Tiny Steps',
    description:
      'Seasonal reading support for children who read slowly, guess words, or avoid passages, with phonics checks, fluency practice, comprehension guidance, and confidence-building.',
    canonicalPath: '/summer-reading-program-kids',
    ogType: 'website',
  },
  '/summer-speaking-camp-kids': {
    title: 'Summer Speaking Camp for Kids | Tiny Steps',
    description:
      'Seasonal communication confidence program focused on vocabulary, sentence formation, storytelling, guided speaking, expression, and presentation readiness for children.',
    canonicalPath: '/summer-speaking-camp-kids',
    ogType: 'website',
  },
  '/online-phonics-reading-classes': {
    title: 'Early Reading & Phonics Support Classes (Ages 3-8) | Tiny Steps Learning',
    description:
      'Early-reader phonics and reading support for ages 3-8 with letter sounds, blending, CVC decoding, and first-sentence reading confidence for families in India and globally.',
    canonicalPath: '/phonics',
    ogType: 'website',
    robots: 'noindex,follow',
  },
  '/best-online-phonics-classes-for-kids-in-india': {
    title: 'Best Online Phonics Classes for Kids in India | Tiny Steps Learning',
    description:
      'Compare online phonics classes for kids in India by child fit, 1:1 vs group format, curriculum, live correction, reading transfer, progress visibility and overall value.',
    canonicalPath: '/best-online-phonics-classes-for-kids-in-india',
    ogType: 'website',
  },
  '/best-online-phonics-classes-india': {
    title: 'Best Online Phonics Classes for Kids in India | Tiny Steps Learning',
    description:
      'Compare online phonics classes for kids in India by child fit, 1:1 vs group format, curriculum, live correction, reading transfer, progress visibility and overall value.',
    canonicalPath: '/best-online-phonics-classes-for-kids-in-india',
    ogType: 'website',
  },
  '/phonics-apps-for-preschoolers-india': {
    title: 'Phonics Apps for Preschoolers in India | Tiny Steps Learning',
    description:
      'Parent-friendly guide to phonics apps for preschoolers in India with screen-time advice, app selection criteria, and a simple home routine.',
    canonicalPath: '/phonics-apps-for-preschoolers-india',
    ogType: 'website',
  },
  '/phonics-games-for-preschoolers': {
    title: 'Phonics Games for Preschoolers | Tiny Steps Learning',
    description:
      'Simple phonics games for preschoolers that build letter-sound recognition, blending confidence, and short daily practice habits.',
    canonicalPath: '/phonics-games-for-preschoolers',
    ogType: 'website',
  },
  '/phonics-learning-games': {
    title: 'Phonics Practice Games for Kids | Tiny Steps Learning',
    description:
      'Interactive phonics practice games for kids with tracing, sound work, and reading readiness. Rs 199/month or Rs 999 lifetime per child, with a 3-day digital games trial.',
    canonicalPath: '/phonics-learning-games',
    ogType: 'website',
  },
  '/free-english-games-for-kids': {
    title: 'Free English Games for Kids | Phonics, Reading, Grammar & Speaking',
    description:
      'Play free English learning games for kids from Tiny Steps. Practise phonics, letter sounds, reading, grammar, sentence building and speaking confidence. No login required.',
    canonicalPath: '/free-english-games-for-kids',
    ogType: 'website',
  },
  '/free-phonics-games-for-kids': {
    title: 'Free Phonics Games for Kids | Letter Sounds, Tracing & Listening',
    description:
      'Play free phonics games for kids from Tiny Steps. Practise letter tracing, letter sounds, sound listening and early reading skills online. No login required.',
    canonicalPath: '/free-phonics-games-for-kids',
    ogType: 'website',
  },
  '/free-letter-sound-games-for-kids': {
    title: 'Free Letter Sound Games for Kids | ABC Phonics Practice',
    description:
      'Help children practise alphabet sounds, phonics listening and early letter recognition with free online letter sound games from Tiny Steps.',
    canonicalPath: '/free-letter-sound-games-for-kids',
    ogType: 'website',
  },
  '/free-word-building-games-for-kids': {
    title: 'Free Word Building Games for Kids | CVC & Blending Practice',
    description:
      'Play free word building games for kids. Practise blending sounds, building simple words and improving early reading confidence online.',
    canonicalPath: '/free-word-building-games-for-kids',
    ogType: 'website',
  },
  '/free-sentence-building-games-for-kids': {
    title: 'Free Sentence Building Games for Kids | English Practice Online',
    description:
      'Help children build simple English sentences with free online sentence games from Tiny Steps. Practise grammar, word order and clear expression.',
    canonicalPath: '/free-sentence-building-games-for-kids',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/free-reading-games-for-kids': {
    title: 'Free Reading Games for Kids | Online Reading Practice',
    description:
      'Play free reading games for kids. Build fluency, word recognition and reading confidence with child-friendly English practice from Tiny Steps.',
    canonicalPath: '/free-reading-games-for-kids',
    ogType: 'website',
  },
  '/free-grammar-games-for-kids': {
    title: 'Free Grammar Games for Kids | English Grammar Practice Online',
    description:
      'Practise English grammar with free online games for kids. Learn sentences, grammar rules and language skills through child-friendly activities.',
    canonicalPath: '/free-grammar-games-for-kids',
    ogType: 'website',
  },
  '/free-speaking-games-for-kids': {
    title: 'Free Speaking Games for Kids | Confidence & Communication Practice',
    description:
      'Explore free speaking games for kids from Tiny Steps. Help children practise clear speaking, confidence, expression and communication skills.',
    canonicalPath: '/free-speaking-games-for-kids',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/free-letter-sounds-game-for-kids': {
    title: 'Free Letter Sounds Game for Kids | ABC Phonics Practice',
    description:
      'Play a free letter sounds game for kids from Tiny Steps. Help children match alphabet letters with phonics sounds through child-friendly online practice.',
    canonicalPath: '/free-letter-sounds-game-for-kids',
    ogType: 'website',
  },
  '/free-sound-listening-game-for-kids': {
    title: 'Free A-Z Phonics Sounds Game for Kids | Sound Detective',
    description:
      'Play a free A-Z phonics sounds game for kids. Listen to 26 basic alphabet letter sounds and choose the matching picture. No login required.',
    canonicalPath: '/free-sound-listening-game-for-kids',
    ogType: 'website',
  },
  '/free-word-building-game-for-kids': {
    title: 'Free Word Building Game for Kids | CVC & Blending Practice',
    description:
      'Play a free word building game for kids. Practise blending sounds, building simple words and improving early reading confidence online.',
    canonicalPath: '/free-word-building-game-for-kids',
    ogType: 'website',
  },
  '/free-spelling-game-for-kids': {
    title: 'Free Spelling Games for Kids | Adventure & Puzzle Lab',
    description:
      'Play Spelling Adventure (ages 5–8) or Spelling Puzzle Lab (ages 8–10+) for free. Build words, practise spelling patterns and correct mistakes. No login or sound.',
    canonicalPath: '/free-spelling-game-for-kids',
    ogType: 'website',
  },
  '/free-sentence-making-game-for-kids': {
    title: 'Free Sentence Making Game for Kids | English Sentence Practice',
    description:
      'Help children build simple English sentences with a free sentence making game from Tiny Steps. Practise word order, grammar and expression online.',
    canonicalPath: '/free-sentence-making-game-for-kids',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/free-reading-fluency-game-for-kids': {
    title: 'Free Reading Fluency Game for Kids | Online Reading Practice',
    description:
      'Play a free reading fluency game for kids. Build word recognition, smooth reading and English confidence through child-friendly practice.',
    canonicalPath: '/free-reading-fluency-game-for-kids',
    ogType: 'website',
  },
  '/free-grammar-practice-game-for-kids': {
    title: 'Free Grammar Practice Game for Kids | English Grammar Online',
    description:
      'Practise English grammar with a free online grammar game for kids from Tiny Steps. Build sentence sense, grammar awareness and confidence.',
    canonicalPath: '/free-grammar-practice-game-for-kids',
    ogType: 'website',
  },
  '/free-speaking-practice-game-for-kids': {
    title: 'Free Speaking Practice Game for Kids | Confidence & Communication',
    description:
      'Explore a free speaking practice game for kids. Help children build clear speaking, confidence, expression and communication skills.',
    canonicalPath: '/free-speaking-practice-game-for-kids',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/free-balloon-pop-phonics-game-for-kids': {
    title: 'Free Balloon Pop Phonics Game for Kids | Tiny Steps',
    description:
      'Play a free balloon pop phonics game for kids. Children listen to letter sounds, choose the correct balloon, and build early phonics recognition through play.',
    canonicalPath: '/free-balloon-pop-phonics-game-for-kids',
    ogType: 'website',
  },
  '/free-letter-tracing-game-for-kids': {
    title: 'Free ABC Tracing Game for Kids | Alphabet Letter Tracing Online',
    description:
      'Play a free online ABC tracing game for kids. Practise pre-writing strokes, uppercase letters, lowercase letters, and English alphabet formation for preschool and kindergarten learners.',
    canonicalPath: '/free-letter-tracing-game-for-kids',
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    ogType: 'website',
  },
  '/letter-tracing-with-sounds-game': {
    title: 'Letter Tracing With Sounds Game for Kids | Phonics Practice',
    description:
      'Help your child trace letters and connect each letter with its sound through a simple online phonics tracing game for kids.',
    canonicalPath: '/letter-tracing-with-sounds-game',
    ogType: 'website',
  },
  '/free-games/word-meaning-flashcards': {
    title: 'Vocabulary Adventure for Kids | Free Word Meaning Game | Tiny Steps',
    description:
      'Play a free vocabulary adventure game for kids. Practise word meanings, context clues, synonyms, antonyms, and word recall with child-friendly challenges.',
    canonicalPath: '/free-games/word-meaning-flashcards',
    ogType: 'website',
  },
  '/reading-classes-for-kids': {
    title: 'Online Reading Classes for Kids | Live 1:1 | Tiny Steps',
    description:
      'Live 1:1 online reading classes for kids ages 3–12 in India and worldwide. Build accurate reading, comprehension, vocabulary and reading confidence with assessment-first support.',
    canonicalPath: '/reading-classes-for-kids',
    ogType: 'website',
    keywords:
      'online reading classes for kids,reading classes for kids,reading classes for kids India,reading classes near me,reading class for kids near me,reading and writing classes for kids near me,english reading classes for kids,english reading classes for kids near me,best reading classes for kids,best online reading classes for kids,online reading improvement classes,reading improvement classes for kids,reading classes for struggling readers,child struggling to read,reading comprehension classes for kids,reading tutor online,online reading tutor for kids,reading support for kids,help child read fluently,1-to-1 reading classes online,online reading classes in India,reading classes in India,online reading classes for kids worldwide',
  },
  '/spoken-english-classes-for-kids-online': {
    title: 'Spoken English Classes for Kids Online | Live 1:1 | Tiny Steps',
    description:
      'Live 1:1 spoken English classes for kids in India and worldwide. Build fuller sentences, conversational fluency, grammar in use and speaking confidence in 35-minute classes.',
    canonicalPath: '/spoken-english-classes-for-kids-online',
    ogType: 'website',
    keywords:
      'spoken English classes for kids online,English speaking classes for kids,online spoken English classes for kids,1 to 1 spoken English classes for kids,English fluency classes for kids,conversational English classes for kids,English conversation classes for kids online,online English speaking practice for kids,spoken English classes for NRI kids,online English speaking tutor for kids,online spoken English classes for kids worldwide',
  },
  '/writing-classes-for-kids': {
    title: 'Creative Writing Classes for Kids Online | Live 1:1 | Tiny Steps',
    description:
      'Live 1:1 creative and English writing classes for kids in India and worldwide. Build ideas, paragraphs, school answers, editing skills and independent writing with personalised feedback.',
    canonicalPath: '/writing-classes-for-kids',
    ogType: 'website',
    keywords:
      'creative writing classes for kids online,online writing classes for kids,writing classes for kids,English writing classes for kids,1 to 1 writing classes online,paragraph writing classes for kids,story writing classes for kids,school writing support for kids,writing tutor for kids online,writing improvement classes for kids,creative writing tutor for kids,online writing classes for kids worldwide',
  },
  '/phonics-fees-india': {
    title: 'Phonics Class Fees in India 2026 | 1:1 & Group Price Guide',
    description:
      'Compare 2026 live-online phonics class fees in India with verified public 1:1 and group prices, provider sources, and practical online-vs-offline cost factors.',
    canonicalPath: '/phonics-fees-india',
    ogType: 'website',
    keywords:
      'phonics classes fees in India,phonics class fees India,online phonics classes fees,phonics classes cost India,1 to 1 phonics class fees,group phonics class fees,phonics course price India,phonics class price per session,phonics classes fees for kids,small group phonics fees',
  },
  '/online-english-classes-for-kids': {
    title: 'Online English Classes for Kids | Live 1:1 | Tiny Steps',
    description:
      'Live online English classes and 1:1 English tutoring for kids ages 3–12 in India and worldwide. Find the right phonics, reading, grammar, writing or speaking path after a free assessment.',
    canonicalPath: '/online-english-classes-for-kids',
    ogType: 'website',
    keywords:
      'online English classes for kids,online English classes for children,live online English classes for kids,1 to 1 English classes for kids online,online English tutor for kids,1 to 1 English tutor for kids online,online English classes for kids ages 3 to 12,online English classes for kids India,online English classes for NRI kids,online English classes for kids in UAE,online English classes for kids in USA,online English classes for kids in UK,online English classes for kids in Australia,online English classes for kids in Singapore,online English classes for kids worldwide',
  },
  '/online-english-classes-hyderabad': {
    title: 'Online English Classes for Kids in Hyderabad | Tiny Steps',
    description:
      'Live online English classes for kids ages 3–12 in Hyderabad. Start with a free 35-minute 1:1 assessment, then choose the right phonics, reading, grammar, writing or speaking path.',
    canonicalPath: '/online-english-classes-hyderabad',
    ogType: 'website',
    keywords:
      'online English classes for kids in Hyderabad,online English classes Hyderabad kids,English classes for kids Hyderabad,English classes for children in Hyderabad,live online English classes for kids Hyderabad,1 to 1 English classes for kids Hyderabad,online English learning for kids Hyderabad',
  },
  '/english-classes-for-4-year-old': {
    title: 'English Classes for 4 Year Old | Tiny Steps Learning',
    description:
      'English classes for 4 year old children focused on listening, letter sounds, early vocabulary, playful speaking confidence, and gentle online learning routines.',
    canonicalPath: '/english-classes-for-4-year-old',
    ogType: 'website',
  },
  '/english-classes-for-5-year-old': {
    title: 'Online English Classes for 5-Year-Old Children | Tiny Steps',
    description:
      'Age-focused online English support for 5-year-olds covering letter sounds, blending readiness, early reading, vocabulary, simple sentences, and communication confidence.',
    canonicalPath: '/english-classes-for-5-year-old',
    ogType: 'website',
  },
  '/english-classes-for-6-year-old': {
    title: 'English Classes for 6 Year Old | Tiny Steps Learning',
    description:
      'English classes for 6 year old children focused on reading fluency, grammar foundations, sentence formation, and stronger expression confidence.',
    canonicalPath: '/english-classes-for-6-year-old',
    ogType: 'website',
  },
  '/english-classes-for-7-10-year-old': {
    title: 'Online English Classes for Ages 7-10 | Tiny Steps',
    description:
      'Online English classes for ages 7-10 focused on reading fluency, grammar accuracy, sentence formation, writing clarity, and confident communication.',
    canonicalPath: '/english-classes-for-7-10-year-old',
    ogType: 'website',
  },
  '/child-not-reading-properly': {
    title: 'Child Not Reading Properly? Find the Real Gap | Tiny Steps',
    description:
      'Understand whether your child’s reading gap is phonics, blending, fluency, comprehension, or confidence, and get the right assessment-first learning path.',
    canonicalPath: '/child-not-reading-properly',
    ogType: 'website',
  },
  '/slow-reader-child-help': {
    title: 'Child Reads Slowly? Causes & Reading Help | Tiny Steps',
    description:
      'Why does my child read so slowly? Try a gentle at-home reading check, learn what helps word-by-word reading, and explore live support at Tiny Steps.',
    canonicalPath: '/slow-reader-child-help',
    ogType: 'website',
  },
  '/shy-child-speaking-confidence': {
    title: 'Shy Child Speaking Confidence Help | Tiny Steps',
    description:
      'Help your child move from hesitation to confident communication through guided vocabulary, sentence formation, storytelling, expression, and speaking practice.',
    canonicalPath: '/shy-child-speaking-confidence',
    ogType: 'website',
  },
  '/reading-fluency-program': {
    title: 'Reading Fluency Classes for Kids Online | Tiny Steps Learning',
    description:
      'Live 1:1 reading fluency classes for kids in India and worldwide. Build smoother connected reading, phrasing, accuracy and expression after decoding is stable.',
    canonicalPath: '/reading-fluency-program',
    ogType: 'website',
    keywords:
      'reading fluency program for kids,reading fluency programme for kids,reading fluency classes for kids online,online reading fluency classes,reading fluency tutor for kids,1 to 1 reading fluency classes,live reading fluency classes for kids,reading fluency course for kids',
  },
  '/confidence-building-program-kids': {
    title: 'Confidence Building Classes for Kids | Live 1:1 | Tiny Steps',
    description:
      'Live 1:1 confidence-building classes for kids in India and worldwide. Build speaking comfort, participation confidence and independent expression in 35-minute classes.',
    canonicalPath: '/confidence-building-program-kids',
    ogType: 'website',
    keywords:
      'confidence building classes for kids,confidence building program for kids,online confidence building classes for kids,1 to 1 confidence building classes for kids,speaking confidence classes for kids,confidence classes for shy children,live confidence building classes for kids,online confidence program for kids,confidence building classes for children,confidence building classes for kids worldwide',
  },
  '/english-foundation-program': {
    title: 'English Foundation Program for Kids | Tiny Steps',
    description:
      'Foundation pathway for children who need basics strengthened across phonics, reading readiness, grammar, sentence formation, writing readiness, and communication confidence.',
    canonicalPath: '/english-foundation-program',
    ogType: 'website',
  },
  '/phonics-classes-for-kids': {
    title: 'Synthetic Phonics & Jolly-Style Support Guide for Parents | Tiny Steps Learning',
    description:
      'Support guide for parents comparing synthetic phonics, SATPIN progression, and Jolly-style support. Primary authority page for phonics classes for kids is /phonics.',
    canonicalPath: '/phonics',
    ogType: 'website',
  },
  // TODO: Add high-intent pages:
  // /reading-classes-for-kids
  // /communication-classes-for-kids
  // /writing-classes-for-kids
  // /phonics-fees-india
  '/english-grammar-writing-classes': {
    title: 'Grammar Level Guide for Kids: Beginner vs Advanced | Tiny Steps',
    description:
      'Compare Beginner and Advanced Grammar levels, then choose the dedicated Grammar or Writing programme based on whether the child needs sentence accuracy or longer composition.',
    canonicalPath: '/english-grammar-writing-classes',
    robots: 'index,follow',
    ogType: 'website',
  },
  '/public-speaking-communication-kids': {
    title: 'Public Speaking & Communication Classes for Kids | Tiny Steps',
    description:
      'This legacy URL permanently redirects to the Tiny Steps Public Speaking & Communication programme owner.',
    canonicalPath: '/speaking',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/courses/basic-public-speaking': {
    title: 'Public Speaking Foundations for Kids | Tiny Steps',
    description:
      'This legacy course URL permanently redirects to the canonical Public Speaking Foundations course page.',
    canonicalPath: '/courses/public-speaking-foundations',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/courses/basic-public-speaking/': {
    title: 'Public Speaking Foundations for Kids | Tiny Steps',
    description:
      'This legacy course URL permanently redirects to the canonical Public Speaking Foundations course page.',
    canonicalPath: '/courses/public-speaking-foundations',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/courses/advanced-public-speaking': {
    title: 'Public Speaking Excellence for Kids | Tiny Steps',
    description:
      'This legacy course URL permanently redirects to the canonical Public Speaking Excellence course page.',
    canonicalPath: '/courses/public-speaking-excellence',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/courses/advanced-public-speaking/': {
    title: 'Public Speaking Excellence for Kids | Tiny Steps',
    description:
      'This legacy course URL permanently redirects to the canonical Public Speaking Excellence course page.',
    canonicalPath: '/courses/public-speaking-excellence',
    robots: 'noindex, follow',
    ogType: 'website',
  },
  '/login': {
    title: 'Sign In | Tiny Steps Learning',
    description: 'Sign in to your Tiny Steps Learning account.',
    canonicalPath: '/login',
    robots: 'noindex, nofollow',
  },
  '/founder/login': {
    title: 'Founder Sign In | Tiny Steps Learning',
    description: 'Sign in to the Tiny Steps founder workspace.',
    canonicalPath: '/founder/login',
    robots: 'noindex, nofollow',
  },
  '/teacher/login': {
    title: 'Teacher Sign In | Tiny Steps Learning',
    description: 'Sign in as a teacher.',
    canonicalPath: '/teacher/login',
    robots: 'noindex, nofollow',
  },
  '/parent/login': {
    title: 'Parent Sign In | Tiny Steps Learning',
    description: 'Sign in as a parent.',
    canonicalPath: '/parent/login',
    robots: 'noindex, nofollow',
  },
  '/learning-partner/login': {
    title: 'Learning Partner Sign In | Tiny Steps Learning',
    description: 'Sign in as a learning partner.',
    canonicalPath: '/learning-partner/login',
    robots: 'noindex, nofollow',
  },
  '/surya/login': {
    title: 'Admin Sign In | Tiny Steps Learning',
    description: 'Admin sign in.',
    canonicalPath: '/surya/login',
    robots: 'noindex, nofollow',
  },
  '/admin/login': {
    title: 'Admin Sign In | Tiny Steps Learning',
    description: 'Admin sign in.',
    canonicalPath: '/admin/login',
    robots: 'noindex, nofollow',
  },
  '/unauthorized': {
    title: 'Unauthorized | Tiny Steps Learning',
    description: 'You do not have permission to access this resource.',
    canonicalPath: '/unauthorized',
    robots: 'noindex, nofollow',
  },
  '/founder': {
    title: 'Founder Workspace | Tiny Steps Learning',
    description: 'Private founder workspace.',
    canonicalPath: '/founder',
    robots: 'noindex, nofollow',
  },
  '/surya': {
    title: 'Admin Dashboard | Tiny Steps Learning',
    description: 'Admin dashboard.',
    canonicalPath: '/surya',
    robots: 'noindex, nofollow',
  },
  '/teacher': {
    title: 'Teacher Dashboard | Tiny Steps Learning',
    description: 'Teacher dashboard.',
    canonicalPath: '/teacher',
    robots: 'noindex, nofollow',
  },
  '/parent': {
    title: 'Parent Dashboard | Tiny Steps Learning',
    description: 'Parent dashboard.',
    canonicalPath: '/parent',
    robots: 'noindex, nofollow',
  },
  '/kids': {
    title: 'Kids Portal | Tiny Steps Learning',
    description: 'Kids learning portal.',
    canonicalPath: '/kids',
    robots: 'noindex, nofollow',
  },
  '/learning-partner/dashboard': {
    title: 'Learning Partner Dashboard | Tiny Steps Learning',
    description: 'Learning partner dashboard.',
    canonicalPath: '/learning-partner/dashboard',
    robots: 'noindex, nofollow',
  },
};

for (const coursePage of PUBLIC_COURSE_PAGE_CONFIGS) {
  ROUTE_SEO_REGISTRY[coursePage.routePath] = {
    title: coursePage.title,
    description: coursePage.description,
    canonicalPath: coursePage.routePath,
    robots: 'index,follow',
    ogType: 'website',
  };
}

export function getRouteConfig(pathname) {
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return ROUTE_SEO_REGISTRY[normalized] || null;
}
