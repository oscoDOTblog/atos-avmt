// Canvas art for AR activity cards. Mirrors the 2D ConceptVisual rules: a
// picture card is never text (the concept's picture, an emoji stand-in or a
// counted set of dots, ADR 0006/0008); a written card shows Hanzi, optional
// pinyin and, in Object Discovery, the radical variant forms.
import type { ExerciseConcept } from '../../../content/registry.js';

/** A picture card can carry a caption band (the pinyin hint, ADR 0007). */
interface Captioned {
  caption?: string;
}

/** What a picture card can show: never text, except a caption band (ADR 0006/0008). */
export type PictureArt =
  | ({ kind: 'image'; url: string } & Captioned)
  | ({ kind: 'emoji'; text: string } & Captioned)
  | ({ kind: 'dots'; count: number } & Captioned)
  | ({ kind: 'blank' } & Captioned);

export type CardArt =
  | PictureArt
  | { kind: 'hanzi'; text: string; pinyin?: string; variants?: string }
  | { kind: 'sound'; pinyin?: string }
  /** Memory grid: a hidden place (the same for full and empty cells). */
  | { kind: 'back' }
  /** Number Order: the numbers found so far, then the place for the next one. */
  | { kind: 'sequence'; items: string[]; next: number };

export const CARD_PX = 256;
const INK = '#223a30';
const PAPER = '#f5f1e6';
const DOT = '#bc8a4c';
const BACK = '#bc8a4c';
const BACK_LINE = '#d9b98c';
const FONT_FAMILY = 'AVMT SC AR';

/** The referent of a concept, as a picture card. `resolve` maps a site path to a URL. */
export function pictureArt(concept: ExerciseConcept, resolve: (path: string) => string, quantity?: number): PictureArt {
  const count = quantity ?? (concept.placeholder || concept.image ? undefined : concept.quantity);
  if (count !== undefined) return { kind: 'dots', count };
  if (concept.image) return { kind: 'image', url: resolve(concept.image) };
  if (concept.placeholder) return { kind: 'emoji', text: concept.placeholder };
  return { kind: 'blank' };
}

export function writtenArt(concept: ExerciseConcept, pinyin: boolean, variants = false): CardArt {
  const art: CardArt = { kind: 'hanzi', text: concept.hanzi };
  if (pinyin) art.pinyin = concept.pinyin;
  if (variants && concept.variants?.length) art.variants = concept.variants.join(' ');
  return art;
}

const images = new Map<string, { image: HTMLImageElement; ready: Promise<void> }>();

/** Loads a card picture once per page; resolves when it can be drawn. */
export function loadCardImage(url: string): Promise<void> {
  let entry = images.get(url);
  if (!entry) {
    const image = new Image();
    image.decoding = 'async';
    const ready = new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => {
        images.delete(url);
        reject(new Error(`card image failed: ${url}`));
      };
    });
    image.src = url;
    entry = { image, ready };
    images.set(url, entry);
  }
  return entry.ready;
}

/** True once the picture is loaded; until then its card is drawn blank. */
export function cardImageReady(url: string): boolean {
  const image = images.get(url)?.image;
  return Boolean(image?.complete && image.naturalWidth > 0);
}

export const artKey = (art: CardArt): string => JSON.stringify(art);

let fontReady: Promise<void> | null = null;
let fontLoaded = false;

/** Registers the bundled CJK subset for canvas text once per page. */
export function loadCardFont(url: string): Promise<void> {
  fontReady ??= (async () => {
    const face = new FontFace(FONT_FAMILY, `url(${url})`);
    await face.load();
    document.fonts.add(face);
    fontLoaded = true;
  })().catch((error: unknown) => {
    fontReady = null;
    throw error;
  });
  return fontReady;
}

/** The bundled font failed: draw text in the system font rather than not at all. */
export function useFallbackCardFont(): void {
  fontLoaded = true;
}

/**
 * True when the card can be drawn now. Text waits for the bundled font, so
 * a card never shows the fallback font's boxes; pictures wait for loading.
 */
export function cardArtReady(art: CardArt): boolean {
  if ('caption' in art && art.caption && !fontLoaded) return false;
  if (art.kind === 'image') return cardImageReady(art.url);
  if (art.kind === 'hanzi' || art.kind === 'sequence' || (art.kind === 'sound' && art.pinyin)) return fontLoaded;
  return true;
}

