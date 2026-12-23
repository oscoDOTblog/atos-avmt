// MSDF atlas settings shared by `npm run font:msdf` and its tests (ADR 0003).
// Kept SDK-free so Node scripts and tests can import it.

/** Room for about 750 glyphs. Glyphs past the edge would be blank, so `font:msdf` and glyph-coverage.test.ts reject them. */
export const ATLAS_OPTIONS = { textureSize: [1024, 2048] as [number, number] };

/** Prebuilt atlas under `public/`: JSON in UIKit's FontInfo format and its page image. */
export const ATLAS_JSON = 'fonts/avmt-sc-msdf.json';
export const ATLAS_PAGE = 'avmt-sc-msdf.png';
