// Route table (docs/V1_IMPLEMENTATION.md §2.2). Labels are Mandarin first,
// English second. M1 has no curriculum, so learning routes are locked with an
// explanation instead of placeholder content or fake scores.

export type RouteId =
  | 'home'
  | 'foundations'
  | 'training'
  | 'practice'
  | 'writing'
  | 'assessment'
  | 'progress'
  | 'settings'
  | 'tutorial';

export interface BilingualText {
  zh: string;
  en: string;
}

export interface RouteDef {
  id: RouteId;
  path: string;
  label: BilingualText;
  /** Locked routes render an explanation and are marked in navigation. */
  locked: BilingualText | null;
}

export const ROUTES: readonly RouteDef[] = [
  { id: 'home', path: '/', label: { zh: '主页', en: 'Home' }, locked: null },
  {
    id: 'foundations',
    path: '/foundations',
    label: { zh: '入门学习', en: 'Foundations' },
    locked: { zh: '课程尚未开放。', en: 'Lessons are not available yet.' },
  },
  {
    id: 'training',
    path: '/training',
    label: { zh: '每日训练', en: 'Daily Training' },
    locked: {
      zh: '完成第一课后开放。',
      en: 'Unlocks after your first Foundations lesson.',
    },
  },
  {
    id: 'practice',
    path: '/practice',
    label: { zh: '自由练习', en: 'Free Practice' },
    locked: {
      zh: '学过的活动会出现在这里。',
      en: 'Activities you have learned will appear here.',
    },
  },
  { id: 'writing', path: '/writing', label: { zh: '书写练习', en: 'Writing Practice' }, locked: null },
  {
    id: 'assessment',
    path: '/assessment',
    label: { zh: '能力测试', en: 'Skill Assessment' },
    locked: {
      zh: '完成课程后开放每周测试。',
      en: 'The weekly assessment unlocks after you complete lessons.',
    },
  },
  { id: 'progress', path: '/progress', label: { zh: '学习进度', en: 'Progress' }, locked: null },
  { id: 'settings', path: '/settings', label: { zh: '设置', en: 'Settings' }, locked: null },
  { id: 'tutorial', path: '/tutorial', label: { zh: '操作教程', en: 'Controls Tutorial' }, locked: null },
];

const HOME = ROUTES[0];

export function routeById(id: RouteId): RouteDef {
  return ROUTES.find((route) => route.id === id) ?? HOME;
}

/** Resolves a pathname (trailing slash tolerated); null when unknown. */
export function resolvePath(pathname: string): RouteDef | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return ROUTES.find((route) => route.path === normalized) ?? null;
}
