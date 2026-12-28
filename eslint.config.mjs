import js from '@eslint/js';

const browser = Object.fromEntries(['fetch', 'AbortSignal', 'Intl', 'self', 'caches', 'clients', 'URL', 'Response', 'console', 'setTimeout'].map(k => [k, 'readonly']));
const node = Object.fromEntries(['process', 'console', 'URL', 'Buffer', 'setTimeout', 'fetch', 'Response', 'window', 'document', 'location', 'localStorage', 'speechSynthesis', 'innerWidth', 'structuredClone', 'navigator', 'PushManager', 'scrollTo', 'scrollY'].map(k => [k, 'readonly']));

export default [
  js.configs.recommended,
  {rules: {'no-unused-vars': ['error', {argsIgnorePattern: '^_'}], 'prefer-const': 'error', eqeqeq: ['error', 'smart'], 'no-var': 'error'}},
  {files: ['src/agent/**', 'sw.js'], languageOptions: {globals: browser}},
  {files: ['tests/**', 'evals/**', 'tools/**', '*.mjs'], languageOptions: {globals: node}},
  {ignores: ['index.html', 'src/js/**', 'node_modules/**', 'test-results/**']}, // src/js is one script in pieces: the build checks its syntax and the tests its behaviour
];
