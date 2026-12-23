// Pre-generates the AR client's MSDF font atlas (ADR 0003 follow-up), so the
// headset downloads a ready texture instead of generating one at runtime.
// Runs UIKit's own TTFLoader in the preinstalled Playwright Chromium, served
// by Vite so the page can import the AR charset. Rerun after `font:subset`,
// or whenever the AR charset changes (glyph-coverage.test.ts checks it).
// Usage: node scripts/generate-msdf-font.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

// Same names as src/clients/ar/ui/spatial-font-options.ts.
const JSON_OUT = 'public/fonts/avmt-sc-msdf.json';
const PAGE_OUT = 'avmt-sc-msdf.png';

const root = join(import.meta.dirname, '..');

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: { entries: ['scripts/msdf/page.ts'] },
  plugins: [
    {
      name: 'msdf-page',
      configureServer(s) {
        s.middlewares.use('/__msdf', (_req, res) => {
          res.setHeader('content-type', 'text/html');
          res.end('<!doctype html><meta charset="utf-8"><script type="module" src="/scripts/msdf/page.ts"></script>');
        });
      },
    },
  ],
});
await server.listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto(`http://127.0.0.1:${port}/__msdf`);
  await page.waitForFunction(() => window.msdf !== undefined, null, { timeout: 120_000 });
  const result = await page.evaluate(() => window.msdf);
  if (!result.ok) throw new Error(result.error);
  const [weights] = Object.values(result.family);
  const [info] = Object.values(weights);
  const [dataUri] = info.pages;
  const png = Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64');
  const missing = [...new Set(result.charset)].filter((ch) => !info.chars.some((c) => c.char === ch));
  if (missing.length > 0) throw new Error(`atlas is missing ${missing.join('')} (texture too small?)`);
  // The packer lists glyphs that do not fit, placed past the edge.
  const { scaleW, scaleH } = info.common;
  const outside = info.chars.filter((c) => c.x + c.width > scaleW || c.y + c.height > scaleH);
  if (outside.length > 0) throw new Error(`${outside.length} glyphs do not fit: raise ATLAS_OPTIONS.textureSize`);
  writeFileSync(join(root, 'public/fonts', PAGE_OUT), png);
  writeFileSync(join(root, JSON_OUT), `${JSON.stringify({ ...info, pages: [PAGE_OUT] })}\n`);
  console.log(`Wrote ${JSON_OUT} (${info.chars.length} glyphs) and public/fonts/${PAGE_OUT} (${(png.length / 1024).toFixed(1)} KiB)`);
} finally {
  await browser.close();
  await server.close();
}
