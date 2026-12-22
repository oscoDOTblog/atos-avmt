# ADR 0019 — Textbook alignment: Integrated Chinese as the outline after Week 1

- **Status:** Proposed, 2026-12-22, with the owner's answers of the same day. Merging the pull request accepts it.
- **Milestones:** M4 (open lesson order), M5 (Days 9–14, activities, first textbook packs), then later packs.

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
   - Day 10 adds 看 and 听 to 吃、喝、拿、放、开、关, in two chunks of four.
   - Day 13 adds 老师 and 学生 to 我、你、要、喜欢、谢谢、再见, in two chunks of four.
4. **V1 adds a family pack:** 家、爸爸、妈妈、哥哥、姐姐、弟弟、妹妹. With the 97 words in Foundations, V1 has 104 (98 and 105 since 零 joined Day 3 on 2026-12-22, owner request). They include 38 of the book's core words. There is no upper limit on words.
5. **Twenty phrase patterns follow Lessons 1–5** (CONTENT_GUIDE §1.4). Small words such as 是、不、吗、这、有 and 在 are taught inside a pattern by contrasting scenes. The word counts here leave them out. Patterns use 哪儿, not 哪里.
6. **The 50 writing characters are named** (CONTENT_GUIDE §1.5). All appear in AVMT's own words or patterns, have 1–10 strokes, and together use all 11 basic strokes in the book's chart.
7. **Tone Master gets an order** (CONTENT_GUIDE §2.2).
8. **Textbook packs follow in book order**, Lesson 1 to Lesson 10 (V1_IMPLEMENTATION §1.3). A pack ships when it is built and reviewed. The V1 gate does not wait for them.
9. **Every lesson is open.** The order is a recommendation, never a lock. Each lesson keeps its own saved progress on the device, and skipping ahead does not mark anything as learned.

## Consequences

- M4 stays next, with one addition. Lessons are already open and completed steps are already saved, but two things still assume book order: Home offers the earliest unfinished lesson, and activities treat every word from earlier days as known. M4 changes both.
- `prerequisiteLessonIds` stays in the content data. It gives the recommended order and tells offline packs what they need. It must not lock a lesson.
- Much of the vocabulary in Lessons 6–8 is abstract. Those packs need more wordless scenes than the others.
- The book's 言 and 足 have side forms (讠 and ⻊) that the catalog does not list as variants. Radical Finder needs them.
- The book gives 糸 as mì and 囗 as wéi, the same as the catalog. This supports those two readings in the open M2 review. The recorded clips still need a listen.
- Of the 30 studies in `art/vocabulary/`, seven match Days 9 and 12: 山、桌子、米饭、面包、牛奶、鸡蛋、橙子. The people and family words need pictures that do not exist yet.
- **Risk:** patterns such as 我叫… or 你是…吗？ may not be clear without English. Try one with a beginner before writing all 20.

## Owner decisions, 2026-12-22

The first draft of this ADR asked four questions. The owner's answers are now part of the decisions above:

1. **Word limit:** none. 100 is a minimum for V1, not a cap (decisions 3, 4 and 8).
2. **Order:** the textbook's (decision 8). The draft had put Lessons 6–8 last.
3. **Starting later:** never hide lessons. Learners go where they like and their progress is kept on the device (decision 9).
4. **哪儿 or 哪里:** 哪儿 (decision 5).
