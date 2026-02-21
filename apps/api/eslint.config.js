import nodeConfig from '@tracker-0/config-eslint/node';

export default [
  {
    ignores: ['dist/**', 'node_modules/**'],
  },
  ...nodeConfig,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
];
