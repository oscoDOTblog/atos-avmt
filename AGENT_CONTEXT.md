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
`WorkstationSystem` (placement, resize, grab ownership) and `PanelSystem`
(navigation/tutorial panel). Pure rules in `src/core/` (activities: seeded
selection generator/reducer, Object Discovery) and `src/app/`; content catalog,
registry and validator in `src/content/` (core contracts only); browser
adapters (IndexedDB `avmt-local` v2, Web Audio) in `src/shared/`, service
worker in `src/pwa/`.

## Decisions and constraints

See docs/adr/0001–0004: `xr.offer` is `none` (explicit Enter AR); the world is
destroyed on every AR exit; Chinese text uses the bundled Noto Sans CJK SC
subset (face 2 of the .ttc, never face 0); web and AR clients never import
each other (lint + tests/unit/boundaries.test.ts); routes assume origin-root
hosting; the service worker precaches only the 2D shell and runs only in
production builds; the 2D default theme is SAO with a Jade preset (ADR 0005,
design skill `sao-ux-web`). M2 content sources (ADR 0006): Amazon Polly audio
generated off-client, Poly Pizza models (CC0/CC-BY, attribution recorded), the
owner reviews language; all content is draft until reviewed.

## Current milestone and status

M0 closed by owner decision (2026-12-02). M1 implemented; gate OPEN pending
Quest, tablet/stylus and phone-offline checks and the first CI run
(docs/test-results/2026-12-02-m1.md); paused by owner decision. M2 active:
contracts, validator, activity engine and draft Days 1–3 catalog done
(docs/test-results/2026-12-02-m2.md). 2D activity screens (Foundations route,
placeholder emoji and browser voice) done 2026-12-03; AR screens next.

## Verification

2026-12-02: `npm run check` (61 unit tests) and `npm run test:e2e` (51 passed,
1 skipped) pass; IWER emulator AR tutorial, menu controls and 5 enter/exit
cycles pass. No physical-device testing in this run. M2 slice: `npm run check`
(98 unit tests, `content:validate` 0 errors) passes. 2026-12-03 2D activities:
`npm run check` (102 unit tests) and `npm run test:e2e` (117 passed, 1 skipped)
pass; no physical-device testing.

## Next actions

1. The four activities in the AR client (same core reducers and seeds).
2. Owner review of the Days 1–3 catalog; Polly generation script; Poly Pizza models.
3. Later: M1 hardware checks and first CI run (push needs approval).

## Handoff protocol

- Read this file, AGENTS.md, and any feature handoff path supplied by the runner.
- Check `git status`, recent commits and current branch before modifying files.
- When interrupted or out of quota, stop and report; do not erase partial changes.
- Coordinator-generated per-feature checkpoints live in the Git common directory at
  `agent-workflow/batches/<batch>/handoffs/<feature>.md` and are not auto-committed.
- A new backend may continue only after an explicit, reviewed handoff.
