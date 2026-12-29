// Canvas art for AR activity cards. Mirrors the 2D ConceptVisual rules: a
// picture card is never text (the concept's picture or demonstration, an emoji
// stand-in or a counted set of dots, ADR 0006/0008/0017); a written card shows Hanzi, optional
// pinyin and, in Object Discovery, the radical variant forms.
import { PLACEHOLDER_EMOJI } from '../../../content/data/placeholders.js';
import type { SelectionQuestion } from '../../../core/activities/selection.js';
import type { ExerciseConcept } from '../../../content/registry.js';
import type { Tone } from '../../../core/activities/tones.js';
import type { ColorRule } from '../../../core/activities/color-conflict.js';
import { COLOR_RULES, COLOR_SHEET, RULE_SIGN_CHARACTER, RULE_SIGN_DROP } from '../../../shared/ui/color-word.js';
import { drawTones } from '../../../shared/ui/tone-contour.js';
import { drawDemonstration, loadDemonstration, loadedDemonstration } from '../../../shared/ui/demonstration-art.js';

/** A picture card can carry a caption band (the pinyin hint, ADR 0007). */
interface Captioned {
  caption?: string;
}

/** What a picture card can show: never text, except a caption band (ADR 0006/0008). */
export type PictureArt =
  | ({ kind: 'image'; url: string; modelKey?: string } & Captioned)
  | ({ kind: 'demonstration'; url: string } & Captioned)
  | ({ kind: 'emoji'; text: string } & Captioned)
  | ({ kind: 'dots'; count: number } & Captioned)
  | ({ kind: 'blank' } & Captioned);

export type CardArt =
  | PictureArt
  /** With `tones`, their shapes are drawn under the word (ADR 0025). */
  | { kind: 'hanzi'; text: string; pinyin?: string; variants?: string; tones?: readonly Tone[] }
  /** Tone Master: an answer. */
  | { kind: 'tone'; tones: readonly Tone[] }
  /** Color Conflict: `word` in `paint`, or a patch of paint; a word without paint shows `rest` faintly after it. */
  | { kind: 'color'; rule: ColorRule; word?: string; rest?: string; paint?: string; pinyin?: string }
  | { kind: 'sound'; pinyin?: string }
  /** Mandarin Market: a filled order, one part to a line. */
  | { kind: 'order'; hanzi: string; pinyin?: string }
  /** Mandarin Market: picture URLs of the things in the basket. */
  | { kind: 'basket'; units: readonly string[] }
  /** Memory grid: a hidden place (the same for full and empty cells). */
  | { kind: 'back' }
  /** Number Order: the numbers found so far, then the place for the next one. */
  | { kind: 'sequence'; items: string[]; next: number };

export const CARD_PX = 256;
const FONT_FAMILY = 'AVMT SC AR';

/**
 * Card colours, as the 2D answer tiles in the current scheme (ADR 0014):
 * `tile` and `ink` are the tile and its text, `mark` the accent (dots, card
 * backs, the place to fill), `line` the tile's accent edge.
 */
export interface CardPalette {
  tile: string;
  ink: string;
  mark: string;
  onMark: string;
  line: string;
  /** HUD tiles have an accent base line; classic tiles an accent outline. */
  edge: 'underline' | 'outline';
  caption: string;
  captionInk: string;
}

let palette: CardPalette = {
  tile: '#f5f1e6',
  ink: '#223a30',
  mark: '#bc8a4c',
  onMark: '#d9b98c',
  line: '#4e7258',
  edge: 'outline',
  caption: '#f5f1e6',
  captionInk: '#223a30',
};

/** Sets the colours for cards drawn from now on (callers redraw their cards). */
export function setCardPalette(next: CardPalette): void {
  palette = next;
}

/** The referent of a concept, as a picture card. `resolve` maps a site path to a URL. */
export function pictureArt(concept: ExerciseConcept, resolve: (path: string) => string, quantity?: number): PictureArt {
  const count = quantity ?? (concept.placeholder || concept.image ? undefined : concept.quantity);
  if (count !== undefined) return { kind: 'dots', count };
  const modelKey = concept.model?.match(/\/models\/([a-z-]+)\.glb$/)?.[1];
  for (const path of [concept.image, concept.fallbackImage]) {
    if (path && !failedImages.has(resolve(path))) return { kind: 'image', url: resolve(path), modelKey };
  }
  const demonstration = concept.demonstration && resolve(concept.demonstration);
  if (demonstration && !failedDemonstrations.has(demonstration)) return { kind: 'demonstration', url: demonstration };
  const emoji = concept.placeholder ?? PLACEHOLDER_EMOJI[concept.id];
  if (emoji) return { kind: 'emoji', text: emoji };
  return { kind: 'blank' };
}

