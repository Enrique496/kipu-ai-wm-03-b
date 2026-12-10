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
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        mist: 'var(--bg-mist)',
        edge: 'var(--border-edge)',
        forest: {
          950: 'var(--forest-950)',
          900: 'var(--forest-900)',
          800: 'var(--forest-800)',
          700: 'var(--forest-700)',
          100: '#D3E6DF',
        },
        mint: {
          500: 'var(--mint-500)',
          400: 'var(--mint-400)',
          300: 'var(--mint-300)',
        },
        ink: {
          900: 'var(--ink-900)',
          600: 'var(--ink-600)',
          400: 'var(--ink-400)',
        },
      },
    },
  },
  plugins: [],
};

export default config;