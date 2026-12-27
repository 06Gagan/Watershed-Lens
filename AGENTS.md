# Working agreements

- Keep the first lesson usable by a beginner, offline, with a keyboard and without relying on color. Show arrows and landmarks before coordinates and arithmetic.
- Keep the real gauge, the suggested outlet and the traced source distinct. State model assumptions. Use synthetic fixtures and never present cell counts as measured discharge.
- Verify results with a forward trace, a contrary case and a clean browser launch. Document actual commands and limitations. Keep instructor answers out of the initial learner view.
- Record genuine decisions, prior work, Codex capabilities, visible model and effort settings, checks and human corrections. Mark missing details unavailable. Keep commit dates and authorship accurate.
- Keep personal notes, credentials, student data and employer material out of this public repository. No paid services, deployment or publication without explicit authorization.

## Choose checks for the change

Run commands from the repository root after [development setup](README.md#develop-and-verify). In Windows PowerShell, use `npm.cmd` if required.

| Change | Check and expected evidence |
| --- | --- |
| UI | Edit `src/ui` and run `npm run build:ui`. Review the generated `index.html` alongside its sources. Run `npm run verify` and check the changed screen offline. |
| Routing or terrain logic | Run `node tests/a02-reference.cjs` and `npm test`. Review the rebuilt assets alongside their sources. For a changed route, compare the first differing arrow with a forward trace. |
| Any change before sharing | Run `npm run verify`. It checks both bundles without rebuilding them in place, runs the Node suites and opens an isolated offline app. Report the observed totals and whether `GHI_TABLE` was configured. |
| Test harness | Run `npm run verify:negative` separately. Expect exit 1 with `twin-valleys inclusive counts`. A setup error is inconclusive. |
| Imports, exports or replay | Run `npm run verify:replay` with Chromium and Firefox. For GIS changes, run `python tests/gis.py` with the [GIS environment](docs/ELEVATION.md#reproduce) active. Record disagreements as well as matches. |
| Documentation | Check relative links, headings, cited commit IDs and commands against the checkout. Label historical counts with the tested revision or milestone. |
| Release | Follow [A12](docs/A12.md). Use `npm run release:local` after committing the intended files. Check the archive and manifest against the recorded commit. Publication requires explicit authorization. |

When changing [CI](.github/workflows/ci.yml), validate the workflow syntax and run the affected commands locally. Keep the PR job read-only and free of project secrets. Do not rebuild assets in place before checking them. Record a hosted result only after inspecting the run for the relevant revision.

## Scientific checks

- For strict D8, compare elevation drop divided by step length. Include diagonal distance, a tied slope and an interior stop. Confirm whether the source counts itself and keep depth, area and flow rate distinct.
- State the grid, units, edge rule and any fill or flat handling. Keep original elevations available. The first rim contact in a challenge is local. A changed route can still reach the same goal.
- For inverse search, compare small cases with exhaustive enumeration. Retain equally cheap solutions. Label assumed errors separately from measured uncertainty.

## Development evidence

For a development task, follow [the local recorder guide](docs/DEVELOPMENT.md). Start a task once and reuse its ID across turns. Check the latest entry before resuming. Keep working records under the ignored `private/development/` directory.

- At the start, record the visible model and effort or mark them unavailable. Record any actual change when it happens. Give a short task-based reason only for a deliberate choice.
- Record the capability used, why it helped and the artifact or outcome. Keep explicit human corrections separate from issues found by Codex or tests.
- In public summaries, credit the owner for feedback they supplied, choices they made and corrections they requested. Connect each decision to a change and a check. Keep reviewer names and private review material out of public prose. Preserve required disclosures and distinguish supplied feedback from personal authorship and independent user testing.
- Run relevant checks through the recorder. Keep failures and record the fix before retesting. Close with the outcome and remaining limits. If the recorder is unavailable, continue the task and state the evidence gap.
- Share only reviewed, relevant summaries. Never commit raw session data or task logs.

## Public commit policy

- Commit a coherent product change, a reproducible test, a reviewed design decision, setup instructions, or required release evidence. A useful commit answers what changed, why it matters and how to check it.
- Write for learners, contributors and reviewers. Describe observable behavior, assumptions, alternatives and limitations. Use a short change-focused subject such as `test: verify diagonal slope selection`. Keep the same standard in comments, PRs, issues, screenshots and release notes.
- Keep working material outside the repository or under `private/`. This includes conversation exports, prompt drafts, unedited reports, comparison worksheets, session logs, personal reflections and local file paths. Never force-add private files.
- Retain relevant citations, license notices, prior-work disclosures and required challenge evidence. Describe the specific work Codex performed. Preserve human decisions and other material contributions accurately. Never claim exclusive authorship without evidence.
- Before committing, use `git status --short`, stage named files or hunks, then review `git diff --cached --name-status`, `git diff --cached` and `git diff --cached --check`. Inspect images, archive contents and metadata separately. Run the relevant checks and report only observed results. Stop if private material or unsupported claims remain.
- Do not create filler commits, backdate changes, rewrite published history or publish without authorization.
