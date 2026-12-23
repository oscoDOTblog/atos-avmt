// Content packs (ADR 0018): a lesson's packs hold every file it can ask for.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content/catalog';
import { buildPacks, packsFor } from '../../src/content/packs';
import { createRegistry } from '../../src/content/registry';
import type { ContentSource } from '../../src/content/schema';
import { knownBeforeSteps, stepKey } from '../../src/core/curriculum/introductions';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const measure = (path: string) => {
  const data = readFileSync(join(process.cwd(), 'public', path));
  return { sha256: sha256(data), bytes: data.length };
};
const build = (source: ContentSource = CONTENT, measured = measure) => buildPacks(source, { measure: measured, sha256, release: false });
const paths = (packs: ReturnType<typeof build>['packs']) => packs.flatMap((p) => p.files.map((f) => f.path));

describe('content packs', () => {
  const built = build();

  it('covers everything each lesson can show or play, in both modes', () => {
    const registry = createRegistry(CONTENT);
    const known = knownBeforeSteps(CONTENT.lessons);
    for (const lesson of CONTENT.lessons) {
      const files2d = new Set(paths(packsFor(built.packs, lesson.id, '2d')));
      const filesAr = new Set(paths(packsFor(built.packs, lesson.id, 'ar')));
      for (const step of lesson.steps) {
        // Anything introduced earlier may be offered as a distractor.
        const earlier = [...(known.get(stepKey(lesson.id, step.id)) ?? [])].map((k) => k.split('#')[0]);
        const concepts = new Set([...earlier, ...[...step.introduces, ...step.practices].map((r) => r.conceptId)]);
        for (const id of concepts) {
          const c = registry.exercise(id);
          const wanted = [c.audio, c.image, c.fallbackImage, c.demonstration].filter((p) => p !== undefined);
          if (step.activityId === 'stroke-master' && step.introduces.concat(step.practices).some((r) => r.conceptId === id)) wanted.push(registry.strokes(id) as string);
          for (const path of wanted) {
            expect(files2d, `${step.id} ${path}`).toContain(path.slice(1));
            expect(filesAr, `${step.id} ${path}`).toContain(path.slice(1));
          }
          if (c.model) expect(filesAr, `${step.id} ${c.model}`).toContain(c.model.slice(1));
        }
      }
    }
  });

  it('never gives a 2D learner AR files, and lists each file once', () => {
    for (const lesson of CONTENT.lessons) {
      const flat = packsFor(built.packs, lesson.id, '2d');
      expect(flat.every((p) => p.modes.includes('2d'))).toBe(true);
      expect(paths(flat).filter((p) => p.endsWith('.glb'))).toEqual([]);
    }
    const all = paths(built.packs);
    expect(new Set(all).size).toBe(all.length);
  });

  it('records real sizes and hashes, and ships the licence text with stroke data', () => {
    for (const pack of built.packs) {
      expect(pack.bytes).toBe(pack.files.reduce((sum, f) => sum + f.bytes, 0));
      for (const f of pack.files) expect({ sha256: f.sha256, bytes: f.bytes }, f.path).toEqual(measure(f.path));
    }
    const day1 = built.packs[0];
    expect(day1.files.map((f) => f.path)).toContain('assets/strokes/ARPHICPL.TXT');
    expect(day1.files.find((f) => f.assetId === 'strokes.4e00')?.author).toContain('Arphic');
  });

  it('keeps the first lesson inside the download budgets (TESTING §1)', () => {
    const bytes = (mode: '2d' | 'ar') => packsFor(built.packs, CONTENT.lessons[0].id, mode).reduce((sum, p) => sum + p.bytes, 0);
    expect(bytes('2d')).toBeLessThanOrEqual(10 * 1024 * 1024);
    expect(bytes('ar') - bytes('2d')).toBeLessThanOrEqual(25 * 1024 * 1024);
  });

  it('changes only the version of the pack whose file changed', () => {
    expect(build().manifest).toEqual(built.manifest);
    const changed = build(CONTENT, (path) => (path === 'assets/models/cat.glb' ? { sha256: 'f'.repeat(64), bytes: 1 } : measure(path)));
    const moved = changed.manifest.packs.filter((p, i) => p.version !== built.manifest.packs[i].version);
    expect(moved.map((p) => p.id)).toEqual(['pack.foundations-02.ar']);
    expect(changed.manifest.version).not.toBe(built.manifest.version);
  });

  it('reports planned assets instead of packing them', () => {
    const source = structuredClone(CONTENT) as ContentSource;
    Object.assign(source.assets.find((a) => a.id === 'model.tea')!, { status: 'planned' });
    const partial = build(source);
    const missing = built.planned; // Clips still to be generated; content.test.ts lists them.
    expect(missing).not.toContain('model.tea');
    expect([...partial.planned].sort()).toEqual([...missing, 'model.tea'].sort());
    expect(paths(partial.packs)).not.toContain('assets/models/tea.glb');
  });
});
