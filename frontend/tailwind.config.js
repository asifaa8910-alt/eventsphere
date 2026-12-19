/** @type {import('tailwindcss').Config} */
const rgbVar = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        camp: {
          orange: rgbVar('color-campfire-orange'),
          ember: rgbVar('color-ember-brown'),
          cream: rgbVar('color-sunlit-cream'),
          pulse: rgbVar('color-forest-pulse'),
          alert: rgbVar('color-ember-alert'),
          ink: rgbVar('color-midnight-ink'),
          inkText: rgbVar('color-ink-btn-text'),
          paper: rgbVar('color-paper-white'),
          parchment: rgbVar('color-parchment'),
          fog: rgbVar('color-fog-gray'),
          linen: rgbVar('color-linen'),
          ash: rgbVar('color-ash-gray'),
          slate: rgbVar('color-slate'),
          graphite: rgbVar('color-graphite'),
          stone: rgbVar('color-stone'),
        }
      },
      boxShadow: {
        'camp-sm': 'var(--shadow-sm)',
        'camp-subtle': 'var(--shadow-subtle)',
        'camp-chip': 'var(--shadow-subtle-2)',
      }
    },
  },
  plugins: [],
};
