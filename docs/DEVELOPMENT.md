# Recording development evidence

Use the task ID throughout the work. Record a choice when it happens and link the outcome to a check. A small task can cover one stage. Use Understand, Plan, Build, Test, Review, Document, Ship or Automate as appropriate.

Run the commands from the repository root with Node.js 24 and Git. Replace the example ID and descriptions with your own. The commands below are examples, not a record of completed work.

## Edit a screen

Find the screen in [the shell](../src/ui/shell.html). For example, the Crater Lake challenge has [control markup](../src/ui/elevation/view.html), [styles](../src/ui/elevation/style.css) and [edit and stability handlers](../src/ui/elevation/scenario.js). The solver lives separately in [scenario.ts](../src/scenario.ts). The other screen folders are `valleys` (Learn and Analyze), `junction`, `lab`, `teaching` and `stations`.

1. Edit the relevant source. To add a file, put its relative path inside double braces on a line of its own in the shell or a nested HTML panel. Resolve paths from `src/ui`. Repeated or circular includes fail the build. Include each HTML, CSS and JavaScript fragment once. Keep the final newline.
2. Run `npm run build:ui` for page edits or `npm run build` for a full build. Inspect the change in `index.html`. Open it locally and try the affected controls with the keyboard.
3. Run `npm run verify`. It compares the committed page in memory before testing the offline copy. Include source and generated changes together.

The [builder](../scripts/ui.cjs) preserves CSS order and joins the controllers into one classic script. Each fragment must parse separately and together. Controllers still share state and DOM IDs. Keep initialization before first use and the first lesson launch last. No runtime request for source fragments is needed.

## Use a repository skill

