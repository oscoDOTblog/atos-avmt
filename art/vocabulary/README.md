# AVMT · 30 vocabulary models

These original, static meshes follow the [five concept sheets](../../docs/art/vocabulary-concepts/README.md). Each thumbnail is a transparent 256 px render of its exported GLB. Select the image to open that object's folder. Numbers match the concept review. 木 uses the existing `tree` key for cut wood.

| 01 马 mǎ | 02 鸟 niǎo | 03 山 shān | 04 木 mù | 05 火 huǒ | 06 雨 yǔ |
|---|---|---|---|---|---|
| [![Horse](horse/horse.png)](horse/) | [![Bird](bird/bird.png)](bird/) | [![Mountain](mountain/mountain.png)](mountain/) | [![Wood](tree/tree.png)](tree/) | [![Fire](fire/fire.png)](fire/) | [![Rain](rain/rain.png)](rain/) |

| 07 月 yuè | 08 日 rì | 09 门 mén | 10 弓 gōng | 11 贝 bèi | 12 衣 yī |
|---|---|---|---|---|---|
| [![Moon](moon/moon.png)](moon/) | [![Sun](sun/sun.png)](sun/) | [![Door](door/door.png)](door/) | [![Bow](bow/bow.png)](bow/) | [![Cowrie shell](shell/shell.png)](shell/) | [![Clothing](clothing/clothing.png)](clothing/) |

| 13 糸 mì | 14 刀 dāo | 15 桌子 zhuōzi | 16 灯笼 dēnglong | 17 米饭 mǐfàn | 18 面包 miànbāo |
|---|---|---|---|---|---|
| [![Silk thread](silk/silk.png)](silk/) | [![Knife](knife/knife.png)](knife/) | [![Table](table/table.png)](table/) | [![Lantern](lantern/lantern.png)](lantern/) | [![Cooked rice](rice/rice.png)](rice/) | [![Bread](bread/bread.png)](bread/) |

| 19 牛奶 niúnǎi | 20 鸡蛋 jīdàn | 21 橙子 chéngzi | 22 饺子 jiǎozi | 23 面条 miàntiáo | 24 桃子 táozi |
|---|---|---|---|---|---|
| [![Milk](milk/milk.png)](milk/) | [![Egg](egg/egg.png)](egg/) | [![Orange](orange/orange.png)](orange/) | [![Dumpling](dumpling/dumpling.png)](dumpling/) | [![Noodles](noodles/noodles.png)](noodles/) | [![Peach](peach/peach.png)](peach/) |

| 25 杯子 bēizi | 26 瓶子 píngzi | 27 碗 wǎn | 28 筷子 kuàizi | 29 茶壶 cháhú | 30 篮子 lánzi |
|---|---|---|---|---|---|
| [![Cup](cup/cup.png)](cup/) | [![Bottle](bottle/bottle.png)](bottle/) | [![Bowl](bowl/bowl.png)](bowl/) | [![Chopsticks](chopsticks/chopsticks.png)](chopsticks/) | [![Teapot](teapot/teapot.png)](teapot/) | [![Basket](basket/basket.png)](basket/) |

## Build and edit

Use Python 3.10+ with Blender 4.3 on PATH. Run from the repository root. The first command builds the entire collection. The second rebuilds only the two named subjects.

```sh
python3 scripts/objects/studies.py --jobs 2
python3 scripts/objects/studies.py bird teapot
```

- Edit the shape in `nature.py`, `craft.py`, `food.py` or `market.py`. The shared forms live in `shapes.py` and `forms.py`. The supplemental palette in `study-ink.json` extends the original ink palette. The longest dimension in metres and camera angles in degrees are in `studies.json`.
- Blender saves individually named parts in `artifacts/objects/<key>/source.blend` before combining surfaces by material. Save hand edits elsewhere before rebuilding. The same folder holds the opposing view, `reverse.png`.
- Each folder here contains a self-contained GLB, matching card and metadata with SHA-256 digests, dimensions in GLB XYZ order and triangle counts. Blender uses Z up and the exported GLBs use Y up, with a centred floor origin. Sizes are art estimates. Weather, fire, the mountain and celestial forms are symbolic miniatures. Disconnected elements such as rays and drops are intentional.
- Check the exported pairs with `python3 scripts/objects/check_studies.py`. This requires only the Python standard library.

## Scope and checks

These are AVMT-original draft assets. Thirteen are used in Week 1 (日月火木雨马鸟 on Day 5, 门刀弓衣贝糸 on Day 6) and nine in Week 2 (桌子 and 山 on Day 9; 米饭, 面包, 牛奶, 鸡蛋, 橙子, 杯 and 瓶 on Day 12), copied by `scripts/objects/adopt.py`. After rebuilding one of those, run that script again. Keep the other 8 outside the shipping catalog until a lesson uses their words. No animation, collision meshes or grab sockets are included. The original eight lesson models are unchanged.

Each GLB was rendered individually from two sides in Chromium with the project's Three.js revision 185. The 30 meshes range from 168 to 4,856 triangles and 1 to 8 draw calls per model under that lighting. The palette check matched revision 2. Check recognition with a beginner and test on Quest before release. See [ADR 0015](../../docs/adr/0015-original-vocabulary-objects.md).
