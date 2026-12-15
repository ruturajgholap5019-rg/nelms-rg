import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const require = createRequire(import.meta.url);
const nextConfigPath = require.resolve('eslint-config-next');
const nextPlugin = require(
  require.resolve('@next/eslint-plugin-next', {
    paths: [dirname(nextConfigPath)],
  }),
);
const typescriptParser = require(
  require.resolve('@typescript-eslint/parser', {
    paths: [dirname(nextConfigPath)],
  }),
);
const typescriptPlugin = require(
  require.resolve('@typescript-eslint/eslint-plugin', {
    paths: [dirname(nextConfigPath)],
  }),
);
const reactPlugin = require(
  require.resolve('eslint-plugin-react', { paths: [dirname(nextConfigPath)] }),
);
const reactHooksPlugin = require(
  require.resolve('eslint-plugin-react-hooks', {
    paths: [dirname(nextConfigPath)],
  }),
);
const jsxA11yPlugin = require(
  require.resolve('eslint-plugin-jsx-a11y', {
    paths: [dirname(nextConfigPath)],
  }),
);

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/build/**',
      'apps/web/next-env.d.ts',
    ],
  },
  {
    files: ['**/*.{js,jsx,ts,tsx}', '**/eslint.config.mjs'],
    languageOptions: {
      parser: typescriptParser,
      parserOptions: { ecmaFeatures: { jsx: true }, sourceType: 'module' },
    },
    plugins: {
      '@next/next': nextPlugin,
      '@typescript-eslint': typescriptPlugin,
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
      'jsx-a11y': jsxA11yPlugin,
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...typescriptPlugin.configs.recommended.rules,
      ...reactPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      ...jsxA11yPlugin.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      '@next/next/no-html-link-for-pages': 'off',
      '@typescript-eslint/triple-slash-reference': 'off',
      'react/react-in-jsx-scope': 'off',
    },
  },
];
