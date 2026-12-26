# 三维图集 / 3D Gallery

Open **主页 / Home → 三维图集 / 3D Gallery** in AVMT. Choose a collection to
rotate and zoom the models or save a GLB. In Motion studies and New assets
you can also replay, slow down and scrub each action or inspect its final pose.

## 新增素材 / New assets

Choose **Home → 3D Gallery → New assets** for 24 models and 13 animations:
the six [first phrases](art/characters/README.md#phrases) and the
[Foundations expansion](docs/art/expansion/README.md). These 37 items also
appear in the full collections below. Use **Explore collection** for the
market, first phrases, people and gestures, or nature and tools. Search in
English, Hanzi or pinyin, switch between grid and list views, or bookmark an
item under **Saved**. Bookmarks stay in this browser when storage is available.

The [local showcase](http://127.0.0.1:4180/gallery/AVMT-New-Assets.html) runs
after the build and server steps below. **Save HTML** on its gallery card
downloads the complete showcase for offline use.

## Beginner check

Open [the silent classroom scene](http://127.0.0.1:4180/gallery/AVMT-Motion.html?wordless#i-am-a-student)
after starting the local server below. Ask a beginner what the speaker is saying.
Record their first answer before selecting **Show words**. Check whether they
recognize the speaker identifying himself as a student or see only writing.

## Full collections

Search by Hanzi or English, and by pinyin (with or without tones) in Objects and
Motion studies, or pick a category; the arrows then step through the matches.
In the full collections, **Copy link** gives the address of one model, such as `AVMT-Cast.html#father`.
**Full screen** leaves only the model and its controls.

| [物品 / Objects](art/vocabulary/) | [人物与场景 / Cast & scenes](art/characters/) | [动作 / Motion studies](art/motion/) |
| --- | --- | --- |
| [![马 Horse](art/vocabulary/horse/horse.png)](art/vocabulary/horse/) | [![家 Family](art/characters/01-family/01-family.png)](art/characters/01-family/) | [![你好 Hello](art/motion/hello.png)](art/motion/) |
| 30 models | 78 models | 32 animated clips |

For the [Foundations expansion](docs/art/expansion/README.md), open **Cast & scenes** and choose **Nature and tools**, **People and body** or **Mandarin Market**. In **Motion studies**, search for 我, 你, 走 or 交给 to see a new clip.

## View or save the gallery

After this branch ships to dev, the [interactive gallery](https://avmt-dev.atos.to/gallery.html)
is available there. To try it on this branch, run `npm ci`, then `npm run build` and
`npm run serve:dist`. Open [the local gallery](http://127.0.0.1:4180/gallery.html).
The managed development server also serves `/gallery.html`.

**Save HTML** downloads a complete collection. Open the saved file in a browser
without a server or internet connection. If WebGL is unavailable, the viewer
shows the corresponding rendered cards. For the whole offline gallery, copy
`dist/gallery.html` and the adjacent `dist/gallery/` directory together.

## Updating the collection

The root [gallery template](gallery.html) is filled by [the gallery builder](scripts/gallery/pack.mjs).
The [object studies](scripts/objects/studies.json), [cast](scripts/cast/catalog.json)
and [motion](scripts/motion/catalog.json) catalogs determine the contents. Add new
cast labels by ID in [cast-labels.json](scripts/gallery/cast-labels.json) and
new objects to a category in [object-groups.json](scripts/gallery/object-groups.json).
The [featured selection](scripts/gallery/featured/selection.json) lists the
new assets in display order. Each static entry pairs a cast ID with pinyin.
Animation IDs use the motion catalog’s pinyin. The build embeds their
existing GLBs, pictures, camera settings and labels in one page. The three
landscapes and the small market cover are renders of our Blender models.
Rebuild after changing art or catalogs. Generated HTML stays in the build output.

The gallery is for art review. Viewing studies never records lesson progress.
Only the selected viewer loads its embedded assets. The app shell and offline
lesson cache do not include the gallery. Without internet, the app shows
[a short page](public/gallery-offline.html) that opens the gallery once it can be reached.
