/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        'srai-navy': {
          DEFAULT: '#1E2A78',
          dark: '#17205E',
          light: '#2A3A9E',
        },
        'srai-teal': {
          DEFAULT: '#0D9488',
          bright: '#14B8A6',
          logo: '#2ABFC2',
          dark: '#0F766E',
          light: '#CCFBF1',
        },
        'srai-gold': {
          DEFAULT: '#D97706',
          light: '#FEF3C7',
          dark: '#B45309',
        },
        'srai-surface': {
          DEFAULT: '#FBFBF9',
          card: '#FFFFFF',
          border: '#E5E7EB',
        },
      },
    },
  },
  plugins: [],
};
