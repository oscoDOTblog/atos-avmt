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

IWSDK 1.1.0, Vite 7, Vue 3.5. `src/index.ts` = composition root (Vue only);
`src/clients/ar/mount.ts` lazy chunk creates/destroys the World;
`src/app/ar-session.ts` owns the prepare → enter → exit lifecycle;
`ProbeSystem` is the only app system. Pure rules in `src/core/`, browser
adapters (IndexedDB `avmt-local` v1, Web Audio) in `src/shared/`.

## Decisions and constraints

See docs/adr/0001–0003: `xr.offer` is `none` (explicit Enter AR); the world is
destroyed on every AR exit; Chinese text uses the bundled Noto Sans CJK SC
subset (face 2 of the .ttc, never face 0); web and AR clients never import
each other (enforced by tests/unit/boundaries.test.ts).

## Current milestone and status

M0 implemented; gate BLOCKED pending Quest 3 and pen-tablet checks
(docs/test-results/2026-12-01-m0.md).

## Verification

2026-12-01: `npm run check` and `npm run test:e2e` pass; IWER emulator probes
pass. No physical-device testing yet.

## Next actions

1. Run the Quest 3 and tablet checks listed in the M0 test report.
2. Then M1 (pre-generated MSDF atlas, lint/CI, PWA shell).

## Handoff protocol

- Read this file, AGENTS.md, and any feature handoff path supplied by the runner.
- Check `git status`, recent commits and current branch before modifying files.
- When interrupted or out of quota, stop and report; do not erase partial changes.
- Coordinator-generated per-feature checkpoints live in the Git common directory at
  `agent-workflow/batches/<batch>/handoffs/<feature>.md` and are not auto-committed.
- A new backend may continue only after an explicit, reviewed handoff.