function drawDots(ctx: CanvasRenderingContext2D, count: number): void {
  const perRow = count <= 3 ? count : count <= 6 ? 3 : 5;
  const rows = Math.ceil(count / perRow);
  const cell = Math.min(200 / perRow, 200 / rows);
  const radius = cell * 0.32;
  ctx.fillStyle = DOT;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const x = CARD_PX / 2 + (i - row * perRow - (inRow - 1) / 2) * cell;
    const y = CARD_PX / 2 + (row - (rows - 1) / 2) * cell;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpeaker(ctx: CanvasRenderingContext2D, cy: number): void {
  const cx = CARD_PX / 2;
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 70, cy - 24);
  ctx.lineTo(cx - 40, cy - 24);
  ctx.lineTo(cx - 4, cy - 58);
  ctx.lineTo(cx - 4, cy + 58);
  ctx.lineTo(cx - 40, cy + 24);
  ctx.lineTo(cx - 70, cy + 24);
  ctx.closePath();
  ctx.fill();
  for (const r of [34, 62]) {
    ctx.beginPath();
    ctx.arc(cx - 4, cy, r, -Math.PI / 4, Math.PI / 4);
    ctx.stroke();
  }
}

function drawCaption(ctx: CanvasRenderingContext2D, text: string): void {
  const band = 56;
  ctx.fillStyle = PAPER;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(0, CARD_PX - band, CARD_PX, band);
  ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `38px "${FONT_FAMILY}", sans-serif`;
  ctx.fillText(text, CARD_PX / 2, CARD_PX - band / 2 + 2, CARD_PX - 16);
}

function drawBack(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = BACK;
  ctx.fillRect(0, 0, CARD_PX, CARD_PX);
  ctx.strokeStyle = BACK_LINE;
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, CARD_PX - 48, CARD_PX - 48);
}

function drawSequence(ctx: CanvasRenderingContext2D, items: readonly string[], next: number): void {
  const gap = 8;
  const box = Math.min(72, (CARD_PX - 24 - gap * (items.length - 1)) / items.length);
  const left = (CARD_PX - items.length * box - (items.length - 1) * gap) / 2;
  const top = (CARD_PX - box) / 2;
  ctx.lineWidth = 4;
  ctx.font = `${Math.round(box * 0.72)}px "${FONT_FAMILY}", sans-serif`;
  for (let i = 0; i < items.length; i++) {
    const x = left + i * (box + gap);
    ctx.strokeStyle = i === next ? DOT : INK;
    ctx.setLineDash(i === next ? [8, 6] : []);
    ctx.strokeRect(x, top, box, box);
    if (items[i] && fontLoaded) {
      ctx.fillStyle = INK;
      ctx.fillText(items[i], x + box / 2, top + box / 2 + 3);
    }
  }
  ctx.setLineDash([]);
}

export function drawCard(ctx: CanvasRenderingContext2D, art: CardArt): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_PX, CARD_PX);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  switch (art.kind) {
    case 'dots':
      drawDots(ctx, art.count);
      break;
    case 'image': {
      const image = images.get(art.url)?.image;
      if (image && cardImageReady(art.url)) ctx.drawImage(image, 8, 8, CARD_PX - 16, CARD_PX - 16);
      break;
    }
    case 'emoji':
      ctx.font = '150px sans-serif';
      ctx.fillText(art.text, CARD_PX / 2, CARD_PX / 2 + 8);
      break;
    case 'hanzi': {
      if (!fontLoaded) break;
      const size = art.text.length <= 1 ? 160 : art.text.length === 2 ? 104 : 72;
      ctx.fillStyle = INK;
      ctx.font = `${size}px "${FONT_FAMILY}", sans-serif`;
      ctx.fillText(art.text, CARD_PX / 2, art.pinyin ? CARD_PX / 2 - 22 : CARD_PX / 2 + 6);
      if (art.variants) {
        ctx.font = `44px "${FONT_FAMILY}", sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(art.variants, CARD_PX - 14, 34);
        ctx.textAlign = 'center';
      }
      if (art.pinyin) {
        ctx.font = `38px "${FONT_FAMILY}", sans-serif`;
        ctx.fillText(art.pinyin, CARD_PX / 2, CARD_PX - 40);
      }
      break;
    }
    case 'sound':
      drawSpeaker(ctx, art.pinyin ? CARD_PX / 2 - 26 : CARD_PX / 2);
      if (art.pinyin && fontLoaded) {
        ctx.fillStyle = INK;
        ctx.font = `40px "${FONT_FAMILY}", sans-serif`;
        ctx.fillText(art.pinyin, CARD_PX / 2, CARD_PX - 40);
      }
      break;
    case 'back':
      drawBack(ctx);
      break;
    case 'sequence':
      drawSequence(ctx, art.items, art.next);
      break;
    case 'blank':
      break;
  }
  if ('caption' in art && art.caption && fontLoaded) drawCaption(ctx, art.caption);
}
