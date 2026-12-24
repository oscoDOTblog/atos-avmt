# ADR 0028 — Color Conflict

- **Status:** Proposed, 2026-12-24 (owner request to build Color Conflict). Merging the pull request accepts it.
- **Milestone:** M5

## Decisions

1. **Two rules, both needing Mandarin.** Under 字 the learner reads a colour word and picks its paint. Under the paint drop they look at the paint and pick its word. If the paint were answered with paint, that half could be played without reading anything.
2. **The other rule's answer is always offered.** In a conflict the word and the paint disagree, and both are among the options, also after the hint that removes options.
3. **The course replaces a demonstration.** The content guide asked for a demonstrated rule, but activities have none (ADR 0023). Four questions show each rule alone (a word without a colour, paint without a word), four bring a conflict to each rule, and four switch between them. The sign above the question always shows which rule applies.
4. **Short forms.** The plain word shows 红 with a pale 色 beside it; in a conflict 红 stands alone, so the paint covers one large character. The answers keep the whole word.
5. **Following the other rule is a slip, not a wrong word.** It counts against the score, but gives no evidence about either word. Any other wrong answer is `reading` evidence, as elsewhere. The run counts slips; they are not shown separately yet.
6. **Fixed greys.** The question stands on the same grey sheet in every theme and on both clients. The plain word is dark grey, because black and white are answers. The word options skip the text animation (ADR 0026), which has a colour of its own.
7. **Where it sits.** Day 11, after the colours have been heard and read. That day already had eight steps, the most the AR panel lists, so it replaces the day's Memory Chamber round with the same words. Memory Chamber stays on Days 2 and 9.

## Consequences

- No new clips: the answers use the six colour words, which are among the missing Week 2 clips. Questions are looked at, so they are scored without sound.
- It depends on telling the six colours apart. A learner who cannot tell red from green can skip the step; there is no variant for them yet.
- The short forms need the language reviewer's agreement.
