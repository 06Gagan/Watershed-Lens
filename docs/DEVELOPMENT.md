# Recording development evidence

Use the task ID throughout the work. Record a choice when it happens and link the outcome to a check. A small task can cover one stage. Use Understand, Plan, Build, Test, Review, Document, Ship or Automate as appropriate.

Run the commands from the repository root with Node.js 24 and Git. Replace the example ID and descriptions with your own. The commands below are examples, not a record of completed work.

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
