# ADR 0031 — Daily review suggestions and local backups

Proposed 2026-12-24 for the first progress and recovery features after the family pack.

## Daily review

In 2D, Foundations offers up to three completed activities. The seed combines the local date, profile, mode and suggestion version. Each activity type appears once at most. Only offer a step whose target skills have been introduced. Check the actual lesson plan too, in case a contrast or tone example still needs an introduction. Replaying a suggestion follows normal lesson rules. It cannot award another completion for the same step.

Progress counts distinct vocabulary words introduced, including early introductions. This count does not imply independent recall. The app still needs persisted answer history before it can prioritize mistakes or award retention stages. These suggestions do not complete a scheduled workout.

## Backup and restore

In 2D, go to **Settings → Local storage → Save backup**. Keep the JSON file private. It includes the local profile ID, device preferences, both tutorial states and each lesson checkpoint. The app sends none of these records over the network. Models, speech and other cached files stay outside the backup.

To restore, save a current copy first. Select **Restore backup**, choose a compatible file, review its date and step count, then cancel or choose **Replace and reload**. Replacement includes the settings on this device. Keep one app tab open during restore. Both clients read the restored state on reload.

The importer accepts the current format, and format 1 from IndexedDB schema 3 ([ADR 0032](0032-saved-answers.md)). The course may have changed since the backup (amended 2026-12-26):

- Lessons added since then restore as empty, and settings added since then take their defaults.
- A completed step or an introduced word that the course no longer has stays in the record, as in the app's own storage, and does not count in the preview. Replacing a step therefore never blocks a backup.
- A lesson, or a lesson version, that this app does not have means a newer app made the file. It is refused, and so is a file whose lessons do not match its own list or whose records are damaged.

It validates the complete snapshot before preview and again before replacement. A single IndexedDB transaction writes all known keys, including empty checkpoints. It never clears the database first. A failed transaction leaves existing records intact.

Schema 4 added saved answers and backup format 2 ([ADR 0032](0032-saved-answers.md)). A mastery store would need another compatibility decision. Event-based merging, automatic synchronization and migration between database versions remain outside this change.