Open the Watershed Lens repository in Codex. Type a prompt below in the chat. The dollar-prefixed name selects a skill. To reproduce the calculations in a terminal, use the commands inside its linked instructions from the project root after [setup](../README.md#develop-and-verify).

| Example prompt | What to look for |
| --- | --- |
| `$lens-check-routing Can both terminal basins be right while the arrows are wrong?` | [Routing check](../.agents/skills/lens-check-routing/SKILL.md) compares individual receivers and independent walks. |
| `$lens-investigate-terrain Compare the Crater Lake challenge at ±1 cm and ±5 cm.` | [Terrain investigation](../.agents/skills/lens-investigate-terrain/SKILL.md) gives the first changed step, an adverse route when one exists and the cost of a stable plan. |
| `$lens-audit-release Does my local v0.7.0 download match its Git commit?` | [Package audit](../.agents/skills/lens-audit-release/SKILL.md) needs the ZIP, checksum and manifest together, a ZIP-capable tar and the referenced commit locally. |

Each skill has a description for discovery and instructions for the task. Two include Node helpers. Use `node --test tests/skills.test.cjs` for helper regressions. Record the specific case, what the skill did and what you checked. Distinguish discovery, executing a helper and actually using a skill in a conversation.

## Headless skill checks and review

`codex exec` sends a prompt from a terminal without opening an interactive chat. Use the [local driver](../scripts/codex-check.cjs) for repeatable examples. These are opt-in commands that use the signed-in Codex account and its allowance. Run only from a trusted checkout. Inspect the selected inputs before sending them. Normal verification and CI run [offline driver tests](../tests/codex-check.test.cjs) without invoking a model.

Install project dependencies, check `codex --version` and `codex login status`, then replace MODEL with an available model that supports the requested effort. Each command starts one fresh session. For the last skill, provide the folder containing the three local release artifacts.

```sh
npm run codex:check -- routing MODEL
npm run codex:check -- terrain MODEL
npm run codex:check -- release MODEL "PACKAGE_DIRECTORY"
npm run codex:check -- review MODEL
```

On Windows, use `npm.cmd` if required. The driver invokes the native Codex executable and needs support for the flags in the script. It requests medium effort for the focused examples and high effort for the cross-file review. These are requested settings. A successful response does not prove that one effort level outperforms another.

1. **Prepare evidence locally.** The routing check runs the fixture and mutation tests. The terrain check evaluates Crater Lake at two bounds. The release check reads the manifest and archive and compares the files with local Git. The driver sends the relevant skill instructions and selected results. It omits the archive path and manifest notes.
2. **Start a fresh session.** The driver uses a read-only sandbox, disables web search, memory reads and subagents, requests an ephemeral session and passes the prompt over standard input. The checks run in the parent process. This tests explicit skill interpretation. It does not test automatic selection or independent command execution inside the session.
3. **Inspect the answer.** The driver checks the process status, completion events, revision and structured facts. It rejects unexpected tool activity in the event stream. This is an after-the-fact check, not a security boundary. Read the explanation in the Git-ignored report under `private/codex-runs/`. Reports include hashes of the input and session ID. Keep them local. A matching answer can still contain a misleading explanation.
4. **Evaluate findings.** Review mode sends a fixed snapshot of the three skill instructions, two helpers, the driver and their focused tests. It excludes earlier review outputs. Read the selected files before running, especially if they contain uncommitted changes. A successful review command means a response was received. Reproduce any finding, fix confirmed problems and rerun the relevant checks.

For a broader review on a machine with working sandboxed shell access, `codex exec --sandbox read-only --no-read-memories --ephemeral review --uncommitted` reviews pending changes. This separate command can inspect untracked files. Check the scope before using it. Keep CLI access out of public pull request workflows.

## Start and record settings

```sh
node scripts/evidence.cjs 09.1 start Plan "Check whether a diagonal tie changes the outlet"
node scripts/evidence.cjs 09.1 observe
```

The optional `observe` command reads the local session file identified by the current Codex thread and looks for the active turn. It writes just the model and effort labels with a timestamp and an observed status. It does not change the model. This depends on the local Codex log format. It can fail in an ordinary terminal or if the session is unavailable.

If needed, use `settings` with the visible labels. Use `unavailable` for any missing value. If you deliberately select or change a configuration, use `choose` with the actual labels and a brief reason for that task. Record observable decisions only. No model switch is required.

```sh
node scripts/evidence.cjs 09.1 settings unavailable unavailable
node scripts/evidence.cjs 09.1 choose MODEL EFFORT "Compare competing tie rules across two routing implementations"
```

## Record the work

Use `capability` for a tool and what it accomplished. Use `finding` for a problem discovered during development or review. Use `human` only when a person actually supplied a correction. Both take the stage, issue, response and supporting evidence. Omit events that never happened.

```sh
node scripts/evidence.cjs 09.1 capability Test "Terminal" "Compared the trace with the reference grid"
node scripts/evidence.cjs 09.1 finding Review "Tied slopes chose different cells" "Aligned direction order" "Tie fixture"
node scripts/evidence.cjs 09.1 human Review "Reader could not identify the source" "Added a source label" "Keyboard walkthrough"
```

### Feedback supplied by the owner

Use `feedback` when the owner brings review material into the project. Use a short neutral reference and record what was supplied and how it was handled. Use `decision` with the same reference for an explicit owner choice. Use `human` for a direct correction. For earlier material, label the entry retrospective and keep the current recording time.

In a public summary, lead with what the owner asked to change and how to check the result. Omit private reviewer details. Supplying feedback does not establish who wrote it or whether a participant used the app.

```sh
node scripts/evidence.cjs 09.1 feedback Review "Review A" "Tie example may confuse learners" "Check against the fixture"
node scripts/evidence.cjs 09.1 decision Plan "Review A" "Owner chose to keep the example and clarify the tie rule"
```

## Verify and close

```sh
node scripts/evidence.cjs 09.1 check reference
node scripts/evidence.cjs 09.1 show
node scripts/evidence.cjs 09.1 finish "Reference grid matched" "Browser checks pending"
```

| Check | Command executed |
| --- | --- |
| `reference` | `node tests/a02-reference.cjs` |
| `recorder` | `node --test tests/evidence.test.cjs` |
| `verify` | `node tests/verify.cjs` |
| `replay` | `node tests/replay-browser.cjs` |

The recorder runs a fixed command and keeps the exit status, timing, source fingerprint and whether the optional station table was configured. Console output stays in the terminal. A pass covers only the selected check. For expected failures such as the deliberate negative control, run the diagnostic separately and record the observed error as a finding.

The fingerprint covers project files listed by Git, including uncommitted changes and new non-ignored files. It excludes ignored inputs such as local datasets and dependencies. A changed source or failed check requires a fresh pass for that command before closing. The full verification with a configured station table is tracked separately. Closing requires settings, a capability, a current passing check, an outcome and limits. Use a new ID for follow-up work.

Records are timestamped lines in `private/development/TASK.jsonl`. They are editable local notes, not tamper-proof attestations. Start and finish record the current Git HEAD, which may predate uncommitted work. Link the eventual commit separately when preparing a public summary. Never include credentials, personal details, raw prompts or private reasoning. The recorder does not publish, commit or send anything.
