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
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Outfit', '"Plus Jakarta Sans"', 'ui-sans-serif', 'sans-serif'],
      },
      colors: {
        monday: {
          violet: rgbVar('color-monday-violet'),
          violetHover: rgbVar('color-monday-violet-hover'),
          ink: rgbVar('color-ink'),
          slate: rgbVar('color-slate'),
          iron: rgbVar('color-iron'),
          fog: rgbVar('color-fog'),
          mist: rgbVar('color-mist'),
          pebble: rgbVar('color-pebble'),
          cloud: rgbVar('color-cloud'),
          snow: rgbVar('color-snow'),
          mint: rgbVar('color-mint'),
          sky: rgbVar('color-sky'),
          apricot: '#ff8940',
          lavender: rgbVar('color-lavender'),
          periwinkle: rgbVar('color-periwinkle'),
          cornflower: '#93beff',
          aqua: rgbVar('color-aqua'),
          cotton: '#e98dfe',
          ultraviolet: '#9450fd',
          cyan: '#3ac9ff',
          forest: rgbVar('color-forest'),
          successBtn: rgbVar('color-success-btn'),
          peony: rgbVar('color-peony'),
          wash: rgbVar('color-wash'),
        }
      },
      boxShadow: {
        monday: 'var(--shadow-monday)',
        'monday-hover': 'var(--shadow-monday-hover)',
      }
    },
  },
  plugins: [],
};
