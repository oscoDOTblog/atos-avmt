// Content commands (docs/CONTENT_GUIDE.md §4.1), run with vite-node:
//   npm run content:validate             errors fail; draft work is reported as pending
//   npm run content:validate -- --release pending items fail too
//   npm run content:report               counts, coverage and review status
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT } from '../src/content/catalog.js';
import { validateContent, type Issue } from '../src/content/validate.js';

const [command = 'validate', ...flags] = process.argv.slice(2).filter((a) => a !== '--');
const release = flags.includes('--release');
const publicDir = join(process.cwd(), 'public');
const issues = validateContent(CONTENT, { release, fileExists: (path) => existsSync(join(publicDir, path)) });

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

function summarize(level: Issue['level']): void {
  const list = issues.filter((i) => i.level === level);
  const byCode = groupBy(list, (i) => i.code);
  console.log(`${level}: ${list.length}`);
  for (const [code, items] of byCode) {
    const shown = level === 'pending' ? items.slice(0, 3) : items;
    console.log(`  ${code} (${items.length})`);
    for (const i of shown) console.log(`    ${i.id}: ${i.message}`);
    if (shown.length < items.length) console.log(`    … ${items.length - shown.length} more`);
  }
}

if (command === 'report') {
  const count = <T>(items: readonly T[], key: (item: T) => string) =>
    Object.fromEntries([...groupBy(items, key)].map(([k, v]) => [k, v.length]));
  console.log('Lessons:', CONTENT.lessons.map((l) => `day ${l.day} ${l.titleZh} (${l.steps.length} steps)`).join(', '));
  console.log('Vocabulary:', CONTENT.vocabulary.length, count(CONTENT.vocabulary, (v) => v.review.status));
  console.log('Characters:', CONTENT.characters.length, `writable ${CONTENT.characters.filter((c) => c.writingEnabled).length}`, count(CONTENT.characters, (c) => c.review.status));
  console.log('Assets:', CONTENT.assets.length, count(CONTENT.assets, (a) => `${a.kind}/${a.status}`));
  console.log('Release targets (V1_IMPLEMENTATION §1.1): 100 vocabulary, 50 writable characters, 20 phrases, ~30 models');
}
summarize('error');
summarize('pending');
summarize('warning');
const errors = issues.filter((i) => i.level === 'error').length;
console.log(errors ? `content: ${errors} error(s)` : `content: OK${release ? ' for release' : ' (draft content allowed)'}`);
process.exit(errors ? 1 : 0);
