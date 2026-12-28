import js from '@eslint/js';
import globals from 'globals';

/** Which layer can use which: each one knows only the ones before it. */
const LAYERS = ['lib', 'agent', 'demo', 'core', 'store', 'services', 'ui', 'features'];
const above = (layer) => LAYERS.slice(LAYERS.indexOf(layer) + 1);
const PURE = ['agent', 'demo', 'core'];

const layerRules = LAYERS.filter((layer) => above(layer).length).map((layer) => ({
  files: [`src/${layer}/**/*.js`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          { group: above(layer).map((name) => `**/${name}/**`), message: `${layer}/ cannot depend on an outer layer.` },
        ],
      },
    ],
  },
}));

export default [
  { ignores: ['index.html', 'node_modules/**', 'test-results/**'] },
  js.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      curly: ['error', 'multi-line'],
      eqeqeq: ['error', 'smart'],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-var': 'error',
      'object-shorthand': 'error',
      'one-var': ['error', 'never'],
      'prefer-const': 'error',
      'prefer-template': 'error',
    },
  },
  {
    files: ['src/**/*.js'],
    languageOptions: { globals: globals.browser },
    rules: {
      complexity: ['error', 20],
      'no-console': ['error', { allow: ['warn'] }], // services/error-log.js: noteError
      'id-length': [
        'error',
        { min: 2, properties: 'never', exceptions: ['$', '_', 'a', 'b', 'i', 'j', 'n', 'x', 'y'] },
      ],
      'max-depth': ['error', 4],
      'max-lines': ['error', 400],
      'max-lines-per-function': ['error', { max: 100, IIFEs: true }],
      'max-params': ['error', 5],
    },
  },
  { files: ['src/services/error-log.js'], rules: { 'no-console': 'off' } },
  { files: ['sw.js', 'clock/**/*.js', 'backup/**/*.js'], languageOptions: { globals: globals.serviceworker } },
  {
    files: ['tests/**', 'evals/**', 'tools/**', '*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: PURE.map((layer) => `src/${layer}/**/*.js`),
    rules: { 'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'speechSynthesis'] },
  },
  ...layerRules,
];
