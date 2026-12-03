// Canvas art for AR activity cards: temporary placeholders until the Poly
// Pizza models and reviewed pictures are present (ADR 0006). Mirrors the 2D
// ConceptVisual rules: a picture card is never text (emoji stand-in or a
// counted set of dots); a written card shows Hanzi and optional pinyin.
import type { ExerciseConcept } from '../../../content/registry.js';

export type CardArt =
  | { kind: 'emoji'; text: string }
  | { kind: 'dots'; count: number }
  | { kind: 'hanzi'; text: string; pinyin?: string }
  | { kind: 'sound'; pinyin?: string }
  | { kind: 'blank' };

export const CARD_PX = 256;
const INK = '#223a30';
const PAPER = '#f5f1e6';
const DOT = '#bc8a4c';
const FONT_FAMILY = 'AVMT SC AR';

/** The referent of a concept, as a picture card. */
export function pictureArt(concept: ExerciseConcept, quantity?: number): CardArt {
  const count = quantity ?? (concept.placeholder || concept.image ? undefined : concept.quantity);
  if (count !== undefined) return { kind: 'dots', count };
  if (concept.placeholder) return { kind: 'emoji', text: concept.placeholder };
  return { kind: 'blank' };
}

export const writtenArt = (concept: ExerciseConcept, pinyin: boolean): CardArt =>
  pinyin ? { kind: 'hanzi', text: concept.hanzi, pinyin: concept.pinyin } : { kind: 'hanzi', text: concept.hanzi };

export const artKey = (art: CardArt): string => JSON.stringify(art);

let fontReady: Promise<void> | null = null;

/** Registers the bundled CJK subset for canvas text once per page. */
export function loadCardFont(url: string): Promise<void> {
  fontReady ??= (async () => {
    const face = new FontFace(FONT_FAMILY, `url(${url})`);
    await face.load();
    document.fonts.add(face);
  })().catch((error: unknown) => {
    fontReady = null;
    throw error;
  });
  return fontReady;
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

export function drawCard(ctx: CanvasRenderingContext2D, art: CardArt): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_PX, CARD_PX);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  switch (art.kind) {
    case 'dots':
      drawDots(ctx, art.count);
      break;
    case 'emoji':
      ctx.font = '150px sans-serif';
      ctx.fillText(art.text, CARD_PX / 2, CARD_PX / 2 + 8);
      break;
    case 'hanzi': {
      const size = art.text.length <= 1 ? 160 : art.text.length === 2 ? 104 : 72;
      ctx.fillStyle = INK;
      ctx.font = `${size}px "${FONT_FAMILY}", sans-serif`;
      ctx.fillText(art.text, CARD_PX / 2, art.pinyin ? CARD_PX / 2 - 22 : CARD_PX / 2 + 6);
      if (art.pinyin) {
        ctx.font = `38px "${FONT_FAMILY}", sans-serif`;
        ctx.fillText(art.pinyin, CARD_PX / 2, CARD_PX - 40);
      }
      break;
    }
    case 'sound':
      drawSpeaker(ctx, art.pinyin ? CARD_PX / 2 - 26 : CARD_PX / 2);
      if (art.pinyin) {
        ctx.fillStyle = INK;
        ctx.font = `40px "${FONT_FAMILY}", sans-serif`;
        ctx.fillText(art.pinyin, CARD_PX / 2, CARD_PX - 40);
      }
      break;
    case 'blank':
      break;
  }
}
