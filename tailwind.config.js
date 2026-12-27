/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#10110f',
        panel: '#171816',
        line: '#292b27',
        muted: '#8c9088',
        accent: '#d2f36b',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(210, 243, 107, 0.12), 0 12px 40px rgba(0, 0, 0, 0.2)',
      },
    },
  },
  plugins: [],
}
