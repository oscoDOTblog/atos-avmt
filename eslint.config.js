// ESLint flat config (docs/TESTING.md §2: `npm run lint`). Recommended rules
// for TypeScript and Vue, plus the client/core import boundaries from
// docs/ARCHITECTURE.md §1.1 (also asserted by tests/unit/boundaries.test.ts).
import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const sdk = ['@iwsdk/*', 'three', 'three/*', '@pmndrs/*', 'virtual:*'];

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'test-results/**',
      'playwright-report/**',
      '.iwsdk/**',
      // Installed agent skills, kept as published (skills-lock.json).
      '.agents/skills/**',
      // iwsdk-agent-kit managed tooling (not project code).
      'scripts/*.mjs',
      '!scripts/subset-cjk-font.mjs',
      '!scripts/generate-icons.mjs',
      '!scripts/serve-static.mjs',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'vue/multi-word-component-names': 'off',
      // Formatting is not enforced by lint in this project.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/attributes-order': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['scripts/**', '.agents/skills/audit-xr-glb/scripts/glb-budget.mjs', 'tests/**', '*.config.ts', 'src/pwa/build-plugin.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Playwright evaluates this file as a function expression.
    files: ['.agents/skills/audit-xr-glb/scripts/render.js'],
    rules: { '@typescript-eslint/no-unused-expressions': 'off' },
  },
  {
    files: ['src/pwa/service-worker.js'],
    languageOptions: {
      globals: { ...globals.serviceworker, __AVMT_SW_PRECACHE__: 'readonly' },
    },
  },
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [...sdk, 'vue', '**/clients/**', '**/shared/**', '**/app/**', '**/content/**'] },
      ],
    },
  },
  {
    // Content is data plus pure validation: it may use core contracts only.
    files: ['src/content/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...sdk, 'vue', '**/clients/**', '**/shared/**', '**/app/**'] }],
    },
  },
  {
    files: ['src/clients/web/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...sdk, '**/clients/ar/**', '../ar/**'] }],
    },
  },
  {
    // The one web file that draws 3D, loaded on demand (ADR 0021). Never the XR engine.
    files: ['src/clients/web/viewer/object-viewer.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['@iwsdk/*', '@pmndrs/*', 'virtual:*', '**/clients/ar/**', '../ar/**'] }],
    },
  },
  {
    files: ['src/clients/ar/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['vue', '**/clients/web/**', '../web/**'] }],
    },
  },
);
