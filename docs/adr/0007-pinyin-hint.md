# ADR 0007 — Pinyin as an on-demand hint

- **Status:** Accepted (owner decision 2026-12-03); implemented 2026-12-03 in 2D and AR (AR in the IWER emulator only)
- **Milestone:** M2 (applies to every later activity)

## Context

Until now pinyin was an optional assistance setting: "显示拼音 / Show pinyin" in Welcome and Settings, on by default. When it was on, pinyin appeared with Hanzi from the start (discovery cards, feedback). The owner wants learners to meet the Mandarin sound, the written form and the referent first, and to reach for pinyin only when they need it.

## Decision

1. **Pinyin is hidden by default in learning activities.** Prompts, options, discovery cards and feedback show no pinyin until the learner asks for it.
2. **A pinyin hint reveals it.** Each activity offers a 拼音 hint control: a button in 2D, a panel icon in AR. The control is the same in both clients, and its accessible name is bilingual, like the other activity controls. It reveals pinyin for the current question or item only. The next question starts hidden again.
3. **A scored answer after the pinyin hint is assisted.** It is evidence, but never an independent first attempt and never counts towards mastery. The rule is the same as for the visual hint (hiding wrong options) and for answers after a correction. The two hints are independent controls with no fixed order, and using either marks the answer assisted.
4. **Hint kinds are recorded.** The `hint` action carries a kind (`pinyin` or `visual`), and evidence records which kinds were used before the answer. The activity version increments when this ships, so older and newer evidence are not mixed.
5. **Free where nothing is scored.** In Object Discovery, in demonstrations and after a question is resolved (feedback or correction), revealing pinyin is free. It has no evidence effect, because nothing independent is being measured.
6. **Missing audio keeps its fallback.** When a sound prompt cannot be played (no clip and no voice), its pinyin is shown in its place, and the answer is already assisted (ADR 0006).
7. **The "Show pinyin" setting is retired.** It is removed from Welcome and Settings. A stored `pinyin` value is ignored by a settings migration rather than rejected. No always-on option remains. Revisit this if accessibility review shows a need, and record that as a new decision.
8. **No English translation hint.** English stays out of learning activities (V1_IMPLEMENTATION §1, §2.2). The owner considered and rejected an English hint on 2026-12-03.

## Implementation (2026-12-03)

- **Core.** `hint` takes a `kind` (`HintKind` in `src/core/activities/contract.ts`). Selection state holds `hints` (kinds used while the question was unanswered) and `pinyinShown`. Both reset on the next question, and `pinyinShown` resets when the demo ends. Evidence carries `hints`. Sound Hunt, Character Smash and Number Rush move to version 2. Object Discovery keeps its pinyin reveal in the client, since it produces no answer evidence.
- **What pinyin covers.** The pinyin hint reveals every Mandarin word on screen for the current question:
  - under an audio prompt, the spoken word;
  - under Hanzi options, each option;
  - on the feedback card, the answer;
  - in Object Discovery, the item.
  Picture prompts and picture options have no text, so there is nothing to reveal on them.
- **2D.** A 拼 button sits in the activity toolbar, with the bilingual name "拼音提示 / Pinyin hint". It disappears once used.
- **AR.** A 拼 button sits on the panel's activity row, and pinyin is drawn on the cards.
- **Settings.** `shared.pinyin` is removed from the schema. Stored records drop it on load, because unknown fields are discarded, so no database migration is needed. Welcome and Settings now show a short note explaining the 拼 button instead of the toggle.
- **Tests.**
  - Unit tests cover the reducer and settings.
  - E2E tests stub a Mandarin voice and check that pinyin stays hidden until the hint, and that a hinted answer is excluded from the independent score.
  - The contrast test includes revealed option pinyin.
  - In IWER, the AR 拼 button hides after use and the Hanzi cards then show pinyin.

## Update 2026-12-04: Stroke Master

At the owner's request, Stroke Master gets the same 拼 hint in 2D and AR.

- **What it reveals.** The pinyin of the character's word, under the prompt picture. In AR it is a caption band on the prompt card.
- **Per stage.** It shows for the current character's stage only. Tracing and writing from memory are separate questions, so recall starts hidden again.
- **Evidence.**
  - While observing or tracing, and once a character is done, it is free (decision 5). Tracing is already assisted.
  - In recall it is recorded as a `pinyin` hint and the character is assisted.
  - The stroke and outline hints stay available after it.
- **Version.** Stroke Master moves to version 2 (decision 4).
