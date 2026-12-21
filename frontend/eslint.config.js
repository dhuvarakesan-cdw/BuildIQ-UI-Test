import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const hooksConfig = reactHooks.configs.flat.recommended;

export default [
  { ignores: ['dist/', 'coverage/', '.npm/'] },
  js.configs.recommended,
  {
    ...hooksConfig,
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { ...hooksConfig.plugins, react },
    rules: { ...hooksConfig.rules, 'react/jsx-uses-vars': 'error' },
  },
];
