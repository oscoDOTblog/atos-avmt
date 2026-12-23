# 三维图集 / 3D Gallery

Open **主页 / Home → 三维图集 / 3D Gallery** in AVMT. Choose a collection to
rotate and zoom the models, hide the labels or save a GLB. In Motion studies
you can also replay, slow down and scrub each action or inspect its final pose.

| [物品 / Objects](art/vocabulary/) | [人物与场景 / Cast & scenes](art/characters/) | [动作 / Motion studies](art/motion/) |
| --- | --- | --- |
| [![马 Horse](art/vocabulary/horse/horse.png)](art/vocabulary/horse/) | [![家 Family](art/characters/01-family/01-family.png)](art/characters/01-family/) | [![你好 Hello](art/motion/hello.png)](art/motion/) |
| 30 models | 46 models | 18 animated clips |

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
cast labels by ID in [cast-labels.json](scripts/gallery/cast-labels.json).
Rebuild after changing art or catalogs. Generated HTML stays in the build output.

The gallery is for art review. Viewing studies never records lesson progress.
Only the selected viewer loads its embedded assets. The app shell and offline
lesson cache do not include the gallery.
