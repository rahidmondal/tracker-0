import reactConfig from '@tracker-0/config-eslint/react';

export default [
  {
    ignores: ['.plasmo/**', 'build/**', 'node_modules/**'],
  },
  ...reactConfig,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
];
