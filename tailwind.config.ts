import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        'bg-2': 'var(--bg-2)',
        surface: 'var(--surface)',
        line: 'var(--line)',
        'line-2': 'var(--line-2)',
        ink: 'var(--ink)',
        'ink-2': 'var(--ink-2)',
        'ink-3': 'var(--ink-3)',
        brand: {
          DEFAULT: 'var(--brand)',
          2: 'var(--brand-2)',
          hi: 'var(--brand-hi)',
          press: 'var(--brand-press)',
          on: 'var(--on-brand)',
        },
        tint: 'var(--tint)',
        'tc-dark': {
          DEFAULT: 'var(--dark)',
          2: 'var(--dark-2)',
          3: 'var(--dark-3)',
          line: 'var(--dark-line)',
          ink: 'var(--dark-ink)',
          muted: 'var(--dark-ink-2)',
        },
        'tc-yellow': 'var(--yellow)',
        'tc-orange': 'var(--orange)',
        bkash: 'var(--pay-bkash)',
        nagad: 'var(--pay-nagad)',
      },
      fontFamily: {
        display: ['var(--f-display)'],
        sans: ['var(--f-body)'],
        serif: ['var(--f-serif)'],
        mono: ['var(--f-mono)'],
      },
      borderRadius: {
        sm: '10px',
        md: '14px',
        lg: '20px',
        xl: '26px',
      },
      boxShadow: {
        tc: 'var(--shadow)',
        'tc-brand': '0 3px 0 var(--brand-press), 0 12px 24px -12px color-mix(in srgb, var(--brand) 70%, transparent)',
      },
    },
  },
  plugins: [],
};

export default config;
