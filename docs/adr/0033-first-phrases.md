# ADR 0033 — The first phrases, 我是…。 and 你是…吗？

Proposed 2026-12-26. Builds the first of the 20 patterns in [CONTENT_GUIDE §1.4](../CONTENT_GUIDE.md#14-phrase-patterns), as [ADR 0019](0019-textbook-alignment.md) asks: one pair as wordless scenes, tried with a beginner before the other patterns are made.

## Phrases are their own kind of content

A phrase is not a vocabulary item. It has its own ID (`phrase.…`), its words (`wordIds`), a scene, a clip and two authored lines for small cards. The six here are 我是学生。, 我是老师。, 你是学生吗？, 你是老师吗？, 是。 and 不是。. They do not count as words, and the games of other lessons never pick them.

A phrase comes after its words. The validator checks this in the course order. A learner who opens the pack first meets the missing words at the start of the introduction ([ADR 0020](0020-open-lesson-order.md)). 是, 吗 and 不 are not introduced as words; the contrast between scenes introduces them.

## The scenes

Two things change between the four scenes: who is meant (student or teacher) and whether it is a statement about oneself or a question to someone else. The speaker is the one with the speech bubble. A hand on the chest means 我, an open hand towards the other person means 你.

**The question mark in the bubble is the one written mark allowed in a scene.** 我是…。 has dots in its place. Without it, a question looked the same as pointing at someone. It is the same mark in Chinese.

## Quick Reply (一问一答)

A new activity, the thirteenth, because no existing one asks for an answer to a question. It uses the shared choice rules. The learner sees a person and hears 你是学生吗？ or 你是老师吗？, then chooses that person saying 是。 or 不是。 Each question and each person gets both answers equally often, so neither gives the answer away. The answer counts as listening evidence for the question, not for 是 or 不是. Once answered, the reply is spoken.

不是 is written bú shì, the spoken tone (CONTENT_GUIDE §1.4).

## The pack

`lesson.phrases-1` sorts after the Family pack in slot 16: two introductions, Sound Hunt on the four scenes, Quick Reply, then reading in Character Smash.

## Pass or fail

1. With the words hidden, one can tell who speaks and who is meant.
2. The four scenes differ at button size, even in grey.
3. No phrase comes before its words.
4. No English in the activities.
5. The picture alone never gives the answer away.
6. A wrong answer shows the right one, then one Next goes on.
7. A new learner can open the pack first.
8. A beginner answers at least 80% correctly without help ([trial sheet](../PHRASE_TRIAL.md)).

The other patterns wait for check 8. If it fails, change the scenes, not the number of explanations.
