# Mandarin Market verification, 2026-12-24

[ADR 0027](../adr/0027-mandarin-market.md).

- Device / OS / browser / input: none physical. Chromium with software WebGL and simulated input; IWER emulator (Quest 3 profile, right controller).
- `npm run check` and the browser suite: see the checks on the pull request.
- 2D, looked at on tablet and phone sizes: plain, one-amount and two-amount orders, a wrong basket, a right one, a full basket.
- IWER, Day 12: filled the basket, took one thing out, handed over a wrong basket, saw the right one, went on to the next order.
- Found and fixed: on a phone the basket wrapped too soon and the stall moved when the Hanzi appeared; in AR things spilled over the drawn basket.

## NOT RUN

- A right basket, two-amount orders and the Day 14 step in AR; the left controller and hands.
- Phone, tablet and Quest.
- The orders as spoken clips: none exist yet.
- Language review, and a beginner trial.
