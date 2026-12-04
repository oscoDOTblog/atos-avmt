// Stroke import (scripts/strokes/hanzi-writer.ts, ADR 0011) and the imported
// files: every writable character has stroke data matching its stroke count,
// the licence notice and the unaltered Arphic licence text.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content/catalog';
import STROKE_MANIFEST from '../../src/content/data/stroke-manifest.json';
import type { StrokeDataRecord } from '../../src/content/schema';
import {
  convertCharacter,
  LICENSE_FILE,
  LICENSE_SHA256,
  NOTICE,
  serializeStrokeFile,
  toUnitSquare,
  type StrokeFile,
} from '../../scripts/strokes/hanzi-writer';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const SOURCE = { strokes: ['M 0 0 Z', 'M 1 1 Z'], medians: [[[0, 900], [1024, 900]], [[512, -124], [512, 388]]] };

describe('hanzi-writer-data conversion', () => {
  it('flips the y-up 1024 box into the unit square with y down', () => {
    expect(toUnitSquare([0, 900])).toEqual([0, 0]);
    expect(toUnitSquare([1024, -124])).toEqual([1, 1]);
    expect(toUnitSquare([512, 388])).toEqual([0.5, 0.5]);
  });

  it('keeps stroke order and outlines, and adds the modification notice', () => {
    const file = convertCharacter('二', SOURCE, 2);
    expect(file.notice).toBe(NOTICE);
    expect(file.notice).toMatch(/Arphic Public License.*ARPHICPL\.TXT.*Modified by AVMT .* on \d{4}-\d{2}-\d{2}/);
    expect(file.strokes.map((s) => s.outline)).toEqual(SOURCE.strokes);
    expect(file.strokes[1].median).toEqual([[0.5, 1], [0.5, 0.5]]);
    expect(JSON.parse(serializeStrokeFile(file))).toEqual(file);
  });

  it('rejects a stroke count that differs from the catalog, and malformed files', () => {
    expect(() => convertCharacter('三', SOURCE, 3)).toThrow(/2 strokes, the catalog 3/);
    expect(() => convertCharacter('一', { strokes: ['M 0 0'], medians: [] }, 1)).toThrow(/not a hanzi-writer-data/);
    expect(() => convertCharacter('一', { strokes: ['M 0 0'], medians: [[[0, 0]]] }, 1)).toThrow();
  });
});

describe('imported stroke data', () => {
  const manifest = STROKE_MANIFEST as Record<string, StrokeDataRecord>;
  const writable = CONTENT.characters.filter((c) => c.writingEnabled);

  it('covers every writable character with a present asset that matches its stroke count', () => {
    expect(writable.length).toBeGreaterThan(0);
    for (const c of writable) {
      const asset = CONTENT.assets.find((a) => a.id === c.strokeAssetId);
      expect(asset, c.hanzi).toMatchObject({ kind: 'strokes', status: 'present', licenseId: 'Arphic-PL', strokeCount: c.strokeCount });
      const text = readFileSync(join('public', asset!.path), 'utf8');
      expect(sha256(text)).toBe(manifest[c.strokeAssetId!].sha256);
      const file = JSON.parse(text) as StrokeFile;
      expect(file).toMatchObject({ character: c.hanzi, notice: NOTICE, origin: 'hanzi-writer-data@2.0.1' });
      expect(file.strokes).toHaveLength(c.strokeCount!);
      for (const s of file.strokes) {
        expect(s.median.length).toBeGreaterThanOrEqual(2);
        expect(s.median.flat().every((v) => v >= 0 && v <= 1)).toBe(true);
      }
    }
  });

  it('ships the unaltered Arphic licence text beside the files', () => {
    expect(sha256(readFileSync(join('public/assets/strokes', LICENSE_FILE)))).toBe(LICENSE_SHA256);
  });
});
