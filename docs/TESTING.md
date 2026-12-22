# AVMT — Testing and Release Acceptance

**Baseline:** V1 · documentation revision 1.1 · 2026-12-01  
**Status:** Requirements baseline. Implementation status: [V1_IMPLEMENTATION.md §3](V1_IMPLEMENTATION.md#3-implementation-milestones-and-dependency-gates). Evidence: [test-results/](test-results/).

**Owns:** Verification strategy, acceptance cases, test/device evidence, performance and security budgets, release blockers.

Scope and milestone gates: [V1_IMPLEMENTATION.md](V1_IMPLEMENTATION.md). Implementation contracts: [ARCHITECTURE.md](ARCHITECTURE.md). Educational and content QA rules: [CONTENT_GUIDE.md](CONTENT_GUIDE.md). The following are requirements to verify, not test results.

## 1. Quality and performance budgets

Internal starting budgets; tune using measurements, not claimed SDK limits. Mobile shell target ≤1 MB compressed JS/CSS excluding optional fonts and content; no IWSDK engine/Havok/model requests in initial 2D network trace. Shared first lesson download target ≤10 MB excluding app shell; AR initial additional assets ≤25 MB compressed. Quest target stable device-selected refresh rate (at least 72 Hz target; 13.9 ms frame interval at 72 Hz). Keep active scene ≤100k visible triangles and ≤100 environment/prop draw calls as initial ceilings, no real-time shadows by default; profile total UI cost separately. 2D drawing should remain responsive at device refresh rate; no per-point Vue re-render of entire screen. Decouple pointer input, Canvas rendering and reactive result state. Test a 20-minute session and five enter/exit cycles, check resource counts return near baseline. Do not claim exact frame rate without headset measurements.

Security/privacy: strict HTTPS; no secrets in client or repository, no camera/mic access or room capture, local-only progress, validated backup JSON with size cap, no executing imported code. Limit dependencies and commit lockfile. License/notice inventory shipped with distributable assets. Static hosting must serve correct content types, cache hashed assets and support route fallback. Avoid uncontrolled remote runtime URLs. No medical or proficiency certification claims.

## 2. Acceptance and test plan

Use Vitest for pure domain rules/fixtures; browser integration with Playwright and IndexedDB; SDK-compatible emulator for AR functional checks; real hardware for passthrough, placement, controller/hand and stylus. Emulation does not verify tracking, ergonomics or active pen support. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test`, `npm run content:validate`, `npm run build`; `npm run check` aggregates required checks (skip content commands before content exists, not after). Preserve `npm run dev` and SDK-specific commands from starter. `npm run test:e2e` separate CI job as needed. Use fixture clock, deterministic RNG, isolated stores; no AWS calls during CI. Enforce import boundaries and no browser globals in core.

| ID | Acceptance case | Verification |
|---|---|---|
| A01 | Fresh launch 2D; no XR engine/model fetch until requested | Browser network + E2E |
| A02 | All navigation bilingual, Mandarin first; exercise view models lack English glosses; pinyin appears in activities only after the pinyin hint or as the missing-audio fallback (ADR 0007) | E2E/content check + human review |
| A03 | Day 1 beginner learns without English translation; Days 1–14 reachable and resumable | Human novice + integration |
| A04 | 12 activity types (and the Head Count mode) work in both modes; same seed → same logical question sequence | Core fixture + E2E/emulator/Quest |
| A05 | Pointer capture, undo, cancel, rotation/resizing, touch/pen/mouse drawing; no page scroll while inking | E2E + real Android tablet/S Pen or equivalent; iPad where available |
| A06 | Known good/bad stroke fixtures accepted/rejected; assisted vs independent separated | Unit + language review + hardware |
| A07 | AR enter/exit five times; no leaked listeners/worlds; 2D fallback after denied session | Quest + instrumentation |
| A08 | Both controllers can select, grab, release, place; first owner wins; lost input cancels | Quest |
| A09 | Optional hand tracking tested when available; unavailable does not block | Quest |
| A10 | Floating mode works seated/standing, resize and recenter without camera manipulation | Quest |
| A11 | Hit-test preview/confirm/cancel/no-hit/denied; reference reset safe, no physical contact required | Quest; feature-gated |
| A12 | Mandarin text and pinyin render without missing glyphs; large text not clipped | Physical devices |
| A13 | Quick/full generator selects only introduced skills; underfilled pool safe | Unit + integration |
| A14 | Evidence transaction idempotent; interrupted activity resumes; skips not counted wrong | Unit + integration/E2E |
| A15 | Due reviews advance intervals, errors reset, same-day repeats don't inflate retention | Unit with fake clock |
| A16 | Benchmarks comparable only within same protocol/cohort/mode/input | Unit + progress UI |
| A17 | Profile persists on reload and AR↔2D switch; reset settings preserves history | E2E + Quest |
| A18 | Backup export/import roundtrip; invalid files rejected, merge duplicates ignored | Integration/E2E |
| A19 | Download first lesson; airplane/offline reload and finish 2D lesson; no missing assets | Physical mobile + E2E |
| A20 | Pack interrupted/evicted/update failure reported, retry recovers; cache removal retains progress | Integration/E2E |
| A21 | Audio replay/volume/pause correct, voice prompts do not overlap; no autoplay crash | E2E + hardware |
| A22 | 20-minute session performance within measured acceptable budgets; no unexpected stutters | Quest and tablet profile |
| A23 | Approved content, asset/license manifests, no runtime secrets, valid static HTTPS build | CI/release review |
| A24 | Error/recovery and accessibility: keyboard navigation, reduced motion, readable labels, noncolor cues | Browser + human review |

Target test matrix: Android Chrome tablet with active pen, Android/iOS phone touch, desktop Chromium and Safari/Firefox where practical, Quest Browser on Quest 3 controllers; iPad Safari with Apple Pencil if available. Record exact devices, OS/browser versions, pass/fail/blocked, steps and logs. Do not claim universal stylus compatibility or iPad/other headset support without evidence. Cross-device sync not tested as feature; manual backup explicitly verified. Release blockers: data loss, duplicate learning commits, inaccessible required activities, missing Chinese glyphs, English translation leakage, broken controller parity, no floating fallback, corrupt offline pack, unreviewed audio/strokes in required content, or inability to complete first lessons on primary devices.

## 3. Milestone verification and evidence

| Milestone | Minimum acceptance coverage to exercise during the milestone (remaining cases stay open) |
|---|---|
| M0 | A01, A05, A07–A12, A17, A21 technical probes; do not claim full acceptance from probes |
| M1 | A01–A02, A05, A07–A12, A17, A21, A24 shell behavior; full activity-dependent cases remain open |
| M2 | A02–A04 and A23 for implemented content and activities only |
| M3 | A03–A06, A08–A12, A14 for three-day slice; beginner playtest |
| M4 | A13–A18 and A21 for mastery, scheduling, checkpoints, persistence and backup |
| M5 | A02–A06, A13–A15, A19–A20, A23 for complete content and offline packs |
| M6 | A01–A24, all required milestone gates and release blockers |

Track actual results as they are obtained (not by editing the acceptance definitions). A result must be identified as `PASS`, `FAIL`, `BLOCKED`, `NOT RUN` or `NOT APPLICABLE` with reason. Optional capabilities can be explicitly disabled or unsupported; required fallback behavior still needs validation. Partial/probe coverage never equals a full pass. Device-specific feature support is a release claim only when verified.

Create `docs/test-results/` on the first test run, with a dated report for each milestone/release. Use this compact report template:

```markdown
# M0 verification — YYYY-MM-DD
- Commit / build:
- SDK, Node and package versions:
- Automated commands and exit codes:
- Device / OS / browser / input:

| Case ID | Scope / steps | Result | Evidence / issue |
|---|---|---|---|
| A01 | | NOT RUN | |

## Blockers and unverified behavior
## Known limitations / feature flags
## Gate decision (pass, blocked or pending)
```

Do not fabricate logs, frame rates, actual hardware tests, user learning outcomes or native-speaker approval. Record tested device and browser versions and distinguish simulated vs physical-device evidence. A successful build is not a release approval.
