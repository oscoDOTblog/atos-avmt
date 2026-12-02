# AVMT — Engineering Instructions

You are working on A Very Mandarin Time (AVMT), a beginner Mandarin learning and cognitive-training application. Prefer clear, reliable, maintainable solutions; reuse the installed SDK and existing project conventions before building custom systems.

## Read before changing code

- [docs/V1_IMPLEMENTATION.md](docs/V1_IMPLEMENTATION.md): product scope, active milestone and gates. Start here.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): project layout, runtime and interface boundaries.
- [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md): learning behavior and data authoring (required for learning/content work).
- [docs/TESTING.md](docs/TESTING.md): verification requirements, acceptance IDs and evidence.

These are the canonical V1 documents. Ignore superseded LIAN, VR-academy and standalone phase plans. Do not duplicate specifications. When requirements conflict, flag the conflict and consult the topic owner identified in V1_IMPLEMENTATION.md. Record material decisions in `docs/adr/` and update the owning document. Do not silently change scope.

## Engineering principles

- Inspect the repository and installed versions before choosing SDK APIs or paths. Preserve generated IWSDK manifests, asset catalogs, editor support and managed runtime/dev scripts. Keep working starter behavior intact.
- Use strict TypeScript. Build only the current milestone; prefer the smallest complete solution, avoid empty abstractions and unnecessary dependencies.
- One application with 2D and AR presentation clients. Core learning logic remains framework/browser independent. Clients render and translate input, not duplicate scoring or curriculum rules. No direct imports between clients.
- Default to 2D; lazy-load AR. Use supported session-entry mechanisms and capability checks. No immersive VR, artificial locomotion, room scanning, physics, persistent spatial anchors or camera access in V1. Floating AR must not depend on physical surface detection.
- Support both controllers; treat hand tracking, haptics, hit testing, pressure and tilt as capability-dependent. Cancel incomplete interactions safely on interruption. Never manipulate the tracked camera to reposition content.
- Mandarin first, English second in navigation/settings; no English translations within learning activities. Use visual demonstrations, reviewed Mandarin content and skill-specific introduction before testing. Never confuse guided practice with independent mastery.
- Use versioned, validated persistence and idempotent evidence. Local storage is not automatic cross-device sync. No backend, runtime AI, secrets in the client or unapproved asset redistribution.
- Keep browser/dev tooling isolated from pure learning rules; inject clocks and random sources for reproducible tests. Dispose listeners, worlds, timers and audio on exit.

## Workflow and verification

1. Read the active milestone, relevant owning docs and existing repository. Identify what is already implemented and verified.
2. Implement the smallest coherent set of requirements. Add regression tests and document significant deviations or blockers.
3. Run available checks specified in TESTING.md (typecheck, lint, tests, build and applicable content validation). Preserve existing package scripts. Do not silently skip failing checks.
4. Update milestone checkboxes only for completed, evidenced work. Record physical-device test evidence separately; simulated tests do not establish real headset or pen support.
5. Report files changed, commands/results, known limitations, assumptions, and manual tests still required. Stop at the requested milestone gate.

Do not claim completion, hardware validation, content approval or release readiness without evidence. Do not implement future milestones or expand features unless explicitly requested.
