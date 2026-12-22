# ADR 0018 — Content packs: `npm run content:build`

- **Status:** Implemented 2026-12-22 at the owner's request; the decisions need the owner's review.
- **Milestone:** M2 (deferred item in [ADR 0011](0011-m3-start-and-stroke-data.md) decision 1). Installing packs offline is M5.

## Decisions

1. **Two packs per lesson.** A shared pack (audio, pictures, demonstrations, strokes) and an AR pack (models). A 2D device never needs an AR pack.
2. **A pack holds only what its prerequisites do not.** Questions may offer anything introduced earlier as a distractor, so a lesson needs its pack and every pack its `dependencies` lead to (`packsFor`). A lesson with nothing new still has a pack, which keeps that chain complete.
3. **Versions are content hashes.** A pack's version covers its files' hashes, its lesson version and its dependencies. Pack files are named with it, so they can be cached forever. Nothing depends on the build time.
4. **Output.** `dist/content/manifest.json` lists the packs, and `dist/content/packs/<id>-<version>.json` lists each pack's files with path, SHA-256, size and licence. The files stay where Vite puts them.
5. **Licences travel with the files.** Entries carry the credit a licence asks for. A pack with stroke data also holds `ARPHICPL.TXT`.
6. **Draft and release.** By default the draft catalog builds and the manifest says `release: false`. `-- --release` refuses unapproved or missing content (CONTENT_GUIDE §4.2). It fails today, because nothing is approved yet.
7. **Part of `npm run check`, not of `npm run build`.** The app does not read packs until M5. A deploy that uploads the `dist/` left by `check` will include `content/`: small JSON files that list assets the site already serves.

## Consequences

- A unit test checks that each lesson's packs hold every file its steps can ask for in each mode.
- The first lesson is checked against the download budgets in TESTING §1.
- App files (fonts, icons, the chime) belong to the service worker's shell list, not to packs. The AR client's own fonts and code are in neither; M5 decides how to offer them offline.
