# AVMT · Animated vocabulary studies

Each thumbnail shows the final frame of a **two-second, one-shot** animation. Select it for the animated GLB. The [original cast](../characters/README.md) stays available as static models. These drafts are for visual review outside the app.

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

## Play and review

From the project root after installing the project dependencies, run `node scripts/motion/pack.mjs` and open **artifacts/AVMT-Motion.html**. The file includes the models, end frames, Three.js and the existing 你好 audio. It works offline. Use the arrow keys to change clips, drag to rotate and scrub the timeline to inspect contact. Still frame follows the system reduced-motion preference on startup. Hide words removes the review labels.

**Add narration** pairs a local audio file with the selected clip for the current session only. Play starts the recording with the animation and stops at two seconds. Use a short recording. The other 17 clips start silent. The project recording named eat.mp3 speaks 食 for the radical 饣, so it must stay separate from 吃. No speech is embedded in the GLBs.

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

The [catalog](../../scripts/motion/catalog.json) supplies the labels and order. [rig.py](../../scripts/motion/rig.py) batches the original geometry by rigid part, solves the elbow and combines baked tracks. [poses.py](../../scripts/motion/poses.py) sets the gesture timing. Each GLB contains one clip named for the file stem. Use vertex colours, metres, Y up and +Z forward. For production, drive each scene from its own playback clock and clamp at the final pose.

The review script samples 97 times per clip, tests pause, replay and end hold, and checks motion cues including grip, door handle, approach and departure. Review frames 0–4 are front views at half-second intervals. Frame 5 is a side view. After visual review, copy the GLB and its **-4.png** frame here, dropping the numeric suffix, and refresh [measurements.json](measurements.json) from report.json. The measurements include geometry, isolated draw calls, camera framing and GLB hashes. They do not establish performance on Quest.

Keep these studies separate from the static model manifest and [vector demonstrations](../../docs/adr/0017-demonstrations.md). Check language, reduced-motion comprehension and real-device costs before adoption. No activity, assessment, audio catalog or gameplay tutorial is changed.
