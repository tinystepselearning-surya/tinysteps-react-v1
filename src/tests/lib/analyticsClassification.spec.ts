import { describe, expect, it } from 'vitest';
import {
  classifyMarketingPath,
  buildMarketingEventContext,
  getProductAnalyticsContext,
  inferProductUserRole,
  normalizeAnalyticsPath,
} from '../../lib/analyticsClassification';

describe('analyticsClassification', () => {
  it('classifies core commercial routes', () => {
    expect(classifyMarketingPath('/phonics')).toMatchObject({
      audience_type: 'commercial_visitor',
      commercial_intent: 'high',
      page_cluster: 'authority',
      program: 'phonics',
    });

    expect(classifyMarketingPath('/pricing')).toMatchObject({
      audience_type: 'commercial_visitor',
      visitor_stage: 'decision',
      page_cluster: 'money',
    });
  });

  it('separates discovery and free-resource traffic', () => {
    expect(classifyMarketingPath('/blog/satpin-phonics-guide')).toMatchObject({
      audience_type: 'regular_visitor',
      page_cluster: 'blog',
      visitor_stage: 'discovery',
      program: 'phonics',
    });

    expect(classifyMarketingPath('/free-letter-tracing-game-for-kids')).toMatchObject({
      audience_type: 'free_resource_visitor',
      page_cluster: 'free_resource',
      commercial_intent: 'low',
    });
  });

  it('keeps recruitment out of the parent acquisition funnel', () => {
    expect(classifyMarketingPath('/careers')).toMatchObject({
      audience_type: 'recruitment_visitor',
      visitor_stage: 'recruitment',
      commercial_intent: 'none',
    });
  });

  it('recognizes product users by route without putting them in public marketing', () => {
    expect(inferProductUserRole('/parent/dashboard')).toBe('parent');
    expect(inferProductUserRole('/teacher/students/123')).toBe('teacher');
    expect(inferProductUserRole('/surya')).toBe('staff_admin');
    expect(inferProductUserRole('/kids/home')).toBe('learner');
    expect(getProductAnalyticsContext('/parent/dashboard')).toEqual({
      analytics_scope: 'product_app',
      user_role: 'parent',
    });
  });

  it('normalizes query strings and trailing slashes', () => {
    expect(normalizeAnalyticsPath('/Phonics/?utm_source=test')).toBe('/phonics');
  });
  it('classifies all three group programme routes as commercial consideration', () => {
    for (const [path, program] of [
      ['/group-phonics-classes-for-kids', 'phonics'],
      ['/group-grammar-classes-for-kids', 'grammar'],
      ['/group-public-speaking-classes-for-kids', 'speaking'],
    ]) {
      expect(classifyMarketingPath(path)).toMatchObject({
        audience_type: 'commercial_visitor', commercial_intent: 'high',
        visitor_stage: 'consideration', page_cluster: 'program', program,
      });
    }
  });

  it('prevents legacy general from erasing reading and English classifications', () => {
    expect(buildMarketingEventContext('/reading-fluency-program', { program: 'general', page_cluster: 'other' })).toMatchObject({
      program: 'reading', page_cluster: 'program',
    });
    expect(buildMarketingEventContext('/english-foundation-program', { program: 'general' })).toMatchObject({ program: 'english' });
    expect(buildMarketingEventContext('/book-demo', { program: 'grammar' })).toMatchObject({ program: 'grammar', page_cluster: 'money' });
  });
});
