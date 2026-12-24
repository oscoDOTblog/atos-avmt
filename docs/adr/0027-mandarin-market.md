# ADR 0027 — Mandarin Market

- **Status:** Proposed, 2026-12-24 (owner approved starting Mandarin Market). Merging the pull request accepts it.
- **Milestone:** M5

## Decisions

1. **Hear an order, fill the basket, hand it over.** Tap a thing on the stall to put it in the basket, tap it there to take it out, then press Done. A wrong basket is shown beside the right one, and Next moves on (ADR 0023).
2. **Orders grow.** First a plain noun (米饭), then an amount (两杯茶), then two amounts in one order (两个面包，一瓶水). Every word is one the learner has met. The app puts the text and pinyin together from those words, with 一 as it is spoken: yí gè, yì bēi.
3. **The measure word has to matter.** Water comes in the cup and the bottle that taught 杯 and 瓶, and both stand on the stall when water is ordered with an amount. A plain 水 is never ordered, since both would be right.
4. **Each word is judged by itself.** The noun counts as `listening`, the number and the measure word as `context`. The number is not judged when the thing itself is missing. The measure word is judged only when the stall offers another container. Putting extra things in gives no credit for the noun. The score counts whole orders.
5. **Where it sits.** Day 12 (one amount) and Day 14 (up to two). Day 12 already had eight steps, the most the AR panel lists, so the market replaces that day's Memory Chamber round with the same food words. Memory Chamber stays on Days 2, 9 and 11 (Day 11 until ADR 0028).
6. **Tapping, not dragging or grabbing.** The plan names dragging in 2D and grabbing in AR as well. Tap and ray press do the whole job with either controller, so those wait until the owner has tried this. There are no prices (after V1) and no physics.

## Consequences

- Twelve new clips, one per order, are needed besides the Week 2 words. `npm run content:audio` makes them. Until then the browser's Mandarin voice speaks, or pinyin shows and the order is not scored.
- The bottle's contents and the empty mug are not visibly water. A beginner should try 一杯水 and 一瓶水.
