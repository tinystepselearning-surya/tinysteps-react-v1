// Compare only the Vite environment of the production Hosting build. Other
// workflow edits must still trigger the existing Functions recovery checks.
const buildEnv = /^(      - name: Build production Hosting artifact\n        if: [^\n]+\n)(        env:\n(?:          (?:# [^\n]*|VITE_[A-Z0-9_]+: [^\n]+)\n)+)?(?=        run: npm run build:deploy$)/m;

export function hostingBuildImpact(before, after) {
  const previous = before.match(buildEnv);
  const current = after.match(buildEnv);
  const changed = previous?.[2] !== current?.[2];
  const onlyBuildEnv = changed && !!previous && !!current &&
    before.replace(buildEnv, '$1') === after.replace(buildEnv, '$1');
  return { changed, onlyBuildEnv };
}
