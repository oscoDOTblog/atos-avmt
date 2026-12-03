# ADR 0006 — M2 start, content sources and content contracts

- **Status:** Accepted (owner decisions 2026-12-02); implementation in progress
- **Milestone:** M2

## Context

M1 is implemented but its gate is open: Quest, tablet/stylus and phone-offline checks and the first CI run are pending. The M0 gate text allows only pure core work while hardware gates stay open. M2 also needs decisions on audio, object visuals and language review (V1_IMPLEMENTATION §4).

## Decisions

1. **M1 paused, M2 active.** The owner paused M1 with its gate still open and started M2. M1 hardware checks and CI still have to pass before M1 can close; nothing in M2 marks them done.
2. **Audio: Amazon Polly.** `cmn-CN`, voice Zhiyu (neural where the region offers it), generated later by a Node script run on the owner's machine with a local AWS credential chain. Credentials never enter the repository, CI or client. The owner reviews every clip; rejected clips are replaced with recordings.
3. **Object visuals: Poly Pizza.** Models are downloaded at authoring time and bundled; nothing is fetched from Poly Pizza at runtime. Only CC0 or CC-BY models are accepted. Each asset records its source URL and author (required for CC-BY attribution), checked by `content:validate`. Proposed, not yet decided: 2D pictures are rendered from the same models at build time so both modes show the same referent.
4. **Language review: the owner.** Vocabulary, readings, tones, stroke counts and audio are reviewed by the owner and recorded as `review: { status, reviewer, date }` on each record. The M2 gate still needs an absolute beginner to try the first three words.

## Implementation (first slice)

- `src/core/learning.ts`, `src/core/random.ts`: shared learning types; seeded FNV-1a/mulberry32 random source.
- `src/core/activities/`: activity definitions for the ten V1 activities; the state/action/result contract; a deterministic generator and reducer shared by Sound Hunt, Character Smash and Number Rush; the Object Discovery reducer. Timing counts active (unpaused) time from when the prompt becomes answerable. A wrong first answer opens a correction state whose final answer is recorded as assisted, non-first-attempt evidence. Skips are not wrong answers. Evidence event IDs are deterministic (`runId:questionId:attempt`).
- `src/content/`: typed schema, Days 1–3 draft catalog (19 words, 23 characters, 4 writable), asset records (all `planned`), licence list, registry and validator. `npm run content:validate` (part of `npm run check`) fails on errors and reports draft work as pending; `-- --release` fails on pending items too. `npm run content:report` prints counts.

## Deviations from the CONTENT_GUIDE §4 sketch

- Records carry a `review` object; vocabulary carries a developer-only `devGloss` that the registry never passes to exercise views.
- `AssetRef` became `AssetRecord` with `status`, `licenseId`, `source` and, for audio, the `text` to speak. `sha256` and byte sizes are left to `content:build`, which does not exist yet.
- Lessons have a `day`; steps may set `difficulty` and `questionCount` for the generator.
- Concept facts depend on authored references, not file presence, so the same seed gives the same questions before and after assets are produced.

## 2D activity screens with placeholders (2026-12-03)

- **Entry point.** Foundations is unlocked and lists the draft Days 1–3 lessons. Each Object Discovery, Sound Hunt, Character Smash and Number Rush step can be played. Writing and memory steps are shown as later. This is a step list, not lesson sequencing, checkpoints or resume (M3).
- **Eligibility.** Before persisted progress exists (M4), options come from what the lesson plan introduces before the step: the step's earlier steps plus its transitive prerequisite lessons (`src/core/curriculum/introductions.ts`, shared with the validator). Seeds derive from profile, step, local date and attempt (`src/app/lesson-runs.ts`).
- **Results.** Results are kept for the page session only and shown on the step list and result screen. Nothing is written to IndexedDB yet; attempt storage is M4.
- **Placeholder pictures.** System emoji stand in for missing pictures and models (concepts with an imported dtp-manny picture no longer need one, ADR 0008). Quantities are drawn as counted dots. No image files are shipped, and a placeholder disappears once the concept's real visual is present.
- **Placeholder voice — deviation, flagged.** While a reviewed clip is missing, prompts use the browser's own Mandarin speech voice (`src/shared/prompt-audio.ts`). V1 lists "live TTS" as a non-goal. This is a temporary development stand-in, not a product feature: release validation rejects content whose clips are missing, so it cannot ship as the voice of approved content. It will be removed or left unreachable once the Polly clips exist.
- **No voice at all.** When the browser has no Mandarin voice, the prompt shows its pinyin, and the core marks that answer as assisted (`prompt-ready` with `degraded`). Such answers never count as independent evidence.
- **No English in exercises.** Controls inside activities are icons with bilingual accessible names. Picture options are announced as "选项 n / Option n", not by emoji names, which would be English. The pause and exit dialogs are bilingual, as allowed for controls and safety.

## AR activities with placeholder cards (2026-12-03)

- **Entry point.** The AR panel menu has 入门学习 Foundations. It opens the same M2 steps per day (day stepper, up to six step buttons). Runs use `planRun(..., { mode: 'ar' })` and the core reducers, so a given profile, step, date and attempt produce the same questions as in 2D. AR keeps its own attempt count per page session; progress storage is M4.
- **Cards, not models.** Prompts and options are flat cards with canvas-drawn placeholders: the same emoji as 2D for pictures, counted dots for quantities, a speaker for sound prompts (with pinyin when no voice exists), and Hanzi in the bundled subset font. The Poly Pizza models replace the picture cards when they arrive.
- **Placement** *(superseded 2026-12-03 by [ADR 0009](0009-spatial-layout-and-font-loading.md): the exercise is centred and the panel hangs underneath)*. Cards hang in the navigation panel's plane, just below its compact activity view (`src/clients/ar/activities/card-layout.ts`). Earlier positions in front of the panel put a card between the hands and the panel, where it covered the panel and caught rays aimed at its buttons. The band offset uses the measured panel height, scaled by text size and the dev diagnostics rows.
- **Input.** Either controller or hand ray selects a card (`RayInteractable`/`Pressed`). Evidence records `controller` or `hand` from the session's `selectstart` source. Visible cards keep `RayInteractable` and ignore presses while they do not accept answers. Removing the component from a card the ray was pressing lost the next panel click in IWER.
- **Controls.** Inside an activity the panel shows icons and Mandarin status only (示范, 请听, 请选择, 再看看, 对了, 暂停, 完成), with no English. Exit abandons the run and returns to the step list, as in 2D (without the 2D confirmation dialog). Blur pauses, and ending the session abandons the run.
- **Tutorial objects.** The M1 grab cube and gem are hidden during activities. In IWER, the hidden gem got no hover, press or grab from a ray.

## Not done yet

Polly synthesis of the remaining clips (the script exists, ADR 0008); model download and attribution notices; `content:build`; stroke import (M3); language review; persisting evidence (M4).
