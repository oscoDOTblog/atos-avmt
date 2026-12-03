# ADR 0010 — Brain-training activities: three V1 additions and a V2 list

- **Status:** Accepted (owner decision 2026-12-03); nothing implemented yet
- **Milestones:** M3, M4, M5; later items are after V1

## Context

AVMT is "inspired by Brain Age's short repeatable challenges" (V1_IMPLEMENTATION §1). The owner compared the 29 core exercises of Brain Age 1 and 2 with AVMT and proposed 12 starting activities built on a few shared engines. Most already exist in the V1 plan under other names:

| Proposed | Planned V1 activity |
|---|---|
| Listening Challenge | Sound Hunt |
| Number Sprint | Number Rush |
| Character Writing | Stroke Master |
| Character Memory | Memory Chamber |
| Color Challenge (Stroop) | Color Conflict |
| Marketplace | Mandarin Market |
| Tone Match (identify) | Tone Master |
| Word Memory / Symbol Match | What's Missing / Character Smash |

The lesson AVMT takes from Brain Age is the routine, more than any single game: short daily sessions, variety, unlocks and visible improvement.

## Decisions

1. **Three V1 additions** (owner decision). V1 grows from ten to twelve activity types, plus one Number Rush mode:

   | Activity | ID | Mechanic | Engine | Milestone |
   |---|---|---|---|---|
   | Number Order (数字排序) | `number-order` | Numerals flash in a grid, then hide; tap their places from smallest to largest | Memory Chamber grid | M3 |
   | Radical Finder (找部首) | `radical-finder` | "Which of these contains 亻?": choose the characters that contain an introduced radical | Shared choice generator | M5 |
   | Head Count (数一数) | `number-rush` mode | People or things go in and out of a house; choose how many are inside, later with measure words (三个人) | Number Rush, new prompt kind | M5 |

   - **Engine reuse.** M3 builds Memory Chamber as a reusable memory-grid engine, so Number Order and later grid variants share it.
   - **Registry.** Each activity is added to `ACTIVITY_DEFINITIONS` and given bilingual labels in the milestone that builds it, not before.

2. **Radical Finder may show unintroduced characters** (owner decision). This is a deliberate exception to "never use unknown distractors" (CONTENT_GUIDE §2.1); AVMT is built around the radicals.
   - **Shapes only.** The characters that carry the radical are shown as shapes. They are never asked for their meaning or sound, and they receive no evidence.
   - **Evidence.** Evidence goes only to the radical: recognizing it inside other characters, including variant forms (亻 for 人) seen in discovery.
   - **What may appear.** The radical must have been introduced. Carrier characters come from a reviewed list of common simplified characters.
   - **Look-alikes.** Look-alike components (亻/彳, 氵/冫) are distractors only at a higher difficulty level.

3. **The daily routine joins M4.** M4 adds:
   - a daily completion stamp on a calendar (consistency, no penalty for missed days);
   - activities that unlock when their content becomes eligible, each with a demo the first time;
   - a per-activity record history with personal bests, separated by mode and input;
   - a suggested set of "today's" activities.

   Existing rules still apply. A timed variant never unlocks just because a lesson was completed, and there is no single cognitive score or "brain age".

4. **Speech stays out of V1** (owner decision). V1's non-goals already exclude speech recognition and grading. Browser speech recognition generally sends audio to a cloud service and is unverified on Quest. Reading Aloud, counting aloud, spoken answers, voice Rock-Paper-Scissors and tone reproduction go to the after-V1 list.

5. **After V1.** These candidates need a scope decision or content first:
   - **Speaking games.** Reading Aloud, counting aloud, Voice Calculation, voice Rock-Paper-Scissors, tone reproduction. They need an on-device or privacy-reviewed speech recognizer.
   - **Grammar games.** Sentence Scramble and particle finding (from Sign Finder). They wait for the reviewed phrase patterns.
   - **Time and Calendar challenges.** They need a word pack first: numbers 11–60, 点/分, 月/日, 星期.
   - **Marketplace with money and change.** A later Mandarin Market difficulty level, after prices are taught.
   - **Not planned.** Multiplayer (a V1 non-goal), Sudoku and relaxation games: they teach no Mandarin.

6. **Originality.** These are adaptations of mechanics common to the genre. AVMT uses its own names, art and look, no Brain Age branding, and makes no claim that it measures brain age or intelligence.

7. **Weekly skill check** (owner decision): the M6 weekly assessment, run as a fixed protocol.
   - **Same set every week.** Three activities with the same rules, timing and difficulty each week, for example timed Number Rush, Color Conflict and Memory Chamber. The final set is chosen in M6.
   - **Separate results.** Each activity shows its own result and dated history, such as accuracy and median correct response time against last week. There is no combined score and no "brain age".
   - **Like with like.** Results are kept separate by mode (2D, AR) and input (touch, pen, controller), as CONTENT_GUIDE §3.3 requires.

## Consequences

- TESTING A04 and the M5 gate now count twelve activity types.
- **Radical Finder content.** It needs a reviewed list of carrier characters per radical (M5 content work).
- **Head Count content.** Its measure-word answers depend on the Day 12 content.
