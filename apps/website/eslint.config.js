import nodeConfig from '@tracker-0/config-eslint/node';

export default [
  {
    ignores: ['dist/**', '.astro/**', 'node_modules/**', 'eslint.config.js'],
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
