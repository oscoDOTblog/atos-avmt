// Copy that only the AR panel shows (the workstation controls and AR notes).
// Everything the two clients share lives in src/app/screen-copy.ts. Kept
// SDK-free so the AR charset test can read it.
import type { BilingualText, RouteId } from '../../../app/routes.js';

export const AR_COPY = {
  recenter: { zh: '居中', en: 'Recenter' },
  desk: { zh: '放到桌面', en: 'Desk' },
  cancel: { zh: '取消', en: 'Cancel' },
  sound: { zh: '声音', en: 'Sound' },
  exitAr: { zh: '退出', en: 'Exit AR' },
  floating: { zh: '漂浮', en: 'Floating' },
  onDesk: { zh: '桌面', en: 'On desk' },
  findingDesk: { zh: '寻找桌面', en: 'Finding a desk' },
  confirmDesk: { zh: '按扳机确认', en: 'Trigger to confirm' },
  ok: { zh: '好的', en: 'OK' },
  skip: { zh: '跳过', en: 'Skip' },
  size: { zh: '大小', en: 'Size' },
  height: { zh: '高度', en: 'Height' },
  thisDevice: { zh: '本设备', en: 'This device' },
  tutorialDone: { zh: '教程完成', en: 'Tutorial complete' },
  tutorialSkipped: { zh: '已跳过教程', en: 'Tutorial skipped' },
  unavailable: { zh: '这个练习暂时不可用', en: 'Not available' },
  /** Routes whose screen exists only in 2D for now (ADR 0014). */
  inTwoD: { zh: '请在二维模式中使用。', en: 'Available in 2D mode.' },
  twoDOnly: new Set<RouteId>(['writing']),
} as const satisfies Record<string, BilingualText | Set<RouteId>>;

/** Full-width punctuation the AR font atlas does not carry, as ASCII. */
const PUNCTUATION: Record<string, string> = {
  '？': '?',
  '！': '!',
  '：': ': ',
  '；': '; ',
  '，': ', ',
  '、': ', ',
  '。': '. ',
  '（': ' (',
  '）': ') ',
  '–': '-',
  '—': '-',
  '…': '...',
};

/** Panel text with ASCII punctuation (the spatial font has only those glyphs). */
export function panelText(text: string): string {
  return text
    .replace(/[？！：；，、。（）–—…]/g, (ch) => PUNCTUATION[ch])
    .replace(/ +/g, ' ')
    .replace(/ ([).,:;?!])/g, '$1')
    .trim();
}
