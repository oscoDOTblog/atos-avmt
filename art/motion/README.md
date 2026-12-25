# AVMT · Animated vocabulary studies

Each thumbnail shows the final frame of a **two-second, one-shot** animation. Select it for the animated GLB. The [original cast](../characters/README.md) stays available as static models. The [lesson player](../../docs/adr/0029-lesson-motion.md) uses 30 demonstrations including seven family introductions, plus one market handoff.

## Classroom pilot

[![The speaker points to himself, nods and writes](i-am-a-student.png)](i-am-a-student.glb)

This silent study of 我是学生。 is for the [beginner check](../../GALLERY.md#beginner-check). Keep it out of learner assessments pending review.

## Everyday actions

| 拿 ná | 放 fàng | 开 kāi | 关 guān |
|---|---|---|---|
| [![Pick up](pick-up.png)](pick-up.glb) | [![Put down](put-down.png)](put-down.glb) | [![Open](open.png)](open.glb) | [![Close](close.png)](close.glb) |

| 吃 chī | 喝 hē | 看 kàn | 听 tīng |
|---|---|---|---|
| [![Eat](eat.png)](eat.glb) | [![Drink](drink.png)](drink.glb) | [![Look](look.png)](look.glb) | [![Listen](listen.png)](listen.glb) |

Try matching 拿 and 放 without the labels. Watch when the hand first touches the apple and when it lets go. The child uses the same door for 开 and 关 and the same bird for 看 and 听. The cup tips at the lips. The bread rises for a bite and stays whole.

## Conversation

| 你好 nǐ hǎo | 再见 zàijiàn | 谢谢 xièxie |
|---|---|---|
| [![Hello](hello.png)](hello.glb) | [![Goodbye](goodbye.png)](goodbye.glb) | [![Thank you](thanks.png)](thanks.glb) |

The speaker steps closer for a greeting and moves away for goodbye. Check whether the child bowing to the giver reads as gratitude. The gift stays with the giver.

## Family

| 家 jiā | 爸爸 bàba | 妈妈 māma |
|---|---|---|
| [![Family](family.png)](family.glb) | [![Father](father.png)](father.glb) | [![Mother](mother.png)](mother.glb) |

| 哥哥 gēge | 姐姐 jiějie | 弟弟 dìdi | 妹妹 mèimei |
|---|---|---|---|
| [![Older brother](brother.png)](brother.glb) | [![Older sister](sister.png)](sister.glb) | [![Younger brother](little-brother.png)](little-brother.glb) | [![Younger sister](little-sister.png)](little-sister.glb) |

Introduce the group before individual relatives. The child in yellow is always the speaker. Compare relative age against that speaker and listen for the family term. Gestures alone do not establish kinship.

## People and gestures

| 我 wǒ | 你 nǐ | 老师 lǎoshī |
| --- | --- | --- |
| [![我 wǒ](me.png)](me.glb) | [![你 nǐ](you.png)](you.glb) | [![老师 lǎoshī](teacher.png)](teacher.glb) |

| 学生 xuésheng | 要 yào | 喜欢 xǐhuan |
| --- | --- | --- |
| [![学生 xuésheng](student.png)](student.glb) | [![要 yào](want.png)](want.glb) | [![喜欢 xǐhuan](like.png)](like.glb) |

| 走 zǒu | 力 lì | 言 yán |
| --- | --- | --- |
| [![走 zǒu](walk.png)](walk.glb) | [![力 lì](power.png)](power.glb) | [![言 yán](speech.png)](speech.glb) |

| 工 gōng | 又 yòu | 示 shì |
| --- | --- | --- |
| [![工 gōng](work.png)](work.glb) | [![又 yòu](right-hand.png)](right-hand.glb) | [![示 shì](show.png)](show.glb) |

## Mandarin Market

| 交给 jiāogěi |
| --- |
| [![交给 jiāogěi](handover.png)](handover.glb) |

## Play and review

From the project root after installing the project dependencies, run `node scripts/motion/pack.mjs` and open **artifacts/AVMT-Motion.html**. The file includes the models, end frames, Three.js and the existing 你好 audio. It works offline. Use the arrow keys to change clips, drag to rotate and scrub the timeline to inspect contact. Still frame follows the system reduced-motion preference on startup. Hide words removes the review labels.

**Add narration** pairs a local audio file with the selected clip for the current session only. Play starts the recording with the animation and stops at two seconds. Use a short recording. The other 30 clips start silent. The project recording named eat.mp3 speaks 食 for the radical 饣, so it must stay separate from 吃. No speech is embedded in the GLBs.

## Regenerate and verify

Use Blender 4.3, Node with the project dependencies and Playwright Chromium. Use a clean working folder for generated outputs. Rebuilding replaces matching files under artifacts/motion.

```sh
# Build all editable scenes and GLBs. Append action keys after -- for a subset.
blender -b --factory-startup --python-exit-code 1 -P scripts/motion/build.py --

# Inspect the complete rebuilt set. Set CHROMIUM to a local executable if needed.
node scripts/motion/review.mjs artifacts/motion artifacts/motion-review

# Or test the committed set directly.
node scripts/motion/review.mjs art/motion artifacts/committed-motion
```

The [catalog](../../scripts/motion/catalog.json) supplies the labels and order. [rig.py](../../scripts/motion/rig.py) batches the original geometry by rigid part, solves the elbow and combines baked tracks. [poses.py](../../scripts/motion/poses.py) and [gestures.py](../../scripts/motion/gestures.py) set the gesture timing. Each GLB contains one clip named for the file stem. Use vertex colours, metres, Y up and +Z forward. For production, drive each scene from its own playback clock and clamp at the final pose.

The review script samples 97 times per clip, tests pause, replay and end hold, and checks motion cues including grip, door handle, approach and departure. Review frames 0–4 are front views at half-second intervals. Frame 5 is a side view. After visual review, run `python3 scripts/motion/adopt.py` to check the export hashes, publish each GLB with its final frame, refresh [measurements.json](measurements.json) and copy the selected clips into the app. To review a subset, append the same keys to the Blender and review commands. The report includes geometry, isolated draw calls, camera framing and GLB hashes. Verify language, reduced-motion comprehension and performance on a physical Quest before release.
