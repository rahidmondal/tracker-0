import { baseConfig } from './base.mjs';

export default [
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        process: 'readonly',
        __dirname: 'readonly',
      },
    },
  },
];
