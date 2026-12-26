# Blind station review · Facilitator protocol

**Question.** Does adding a direction plot to a station table help reviewers check a field note faster without increasing errors or unwarranted certainty?

## Before the session

Use the same [Goteti GHI v2301 station file](https://zenodo.org/records/7563600) and similar screens for two reviewers who have not seen the test cases. The notes are fictional. The coordinates and distances come from the table. Explain with Neeleswaram or Watrak Dam only. A landmark can help identify a site, but it does not fix the gauge location.

Assign one reviewer A and the other B before testing. Ask them to work separately without feedback, external searches or names in notes. Use a fresh page for each person. Open **Stations → Blind station review**, choose the assigned order and load the text file inside the dialog. Do not open the regular station list first. Ask about prior exposure because the app cannot detect earlier visits after a reload.

## During the session

Start when ready. The order alternates between a plain table and the same table with a direction plot when possible. Each participant sees each station once. The opposite order swaps which method shows each station. Each method covers one distance-only, one area-only, one dual-flag and one unflagged station. Some landmark coordinates are intentionally withheld to test uncertainty. Station names, published corrections and screening groups remain hidden in the task. This is display masking, not secure examination software.

For every case, check the direction and distance claim, indicate confidence, choose a next step and give a reason. A clear contradiction of either claim is sufficient. If neither claim is contradicted but one cannot be checked, choose insufficient evidence. Elapsed time includes reading, reasoning, typing and pauses. Record interruptions separately. The app counts tab hiding but cannot detect all distractions.

## After the session

Choose **Save review JSON** before exiting. Keep exports local. In a fresh dialog load the same table and expand **Facilitator** to select both files together. The app recalculates scores and rejects duplicate orders, practice runs, tab interruptions and incompatible visible evidence. Files are editable. Confirm they came from separate participants.

Compare note errors and high-confidence incorrect definite findings first. Compare median time on correct findings within each run and time on stations both reviewers got right across orders. Report how many matched stations remain. Track unresolved next steps separately. Compare reviewers' findings and actions on the same station. Disagreement with the 1 km or 10% screen is a discussion prompt, never an error label.

This small, deliberately balanced sample cannot estimate real-world prevalence. A table is a baseline for reading evidence. For an operational decision, also observe analysts using their normal GIS workflow on fresh comparable cases and independently adjudicate any claimed station errors. Prioritize batch review only if time improves without additional errors or confident mistakes, or if independent evidence confirms a missed issue. Otherwise refine the teaching workflow and repeat.
