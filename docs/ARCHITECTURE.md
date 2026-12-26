# AVMT — Architecture

**Baseline:** V1 · documentation revision 1.1 · 2026-12-01  
**Status:** Requirements baseline. Implementation status: [V1_IMPLEMENTATION.md §3](V1_IMPLEMENTATION.md#3-implementation-milestones-and-dependency-gates). Evidence: [test-results/](test-results/).

**Owns:** Runtime architecture, repository layout, client boundaries, AR placement, input, settings, persistence and offline infrastructure.

Product scope and milestone order: [V1_IMPLEMENTATION.md](V1_IMPLEMENTATION.md). Learning rules and content schemas: [CONTENT_GUIDE.md](CONTENT_GUIDE.md). Testable budgets and release checks: [TESTING.md](TESTING.md). Implement only the active milestone. The trees and TypeScript contracts below are proposed interfaces, not verified files or installed SDK APIs.

## 1. Architecture and repository

One npm project, one Vite deployment. Preserve the generated IWSDK manifest, catalog, component and scene paths until verified. Current starter docs identify `iwsdk.config.json` as editor/runtime authority, with typed registration in the app and asset/component catalogs [R1–R3]. Avoid replacing the starter's managed dev commands with an incompatible custom server. Inspect the real project and record installed SDK/Node versions before choosing API names. Vue integration is a milestone-zero spike, not assumed proven.

```text
avmt/
├── AGENTS.md
├── README.md
├── package.json / package-lock.json
├── tsconfig.json
├── vite.config.ts
├── iwsdk.config.json
├── index.html
├── .github/workflows/ci.yml
├── docs/
│   ├── V1_IMPLEMENTATION.md       # scope and milestones
│   ├── ARCHITECTURE.md            # this document
│   ├── CONTENT_GUIDE.md
│   ├── TESTING.md
│   └── adr/
├── src/
│   ├── index.ts                  # default web bootstrap; preserve starter compatibility
│   ├── assets.ts                 # IWSDK asset catalog
│   ├── components.ts             # IWSDK component catalog, if generated
│   ├── app/                     # composition root, session orchestration, routes, capabilities
│   ├── core/
│   │   ├── activities/          # pure state, rules, question generation, evaluation
│   │   ├── curriculum/          # eligibility, lesson sequencing
│   │   ├── mastery/             # per-concept skill state
│   │   ├── scheduling/          # due dates and daily session selection
│   │   ├── assessment/          # benchmark protocol and scores
│   │   └── writing/             # stroke normalization, evaluation, attempt state
│   ├── clients/
│   │   ├── web/                 # Vue screens, UI, Canvas/SVG, pointer/keyboard adapters
│   │   │   ├── App.vue
│   │   │   ├── mount.ts
│   │   │   ├── screens/
│   │   │   ├── components/
│   │   │   ├── activities/
│   │   │   ├── viewer/          # 3D objects in 2D; the only Three.js import here
│   │   │   └── input/
│   │   └── ar/                  # IWSDK world, systems, placement, spatial UI, input adapters
│   │       ├── mount.ts
│   │       ├── runtime/
│   │       ├── workstation/
│   │       ├── systems/
│   │       ├── ui/
│   │       └── activities/
│   ├── shared/                 # browser adapters: persistence, audio, profile, labels, theme
│   ├── content/                # schema, source data, registry, versioned IDs
│   └── pwa/                    # cache/download manager and service worker integration
├── public/
│   ├── scenes/main.iwsdk.scene.json
│   ├── ui/                     # UIKitML where used
│   ├── manifest.webmanifest
│   └── assets/                 # audio, images, models, fonts, strokes, license notices
├── scripts/                    # content validation, audio/stroke generation, pack build
└── tests/                      # unit, integration, web E2E, AR emulator, fixtures
```

This is a target layout, not an instruction to create empty folders. Use the existing starter's actual scene/asset locations; if migration is necessary, update the manifest and asset references together. No monorepo until multiple independent deployables justify it.

### 1.1 Dependency and runtime boundaries

- `core` imports no DOM, Vue, IndexedDB, IWSDK or Three.js. Inject a clock and seeded random source into pure rules. Content schemas use core contracts; validation libraries may be shared.
- `shared` implements storage/audio/browser capabilities. `app` composes the core, adapters and clients. Neither client imports the other. UI sends semantic actions, receives state/view models, and renders; scoring and question generation never live in components.
- AR is a lazy chunk. Do not load model/scene/fonts exclusive to AR during normal 2D startup. Shared images/audio are loaded on demand. Keep IWSDK's complete editor-visible catalog while using per-asset loading policy [R2].
- One active training session and one active renderer at a time. Stop audio, input captures, timers and frame listeners before switching. Route changes dispose activity resources. Mode switches resume at a safe completed-question boundary; incomplete strokes or grabs cancel without penalty.
- Prefer Vue 3 + Vite plugin, strict TypeScript, native Canvas/SVG and CSS. IWSDK-managed Three.js and spatial UI (UIKitML where useful). Zod or an equivalent small schema validator, Vitest and Playwright; avoid state frameworks, UI libraries and physics until justified.
- A static HTTPS deploy serves built assets, PWA files and route fallback. A single origin enables shared local data between the two clients on one browser. Cross-device data is not magically synchronized.

### 1.2 App contracts (illustrative TypeScript)

```ts
type Mode = '2d' | 'ar';
type InputKind = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'controller' | 'hand';
type Skill = 'listening' | 'reading' | 'writing' | 'tone' | 'context' | 'visual-recall';
type Purpose = 'learn' | 'review' | 'practice' | 'assessment';
type Capability = 'ar' | 'hit-test' | 'controller' | 'hand' | 'pointer' | 'pen';
type ActivityAction =
  | { type: 'select'; optionId: string }
  | { type: 'place'; itemId: string; zoneId: string }
  | { type: 'stroke'; stroke: Stroke }
  | { type: 'hint'; kind: 'visual' | 'pinyin' } // either marks the answer assisted (ADR 0007)
  | { type: 'replay' | 'undo' | 'pause' | 'resume' | 'cancel' };
interface ActivityDefinition {
  id: string; version: number; modes: Mode[];
  requiredCapabilities: Capability[]; skills: Skill[];
  estimatedSeconds: number; timed: boolean;
}
interface ActivityConfig {
  runId: string; seed: number; definitionId: string;
  purpose: Purpose; mode: Mode; eligibleConceptIds: string[];
  difficulty: number; durationSeconds?: number;
}
interface Evidence {
  conceptId: string; skill: Skill; correct: boolean;
  assisted: boolean; responseMs: number; firstAttempt: boolean;
}
interface ActivityResult {
  runId: string; definitionId: string; definitionVersion: number;
  mode: Mode; inputKind: InputKind; purpose: Purpose;
  status: 'completed' | 'abandoned'; evidence: Evidence[];
  activeMs: number; score?: number;
}
```

Core activity contract: initialize from config, produce presentation-neutral state, dispatch a semantic action with injected elapsed active time, transition state, and emit evidence/result once. Clients own rendering, input subscriptions, animations and disposal. Use discriminated activity-specific state rather than a universal bag of optional fields. Grabs are presentation interactions; only valid placement or answer commits affect learning evidence. Do not introduce an ECS for learning data. AR uses SDK entities/systems as appropriate.

## 2. AR workstation specification

AR means passthrough via `immersive-ar`, not phone AR required in V1. Controller-first; hands optional. Configure the installed manifest using documented feature names for that version. Hit testing and environment raycasting are both needed for physical placement [R4]. Request hit testing and hand tracking as optional features, unless the SDK version requires an explicit alternate setup: if optional hit testing cannot initialize, offer a floating-only session after a fresh user gesture. Do not make hit testing a condition for AR eligibility. Disable locomotion, physics, camera access, scene understanding and persistent anchors. No automatic environmental object recognition or room mesh safety claims.

```text
World
├── Player (SDK-owned tracked camera/origin)
├── WorkstationRoot
│   ├── NavigationMount
│   ├── ActivityMount
│   │   ├── LeftSpawnPoint
│   │   ├── CenterSpawnPoint
│   │   └── RightSpawnPoint
│   ├── WritingSurfaceMount
│   └── FeedbackMount
└── PlacementPreview
```

These mounts are ordinary virtual transforms, not WebXR spatial anchors. Meters; Y up, forward local -Z, X right. On initial placement/recenter capture current viewer pose and yaw, keep workstation stable in reference space; never modify tracked camera to reposition it. Session-local transforms are not saved as persistent real-world coordinates.

| Workstation default | Proposed value |
|---|---|
| Navigation panel | 1.1 m wide, about 1.5–1.8 m forward, center near eye level. *Implemented as 550 UIKit units at scale 0.2, hanging from a top edge near eye level; 0.74–1.32 m tall depending on the screen, pending a Quest comfort check ([ADR 0014](adr/0014-ar-design-parity.md))* |
| Near interaction zone | approximately 0.4–0.65 m forward, adjustable to seated reach |
| Floating writing square | 0.30 m side, adjustable within 0.20–0.50 m. *Implemented provisionally as a 0.56 m board in the exercise area, written with the ray (about the same visual angle); pending owner confirmation and Quest testing, [ADR 0011](adr/0011-m3-start-and-stroke-data.md) decision 14* |
| Workstation scale | 0.75–1.25 of default; discrete steps |
| Height offset | ±0.20 m, 0.025 m steps |
| Menu target | 0.09 m minimum at default panel distance, with accessible enlargement. *Implemented: 45 units = 0.09 m, unit-tested ([ADR 0014](adr/0014-ar-design-parity.md))* |

### 2.1 Placement state machine

Floating → request surface placement → show hit preview when valid → explicit confirm → placed. Cancel, no hit or denied feature → floating. Reposition uses same preview; reset creates a new comfortable pose. For desk writing, prefer upward-facing near-horizontal surfaces (initial normal within 20° of up); do not infer desk dimensions/semantic labels from a hit. User verifies unobstructed space and confirms. Require a stable preview for ~250 ms as initial heuristic; reject stale/invalid results. Slightly offset rendering plane to avoid visual overlap. Never ask user to contact real surfaces with controllers; virtual brush samples near/intersecting the plane. Physical desk alignment may drift; provide immediate reposition and floating alternative. If reference space resets, cancel active drawing/grab, invalidate placement and show reposition option. AR content cannot be assumed safely occluded by furniture.

### 2.2 Interaction ownership and feedback

Ray select via controller trigger or supported hand ray/pinch; near/distance grab via SDK supported grip/pinch behavior, tested on both sides. Use one owner per object; first valid grab wins, no two-hand transfers. Release over valid zone snaps; invalid release returns to previous anchor, no throwing simulation. Pause, tracking/input loss, route exit and session interruption cancel captures and release objects. Highlight hover, clear selected/held state, use short optional haptics and sounds; error feedback uses shape/icon as well as color. Render only currently active props. Diagnostics expose source, hovered target, owner, placement state and frame rate (dev-only).

### 2.3 AR comfort and lifecycle

Seated and standing users; no walking, artificial locomotion or forced head movement. Ray selection alternative for near interactions. Keep passthrough visible, avoid oversized opaque panels and physical obstacles. Offer recenter, resize, height adjustment, cancel and exit at all times. Handle visibility change, session end, input-source change and reference reset; suspend timers/audio, cancel incomplete input and checkpoint. Repeated AR entry/exit must not leak listeners, worlds or audio. SDK/feature behavior is validated on a physical Quest, not just an emulator.

## 3. 2D experience and writing

[Demonstrations](adr/0029-lesson-motion.md) use the shared motion player in both 3D clients. Presentation controls the playback clock independently from activity progress.

Responsive Vue application using DOM buttons, Canvas/SVG writing and illustrated vocabulary. Do not render the AR workstation as the mobile UI. Use the same core question IDs and rules; 2D presents grids, pictures, animations and drag-and-drop. Vocabulary objects with a model can be turned in place ([ADR 0021](adr/0021-2d-object-viewer.md)). Activity text decodes into place ([ADR 0026](adr/0026-activity-text-spawn.md)). Touch selection and keyboard activation work without dragging; offer tap-select then tap-destination alternatives. Tablet handwriting is a first-class feature. Canvas must account for device pixel ratio and resize/orientation, maintain normalized strokes, and avoid accidental page scroll inside drawing surface only.

### 3.1 Writing input contract

```ts
interface StrokePoint { x: number; y: number; tMs: number; pressure?: number }
interface Stroke { points: StrokePoint[] }
interface WritingAttempt {
  characterId: string; strokes: Stroke[]; mode: Mode; input: InputKind;
  surface: 'screen' | 'floating' | 'physical'; assisted: boolean;
}
```

Origin top-left, x/y in [0,1], increasing right/down, monotonic relative time. In 2D derive points from the canvas bounding rectangle; use Pointer Events with pointer capture, handle pointercancel/lostpointercapture, use coalesced samples if available. Pen hover is not ink; one active drawing pointer, prefer pen when active and ignore other contacts; do not promise universal palm rejection. Pressure and tilt are optional visual enhancements, never grading requirements. In AR transform brush-tip/plane intersections into local writing coordinates with the same y orientation; trigger/pinch defines stroke start/end. Cancel incomplete stroke on tracking loss, pause or leaving the canvas, rather than treating it as incorrect. Out-of-bounds strokes are rejected or clipped for rendering, not silently normalized into valid answers. Preserve original samples for the in-memory attempt only.

### 3.2 Writing modes and evaluation

Observe animated strokes → full guided trace → start/end hints → independent writing from known prompt. Show square grid, optional character ghost, stroke order replay, audio, undo, clear and next. Teach stroke forms 横、竖、撇、捺、点、提, then turns/hooks as required by characters. Introduce 一、二、三、十, then 人、大、小、口、山、木、日、月 etc. Use authoritative stroke medians and outlines, not guessed glyph shapes.

Implementation: resample polylines by arc length (e.g. 32 points), compare to the expected median in order, check start/end displacement, direction, path distance and coverage; support short dot strokes separately. Initial tuning values: mean point deviation ≤0.12 screen / 0.18 AR, endpoint deviation ≤0.20 / 0.28, length ratio 0.5–1.8, coverage ≥70%; use mode-specific fixtures and validate with real handwriting. Thresholds are provisional, not claims of linguistic validity. Do not apply independent translation/scale per stroke that would hide incorrect placement. Give stroke-specific corrective visual feedback and allow retry. Complete character requires expected count/order; tolerate reasonable variation after testing. Use reviewed alternatives where valid stroke variants exist. Guided successes are assisted evidence, not independent mastery. Store only result evidence by default, not raw handwriting history. No free-form character OCR or microphone grading.

## 4. Persistence, recovery and offline

### 4.1 Storage

Database `avmt-local`, schema version 3, versioned migrations. `attempts`, `skillProgress`, `sessions` and `packIndex` are planned (M4 and M5); the others exist. Use an IndexedDB repository with in-memory test adapter. Keep settings, content progress and per-mode onboarding separate. Store versioned practice evidence events; use globally unique IDs generated once per commit to support idempotent saves and future cross-device merging. No account, name, room data or raw microphone input required.

| Store | Key | Data |
|---|---|---|
| `profile` | local-player | profile UUID, created/updated time, schema version |
| `settings` | scope | shared audio/accessibility; 2D pen preference; AR height/scale/hand preference |
| `onboarding` | mode | not-started/in-progress/skipped/completed, current step |
| `attempts` | eventId | completed trial evidence, run ID, sequence, timestamp, mode/input, protocol version |
| `skillProgress` | conceptId + skill | materialized mastery and due date |
| `lessonProgress` | lessonId | completed steps, completion, last change, words introduced early ([ADR 0020](adr/0020-open-lesson-order.md)) |
| `sessions` | runId | seed, purpose, content version, checkpoint, status, result, local date |
| `packIndex` | packId + version | downloaded state, manifest/hash, bytes, modes |

Save after meaningful state changes, not browser-close. Commit each completed trial's unique evidence, resulting skill state and session checkpoint in one transaction. Replaying a committed event must be a no-op. Save settings with short debounce and flush on route/session exit. Distinguish active vs completed vs abandoned sessions; reload at completed-question boundary, never duplicate a result. Do not persist transient controller poses, physical desk transforms, raw stroke paths or XR camera images. Handle unavailable DB with explicit temporary-session warning; never imply fallback data is saved. Validate stored fields and ranges; on incompatible schema preserve original data/export where possible instead of destructive reset. Settings resets settings, learning progress, or everything (factory reset: progress, settings, tutorial status and profile), each after a confirmation. The resets are in the 2D Settings screen and also apply to AR.

Backup/import: export validated JSON with schema/content versions, profile, settings, lessons, sessions and attempts. V1 import supports same compatible version; preview counts and confirmation, offer merge by event ID or explicit replacement with backup recommendation. Rebuild skill state from unique ordered evidence; reject invalid references or retain known-version archived results separately; do not overwrite local device-specific preferences during merge unless chosen. This is manual transfer, not automatic sync. Future cloud is out of scope.

The [schema 3 backup](adr/0031-daily-suggestions-and-backups.md) supports explicit replacement of the current profile, preferences, onboarding and lesson checkpoints. Restore accepts backups of the same or an older course and uses a single transaction. Future session and evidence stores will require a backup format update.

### 4.2 PWA/offline behavior

Service worker on HTTPS, versioned app-shell precache and explicit pack downloads; IndexedDB holds metadata, Cache Storage holds assets. Standard cache-first for immutable hashed assets, network-first or update-aware navigation shell with offline fallback [R8]. Keep service worker disabled or isolated during managed development to avoid stale editor code. Cache only owned application resources; never cache credentials. App shell and first approved lesson pack can be downloaded initially with consent/size display. Offer separate shared Foundations assets and optional AR assets; avoid downloading AR chunks on 2D devices by default.

The 3D gallery is not cached. Offline, its addresses get `gallery-offline.html` instead of the app shell, whose relative URLs do not resolve inside `gallery/`.

Pack install is transactional at the manifest level: fetch into temporary version cache, verify expected hash/size/required files, then mark ready in IndexedDB. Interrupted or failed downloads must not appear installed. Check availability on startup; recover after browser eviction and offer re-download. Keep old compatible pack while active session uses it; apply service worker/app update at session boundary with a clear prompt. Cache deletion must not delete progress. Show downloaded size, remove pack and update actions. Offline 2D launch and lesson completion is a V1 gate after an initial successful load/download. Offline AR is best-effort on target browser after explicit XR asset download and must be tested before claiming support. Installation UI varies by browser; use browser-specific manual install help where no programmatic prompt exists. Request persistent storage if supported but never guarantee retention [R9].

## 5. Settings, errors and diagnostics

| Setting | Default | Scope |
|---|---|---|
| Master/effects/voice volume | 0.8 / 0.7 / 1.0 | Shared local profile |
| Pinyin | No setting: hidden in activities, revealed per question by the pinyin hint ([ADR 0007](adr/0007-pinyin-hint.md)) | Shared |
| Animations | On, or off where the device asks for reduced motion; one on/off toggle overrides the device, for every animation in the app | Shared |
| Text scale | 1.0; options 1.25, 1.5 | Shared, verify AR separately |
| Timer pressure | Off for learning; timed practice optional | Shared |
| Pen preference | Auto detect; prefer pen while drawing | 2D |
| Dominant hand | Right; both sides always enabled | AR |
| Haptics | On when supported | AR |
| Workstation height/scale | 0 offset / 1.0 | AR preferences |
| Physical placement | Floating default | AR session only |

Error taxonomy: unsupported capability → fallback, permission denied → explanatory retry, missing content → download/recover or skip with no penalty, storage write failed → visible not-saved status and retry, invalid schema → recover or safe export, renderer initialization failed → 2D, audio unavailable → replay/retry or switch activity. Do not advance mastery due to errors. Accessibility and safety messages may be bilingual. Dev-only diagnostics include app route, mode, active session, frame rate, input owner, placement state, audio state, storage and asset availability, listener/entity counts; no production data upload.

## 6. Technical references

References retained from the previous V1 specification (dated 2026-12-01). Verify the installed SDK version, feature support and licensing before implementation. These links are candidate technical references, not evidence that AVMT has been implemented or tested.

- [R1] IWSDK project setup: https://iwsdk.dev/guides/01-project-setup.html
- [R2] IWSDK project manifest: https://iwsdk.dev/guides/01a-project-manifest.html
- [R3] IWSDK build/deploy: https://iwsdk.dev/guides/08-build-deploy.html
- [R4] IWSDK environment raycast: https://iwsdk.dev/guides/14-environment-raycast.html
- [R5] IWSDK spatial UI: https://iwsdk.dev/guides/10-spatial-ui-uikitml.html and https://iwsdk.dev/concepts/spatial-ui/uikitml.html
- [R6] MDN WebXR session startup/shutdown and activation: https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API/Startup_and_shutdown
- [R7] MDN Pointer Events: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events
- [R8] MDN Service Worker API: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
- [R9] MDN storage quotas and eviction: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
