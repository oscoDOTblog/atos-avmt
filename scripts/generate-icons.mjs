// Renders the PWA icons (public/icons/*.png) from an inline SVG using the
// bundled AVMT SC font and the preinstalled Playwright Chromium.
// Usage: node scripts/generate-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = join(import.meta.dirname, '..');
const font = readFileSync(join(root, 'public/fonts/avmt-sc-subset.otf')).toString('base64');

/** `padding` keeps the glyph inside the maskable safe zone (inner 80%). */
const svg = (size, { maskable }) => {
  const radius = maskable ? 0 : size * 0.22;
  const glyph = size * (maskable ? 0.5 : 0.62);
  return `<!doctype html><html><head><style>
    @font-face { font-family: 'AVMT SC'; src: url(data:font/otf;base64,${font}); }
    html, body { margin: 0; background: transparent; }
  </style></head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="${radius}" fill="#2F2F33"/>
    <text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="AVMT SC" font-size="${glyph}" fill="#F5A800">中</text>
  </svg></body></html>`;
};

const outputs = [
  ['icon-192.png', 192, { maskable: false }],
  ['icon-512.png', 512, { maskable: false }],
  ['icon-512-maskable.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, { maskable: true }],
];

const browser = await chromium.launch();
try {
  for (const [name, size, options] of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(svg(size, options));
    await page.evaluate(() => document.fonts.ready);
    const png = await page.locator('svg').screenshot({ omitBackground: true });
    writeFileSync(join(root, 'public/icons', name), png);
    console.log(`Wrote public/icons/${name}`);
    await page.close();
  }
} finally {
  await browser.close();
}
