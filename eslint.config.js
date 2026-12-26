import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
  // Le calcul et le son restent de simples fonctions, sans écran ni navigateur
  {
    files: ['src/flute/**', 'src/sound/**'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{ regex: '^react|/(storage|hooks|components|pages|i18n)/', message: 'flute/ et sound/ ne dépendent pas de l’écran.' }],
      }],
    },
  },
  {
    files: ['src/components/**', 'src/hooks/**', 'src/storage/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ regex: '/pages/', message: 'Ce qui est partagé ne dépend pas d’une page.' }] }],
    },
  },
])
