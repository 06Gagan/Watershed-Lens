# Watershed Lens · Guided exploration

**Draft for the next release.** The [published v0.7.0 package](https://github.com/06Gagan/Watershed-Lens/releases/tag/v0.7.0) predates these changes.

## Try the same map two ways

Open **Read an arrow** to predict a drop's first move. Check why the diagonal travels farther, then take A1 into **Analyze** and step through the D8 calculation.

Open **Compare outlets** to investigate an approximate gauge. Widen the search from two to three cell widths. Switch between the nearest site, largest contributing area and first eligible point downstream. Test a sample record from A1 before applying the search settings to your own investigation.

![B2 outlet comparison in the offline app](outlet-demo.png)

Closing either demo leaves the investigation alone. Applying B2 changes the search settings and keeps existing notes and evidence. The practice record stays in the demo.

## Explore the new workflows

- After the final Learn prediction, trace E1 in Analyze and swap the two gauges.
- In Stations, try ten fictional examples without importing a file. The practice table is separate from real reviews.
- In Elevation, switch between Inspect, Routing, Challenge and Export without losing your selected pixel or zoom.
- In Twin Valleys and on the elevation and sensitivity maps, use Home and End for row edges. Hold Control for the first and last cells.

## Run offline

Extract the entire learner ZIP and open `index.html`. Keep both scripts inside `assets`. No account, server or installation is required. The separate station exercise needs the [GHI table](GUIDE.md#inspect-published-river-station-records).

## For reviewers and contributors

- Six screens now assemble into one offline page. Verification detects missing fragments, conflicting declarations and stale output.
- The [Evidence Pack](A11.md) connects design choices to implementation, test controls, Codex skill trials and hosted checks.
- The [first-use kit](review/FIRST-USE.md) separates participant materials and facilitator notes.
- The original project code carries the [MIT License](../LICENSE). See [third-party notices and data credits](../README.md#license-and-data).

This is an educational investigation tool. Contributing area does not establish a real gauge position or predict flood discharge.
