# First use of the guided demos

This is a proposed pilot. No participant results are included. It tests discovery and reasoning on the synthetic Twin Valleys map. Keep it separate from the [table comparison](REVIEW.md) and the station pilot. Prior exposure to either exercise can give away answers.

## Before the session

1. Start with one new learner and one new analyst. Aim for three learners unfamiliar with D8 and two people who have used GIS or catchment tools. Recruit people who have never used Lens or helped build it. Record actual experience. A developer walkthrough or automated run is a rehearsal. Use one track per person.
2. Run `python scripts/pilot.py` from the project root on a verified build. The generated folder in `releases` contains a participant ZIP and a separate facilitator page. Keep the facilitator page on your own device. Send only the participant ZIP. If the build changes, create a new kit. Do not use the old release ZIP. To rehearse the sheet after installing the project browser dependencies, run `node tests/pilot.cjs <kit-folder>` with the generated folder path in place of the placeholder. The rehearsal uses disposable synthetic entries.
3. Ask for about 15 minutes. Let participants use their usual input method. Start with a fresh browser tab and no saved case. Do not show the README, the key or a demo first.

## Read aloud

> We are testing the application. You can skip a question or stop at any time. I would like to take anonymous notes on what you try and how long each task takes. I will keep the notes private and share only grouped findings. No recording. Is that okay?

If they decline, stop without saving. Use a random session code with no identity list. Avoid names, contact details, real station data or workplace information. Use a separate device or window for the [facilitator sheet](facilitator.html). Keep only the app visible to the participant.

## During the session

- Read each task on the sheet verbatim. Start timing when you finish reading. Ask “What are you looking for?” or “What did you expect?” without pointing. Stop timing on the first complete explanation or when they give up. Ask for confidence from 1 (guess) to 5 (certain) before giving feedback.
- Give up to two minutes for discovery and five for transfer. If they ask for help or reach the limit, record the independent attempt first. Offer the single hint shown in the key. Mark any coached success as assisted. If discovery fails, let them try the demo before transfer. Record that exposure. Withhold corrections until both tasks finish.
- For the analyst, read the second record only after they have named the first set. Ask about withdrawing it last. If a participant finds another valid route to the answer, credit the reasoning and record whether they found the demo separately.
- Ask “Where did you hesitate?”, “Which label would you change, and to what?” and “What would you check before trusting this result?” Record observed behavior separately from suggested fixes. Save once per person. Keep files in an ignored private folder, never in a shared kit. Remove any downloaded duplicates and delete raw notes after the agreed review period.

## Evaluate and retest

Report learner and analyst counts separately for each build. For each task, show unaided correct, assisted correct, incomplete or incorrect, and skipped. Report skipped separately from attempted. Break out transfer after assisted discovery. Review high-confidence errors (4 or 5) before comparing time. Time is descriptive because people think aloud and use different devices.

Prioritize any misleading gauge decision or blocked keyboard route. Next address a point where two independent participants hesitated or needed the same hint. These are design triggers for this pilot. Small counts cannot establish general learning gains or a causal improvement over the old build.

For each confirmed issue, reproduce it, change one thing, add a regression check and repeat the same prompt with a fresh participant of similar experience. Preserve the first result and report both denominators. If retesting is pending, label it pending.

### Evidence Pack template

- Build and date range, track, number of first-time participants and input methods.
- Task and success criterion, independent and assisted results, incomplete attempts and skips.
- Observed failure and impact, design decision, commit and regression check.
- Fresh participant result on the revised build, remaining uncertainty and next question.

Use reviewed anonymous summaries only. Keep the answer key, individual notes and participant files out of the participant ZIP. Report ability to use the model separately from field accuracy.
