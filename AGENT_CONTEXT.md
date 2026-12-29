# Shared Agent Context

This file is the **human-reviewed, version-controlled project memory** for Codex,
Claude Code and OpenCode. All harnesses must read it before changing code.
Provider selection is controlled by `iwsdk-agent-kit.config.json`, **not** this
context file. Never use a historical statement here to select a paid CLI.

> Keep this short, factual, and safe to commit. Do not store credentials, private
> transcripts, personal data, or unverified claims. Update it between feature
> batches or at deliberate review checkpoints, not concurrently from workers.

## Project goal

A Very Mandarin Time (AVMT): beginner Mandarin practice with a Vue 2D client and
an IWSDK Quest 3 AR client. Scope/milestones: docs/V1_IMPLEMENTATION.md.

## Current architecture

IWSDK 1.1.0, Vite 7, Vue 3.5. `src/index.ts` = composition root: creates
`LocalData` (profile/settings/onboarding, `src/app/local-data.ts`), the shared
`AudioService` and the AR session controller, mounts the Vue client and passes an
`ArClientContext` to the lazy AR chunk (`src/clients/ar/mount.ts`). AR systems:
`WorkstationSystem` (placement, resize, grab ownership), `ActivitySystem`
(activity cards centred above the panel) and `PanelSystem` (navigation, tutorial,
Foundations step list and activity controls). Pure rules in `src/core/` (activities: seeded
selection generator/reducer, Object Discovery; writing: input contract and
stroke evaluator) and `src/app/`; content catalog,
registry and validator in `src/content/` (core contracts only); browser
adapters (IndexedDB `avmt-local` v3, Web Audio) in `src/shared/`, service
worker in `src/pwa/`.

## Decisions and constraints

See docs/adr/0001–0004: `xr.offer` is `none` (explicit Enter AR); the world is
destroyed on every AR exit; Chinese text uses the bundled Noto Sans CJK SC
subset (face 2 of the .ttc, never face 0); web and AR clients never import
each other (lint + tests/unit/boundaries.test.ts); routes assume origin-root
hosting; the service worker precaches only the 2D shell and runs only in
production builds; the 2D default theme is SAO with a Jade preset (ADR 0005,
design skill `sao-ux-web`). M2 content sources (ADR 0006): Amazon Polly audio
generated off-client, original Blender models with matching rendered cards
(`npm run content:objects`, ADR 0015 supersedes ADR 0006 decision 3), the
owner reviews language; all content is draft until reviewed. Pinyin (ADR 0007):
hidden by default, revealed per question by a pinyin hint, scored answers after
it are assisted; no English hint; the Show pinyin setting is retired. Week 1
(ADR 0008): Days 4–7 introduce all dtp-manny V1 cards (ten a day) with Manny's
pictures (`npm run content:images`) and Polly clips (`npm run content:audio`,
dev machine only); confusable concepts are never each other's options (core
generator); present draft clips and pictures show in both clients.

## Current milestone and status

