import type { License } from '../schema.js';

// Only licences that allow redistribution in a static app are accepted.
// Poly Pizza lists models as CC0 or CC-BY; anything else is rejected.
export const LICENSES: readonly License[] = [
  { id: 'CC0-1.0', name: 'CC0 1.0 Universal', url: 'https://creativecommons.org/publicdomain/zero/1.0/', attribution: false },
  { id: 'CC-BY-3.0', name: 'Creative Commons Attribution 3.0', url: 'https://creativecommons.org/licenses/by/3.0/', attribution: true },
  { id: 'CC-BY-4.0', name: 'Creative Commons Attribution 4.0', url: 'https://creativecommons.org/licenses/by/4.0/', attribution: true },
  { id: 'AWS-Polly-output', name: 'Amazon Polly generated speech (AWS Service Terms)', url: 'https://aws.amazon.com/service-terms/', attribution: false },
  { id: 'AVMT-original', name: 'Original AVMT project asset', url: 'https://github.com/oscodotblog/atos-avmt', attribution: false },
  // The owner's flashcard pictures, made with an AI image tool for dtp-manny (ADR 0008).
  { id: 'Owner-generated', name: "Owner's own artwork from dtp-manny (AI image tool)", url: 'https://github.com/oscodotblog/dtp-manny/blob/824ed93/artwork/flashcard-retro-prompts.md', attribution: false },
  // Stroke outlines and medians derived from Arphic's AR PL fonts via Make Me
  // a Hanzi and hanzi-writer-data (ADR 0011). Copies keep ARPHICPL.TXT and a
  // notice in each modified file; modified data stays freely available.
  { id: 'Arphic-PL', name: 'Arphic Public License', url: 'https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT', attribution: true },
];
