/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        earth: {
          50: '#faf8f5',
          100: '#f2ede6',
          200: '#e3d9cc',
          300: '#cebfad',
          400: '#b49f89',
          500: '#9c8268',
          600: '#8a7059',
          700: '#725c49',
          800: '#5d4c3e',
          900: '#4d4035',
          950: '#2a201a',
        },
        accent: {
          DEFAULT: '#b78b5e',
          muted: '#9c7248',
          light: '#d4a574',
        },
      },
    },
  },
  plugins: [],
};
