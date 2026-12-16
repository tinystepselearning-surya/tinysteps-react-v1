import test from 'node:test';
import assert from 'node:assert/strict';
import { hostingBuildImpact } from '../hosting-build-impact.mjs';

const step = `      - name: Build production Hosting artifact
        if: needs.analyze-changes.outputs.hosting_changed == 'true'
        run: npm run build:deploy
`;
const configured = step.replace('        run:', `        env:
          # Public feature switch
          VITE_FEATURE: 'false'
        run:`);

test('adding, changing and removing a Hosting build variable affects only Hosting', () => {
  for (const [a,b] of [[step,configured],[configured,step],[configured,configured.replace('false','true')]]) {
    assert.deepEqual(hostingBuildImpact(a,b), {changed:true, onlyBuildEnv:true});
  }
});

test('mixed edits keep Functions recovery and still rebuild Hosting', () => {
  assert.deepEqual(hostingBuildImpact(step, configured + '      - run: npm run backend\n'),
    {changed:true, onlyBuildEnv:false});
  assert.deepEqual(hostingBuildImpact(step, step + '      - run: npm run backend\n'),
    {changed:false, onlyBuildEnv:false});
  assert.equal(hostingBuildImpact(step, configured.replace('VITE_FEATURE','OTHER')).onlyBuildEnv,false);
  assert.equal(hostingBuildImpact(configured, configured).changed,false);
});
