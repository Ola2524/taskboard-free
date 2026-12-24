import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import n from 'eslint-plugin-n';

export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { n },
    rules: n.configs.recommended.rules,
  },
  {
    files: ['eslint.config.js'],
    rules: { 'n/no-unsupported-features/node-builtins': 'off' },
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
];
