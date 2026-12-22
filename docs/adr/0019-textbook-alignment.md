# ADR 0019 — Textbook alignment: Integrated Chinese as the outline after Week 1

- **Status:** Proposed, 2026-12-22. Merging the pull request accepts it.
- **Milestones:** M5 (Days 9–14, activities), then releases after V1. M4 does not change.

## Context

The owner has studied with *Integrated Chinese* (Cheng & Tsui) and wants the AVMT roadmap to follow it. Two files were compared with the catalog and the plan:

- Level 1 Part 1, 3rd edition, simplified: the whole book.
- Volume 1, 4th edition, simplified: a 90-page sample with the ten-lesson outline, the Basics chapter and Lessons 1–2.

Both editions have the same ten lesson themes in the same order. Where they differ, AVMT follows the 4th edition.

**What the comparison found**

| Area | Finding |
|---|---|
| Radicals | The book asks beginners to learn 40 radicals. AVMT teaches exactly these 40 by Day 7, two of them in their side forms (钅 and 饣). |
| Numbers | 0–10 come before Lesson 1 in the book. AVMT teaches 1–10 by Day 3. |
| Core words | The book teaches about 360 core words, names excluded. Week 1 has 10 of them. The current plan reaches 27 by Day 14. |
| Lessons 1–2 | People, names, family and jobs. The current plan has 我 and 你 but no names, jobs or family words. |
| Phrase patterns | The ten examples in CONTENT_GUIDE §1.1 were not tied to a sequence. |
| Tones | The book starts with the four tones, the neutral tone and third-tone sandhi, and drills pairs of similar sounds. Tone Master has no order yet. |

## Decisions

1. **The book gives the order, not the content.** AVMT follows its lesson themes and the order in which it introduces words and grammar. AVMT does not copy its dialogues, example sentences, exercises, notes, pictures or recordings. The PDFs stay out of the repository. AVMT writes its own phrases and scenes, and claims no link to the publisher.
2. **Week 1 stands.** It matches the book's preparatory chapter. Nothing already built changes.
3. **Two unwritten days change.**
   - Day 10 teaches 吃、喝、看、听. It drops 拿、放、开、关, which the book does not teach as separate words in these ten lessons.
   - Day 13 adds 老师 and 学生 to 我、你、要、喜欢、谢谢、再见, in two chunks of four.
4. **A family pack completes the 100 words:** 家、爸爸、妈妈、哥哥、姐姐、弟弟、妹妹. Foundations teach 93 words and this guided pack the other seven. The V1 plan then holds 38 of the book's core words. Other guided packs move after V1.
5. **Twenty phrase patterns follow Lessons 1–5** (CONTENT_GUIDE §1.4). Small words such as 是、不、吗、这、有 and 在 are taught inside a pattern by contrasting scenes. They do not count toward the 100 words.
6. **The 50 writing characters are named** (CONTENT_GUIDE §1.5). All appear in AVMT's own words or patterns, have 1–10 strokes, and together use all 11 basic strokes in the book's chart.
7. **Tone Master gets an order** (CONTENT_GUIDE §2.2).
8. **After V1, one release per textbook theme** (V1_IMPLEMENTATION §1.3). Lessons 6–8 come last because much of their vocabulary is abstract and hard to show without English.

## Consequences

- M4 stays next.
- The book's 言 and 足 have side forms (讠 and ⻊) that the catalog does not list as variants. Radical Finder needs them.
- The book gives 糸 as mì and 囗 as wéi, the same as the catalog. This supports those two readings in the open M2 review. The recorded clips still need a listen.
- Of the 30 studies in `art/vocabulary/`, seven match Days 9 and 12: 山、桌子、米饭、面包、牛奶、鸡蛋、橙子. The people and family words need pictures that do not exist yet.
- **Risk:** patterns such as 我叫… or 你是…吗？ may not be clear without English. Try one with a beginner before writing all 20.

## Questions for the owner

1. Is 100 words still the right limit for V1, now that no other guided pack fits?
2. Should Lessons 6–8 come last, or stay in book order?
3. Should a learner who already knows a lesson be able to start at a later one? V1_IMPLEMENTATION §2.1 allows choosing known content for review, but no screen for it is planned.
4. The book teaches both 哪儿 (Lesson 5) and 哪里 (Lesson 7). Patterns use 哪儿 for now.
