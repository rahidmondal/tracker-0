import reactConfig from '@tracker-0/config-eslint/react';

export default [
  {
    ignores: ['dist', 'node_modules', 'vite.config.ts', 'eslint.config.js'],
  },
  ...reactConfig,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'react/prop-types': 'off',
    },
  },
];