export function writtenArt(concept: ExerciseConcept, pinyin: boolean, variants = false): CardArt {
  const art: CardArt = { kind: 'hanzi', text: concept.lines?.join('\n') ?? concept.hanzi };
  if (pinyin) art.pinyin = concept.pinyin;
  if (variants && concept.variants?.length) art.variants = concept.variants.join(' ');
  return art;
}

/** The question of a Color Conflict run. */
export function colorArt(question: SelectionQuestion, exercise: (id: string) => ExerciseConcept, pinyin: boolean): CardArt {
  const { kind, conceptId, ink } = question.prompt;
  const concept = exercise(conceptId);
  const rule = question.rule ?? 'word';
  if (kind === 'paint') return { kind: 'color', rule, paint: concept.ink?.color };
  const reading = pinyin && rule === 'word';
  const word = concept.ink?.hanzi;
  if (ink) return { kind: 'color', rule, word, paint: exercise(ink).ink?.color, ...(reading ? { pinyin: concept.ink?.pinyin } : {}) };
  return { kind: 'color', rule, word, rest: [...concept.hanzi][1], ...(reading ? { pinyin: concept.pinyin } : {}) };
}

const failedImages = new Set<string>();
const failedDemonstrations = new Set<string>();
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
        failedImages.add(url);
        reject(new Error(`card image failed: ${url}`));
      };
    });
    image.src = url;
    entry = { image, ready };
    images.set(url, entry);
  }
  return entry.ready;
}

/** Loads a demonstration; after a failure its card falls back to the emoji. */
export async function loadCardDemonstration(url: string): Promise<void> {
  try {
    await loadDemonstration(url);
  } catch (error) {
    failedDemonstrations.add(url);
    throw error;
  }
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
  if (art.kind === 'basket') return art.units.every(cardImageReady);
  if (art.kind === 'demonstration') return loadedDemonstration(art.url) !== undefined;
  if (art.kind === 'hanzi' || art.kind === 'order' || art.kind === 'sequence' || art.kind === 'color' || (art.kind === 'sound' && art.pinyin)) return fontLoaded;
  return true;
}

