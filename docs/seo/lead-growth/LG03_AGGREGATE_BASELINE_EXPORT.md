# LG-03 — Existing acquisition report: aggregate baseline export

Date: 2026-12-03 IST. Isolated admin-report branch dev/ga4-c07b-prospective-report-ui.
Reuses the previously prepared C07B validated report card rather than adding a new reporting surface.
Current main before reconciliation: 692115e39e5ce415d45b79e66417405eac773f39. Previous report branch: cf75251e54dd88f21d6ffcb391b92c8d6a639c88.
The three overlapping paths were checked: report UI was unchanged on main since common ancestor; validator and tests are byte-identical between main and old report branch. Synchronize by retaining both parents and using the main tree plus only the intended files.

## Scope

The existing authorized ARG-2 callable, query budget, cutover (1 November IST), response shape, identity, canonical counts and unknown semantics are unchanged. The UI now consumes the existing validator and group projection, and downloads the revalidated aggregate only when its requested range has closed in IST. It records actual browser receipt time, not server attestation. The existing date/refresh guard prevents exporting a report from a different requested range or refresh. No raw response, person identifiers, lead rows, user input or free-form note is included. No additional queries, telemetry, server changes, storage, new dependencies or workflow. Download is explicit and local.

## Obtain real baseline after approved release

In existing Admin/Founder acquisition view, select 1–28 November 2026 inclusive, confirm the report loads successfully, then Download aggregate baseline (JSON). This is an existing metric's approved historical range, not a new operational KPI. Keep aggregate file private; it contains business metrics. Use the LG-02D offline script on PR #972 with --input, --start, --end and --observed-at (the exported observedAt, operator verifies actual receipt). No actual production counts verified here.

Future demo evidence already exists on main (ADM-02), disabled until actual release-specific cutover is configured; do not activate or reconstruct history here. It distinguishes teacher-scheduled slots, delivered assessments and recorded enrolments; parent-confirmed appointments and payment-backed outcomes remain unavailable. No qualifiedAt timestamp was found in source search; current lifecycle state is not a historical qualification event. No new outcome KPI is invented. Follow ADM-01 forward-only policy for new commercial outcomes.

## Acceptance

Reuse existing ARG-2 gate, existing acquisitionReportingContract tests and isolated UI review. Three additional tests cover minimized export, closed IST dates, invalid/future timestamps and count conservation. Actual tests and browser acceptance pending; no merge or deploy. No actual live snapshot or baseline numbers. PR #972 retains separate attribution review/release gates. Next independent commercial pilot can proceed based on #853 and #926 after checking their current evidence, without waiting for a new CRM.

## Exact scope gate correction

CI run 46985872371 on d9c4b7e failed at the pre-test scope check (first rejected file: this document); no runtime failure was established. The existing admissions release allowlist did not include the four reviewed report/export files. Add exactly those four paths, retain all other restrictions and steps, and include the existing validator/export test file in the integrated regression command. No new workflow, broad wildcard or bypass. Fresh CI required; do not treat this as a passed result.
