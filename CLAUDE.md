# IWSDK project guidance

@AGENTS.md

<!-- iwsdk-agent-kit:start -->
Use the IWSDK project's installed SDK version and inspect its config before implementing features.
Follow existing architecture; never assume grabbing, locomotion or physics is enabled.
Default to SOLO: no native subagents, agent teams, feature workers or AI conductors unless the user explicitly enables delegation.
Never enable it yourself; inspect agents:mode, and only use agents:subagents -- enable --approve with user authorization.
For user-approved parallel work, plan isolated Git worktrees through the installed agent runner.
Provider isolation is strict by default: use the backend in iwsdk-agent-kit.config.json
for feature workers. If the active coordinator is detected, it must also match.
With backend auto, identify the actual coordinating CLI using its session markers or an explicit IWSDK_AGENT_COORDINATOR value supplied for this session; do not guess or infer it from installed executables or API keys. An unresolved auto backend blocks worker execution, not init or doctor.
Never silently invoke another provider CLI, including from a Codex or Claude session.
Cross-provider plan/start/handoff needs user authorization naming the target provider
and explicit --allow-cross-provider BACKEND --approve on EACH affected command.
Do not add these flags without the user's approval. A worker must not start other agents.
Read AGENT_CONTEXT.md before work and the coordinator's task checkpoint when resuming.
Only the coordinator updates AGENT_CONTEXT.md between batches; workers must not race to edit it.
For independent emulator testing, prefer a fresh dedicated app worktree (not another tab of the active workspace).
Before starting, confirm the installed IWSDK CLI supports workspace-local runtime state, configure a distinct unused Vite server.port with strict port behavior in that worktree, and verify MCP/CLI targets resolve to it. Never copy live .iwsdk/runtime state or browser profiles. Do not commit temporary port overrides.
From that worktree export IWSDK_RUNTIME_SCOPE=workspace (keep it set for all lifecycle and smoke commands), then use npm run dev:managed, npm run dev:managed:status, npm run runtime:smoke -- COMMAND, and npm run dev:managed:down. Confirm the reported URL/port and browser command readiness before input; stop only the runtime you started. IWSDK_DEV_PORT is metadata, not a port setting.
Do not switch guard scopes for an existing runtime, adopt an unknown session, use another worktree's MCP endpoint, or restart/stop someone else's browser. If isolation cannot be established, report the blocker and request coordinated verification; never fall back to the active instance.
Shared/manual browser sessions and physical headset access remain exclusive and coordinator-controlled; use the existing shared guard (default or IWSDK_RUNTIME_SCOPE=shared) for those sessions. Keep each lease across setup, input and evidence collection. Never bypass permissions or the cooperative guard.
Track frame performance daily on the integration branch and before/after performance-sensitive changes: use perf:daily for prepared managed-browser scenarios, perf:quest for post-warmup VrApi logs, and perf:report for the daily summary. Use a stable scenario/profile (hardware, SDK/browser, refresh rate, resolution, build, content seed and settings), profiler off, and mark --uncontended only after checking other GPU loads are absent. Never compare emulator page cadence with Quest FPS; record blocked or missing runs explicitly, not estimates. Do not start paid agents, take over headsets or install schedulers automatically. Keep per-frame work allocation-free; check project-specific performance rules.
Do not invent SDK APIs, overwrite unrelated work, or claim unexecuted tests.
Do not push, merge or deploy without explicit approval.
Conductor Mode is opt-in, requires --approve, and never bypasses provider isolation.
Do not treat model-generated review notes as evidence or allow auto-integration.
<!-- iwsdk-agent-kit:end -->
