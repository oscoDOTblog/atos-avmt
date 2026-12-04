// Conversion of hanzi-writer-data character files into AVMT stroke files
// (ADR 0011). Pure: the CLI in scripts/content-strokes.ts does the I/O.
//
// Source: a 1024-unit box, y up, top edge at y = 900, bottom at y = -124
// (Make Me a Hanzi's convention). AVMT medians use the writing square of the
// input contract: x and y in [0, 1], origin top-left, y down. Outlines stay in
// source units; CharacterStrokes documents how to draw them.
import type { CharacterStrokes, Point } from '../../src/core/writing/evaluate.js';

export const PACKAGE = 'hanzi-writer-data';
export const VERSION = '2.0.1';
/** npm's published integrity of the pinned tarball. */
export const INTEGRITY = 'sha512-nbQwM+MaryGoq7pBMIZLCd3lFq03nXuJuwku1+6UbjL58uU+9OULVcMkoNvNuJSoIV7f1bbPRfD4D/LQa5S7qg==';
/** The package's licence text, copied unaltered next to the output. */
export const LICENSE_FILE = 'ARPHICPL.TXT';
/** SHA-256 of the pinned licence text. */
export const LICENSE_SHA256 = '5590533436c70f10f2f524ee61456238c290175c6662fbe1c700b5f038a6d328';
/** Bump with any change to the conversion, so each file's notice says when it was modified. */
export const CONVERSION_DATE = '2026-12-03';

const BOX = 1024;
const TOP = 900;

export interface HanziWriterCharacter {
  strokes: string[];
  medians: number[][][];
}

/** The stroke file AVMT serves: CharacterStrokes plus the licence notice. */
export interface StrokeFile extends CharacterStrokes {
  notice: string;
  origin: string;
}

export const NOTICE =
  `Derived from ${PACKAGE} ${VERSION} (data from Make Me a Hanzi, from Arphic Technology's AR PL fonts), ` +
  `licensed under the Arphic Public License: see ${LICENSE_FILE} in this folder. ` +
  `Modified by AVMT (npm run content:strokes) on ${CONVERSION_DATE}: stroke medians rescaled from the ` +
  `1024-unit, y-up source box to the unit square with y down, rounded to 4 decimals; outlines unchanged; ` +
  `fields renamed and this notice added. The modified files are freely available under the same licence ` +
  `at https://github.com/oscodotblog/atos-avmt.`;

const round = (value: number) => Math.round(value * 10_000) / 10_000;

export function toUnitSquare([x, y]: readonly number[]): Point {
  return [round(x / BOX), round((TOP - y) / BOX)];
}

export function isHanziWriterCharacter(value: unknown): value is HanziWriterCharacter {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.strokes) &&
    v.strokes.every((s) => typeof s === 'string' && s.length > 0) &&
    Array.isArray(v.medians) &&
    v.medians.length === v.strokes.length &&
    v.medians.every(
      (m) => Array.isArray(m) && m.length >= 2 && m.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)),
    )
  );
}

/** Converts one source file; throws if it is malformed or its stroke count differs from the catalog's. */
export function convertCharacter(character: string, source: unknown, expectedStrokes: number): StrokeFile {
  if (!isHanziWriterCharacter(source)) throw new Error(`${character}: not a ${PACKAGE} character file`);
  if (source.strokes.length !== expectedStrokes) {
    throw new Error(`${character}: ${PACKAGE} has ${source.strokes.length} strokes, the catalog ${expectedStrokes}`);
  }
  return {
    notice: NOTICE,
    origin: `${PACKAGE}@${VERSION}`,
    character,
    strokes: source.strokes.map((outline, i) => ({ median: source.medians[i].map(toUnitSquare), outline })),
  };
}

/** Stable JSON for the stroke file: one stroke per line, so diffs stay readable. */
export function serializeStrokeFile(file: StrokeFile): string {
  const strokes = file.strokes.map((s) => `    ${JSON.stringify(s)}`).join(',\n');
  return (
    `{\n  "notice": ${JSON.stringify(file.notice)},\n  "origin": ${JSON.stringify(file.origin)},\n` +
    `  "character": ${JSON.stringify(file.character)},\n  "strokes": [\n${strokes}\n  ]\n}\n`
  );
}
