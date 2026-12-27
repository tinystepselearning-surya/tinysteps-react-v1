import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { isLeadAttributionPath as browser } from '../../src/lib/leadAttributionPathPolicy';
import { isLeadAttributionPath as server } from '../src/leadAttributionPathPolicy';
describe('L3-04 attribution policy mirror', () => {
  it('matches the exact reviewed source policy without adding new route ownership', () => {
    const publicSource = readFileSync(new URL('../../src/lib/publicAnalyticsPathPolicy.js', import.meta.url), 'utf8');
    const leadSource = readFileSync(new URL('../../src/lib/leadAttributionPathPolicy.ts', import.meta.url), 'utf8');
    const expected = "// Generated mirror of existing reviewed public/child-path policy; parity tested.\n"+publicSource.replace("const normalizePublicAnalyticsPath = (pathname = '/')","const normalizePublicAnalyticsPath = (pathname: unknown = '/')").replace('export function isPublicAnalyticsPath(pathname)','export function isPublicAnalyticsPath(pathname: unknown)')+"\n"+leadSource.replace("import { isPublicAnalyticsPath } from './publicAnalyticsPathPolicy.js';\n","");
    expect(readFileSync(new URL('../src/leadAttributionPathPolicy.ts', import.meta.url), 'utf8')).toBe(expected);
    for(const path of ['/','/phonics','/blog/example','/admin','/parents/payments','/free-letter-tracing-game-for-kids']) expect(server(path)).toBe(browser(path));
  });
});
