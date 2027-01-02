---
name: run-playtest-round
description: "Turn notes from playing an XR or web game into one small round of changes: sort every note, let the user pick up to five, prove each change, run health checks for tests, build, size and frame rate, and end with a short headset checklist. Use when the user shares playtest or headset feedback, wants to keep improving a game that already works, or asks what to fix next. Not for building a first version or a store submission."
---

# Run a Playtest Round

Notes go in, a few proven changes come out, and the player gets a short list to check. Then it starts again. This works for any game, because the round is the same size whatever the game is. What counts as good stays with the user.

- [rounds.mjs](scripts/rounds.mjs) keeps track of notes, choices, proof and answers, and says what comes next
- [settings.json](assets/settings.json) holds what differs per game: how many changes, which checks, which frame rate on which headset

Needs Node 20+ and git. Set `SKILL` to this directory and work from the game's root. Start with `node "$SKILL/scripts/rounds.mjs" next`, also after every break.

**First time:** run `init`, then adjust `playtest/settings.json`. `health` should have the game's own typecheck, tests, production build and download size. `smoke:*` runs every `scripts/smoke-*.mjs`. `fps.headset` is the slowest headset the game is for, Quest 2 unless the user decides otherwise.

## 1. Close the last round

Ask for the answers to the previous checklist before reading new notes, and record each with `answer <id> yes|no "<their words>"`. A change nobody has confirmed isn't done. The script won't start a round on top of a large pile of them.

After two misses on the same item, stop tuning it. Offer a different approach, or going back to how it was.

## 2. Sort every note

Save the notes word for word in a file and run `start <file> "<who>"`. Then write one item per wish in `playtest/items.json`:

```json
{ "id": "grab-after-menu", "round": 1, "kind": "bug",
  "quote": "cant grab anything if i pause and get back into menu",
  "do": "Both hands can grab after Pause, Main Menu, Continue",
  "ask": "Pause, go to the main menu and continue. Can you grab with both hands?" }
```

| `kind` | When |
| --- | --- |
| `bug` | It doesn't do what it should |
| `feel` | It works, but it's too slow, too big, awkward or unclear |
| `idea` | Something new |
| `rework` | Replace something that works |
| `keep` | The player liked it. It comes back in every checklist, so a later change doesn't break it |
| `skip` | Nothing to do with the game |

- **Look for the cause.** Two notes can be one bug. One note can hold three wishes.
- **Seen it before?** Compare with the older items and set `"same": "<older id>"` instead of describing it again. Something that keeps coming back then needs an answer from the user: now, later or no.
- **`ask` has to work inside a headset.** One action, one question, yes or no.
- Don't know what a note means? Ask once, with your best guess.

`check` names every line that isn't sorted yet.

## 3. Let the user pick

Show the list from `check`, with your suggestion first and the reason in a line. They choose up to five, with at most one rework.

Suggest in this order: what stops people from playing, a frame rate below target, what confuses newcomers, what came up more than once, then ideas. Say what a large item costs and which smaller version would answer the same wish.

Record it with `pick "<who>" <id>...`, and `later` or `no` with a reason for the rest they decided on. Never pick for them.

## 4. Change and prove

One item at a time, each in its own commit.

| Kind | Proof |
| --- | --- |
| `bug` | `red <id> <smoke>` has to fail first, then `prove <id>` passes. The smoke plays the game with real controller input |
| `idea`, `rework` | The same where a smoke can show it, otherwise a picture from the running game |
| `feel` | A picture, and the old and new number in the commit: speed, distance, size, seconds. Only a headset can say whether it feels right |

- **Keep a rework easy to undo.** The old version goes only after the user confirmed the new one.
- **Art came up?** Use make-xr-objects.
- New wishes you notice yourself go to the user as suggestions. They aren't part of the round.

## 5. Health

`health` runs every check on the committed version. It is part of each round, because a slow frame rate or a broken build is cheap to fix the week it appears. Emulator tests can take ten minutes, so start the server first and give the command enough time.

- **A failing smoke means one of two things.** The game broke, or it changed on purpose and the smoke is out of date. Find out which, and fix that one in this round.
- **Don't pause the smokes.** If they take too long, run the important ones on every change and all of them here. The script names any check that has disappeared.
- **Watch the weight.** One smoke plays to the busiest moment and calls `weight()` from build-xr-mvp's `xr.mjs`, which fails above Quest 2's limits. `health` compares it with the last round. Explain a jump, even below the limit.
- **The emulator's frame rate says nothing.** Read it on the slowest headset the game is for, at the busiest moment, for instance with Meta's OVR Metrics Tool, or the iwsdk-perf skill if the project has it. Record it with `fps <number> "<where>"`. A reading from a faster headset is kept, but the question stays open. If nobody can measure, say so. Never estimate.
- Below the target? Suggest that as the next round, with web-3d-perf-budget.

## 6. Hand over

`finish` writes `playtest/round-<n>.md`. Put the same version where the user can play it, such as the test site from build-xr-mvp, and check that it is that version. Then give them the address and the checklist, in the chat. Ten minutes should be enough.

If the user hasn't played the last version, don't start another round. More changes on top make it harder to tell what helped.

**Every few rounds,** ask whether the game still does what its plan promised, and whether to go on, change direction or stop.

## Limits

- The script was tried for two rounds on real Gate Boss notes in an empty test project. `health` also ran on Stock Boss with its six emulator tests, in eight minutes without a graphics card. Nobody has run a whole round on a real game yet.
- One or two players show problems. They don't show whether others will like the game.
- The script keeps an agent honest, but an agent that edits `playtest/log.json` can get around it.
