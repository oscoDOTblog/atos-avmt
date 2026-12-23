# AVMT · Character and scene drafts

[Review the 3D models and matching cards](../../../art/characters/README.md) alongside these concepts.

Start with the family portrait. Then cover the captions and see if you can tell who the boy in yellow is introducing. The other six sheets each read **left to right, top row first**. For review, identify a scene by its sheet and position, for example “02, bottom middle”.

These original AI-generated illustrations explore the [updated curriculum](../../adr/0019-textbook-alignment.md). The warm paper background, contact shadows and gestures are art references. No textbook illustrations were used. All seven sheets stay outside the app pending language and visual review.

## 01 · 家

![Seven family members standing around the boy in yellow](01-family.png)

From left to right, 爸爸、哥哥、弟弟、我、妹妹、姐姐、妈妈. The boy in yellow is the speaker throughout this set. The portrait supports the family sense of 家 and the pattern 我家有…口人. Count the speaker too.

## 02 · Family introductions

![The same child introduces each parent and sibling in turn](02-pairs.png)

| Row | Left | Middle | Right |
|---|---|---|---|
| Top | 爸爸 | 妈妈 | 哥哥 |
| Bottom | 姐姐 | 弟弟 | 妹妹 |

Check 哥哥 against 弟弟 and 姐姐 against 妹妹. Can a beginner see who is older relative to the speaker without using clothing colour? The shared portrait establishes family membership.

## 03 · Classroom and attention

![The speaker points to himself and addresses a classmate, followed by teaching, studying, looking and listening](03-school.png)

| Row | Left | Middle | Right |
|---|---|---|---|
| Top | 我 | 你 | 老师 |
| Bottom | 学生 | 看 | 听 |

Use the first four panels for Day 13 and the last two for Day 10. Switch speakers during a later demonstration so 我 and 你 change with the voice. Test whether 学生 looks like a role or simply the act of writing. For 看 and 听, repeat with the same prop to test the gesture.

## 04 · Intent and conversation

![Reaching for an apple, hugging one, exchanging a gift, parting, approving and refusing](04-social.png)

| Row | Left | Middle | Right |
|---|---|---|---|
| Top | 要 | 喜欢 | 谢谢 |
| Bottom | 再见 | 好 | 不 |

The first four scenes support Day 13. The gift could read as giving. Show the recipient accepting it and acknowledging the giver before using 谢谢. Compare the departing figures with the approaching pair in [你好](../../../public/assets/demos/hello.json). The final two poses are gesture studies. Teach 不 in a spoken contrast such as 我是学生 / 我不是老师. A thumbs-up alone cannot teach 你好.

## 05 · Everyday actions

![Eating bread, drinking, picking up and setting down an apple, opening and closing a door](05-verbs.png)

| Row | Left | Middle | Right |
|---|---|---|---|
| Top | 吃 | 喝 | 拿 |
| Bottom | 放 | 开 | 关 |

Together with 看 and 听 on sheet 03 these cover Day 10. The arrows explain movement for the reviewer. In a [demonstration](../../adr/0017-demonstrations.md), show the hand lifting or releasing the apple and the door changing position. Check the final poses with motion disabled.

## 06 · Position and land

![Apple on, under, left and right of a table, then loose soil and a planted field](06-space.png)

| Row | Left | Middle | Right |
|---|---|---|---|
| Top | 上 | 下 | 左 |
| Bottom | 右 | 土 | 田 |

Day 9 uses the viewer's left and right. Keep the table fixed in a future demonstration. The last pair compares loose earth and planted plots with the existing [土](../../../public/assets/images/earth.webp) and [田](../../../public/assets/images/field.webp) pictures.

## 07 · Quantities and possession

![One apple, two cups of tea, one book, one bottle, a basket with an apple and an empty basket](07-quantity.png)

| Row | Left | Middle | Right |
|---|---|---|---|
| Top | 一个苹果 | 两杯茶 | 一本书 |
| Bottom | 一瓶… | 有 | 没有 |

For Day 12, check the counts before adding speech. The bottle suggests a unit but leaves its contents unspecified. Use the same basket in the last two panels and establish its owner in the spoken scene. The pair supports 我有… / 我没有….

## Writing bank cross-reference

These are meaning cues for the [50 writing characters](../../CONTENT_GUIDE.md#15-writing-characters). Guided writing still uses stroke data. Numbers keep their dot displays, and words like 是 and 个 need a phrase.

| Group | Characters | Visual reference |
|---|---|---|
| Numbers | 一二三四五六七八九十 | Existing count dots, one through ten |
| Week 1 | 人口大小女子手心目力工 | [Existing pictures](../../../public/assets/images/) in order — person, mouth, big, small, woman, child, hand, heart, eye, power, work |
| Week 1 | 日月木水火门 | [Rendered cards](../../../public/assets/cards/) in order — sun, moon, tree, water, fire, door |
| Week 1 | 土田 | Existing pictures and sheet 06 |
| Places | 上下左右 | Sheet 06 |
| Places | 山 | [Mountain study](../../../art/vocabulary/mountain/mountain.png) |
| People and patterns | 你好 | Existing greeting and sheets 03–04 |
| People and patterns | 我是不 | Sheets 03–04, contrasting classroom roles |
| People and patterns | 爸妈家 | Sheets 01–02, 爸爸 and 妈妈 in the family group |
| Everyday | 书茶 | [Book](../../../public/assets/cards/book.png) and [tea](../../../public/assets/cards/tea.png), sheet 07 |
| Everyday | 吃要 | Sheets 05 and 04 respectively |
| Everyday | 个两本有 | Sheet 07, quantities and basket contrast |

## Continuing the art review

Use [build-avmt-objects](../../../.agents/skills/build-avmt-objects/SKILL.md) for an image pass. Preserve the cast, broad silhouettes and warm matte surfaces. For later model work, use [direct-xr-art](../../../.agents/skills/direct-xr-art/SKILL.md) for the palette, [build-xr-assets](../../../.agents/skills/build-xr-assets/SKILL.md) for geometry and [audit-xr-glb](../../../.agents/skills/audit-xr-glb/SKILL.md) for inspection. Follow [ADR 0015](../../adr/0015-original-vocabulary-objects.md) for final cards rendered from approved object models.
