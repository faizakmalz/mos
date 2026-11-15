// @ts-check
import js from '@eslint/js'
import tsParser from '@typescript-eslint/parser'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import globals from 'globals'

/**
 * ESLint flat config for the API.
 *
 * ESLint 9 requires flat config. The repo had no config at all, so `npm run
 * lint` exited 2 with "the default configuration file is now eslint.config.js"
 * and CI (which gates build and unit tests behind `npm run lint`) was red on
 * every push.
 *
 * Type-aware linting is deliberately not enabled: `npm run typecheck` already
 * runs `tsc --noEmit` as a separate gate, and enabling projectService here would
 * duplicate that work on every lint run.
 */
export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'storage/**', 'coverage/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 2023,
        sourceType: 'module',
      },
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      // The API is a NestJS app: parameter properties are the decorator
      // convention, not an oversight.
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // `no-undef` is unreliable for TS: the base JS rule flags type-only
      // identifiers that TypeScript already validates.
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
  },
]