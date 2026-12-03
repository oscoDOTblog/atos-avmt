// Bilingual UI strings shared by several 2D screens.
import type { OnboardingStatus } from '../../shared/storage/onboarding.js';
import type { ColorScheme } from '../../shared/storage/settings.js';

export const TUTORIAL_STATUS_LABEL: Record<OnboardingStatus, string> = {
  'not-started': '未开始 / Not started',
  'in-progress': '进行中 / In progress',
  skipped: '已跳过 / Skipped',
  completed: '已完成 / Completed',
};

/**
 * 2D colour scheme presets. `primary` and `secondary` are display swatches
 * only; the full palettes live in theme.css and are contrast-checked by
 * tests/e2e/theme.spec.ts.
 */
export const COLOR_SCHEME_OPTIONS: ReadonlyArray<{
  id: ColorScheme;
  zh: string;
  en: string;
  detail: string;
  primary: string;
  secondary: string;
  /** Browser UI colour (meta theme-color). */
  chrome: string;
}> = [
  {
    id: 'sao',
    zh: '琥珀',
    en: 'Amber (SAO)',
    detail: '琥珀色配炭灰 / Amber on charcoal',
    primary: '#f5a800',
    secondary: '#2f2f33',
    chrome: '#2f2f33',
  },
  {
    id: 'jade',
    zh: '玉绿',
    en: 'Jade',
    detail: '玉绿配古铜 / Jade with bronze',
    primary: '#4e7258',
    secondary: '#8a6232',
    chrome: '#223a30',
  },
];
