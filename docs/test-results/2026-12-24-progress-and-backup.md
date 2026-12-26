# Daily review and local backup checks, 2026-12-24

Scope follows [ADR 0031](../adr/0031-daily-suggestions-and-backups.md). Automated tests used Chromium and a simulated tablet touch profile.

- `npm run check` passed with 602 tests. The backup tests exercised an invalid record, wrong versions, missing checkpoints, a failed transaction and a replacement that clears previously completed steps absent from the snapshot.
- The backup, settings, shell, open lessons, lessons and theme Playwright suites passed 97 cases. One desktop-only side navigation check was skipped on the narrow profile.
- On both profiles, an exported file was loaded into a fresh browser context. An invalid file was rejected and a valid preview was cancelled before a confirmed replacement. The reloaded profile showed the original ID, three introduced words and one eligible review that opened successfully.
- Physical devices, concurrent edits across tabs, event-level merge, automatic sync, arbitrary older versions and recovery of mid-activity answers were outside these checks. No production learner data was replaced.

## Follow-up, 2026-12-26

- Found in review: a backup could not be saved once a learner had completed a step that was later replaced (`d11-memory`, `d12-memory`), and any added lesson made older backups unusable. Both fixed, with regression tests.
- `npm run check` and the backup browser tests passed. A saved profile with a replaced step was backed up and restored in Chromium. No physical device.
