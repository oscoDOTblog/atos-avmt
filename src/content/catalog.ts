// The authored content catalog. Data lives in ./data; validation in
// validate.ts (`npm run content:validate`).
import { ASSETS } from './data/assets.js';
import { CHARACTERS } from './data/characters.js';
import { LESSONS } from './data/lessons.js';
import { LICENSES } from './data/licenses.js';
import { VOCABULARY } from './data/vocabulary.js';
import { PHRASES } from './data/phrases.js';
import { ORDERS, STOCK } from './data/orders.js';
import type { ContentSource } from './schema.js';

export const CONTENT: ContentSource = {
  licenses: LICENSES,
  assets: ASSETS,
  characters: CHARACTERS,
  vocabulary: VOCABULARY,
  phrases: PHRASES,
  orders: ORDERS,
  stock: STOCK,
  lessons: LESSONS,
};
