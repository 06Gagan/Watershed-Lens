---
name: lens-audit-release
description: Check Watershed Lens offline release readiness or investigate a mismatched ZIP, SHA-256 file or manifest against a local Git commit. Use for packaging checks, not deployment.
---

# Audit an offline package

From the repository root, distinguish a historical artifact from a candidate for the current checkout. Check `git status --short` and `git rev-parse HEAD`. Use the requested artifact. If asked for the latest local build, compare package versions and identify the selected commit. Ask when multiple builds are equally plausible.

Run the following with the directory containing the ZIP, SHA-256 sidecar and manifest.

```sh
node .agents/skills/lens-audit-release/scripts/audit.cjs "PACKAGE_DIRECTORY"
```

The helper checks a local package produced by [the release builder](../../../scripts/release.cjs) using Git and a ZIP-capable tar. It checks the Git ZIP structure and commit comment, then compares decompressed members with the Git files without installing or running them. A missing commit or unavailable tool prevents verification. A checksum mismatch is a reason to stop and investigate before running any app code.

Report revision, version, checksum, file comparison and whether it matches HEAD. A valid older package cannot demonstrate that new work shipped. Distinguish checks recorded in the manifest from checks you ran. For current release readiness, flag pending files, version collisions and missing optional checks. Use [A12](../../../docs/A12.md) when a fresh local candidate is requested. No tag, push or publication is implied.
