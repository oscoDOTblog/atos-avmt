// Bilingual UI strings shared by several 2D screens.
import type { OnboardingStatus } from '../../shared/storage/onboarding.js';

export const TUTORIAL_STATUS_LABEL: Record<OnboardingStatus, string> = {
  'not-started': '未开始 / Not started',
  'in-progress': '进行中 / In progress',
  skipped: '已跳过 / Skipped',
  completed: '已完成 / Completed',
};

export { COLOR_SCHEME_OPTIONS, LIGHT_CHROME, type SchemeLook } from '../../shared/ui/schemes.js';
