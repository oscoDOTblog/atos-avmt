# People, sketches and phrase scenes

## Sketches only

Use this when the request is for character sheets, word sketches or concept images. Stop after this section, and leave the word list and published art alone.

1. Compare the request with the current lesson plan. Note which words already have a picture, a model or a demonstration.
2. Keep the cast the same as in `docs/art/character-sets/`, and props in line with `docs/art/vocabulary-concepts/`.
3. Draw one clear gesture per panel, with no writing. For a contrast, keep the people and framing fixed and change only the cue being taught.
4. Look at each panel at card size. Check who is who, what the hands touch, who is older, how many there are and which way things point. Flag anything that needs sound or movement to make sense.
5. Put numbered sheets and a reading key in `docs/art/`, with the proposed word, the open questions and where each picture came from.

## Scenes that stand for a phrase

These rules come from the first pair, 我是…。 and 你是…吗？ (AVMT ADR 0033). Check whether its beginner trial, `docs/PHRASE_TRIAL.md` in AVMT, has been done. Until it has, treat them as what worked for the maker, and don't build a large batch on them.

**Plan the set before building**

- Pick two patterns that differ in meaning, and make a small grid. The first set crossed "about me" or "asking you" with "student" or "teacher", which gives four scenes.
- Change only what the phrase changes. Keep the people, places and props the same in all of them.
- List every word in the phrase. Each needs to be taught before it, apart from the one the contrast teaches.

**Show who is speaking, and about whom**

| Cue | Meaning |
| --- | --- |
| Speech bubble beside one head, tail pointing at it | This person is speaking |
| Hand on the speaker's own chest | 我, me |
| Open arm towards the other person | 你, you |
| Three dots in the bubble | Telling |
| A question mark in the bubble | Asking. It's the only written mark allowed, because without it a question looked just like pointing |

Make gestures bigger and the framing tighter than looks natural. The first version read well large and failed at button size.

**Pass or fail, before exporting the set**

1. Cover the words. Someone else can say who is speaking and who they mean.
2. Put every scene side by side at the size of an answer button, then again in gray. No two look alike.
3. The picture never gives the answer away. When a question has a yes and a no, both come up equally often for each person.
4. Each scene is within the `scene` limit in [project.json](project.json), with its colors merged into one draw call.

You made the scenes, so you already know the answers. Have a fresh agent or a person do checks 1 and 2 when you can, and say who did them.