M0 closed by owner decision (2026-12-02). M1 implemented; gate OPEN pending
Quest, tablet/stylus and phone-offline checks; CI passes on GitHub
(docs/test-results/2026-12-02-m1.md); paused by owner decision. M2 active:
contracts, validator, activity engine and draft Days 1–3 catalog done
(docs/test-results/2026-12-02-m2.md). 2D activity screens (Foundations route,
placeholder emoji and browser voice) done 2026-12-03; AR activities (placeholder
cards below the panel, same reducers/seeds) done 2026-12-03 in IWER only. Week 1
(Days 1–7) draft with dtp-manny audio, pictures and variants done 2026-12-03;
42 clips and 43 pictures reused, 17 clips generated with Polly 2026-12-04. Day 8 Week 1 review day
(no new items, every Week 1 concept asked once; food pack moved to Day 12 in
the plan) added 2026-12-03 at the owner's request (ADR 0008 decision 11).
Spatial mode follows the 2D layout and flow (exercise centred, panel underneath,
exit confirmation, play again); the MSDF atlas is prebuilt (`npm run font:msdf`) and Chinese
text stays hidden until it is ready (ADR 0009), IWER only.
Roadmap (ADR 0010, owner decision 2026-12-03): V1 adds Number Order (M3), Radical Finder
and a Head Count mode of Number Rush (M5), and a daily routine (stamps, unlocks, records) in M4.
Speech stays out of V1. Weekly skill check in M6: three fixed activities, separate results, no combined score.
M3 active from 2026-12-03 (owner decision, ADR 0011); M2 paused with its gate open; 21 draft model/card pairs are present
(ADR 0015; 13 of the studies in `art/vocabulary/` adopted for Days 5–6 on 2026-12-22 with `scripts/objects/adopt.py`; nine more, and 21 people and scenes from pull request #6 by `adopt_cast.py`, for Week 2, ADR 0024; 8 not in lessons). The 你好 demonstration (ADR 0017) and `content:build` (ADR 0018) were added 2026-12-22;
owner review, Quest and novice evidence remain open (ADR 0011 decision 1). M3 slice 1: `npm run content:strokes` imports pinned
hanzi-writer-data 2.0.1 (Arphic PL, owner-approved 2026-12-03) for the 11 writable characters;
`src/core/writing/evaluate.ts` checks strokes in writing-surface coordinates (glyph inset 6%), synthetic fixtures only.
M3 slice 2: Stroke Master (`src/core/activities/stroke-master.ts`, 2D `WritingActivity.vue`): observe → trace →
recall for learn steps, recall only for review; per-stroke feedback; trace is assisted evidence; Week 1 writing
steps playable in 2D. M3 slice 3: the same steps in AR on a floating board written with the controller/hand
ray (ADR 0011 decision 14; board size provisional, owner to confirm); IWER only.
M3 slice 4 (ADR 0012): memory-grid engine (`src/core/activities/memory-grid.ts`) with Memory Chamber (Day 2)
and Number Order (new step `d3-number-order`; numbers gain `visual-recall`, owner review); 2D `MemoryActivity.vue`,
AR on the option cards (`gridSlots`); every Week 1 step playable in both modes; IWER only.
M3 slice 5 (ADR 0013): lessons play their steps in order (Start / Resume / Replay, Next step); the checkpoint is
the set of completed steps in the new `lessonProgress` store (DB v3), shared by 2D and AR; resume inside
an activity is M4.
AR design parity (ADR 0014, owner decision 2026-12-04): the AR panel mirrors the 2D screens (Home, menu, Foundations,
activity frame, Settings, Progress) from shared tokens (`src/shared/ui/theme-tokens.ts`, tested against theme.css) and shared
copy (`src/app/screen-copy.ts`); colour scheme and appearance moved to `settings/shared` (migrated); panel 550 units at
scale 0.2 (1.1 m), targets 45 units (9 cm); the panel generator is not in the repo, edit `public/ui/avmt-workstation.uikitml`
directly. IWER only.
Open lesson order (ADR 0019 decision 9, ADR 0020, 2026-12-22): lessons are never locked; `planStep` (`src/app/lesson-runs.ts`)
introduces words the learner has not met before asking about them; Home resumes the lesson used last. IWER only.
2D object viewer (ADR 0021, 2026-12-22): words with a model show it live, to turn by dragging, in discovery, questions and memory games; `src/clients/web/viewer/object-viewer.ts`
is the only web file that imports `three`, always loaded dynamically.
Writable characters are traced as their word is met in Object Discovery, then asked from memory at the end of the lesson (ADR 0022).
2D Settings can reset settings, learning progress, or everything.

## Verification

2026-12-02: `npm run check` (61 unit tests) and `npm run test:e2e` (51 passed,
1 skipped) pass; IWER emulator AR tutorial, menu controls and 5 enter/exit
cycles pass. No physical-device testing in this run. M2 slice: `npm run check`
(98 unit tests, `content:validate` 0 errors) passes. 2026-12-03 2D activities:
`npm run check` (102 unit tests) and `npm run test:e2e` (117 passed, 1 skipped)
pass; no physical-device testing. AR activities: `npm run check` (109 unit
tests), E2E 117 passed/1 skipped, IWER run of all four activities with both
controllers and hands; no Quest testing. Pinyin hint (ADR 0007): 111 unit
tests, E2E 121 passed/1 skipped, AR button checked in IWER. Week 1 (ADR
0008): 125 unit tests, E2E 123 passed/1 skipped; no Polly call; AR picture
cards checked in IWER on Day 4 only. M3 slice 1: 208 unit tests (synthetic
writing fixtures, A06 synthetic only), E2E 123 passed/1 skipped. Slice 2: 218 unit
tests, E2E 127 passed/1 skipped; no physical tablet or Quest testing. Slice 4
(memory grid): see docs/test-results/2026-12-03-m3.md. AR design parity: 258 unit tests, E2E 137 passed/1 skipped, IWER walkthrough; no Quest.
2026-12-22 你好 demonstration and content packs: 273 unit tests, E2E 147 passed/1 skipped, demonstration checked in IWER; no Quest.

2026-12-22 Week 2 (Days 9–14, ADR 0024): docs/test-results/2026-12-22-week-2.md; IWER only, no clips yet.

2026-12-24 Tone Master (ADR 0025): docs/test-results/2026-12-24-tone-master.md; IWER only.
2026-12-24 Mandarin Market (ADR 0027): docs/test-results/2026-12-24-mandarin-market.md; IWER only, order clips missing.
2026-12-24 Color Conflict (ADR 0028): docs/test-results/2026-12-24-color-conflict.md; IWER only.
2026-12-26 Saved answers (ADR 0032): database schema 4, backup format 2; docs/test-results/2026-12-26-saved-answers.md.
2026-12-26 First phrases (ADR 0033): phrases are their own content kind, new quick-reply activity; docs/test-results/2026-12-26-first-phrases.md; IWER only, 6 clips missing.

## Next actions

1. M3: novice playtests (owner), tablet handwriting, Quest; owner review of Days 1–3 content.
2. Owner: review ADR 0012 decisions 6–7 (numbers gain visual-recall; the Day 3 Number Order step).
3. Owner: review stroke glyphs against standard simplified forms.
4. Deferred M2 items (ADR 0011 decision 1); M1 hardware checks.
5. Quest check of the ADR 0014 panel: legibility, reach to the lowest controls, comfort of the 1.1–1.3 m tall screens.

## Handoff protocol

- Read this file, AGENTS.md, and any feature handoff path supplied by the runner.
- Check `git status`, recent commits and current branch before modifying files.
- When interrupted or out of quota, stop and report; do not erase partial changes.
- Coordinator-generated per-feature checkpoints live in the Git common directory at
  `agent-workflow/batches/<batch>/handoffs/<feature>.md` and are not auto-committed.
- A new backend may continue only after an explicit, reviewed handoff.
