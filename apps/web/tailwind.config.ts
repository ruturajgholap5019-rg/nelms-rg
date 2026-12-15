import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#172B3A',
        navy: '#203B52',
        teal: '#137C78',
        blue: '#356B91',
        canvas: '#F4F6F8',
        surface: '#FFFFFF',
        border: '#DCE3E8',
        muted: '#647484',
        success: '#287A55',
        warning: '#A66B17',
        danger: '#B54747',
      },
      fontFamily: {
        sans: ['var(--font-ibm-plex-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-ibm-plex-mono)', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
