import js from '@eslint/js'
import neostandard from 'neostandard'
import eslintPluginPrettier from 'eslint-plugin-prettier'
import eslintConfigPrettier from 'eslint-config-prettier/flat'

export default [
  {
    ignores: ['allure-results/', 'allure-report/', 'docker/']
  },

  // Prettier owns formatting, so neostandard's style rules are left out
  ...neostandard({ env: ['node', 'jest'], noJsx: true, noStyle: true }),

  js.configs.recommended,

  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: {
        before: 'readonly',
        after: 'readonly'
      }
    },
    plugins: {
      prettier: eslintPluginPrettier
    },
    rules: {
      'prettier/prettier': 'error',
      'no-console': 'error'
    }
  },

  {
    files: ['bin/**/*.js'],
    rules: { 'no-console': 'off' }
  },

  eslintConfigPrettier
]