function drawDots(ctx: CanvasRenderingContext2D, count: number): void {
  if (count === 0) {
    // Zero is an empty place: the ring of dots with nothing in it, as in 2D.
    ctx.save();
    ctx.strokeStyle = palette.mark;
    ctx.lineWidth = CARD_PX * 0.02;
    ctx.setLineDash([CARD_PX * 0.05, CARD_PX * 0.04]);
    ctx.beginPath();
    ctx.arc(CARD_PX / 2, CARD_PX / 2, CARD_PX * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const perRow = count <= 3 ? count : count <= 6 ? 3 : 5;
  const rows = Math.ceil(count / perRow);
  const cell = Math.min(200 / perRow, 200 / rows);
  const radius = cell * 0.32;
  ctx.fillStyle = palette.mark;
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
  ctx.fillStyle = palette.ink;
  ctx.strokeStyle = palette.ink;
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

/** Pitch shapes centred on `cy`, at most `width` by `height` pixels. */
function drawToneShapes(ctx: CanvasRenderingContext2D, tones: readonly Tone[], cy: number, width: number, height: number): void {
  const drawing = drawTones(tones);
  const scale = Math.min(width / drawing.width, height / drawing.height);
  ctx.save();
  ctx.translate(CARD_PX / 2 - (drawing.width * scale) / 2, cy - (drawing.height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.strokeStyle = palette.ink;
  ctx.fillStyle = palette.ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  for (const y of drawing.guides) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(drawing.width, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.lineWidth = 8;
  for (const points of drawing.shapes) {
    ctx.beginPath();
    if (points.length === 1) {
      ctx.arc(points[0][0], points[0][1], 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCaption(ctx: CanvasRenderingContext2D, text: string): void {
  const band = 56;
  ctx.fillStyle = palette.caption;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(0, CARD_PX - band, CARD_PX, band);
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.captionInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `38px "${FONT_FAMILY}", sans-serif`;
  ctx.fillText(text, CARD_PX / 2, CARD_PX - band / 2 + 2, CARD_PX - 16);
}

/** A basket with the things in it, three to a row. */
function drawBasket(ctx: CanvasRenderingContext2D, units: readonly string[]): void {
  const top = 78;
  ctx.strokeStyle = palette.mark;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(10, top);
  ctx.lineTo(CARD_PX - 10, top);
  ctx.lineTo(CARD_PX - 20, CARD_PX - 16);
  ctx.lineTo(20, CARD_PX - 16);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CARD_PX / 2, top, 70, 58, 0, Math.PI, 0);
  ctx.stroke();
  const size = 68;
  const rows = Math.ceil(units.length / 3);
  units.forEach((url, i) => {
    const image = images.get(url)?.image;
    if (!image || !cardImageReady(url)) return;
    const row = Math.floor(i / 3);
    const inRow = Math.min(3, units.length - row * 3);
    const x = CARD_PX / 2 + ((i % 3) - inRow / 2) * size;
    ctx.drawImage(image, x, (top + CARD_PX - 16) / 2 + (row - rows / 2) * size, size, size);
  });
}

/** Text lines around `cy`, shrunk to fit the card's width. */
function drawLines(ctx: CanvasRenderingContext2D, lines: readonly string[], cy: number, size: number): void {
  ctx.fillStyle = palette.ink;
  lines.forEach((line, i) => {
    ctx.font = `${size}px "${FONT_FAMILY}", sans-serif`;
    const fit = Math.min(size, (size * (CARD_PX - 24)) / ctx.measureText(line).width);
    ctx.font = `${fit}px "${FONT_FAMILY}", sans-serif`;
    ctx.fillText(line, CARD_PX / 2, cy + (i - (lines.length - 1) / 2) * size * 1.15);
  });
}

function drawBack(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = palette.mark;
  ctx.fillRect(0, 0, CARD_PX, CARD_PX);
  ctx.strokeStyle = palette.onMark;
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
    ctx.strokeStyle = i === next ? palette.mark : palette.ink;
    ctx.setLineDash(i === next ? [8, 6] : []);
    ctx.strokeRect(x, top, box, box);
    if (items[i] && fontLoaded) {
      ctx.fillStyle = palette.ink;
      ctx.fillText(items[i], x + box / 2, top + box / 2 + 3);
    }
  }
  ctx.setLineDash([]);
}

let drop: Path2D | undefined;

/** The Color Conflict question on its own grey sheet, as ColorPrompt.vue. */
function drawColorPrompt(ctx: CanvasRenderingContext2D, art: Extract<CardArt, { kind: 'color' }>): void {
  ctx.fillStyle = COLOR_SHEET.sheet;
  ctx.fillRect(0, 0, CARD_PX, CARD_PX);
  if (!fontLoaded) return;
  const side = 60;
  ctx.lineWidth = 3;
  COLOR_RULES.forEach((rule, i) => {
    const x = CARD_PX / 2 + (i - 1) * (side + 12) + 6;
    const y = 10;
    const on = rule === art.rule;
    ctx.beginPath();
    ctx.roundRect(x, y, side, side, 10);
    ctx.fillStyle = COLOR_SHEET.signOn;
    ctx.strokeStyle = COLOR_SHEET.signOff;
    if (on) ctx.fill();
    else ctx.stroke();
    ctx.fillStyle = on ? COLOR_SHEET.onSign : COLOR_SHEET.signOff;
    if (rule === 'word') {
      ctx.font = `40px "${FONT_FAMILY}", sans-serif`;
      ctx.fillText(RULE_SIGN_CHARACTER, x + side / 2, y + side / 2 + 2);
      return;
    }
    drop ??= new Path2D(RULE_SIGN_DROP);
    ctx.save();
    ctx.translate(x + side / 2 - 21, y + side / 2 - 21);
    ctx.scale(42 / 24, 42 / 24);
    ctx.fill(drop);
    ctx.restore();
  });
  const cy = art.pinyin ? 144 : 164;
  ctx.fillStyle = art.paint ?? COLOR_SHEET.plain;
  ctx.strokeStyle = COLOR_SHEET.edge;
  ctx.lineJoin = 'round';
  if (!art.word) {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(CARD_PX / 2, cy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (art.rest) {
    ctx.font = `104px "${FONT_FAMILY}", sans-serif`;
    ctx.fillText(art.word, CARD_PX / 2 - 54, cy);
    ctx.globalAlpha = 0.4;
    ctx.fillText(art.rest, CARD_PX / 2 + 54, cy);
    ctx.globalAlpha = 1;
  } else {
    ctx.font = `132px "${FONT_FAMILY}", sans-serif`;
    ctx.lineWidth = 8;
    ctx.strokeText(art.word, CARD_PX / 2, cy);
    ctx.fillText(art.word, CARD_PX / 2, cy);
  }
  if (art.pinyin) {
    ctx.fillStyle = COLOR_SHEET.signOn;
    ctx.font = `38px "${FONT_FAMILY}", sans-serif`;
    ctx.fillText(art.pinyin, CARD_PX / 2, CARD_PX - 32);
  }
}

/** The tile's accent edge, as 2D: a base line (HUD) or an outline (classic). */
function drawEdge(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = palette.line;
  if (palette.edge === 'underline') {
    ctx.fillRect(0, CARD_PX - 8, CARD_PX, 8);
    return;
  }
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, CARD_PX - 6, CARD_PX - 6);
}

/** `seconds` is the time in a demonstration; by default its last frame. */
export function drawCard(ctx: CanvasRenderingContext2D, art: CardArt, seconds = Infinity): void {
  ctx.fillStyle = palette.tile;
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
    case 'demonstration': {
      const demo = loadedDemonstration(art.url);
      if (demo) drawDemonstration(ctx, demo, 8, 8, CARD_PX - 16, seconds);
      break;
    }
    case 'emoji':
      ctx.font = '150px sans-serif';
      ctx.fillText(art.text, CARD_PX / 2, CARD_PX / 2 + 8);
      break;
    case 'hanzi': {
      if (!fontLoaded) break;
      const lines = art.text.split('\n');
      const longest = Math.max(...lines.map((line) => line.length));
      const size = (longest <= 1 ? 160 : longest === 2 ? 104 : lines.length > 1 ? Math.min(72, 236 / longest) : 72) * (art.tones ? 0.62 : 1);
      ctx.fillStyle = palette.ink;
      ctx.font = `${size}px "${FONT_FAMILY}", sans-serif`;
      const middle = art.tones ? 66 : art.pinyin ? CARD_PX / 2 - 22 : CARD_PX / 2 + 6;
      lines.forEach((line, i) => ctx.fillText(line, CARD_PX / 2, middle + (i - (lines.length - 1) / 2) * size * 1.2));
      if (art.tones) drawToneShapes(ctx, art.tones, art.pinyin ? 158 : 178, 200, art.pinyin ? 76 : 110);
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
    case 'tone':
      drawToneShapes(ctx, art.tones, CARD_PX / 2, 216, 150);
      break;
    case 'color':
      drawColorPrompt(ctx, art);
      break;
    case 'sound':
      drawSpeaker(ctx, art.pinyin ? CARD_PX / 2 - 26 : CARD_PX / 2);
      if (art.pinyin && fontLoaded) {
        // An order has a line for each part.
        const lines = art.pinyin.split(', ');
        drawLines(ctx, lines, CARD_PX - (lines.length > 1 ? 48 : 40), lines.length > 1 ? 30 : 40);
      }
      break;
    case 'order': {
      if (!fontLoaded) break;
      const lines = art.hanzi.split('，');
      drawLines(ctx, lines, art.pinyin ? 96 : CARD_PX / 2, 64);
      if (art.pinyin) drawLines(ctx, art.pinyin.split(', '), CARD_PX - 54, 30);
      break;
    }
    case 'basket':
      drawBasket(ctx, art.units);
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
  if (art.kind !== 'back' && art.kind !== 'color') drawEdge(ctx);
  if ('caption' in art && art.caption && fontLoaded) drawCaption(ctx, art.caption);
}
