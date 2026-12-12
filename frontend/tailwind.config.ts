import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-jakarta)', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'monospace'],
      },
      colors: {
        canvas: '#E4ECE7',
        surface: '#F4F8F6',
        mist: '#DCE6E0',
        edge: '#C9D7CF',
        forest: {
          950: '#0D2E27',
          900: '#123B32',
          active: '#144238',
          border: '#19473D',
          800: '#0D4A3E',
          700: '#125F4F',
        },
        mint: {
          300: '#66F8D1',
          400: '#0DF2B5',
          500: '#08C996',
        },
        ink: {
          900: '#0D1F1B',
          600: '#46615A',
          500: '#5A756D',
          400: '#6E8780',
          muted: '#46615A',
        },
      },
    },
  },
  plugins: [],
};

export default config;