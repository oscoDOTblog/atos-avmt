// Mandarin Market orders (ADR 0027). Only the amount, the measure word and the
// noun are authored; the text is put together from the words themselves, so
// it cannot drift from what the learner was taught. Draft until reviewed.
import type { MarketLine, StockItem } from '../../core/activities/market.js';
import type { OrderItem } from '../schema.js';
import { VOCABULARY } from './vocabulary.js';

const word = (key: string) => {
  const found = VOCABULARY.find((v) => v.id === `vocab.${key}`);
  if (!found) throw new RangeError(`Unknown word ${key}`);
  return found;
};

/** 两, not 二, before a measure word. */
const NUMBER: Readonly<Record<number, string>> = { 1: 'one', 2: 'pair', 3: 'three', 4: 'four' };

type Part = [quantity: number, measure: 'piece' | 'cup' | 'bottle' | 'volume', noun: string];

/** What the learner sees for a noun: water comes in the cup and the bottle that taught 杯 and 瓶. */
const itemOf = (measure: string, noun: string) => (noun === 'water' ? measure : noun);

/** 一 is said with a rising tone before a falling one (yí gè) and a falling one before the rest (yì bēi). */
function spoken(number: string, measure: string): string {
  if (number !== 'one') return word(number).pinyin;
  return /[àèìòùǜ]/.test(word(measure).pinyin) ? 'yí' : 'yì';
}

function order(key: string, ...parts: Part[]): OrderItem {
  return {
    id: `order.${key}`,
    hanzi: parts.map(([n, measure, noun]) => word(NUMBER[n]).hanzi + word(measure).hanzi + word(noun).hanzi).join('，'),
    pinyin: parts.map(([n, measure, noun]) => `${spoken(NUMBER[n], measure)} ${word(measure).pinyin} ${word(noun).pinyin}`).join(', '),
    audioId: `audio.order-${key}`,
    lines: parts.map<MarketLine>(([quantity, measure, noun]) => ({
      item: word(itemOf(measure, noun)).id,
      noun: word(noun).id,
      quantity,
      number: word(NUMBER[quantity]).id,
      measure: word(measure).id,
    })),
    review: { status: 'draft' },
  };
}

export const ORDERS: readonly OrderItem[] = [
  order('one-apple', [1, 'piece', 'apple']),
  order('two-eggs', [2, 'piece', 'egg']),
  order('three-oranges', [3, 'piece', 'orange']),
  order('four-bread', [4, 'piece', 'bread']),
  order('two-teas', [2, 'cup', 'tea']),
  order('one-cup-water', [1, 'cup', 'water']),
  order('one-bottle-water', [1, 'bottle', 'water']),
  order('two-books', [2, 'volume', 'book']),
  order('apple-teas', [1, 'piece', 'apple'], [2, 'cup', 'tea']),
  order('bread-water', [2, 'piece', 'bread'], [1, 'bottle', 'water']),
  order('eggs-water', [3, 'piece', 'egg'], [2, 'cup', 'water']),
  order('book-oranges', [1, 'volume', 'book'], [2, 'piece', 'orange']),
];

/** Everything a stall can sell. */
export const STOCK: readonly StockItem[] = [
  ...['apple', 'banana', 'tea', 'book', 'rice', 'bread', 'milk', 'egg', 'orange'].map((key) => ({ item: word(key).id, noun: word(key).id })),
  ...['cup', 'bottle'].map((key) => ({ item: word(key).id, noun: word('water').id })),
];
