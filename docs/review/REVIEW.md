# Watershed Lens · v0.2 investigation review

Use the participant folder for the exercise. Keep this answer key and the sample exports separate until the participant finishes. No participant results are included.

## Run an independent session

1. Recruit a learner unfamiliar with the app. Use a fresh page and the same Learn introduction for everyone. Hand over START.txt, the offline app and the assigned table. Ask them to think aloud. Do not point out the intended button or correct their answers during the first attempt.
2. Use one case with Lens and the other with a plain table. Rotate through **Lens A then table B**, **table A then Lens B**, **Lens B then table A**, **table B then Lens A**. Record the assignment before starting. Both tasks use the same synthetic terrain and candidate set. Practice effects remain possible.
3. Start the decision timer after setup when the participant sees the first record. Stop after they explain the second record. Record replay time separately for the app. Capture the first choice, the remaining set after one fact, the final explanation, requests for help and any confident but unsupported choices. A completed task after coaching is assisted.
4. Give the exported JSON to a second reviewer with a fresh copy of the app, ideally on a different computer. Ask them to replay it and explain which record excludes the largest basin. Save before replacing an existing analysis. If the package is being checked without a learner export, use one sample case in the facilitator folder and label it as a fixture.
5. Record anonymous observations only with permission. Keep notes private. Enter one row per attempt in observations.csv. Record failures as expected action, observed action, reproduction steps and impact. Add a regression test for each confirmed defect and repeat with a fresh participant.

## What counts as success

A learner independently distinguishes tracing from snapping, keeps all compatible gauges after the first fact, names a correct path or table entry after the second, and withdraws certainty if that fact is removed. Record replay success separately. A reviewer must be able to recover the case and explain the result. A matching replay checks reproducibility within the model.

The proposed small pilot is five new learners. If fewer than four can explain the app case unaided, revise the interaction and repeat. This is a design checkpoint. It cannot establish general learning gains. For the app versus table comparison, inspect wrong confident answers and assistance before time. Only compare decision times on correct attempts. The CSV already supplies computed paths as yes/no entries, so the comparison concerns interpretation.

## Facilitator key

| Check | A | B |
| --- | --- | --- |
| Report and radius | B2, √13 | C3, √5 |
| Reported path | B2 → C2 → D2 → E2 | C3 → C4 → D4 → E4 |
| Nearest / largest / first along flow | C4 / E4 / E2 | C4 / E4 / C4 |
| Record 1 only | D4, E4 | C4, D4, E4 |
| Both records | D4 | C4 |
| Comparison from reported cell to match | 0 shared, 4 lost, 12 gained, 9 outside | 1 shared, 0 lost, 8 gained, 16 outside |

**A.** D5 → D4 → E4. E5 → E4 bypasses D4. E4 therefore conflicts with record 2. D4 survives even though none of the three rules chose it.

**B.** A3 → A4 → B4 → C4 → D4 → E4. D5 → D4 → E4 bypasses C4. Both D4 and E4 conflict with record 2. The nearest cell happens to fit.

With record 2 unknown, return to the record 1 set. Do not infer a single answer from the largest count or from agreement between rules. A real gauge would need independent location evidence and appropriate terrain coverage.

## Reproduce the technical checks

The wider B2 case exposed a mobile regression at 360×780. Tracing D5 replaced the evidence result near the map, leaving the rejected nearest pick visible and its comparison as the only shortcut. The decision now remains beside the trace. **Compare B2 → D4** uses the evidence match, while the labeled rule comparison still lets a reviewer inspect C4. The workflow checks that the match shortcut appears only after a unique fit and remains in the viewport with the map.

Run `npm run verify` and `npm run verify:replay` from the project directory after installing the documented dependencies. The workflow checks the complete Learn sequence and the two cases at 320×740, 360×780 and 1100×900. Every eligible CSV row is checked against the two plain tables under fixtures. Browser automation verifies behavior. Independent observation is required for usability, instructional value and timing.

The review applies to the synthetic 5×5 Twin Valleys map, strict single-receiver D8, equal-area cells and the local case format. Candidate counts are not discharge measurements. There is no field validation, real station accuracy estimate or external GIS certification.
