# AVMT — V1 Implementation

**Baseline:** V1 · documentation revision 1.1 · 2026-12-01  
**Status:** Requirements baseline. Implementation status: [V1_IMPLEMENTATION.md §3](#3-implementation-milestones-and-dependency-gates). Evidence: [test-results/](test-results/).

**Product:** A Very Mandarin Time (AVMT)  
**Target release:** 1.0.0  
**Repository:** `avmt`

## Start here

This document owns product scope, UX, milestones, dependencies and delivery decisions. The four reference documents and root `AGENTS.md` replace earlier LIAN, VR-only, Phase 1 and supplemental multi-platform plans. Do not use older plans as requirements. The previous all-in-one V1 specification was reorganized into this set; retain it only as historical material outside the active references.

| Canonical file | Owns | Read when |
|---|---|---|
| [AGENTS.md](../AGENTS.md) | Engineering workflow and constraints | Every coding task |
| [V1_IMPLEMENTATION.md](V1_IMPLEMENTATION.md) | Product scope, UX, release targets, milestone backlog | Every milestone |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Repository layout, technical boundaries, platform behavior, input and persistence | Implementation / refactors |
| [CONTENT_GUIDE.md](CONTENT_GUIDE.md) | Curriculum, activity rules, mastery, scheduling, content pipeline | Learning/content work |
| [TESTING.md](TESTING.md) | Test commands, acceptance IDs, hardware gates, budgets | Every milestone / release |

Ownership is by topic, not file precedence. If requirements conflict, document the issue and resolve it against the owning file; never silently choose or expand scope. A product-scope change belongs here first; update affected owning documents and record consequential decisions in `docs/adr/`. Code and tests describe actual behavior, not authorization to change requirements. MUST denotes a requirement; SHOULD a preferred implementation; MAY optional. Numeric thresholds and dimensions are proposed defaults to validate, not external standards.

## Current milestone

**Active: M3**, with the first M4 slice (open lesson order) done (owner decision 2026-12-03: M2 paused with its gate still open and its missing assets deferred; see [ADR 0011](adr/0011-m3-start-and-stroke-data.md)). M1 paused with its gate still open (owner decision 2026-12-02, [ADR 0006](adr/0006-m2-content-sources.md)). M0 closed by owner decision on 2026-12-02; see [M0 closure](test-results/2026-12-02-m0-closure.md). Update this document's backlog only with evidence; if physical-device validation is unavailable, mark the milestone blocked/unverified and record what was actually tested. Do not start a later milestone merely because a code scaffold exists.

## 1. Product and scope

AVMT is a daily Mandarin practice application inspired by Brain Age's short repeatable challenges and Rosetta Stone's direct association approach. The player learns to connect Mandarin sounds and characters with objects, quantities, actions and situations, without using English translations during exercises. It supports responsive 2D practice and an AR/passthrough workstation on Quest, with one shared learning model.

| Decision | V1 baseline |
|---|---|
| Audience | Adult-oriented, absolute beginners; no prior Mandarin or XR knowledge required |
| Language | Standard Mandarin, simplified Chinese; pinyin hidden by default and revealed by a hint, which marks the answer assisted ([ADR 0007](adr/0007-pinyin-hint.md)) |
| Interface | Mandarin above English in navigation, settings, safety/error messages; exercise content Mandarin-only, pictorial or demonstrative |
| Platforms | 2D browser/PWA (phone, tablet, desktop), Quest 3 immersive AR |
| Input | Touch, pen, mouse and keyboard in 2D; both controllers in AR; hands when supported and validated |
| Session | 5-minute quick training, 15-minute full training; Foundations lessons typically 8–12 minutes, untimed |
| Deployment | One static HTTPS site; no mandatory backend |
| Storage | IndexedDB, versioned local profile and practice history; offline content cache; manual backup/import |
| AR | Stationary, floating workstation always available; optional physical surface hit testing |
| Visual style | 2D: SAO-inspired angular HUD look, amber on charcoal by default, five further colour presets plus the calm Jade preset; light, dark and Classic appearances ([ADR 0005](adr/0005-sao-color-schemes.md)). AR panel: the same presets and appearances, chosen in a shared Settings record ([ADR 0014](adr/0014-ar-design-parity.md)). Clear typography, minimal decorative distractions |
| Audio | Build-time generated Mandarin (Amazon Polly), reviewed by the owner and bundled locally; recordings replace rejected clips |
| Object visuals | Original AVMT models with 2D cards rendered from the exported GLBs ([ADR 0015](adr/0015-original-vocabulary-objects.md)); in 2D the objects can be turned, and zoomed when a word is introduced ([ADR 0021](adr/0021-2d-object-viewer.md)) |

### 1.1 Release content inventory

- 14 ordered Foundations lessons, including two review checkpoints.
- At least 100 vocabulary items available in the release library, with no upper limit; 50 characters with validated stroke data; 20 contextual phrase/sentence patterns; approximately 30 reusable object models/illustrations.
- Thirteen activity types supported on both 2D and AR, using shared rules and mode-specific presentation: the original ten plus Number Order, Radical Finder and Quick Reply ([ADR 0033](adr/0033-first-phrases.md)), and a Head Count mode of Number Rush ([ADR 0010](adr/0010-brain-training-activities.md)).
- A daily session generator, practice library, writing practice, weekly assessment, progress, settings and local backup.
- 14 lessons do **not** guarantee mastery of 100 words or writing 50 characters. Foundations introduce 98 words and a smaller writable set; a guided family pack adds seven ([ADR 0019](adr/0019-textbook-alignment.md)). Textbook packs (§1.3) add more. No item becomes test-eligible until introduced. Counts are content production targets, not claims of proficiency.

### 1.2 Non-goals

No immersive VR mode, virtual room/furniture, artificial locomotion, persistent spatial anchors, room scanning, plane/mesh scene understanding, camera image access, rigid-body physics, native apps, multiplayer, cloud login/sync, LLM-generated runtime lessons, live TTS, speech recognition/grading, clinical cognitive metrics or full HSK certification. Physical desk writing is an enhancement gated on accuracy; failure does not block floating AR writing or stylus writing. No ads, payment or telemetry integration is required for V1. Do not claim that the game measures brain age or improves general intelligence.

### 1.3 Textbook packs and later candidates

From the brain-training review ([ADR 0010](adr/0010-brain-training-activities.md)). Each needs a scope decision before work starts:
- **Speaking games.** Reading Aloud, counting aloud, spoken answers, voice Rock-Paper-Scissors and tone reproduction. They need an on-device or privacy-reviewed speech recognizer.
- **Other games.** Grammar games, Time and Calendar challenges, and Mandarin Market with prices and change. Each now belongs to a textbook pack below.

**Textbook packs.** Beyond Foundations, word packs follow the lessons of *Integrated Chinese* in book order, with no limit on words ([ADR 0019](adr/0019-textbook-alignment.md)). A pack ships when it is built and reviewed, before or after V1. The V1 gate requires only Foundations and the family pack. AVMT writes its own phrases and scenes. Core words are the book's count, names excluded.

| Order | Theme | Book lessons | Core words | Covers | Brings |
|---|---|---|---|---|---|
| 1 | People and family | 1–2 | 56 | Greetings, names, who is who in a family, jobs | Sentence Scramble on the V1 patterns |
| 2 | Time and dates | 3 | 42 | Numbers to 100, clock times, dates, ages | Time and Calendar challenges |
| 3 | Hobbies and visiting | 4–5 | 64 | Pastimes, invitations, drinks, where someone is | Mandarin Market as a tea-house order |
| 4 | Phone, study and school life | 6–8 | 116 | Phone calls, appointments, studying, a daily routine | Particle finding |
| 5 | Shopping and transport | 9–10 | 84 | Clothes, colours, sizes, prices, ways to travel | Mandarin Market with prices and change |

## 2. User experience and information architecture

### 2.1 Startup and onboarding

1. Load 2D shell and validate local profile; show a recoverable error if initialization fails. Never initialize the XR world for ordinary mobile visits.
2. First-time user sees 欢迎 / Welcome, chooses beginner path and audio preferences. Show an interaction demo appropriate to the current device. Default to absolute beginner. Every lesson is open from the start, so experienced users can begin anywhere; automatic placement testing is deferred.
3. First Foundations lesson is the primary action. Daily training unlocks after at least one eligible concept; if there is no eligible review, offer Foundations rather than an empty or fabricated workout.
4. On an AR-capable browser expose 空间学习 / Spatial Training. Prepare AR code and critical assets first, then show an explicit Enter AR action. If loading delays consume the user gesture, request a second click; do not assume an asynchronous import preserves user activation.
5. AR entry starts passthrough and a floating workstation; physical desk placement is optional. AR tutorial demonstrates select, grab/release, reposition, return to menu. Save tutorial status separately for 2D and AR. Both tutorials can be replayed or skipped; skipped is not completed.
6. On AR exit, dispose the XR world/session resources and restore the 2D route; checkpoint the session before switching. On unsupported devices/denied permissions, remain in 2D.

### 2.2 Navigation

| Route | Visible bilingual menu label | Behavior |
|---|---|---|
| `/` | 主页 / Home | Resume lesson, quick/full workout, progress summary, AR entry when available |
| `/foundations` | 入门学习 / Foundations | Lessons in recommended order, all visible and open; each shows its saved progress; start, resume or replay any of them |
| `/training` | 每日训练 / Daily Training | Choose quick/full, preview eligible activities, start/resume |
| `/practice` | 自由练习 / Free Practice | Known activities, guided discovery packs, no forced timers |
| `/writing` | 书写练习 / Writing Practice | Introduced characters, guide/trace/recall modes |
| `/assessment` | 能力测试 / Skill Assessment | Weekly benchmark and personal records; unavailable until eligible |
| `/progress` | 学习进度 / Progress | Skill-level progress, review due, active days, mode-separated performance |
| `/settings` | 设置 / Settings | Audio, accessibility, AR setup, backups |
| `/tutorial` | 操作教程 / Controls Tutorial | Replay appropriate tutorial |

Activity screen is a route/substate with pause, replay audio, visual hint, pinyin hint, undo where applicable, and exit confirmation. Pinyin is never shown first: the pinyin hint reveals it for the current question, and a scored answer after it is assisted ([ADR 0007](adr/0007-pinyin-hint.md)). Controls which navigate or change settings can be bilingual; questions, hints teaching meanings, feedback and answers must not contain English translations. Use icons and demos for controls inside activities. Allow bilingual safety instructions and error recovery. Back returns to the last valid route; settings preserves active session. Locked screens explain why; never display a fake score.

### 2.3 Visual and accessibility baseline

2D default theme is SAO (amber on charcoal) with Jade selectable in Settings ([ADR 0005](adr/0005-sao-color-schemes.md)); the jade palette below remains for Jade. The AR panel uses the same presets and screens as 2D ([ADR 0014](adr/0014-ar-design-parity.md)). Shared palette: background `#F5F1E6` or dark `#223A30`, surface `#304B3E`, accent jade `#54795E`, gold `#BC8A4C`, text `#F5F1E6` on dark. Use high-contrast variants when necessary; verify contrast, rather than treating palette as proof of accessibility. Chinese labels larger than English. Use local Simplified Chinese font with Latin and tone-mark coverage; validate font licenses and glyphs in both DOM and spatial UI. No reliance on color alone except explicit color-learning tasks (offer non-color alternatives for review). Avoid flashing, mandatory reach overhead, fixed left/right-handed assumptions or forced time pressure. 2D targets at least 44 CSS px as a product default; keyboard focus and screen-reader labels for navigational controls. Support responsive portrait/landscape (320 CSS px minimum) and tablet-sized canvas; no global scroll lock. AR panels remain world-stable until explicit reposition, not head-locked.

## 3. Implementation milestones and dependency gates

Implement sequential vertical slices; do not create empty future abstractions. Each task gets a PR or coherent commit, tests, and a short record of deviations. Milestones M0–M1 are Phase 1; later milestones map to the content/game phases. Unverified hardware behavior remains open even if emulator checks pass.

### M0 — Starter integration and technical spikes (Phase 1A/B)

- [x] Inspect generated repo and exact manifest/dependencies; preserve working starter in a baseline commit. *(baseline `d7dd236`; versions in [ADR 0001](adr/0001-m0-starter-integration.md))*
- [x] Verify existing AR entry on Quest; disable immersive VR, locomotion, physics, scene understanding and unnecessary permissions. *(config done: AR-only, optional hand tracking/hit test, `offer: none`; Quest AR entry owner-reported 2026-12-02, device/OS/browser versions not recorded)*
- [x] Add Vue/Vite support, retain SDK managed tooling/editor; validate build and asset catalogs. *(build, managed runtime and `scene render-file` validated; editor preview lacks CJK glyphs, ADR 0003)*
- [ ] Test default 2D route, lazy AR load, explicit session request after preload, AR exit and return. *(production E2E + IWER emulator pass; Quest **unverified**)*
- [ ] Validate Chinese/pinyin glyphs on Quest spatial UI and 2D browsers. *(cmap tests, desktop Chromium and emulator pass; physical devices **unverified**)*
- [ ] Test both controllers, optional hand tracking, hit-test capability/floating fallback, simple Canvas pen/touch capture and IndexedDB/audio. *(emulator/Playwright probes pass; Quest and tablet **unverified**)*
- [x] Record SDK/Node/browser versions, hardware results and any manifest/editor integration limitations in ADRs. *(ADRs 0001–0003; hardware recorded as not run)*

**M0 status (2026-12-02): CLOSED by owner decision.** AR entry on Quest is owner-reported (smoke level); case-level Quest results and the physical tablet/stylus check carry forward to M1 verification. Evidence: [2026-12-01-m0.md](test-results/2026-12-01-m0.md), [2026-12-02-m0-closure.md](test-results/2026-12-02-m0-closure.md).

**Gate:** AR starter works on hardware or has an explicit unverified blocker; 2D starts without XR engine; no incompatible toolchain workaround accepted silently. If hardware unavailable, continue pure core work only while manual gates remain open. Surface mode may remain experimental; floating mode cannot depend on it.

### M1 — Application foundation (Phase 1C–J)

- [x] Shared bootstrap, capabilities, route/overlay lifecycle and bilingual navigation. *(ADR 0004; E2E A01/A02/routing/A24 pass)*
- [x] Responsive 2D home, settings, progress placeholders, tutorial, simple drawing surface. *(E2E desktop + tablet emulation, 320 px check; physical tablet/stylus A05 still open)*
- [ ] AR workstation mounts, floating placement, optional hit-test preview/confirmation, resize/recenter, safe interaction ownership. *(implemented; IWER emulator pass; Quest A08/A10/A11 **unverified**)*
- [x] Shared audio service, validated profile/settings repositories, transactional saving and temporary fallback. *(unit + E2E; storage v2 migration; audible output unverified, A21)*
- [ ] Separate input tutorials, interruption handling, debug panel, 2D/AR mode switching. *(2D E2E pass; AR tutorial and 5 enter/exit cycles pass in emulator; Quest **unverified**)*
- [ ] PWA manifest and basic offline shell, CI and automated tests; preserve SDK workflows. *(manifest, offline shell, lint and tests pass locally; CI passes on GitHub)*

**M1 status (2026-12-02): implemented; gate OPEN, paused by owner decision while M2 proceeds.** Automated checks and the IWER emulator run pass; Quest, tablet/stylus and phone-offline checks are pending; CI passes on GitHub. Evidence: [2026-12-02-m1.md](test-results/2026-12-02-m1.md), decisions: [ADR 0004](adr/0004-m1-application-foundation.md).

**Gate:** User enters both modes, completes interaction tutorials, manipulates objects/draws test strokes, changes settings, exits/resumes and retains profile. No real Mandarin curriculum required yet. Both modes meet shell acceptance. Placeholder buttons disabled/explained.

### M2 — Shared content and first activities (Phases 2–3)

- [ ] Implement content contracts, registry, authoring validator and build pipeline. *(contracts, registry and `content:validate` done, ADR 0006; `content:audio` Polly script and `content:images` dtp-manny picture import done 2026-12-03 with unit tests, 17 clips generated 2026-12-04, ADR 0008; `content:objects` builds eight original model/card pairs and 13 more were adopted from the studies (ADR 0015); `content:build` writes shared and AR packs per lesson 2026-12-22, unit tests, ADR 0018; no release build until content is approved)*
- [ ] Author first three-day vocabulary, characters, review data, audio and assets; confirm licenses and language review. *(draft Days 1–3 catalog authored; Week 1: 42 of 59 clips and 43 pictures reused from dtp-manny as draft, 17 clips generated with Polly 2026-12-04; 21 original model/card pairs (13 for Days 5–6 added 2026-12-22, ADR 0015) and the 你好 demonstration (ADR 0017) present, so only the clip for 零 is missing; owner review pending)*
- [x] Core activity state/action/result contract and deterministic question generator. *(selection activities and Object Discovery; unit tests, [2026-12-02-m2.md](test-results/2026-12-02-m2.md))*
- [ ] Object Discovery, Sound Hunt, Character Smash, Number Rush on both clients; no English translation. *(2D uses rendered object cards, AR loads their models on demand, browser checks only, Quest evidence pending)*
- [ ] Pinyin hint on both clients: hidden by default, revealed per question, answers after it assisted, hint kinds in evidence; retire the Show pinyin setting ([ADR 0007](adr/0007-pinyin-hint.md)). *(done 2026-12-03 in 2D, unit + E2E; AR in IWER only, no Quest evidence)*
- [ ] Correction states (no demos, [ADR 0023](adr/0023-no-demos-and-no-forced-corrections.md)), replay, eligibility and skill-specific evidence. *(core, 2D and AR on the same reducers and seeds; evidence in memory only until M4; Quest not tested)*

**M2 status (2026-12-03): implemented in both clients; gate OPEN, paused by owner decision while M3 proceeds.** Deferred to revisit before the gate ([ADR 0011](adr/0011-m3-start-and-stroke-data.md) decision 1):
- **Missing assets:** the clip for 零, added to Day 3 on 2026-12-22 (`npm run content:audio` on the owner's machine).
- **Not started:** owner review of all content.
- **Gate evidence still needed:** a Quest run and a novice check.

Evidence: [2026-12-02-m2.md](test-results/2026-12-02-m2.md).

**Gate:** Same seeded questions/evidence across clients; an absolute beginner can learn the first three words through demonstration and identify them independently. Asset validation and content QA pass.

### M3 — Writing and three-day vertical slice (Phases 4–5)

- [ ] Import reviewed strokes, normalized input contract and deterministic evaluator fixtures. *(2026-12-03: `content:strokes` imports pinned hanzi-writer-data 2.0.1 (Arphic PL, approved by the owner 2026-12-03; glyph review pending) for all 11 writable characters; evaluator and synthetic fixtures in unit tests; real-handwriting validation pending, [ADR 0011](adr/0011-m3-start-and-stroke-data.md))*
- [ ] 2D stylus/finger/mouse Canvas with guide, animation, undo, clear and independent recall. *(2026-12-03: Stroke Master on the shared reducer, observe → trace → recall, per-stroke feedback, hints, undo/clear; Week 1 writing steps playable in 2D; E2E with simulated mouse strokes; physical tablet/pen not tested, [ADR 0011](adr/0011-m3-start-and-stroke-data.md))*
- [ ] AR floating brush, optional physical surface evaluation, mode-specific tolerance tests. *(2026-12-04: Stroke Master in AR on a floating board written with the controller or hand ray, floating tolerance, unit tests for the board mapping, IWER run with controller and hand; board size departs from ARCHITECTURE §2 pending owner confirmation; physical surface not offered; Quest not tested, [ADR 0011](adr/0011-m3-start-and-stroke-data.md) decision 14)*
- [ ] Memory Chamber as a reusable memory-grid engine, and Number Order on it ([ADR 0010](adr/0010-brain-training-activities.md)); lesson sequencing, checkpoint/resume, Days 1–3 fully authored in both modes. *(2026-12-04: memory-grid engine with Memory Chamber (Day 2) and Number Order (new Day 3 step), seeded layouts, study/peek/correction, `visual-recall` evidence; playable in 2D (E2E) and AR (IWER); every Week 1 step playable in both modes; content decisions pending owner review, [ADR 0012](adr/0012-memory-grid.md). Lesson sequencing and step-level checkpoint/resume done in both modes, saved locally ([ADR 0013](adr/0013-lesson-sequencing-and-checkpoints.md)); resume inside an activity moves to M4 with attempts; lessons open in any order ([ADR 0020](adr/0020-open-lesson-order.md)); writable characters traced as their word is met ([ADR 0022](adr/0022-trace-words-as-they-are-met.md)); Days 1–3 content still draft and unreviewed; Quest and novice checks not done)*
- [ ] Conduct novice playtests, tune prompt clarity, stroke tolerances and reach; record evidence and changes.

*AR design parity (owner decision 2026-12-04, [ADR 0014](adr/0014-ar-design-parity.md)), not a backlog item: the AR panel now uses the 2D screens, copy, colour presets and appearances, with shared display settings and an AR Settings view. IWER emulator only; panel height and 9 cm targets need a Quest comfort check.*

**Gate:** Three days playable end-to-end in both clients; handwriting works on a physical tablet and floating AR on Quest. Physical desk writing only enabled as a labeled experimental feature until validated; no incorrect claims of stylus/AR equivalence. No forced speed for new material.

### M4 — Daily training and progress (Phase 6)

- [ ] Implement versioned mastery transitions and interval scheduler, injected clock and seeded generator.
- [ ] Persist unique attempts/checkpoints and materialized progress; test idempotency and migrations. *(Answers are saved per run in both clients, with migration and idempotency tests, 2026-12-26, [ADR 0032](adr/0032-saved-answers.md), [evidence](test-results/2026-12-26-saved-answers.md); skill stages and due dates are open)*
- [ ] Quick/full workouts with eligibility, reallocation, variety and pause/resume.
- [ ] Progress screen, per-mode/input records, manual backup/restore, daily consistency. *([Daily review suggestions and current-schema backups](adr/0031-daily-suggestions-and-backups.md) in 2D. Progress counts introduced words, answers and words to review. Daily consistency remains open.)*
- [x] Open lesson order ([ADR 0019](adr/0019-textbook-alignment.md), [ADR 0020](adr/0020-open-lesson-order.md)): Home resumes the lesson the learner used last, not the earliest unfinished one; questions treat a word as known only if this learner has met it, instead of assuming every earlier day was done; Progress lists every lesson with its saved state (AR: those started). *(2026-12-22, both clients; [evidence](test-results/2026-12-22-m4-open-lessons.md), IWER only; Quest not run)*
- [ ] Daily routine ([ADR 0010](adr/0010-brain-training-activities.md)): completion stamp calendar, activities unlocking when their content is eligible, per-activity personal-best history, suggested activities for the day.

**Gate:** Simulate weeks of review including missed days, errors and duplicate events; no unintroduced concepts, no double counting. Real user completes daily session on either mode, local progress retained and shared within same browser origin.

### M5 — Full beginner content and activity library (Phase 7)

- [ ] Tone Master, Color Conflict, What's Missing, Mandarin Market, Radical Finder and the Head Count mode of Number Rush on both clients ([ADR 0010](adr/0010-brain-training-activities.md)). *(Tone Master built 2026-12-24, levels 1–4, [ADR 0025](adr/0025-tone-master.md), [evidence](test-results/2026-12-24-tone-master.md); Mandarin Market built the same day, without dragging or grabbing, [ADR 0027](adr/0027-mandarin-market.md), [evidence](test-results/2026-12-24-mandarin-market.md); Color Conflict built the same day, [ADR 0028](adr/0028-color-conflict.md), [evidence](test-results/2026-12-24-color-conflict.md); [What's Missing](adr/0030-guided-family-and-practice.md) added to Day 2. Radical Finder and Head Count remain open)*
- [ ] Author Days 4–14 and the guided family pack (105 words), 50 writable characters, 20 reviewed phrase patterns and visual asset inventory. Days 10 and 13, the patterns and the characters follow [ADR 0019](adr/0019-textbook-alignment.md). *(Days 4–7 drafted early at the owner's request, 2026-12-03, with all dtp-manny V1 cards and pictures, ADR 0008; 13 of those pictures replaced by original objects 2026-12-22, ADR 0015; Day 8 Week 1 review day added the same day; Days 9–14 drafted 2026-12-22 with 38 words and 8 characters to write, from existing activities, [ADR 0024](adr/0024-week-2-lessons.md), [evidence](test-results/2026-12-22-week-2.md); the family pack and all 50 stroke files drafted, with a [wordless pilot](../GALLERY.md#beginner-check). Still open are the reviewed patterns, recordings, glyph and language review)*
- [ ] Before writing all 20 patterns, build one (我是…。 / 你是…吗？) as a wordless scene and try it with a beginner ([ADR 0019](adr/0019-textbook-alignment.md)). *(Built 2026-12-26 with a small new activity, Quick Reply, [ADR 0033](adr/0033-first-phrases.md), [evidence](test-results/2026-12-26-first-phrases.md); the [beginner trial](PHRASE_TRIAL.md) and the voice clips are open)*
- [ ] Author the textbook packs in book order (§1.3), starting with Lessons 1–2. Not required for the V1 gate.
- [x] Add the side forms 讠 (言) and ⻊ (足) before Radical Finder.
- [x] Draw people including 老师, 学生 and the [family](../art/characters/README.md#family-group). The family pack uses seven animated introductions.
- [ ] Add prerequisites/variants, instructional demonstrations and correction paths; audit for ambiguous visuals, unlearned grammar and pronunciation quality.
- [ ] Build mode-specific offline packs and install/remove/recovery flow.

**Gate:** All thirteen activities (and the Head Count mode) playable in both modes; all 14 lessons and guided catalog items reachable, reviewed and valid; no missing assets or dead-end prerequisites. Every required lesson can complete without hit testing or hand tracking. If content targets cannot be met, record scope change rather than mark complete.

### M6 — Assessment, release and polish (Phases 8–9)

- [ ] Weekly skill check: a fixed three-activity protocol, the same each week, with a dated history per activity, no combined score; mode/input-separated comparison groups and personal records ([ADR 0010](adr/0010-brain-training-activities.md)).
- [ ] Accessibility, font/contrast, mobile layout, audio, error and storage recovery checks.
- [ ] Physical device tests, performance profiling and novice retention/usability review.
- [ ] Offline 2D launch test, pack updates, export/import round trip, production HTTPS deploy and smoke test.
- [ ] Final licenses, privacy notice, release notes, known limitations, README, test report and version tag.

**Gate:** Release checklist in [TESTING.md](TESTING.md) satisfied; no P0 defects, documented supported/unsupported devices and no unverified feature marketed as working. AR physical placement may be disabled if safety/tracking tests fail; controller-based floating AR and stylus-based 2D are essential.

## 4. Decisions requiring confirmation or validation

| Decision | Baseline | When resolved |
|---|---|---|
| Working product spelling | A Very Mandarin Time (AVMT) | Adopted from prior discussion; confirm branding before release |
| SDK version and integration | Use actual generated starter, not guessed APIs | M0 |
| Optional hit-test behavior | Floating always works; disable raycast when unavailable | M0/M1 |
| Chinese font | Bundled licensed CJK font; subset where useful | M0 |
| Writing algorithm thresholds | Heuristic, device-specific calibration | M3 |
| Tone/speech corpus | Amazon Polly `cmn-CN` Zhiyu, generated later from the owner's machine; the owner reviews every clip; recordings replace rejected clips (owner decision 2026-12-02, ADR 0006) | M2/M5 |
| Object visuals | Original Astra-assisted Blender models and matching cards (owner decision 2026-12-20, ADR 0015) | M2/M5 |
| Language review | The owner reviews vocabulary, readings, tones and audio (owner decision 2026-12-02); absolute-beginner playtests still needed for gates | M2 onward |
| Full content inventory | At least 100 words, 50 writable characters and 20 patterns; 14 core lessons plus a guided family pack; no upper limit on words (owner decision 2026-12-22, ADR 0019) | M2/M5 |
| Order of content after Week 1 | *Integrated Chinese* lessons in book order, AVMT's own phrases and scenes (owner decision 2026-12-22, ADR 0019) | M5 and later releases |
| Lesson access | Every lesson open in any order; progress saved on the device (owner decision 2026-12-22, ADR 0019) | M4 |
| Performance budgets / score thresholds | Proposed defaults, measured and tuned | M3/M6 |
| Cloud sync | Deferred; manual backup/import in V1 | Future scope review |
| Offline AR | Best-effort, advertise only if tested | M5/M6 |
| Final visual identity and distribution | SAO default, Jade preset (owner decision 2026-12-02, ADR 0005), in both clients (owner decision 2026-12-04, ADR 0014); static HTTPS launch first | M1/M6 |

## 5. Documentation maintenance

Do not create additional overlapping GAME_DESIGN, CURRICULUM, IMMERSION_RULES, PLATFORM_SUPPORT, ROADMAP or standalone phase specs for V1. Put milestone status and any approved scope changes here; content inventories live in versioned source data, not duplicated Markdown. Add short ADRs only when a consequential decision needs rationale, and add actual device/test evidence to the test report location defined in TESTING.md. Retain the generated README for actual setup/run commands and link it to this file; do not overwrite existing starter instructions with speculative commands.
