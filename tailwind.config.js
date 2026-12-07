/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serifBn: ['"Tiro Bangla"', '"Noto Serif Bengali"', 'serif'],
        sansBn: ['"Noto Sans Bengali"', 'sans-serif'],
      },
      colors: {
        paper: {
          bg: '#F4F1EA',
          sheet: '#FFFEFA',
          line: '#E5DFD3',
          margin: '#E8A5A5',
          ink: '#22211E',
          muted: '#645F57',
          accent: '#1F4E79',
          stampRed: '#B23A3A',
          stampGreen: '#236B48',
          tape: '#EFE6CC',
        },
      },
      boxShadow: {
        paper: '0 10px 30px -10px rgba(34, 33, 30, 0.12), 0 2px 6px rgba(34, 33, 30, 0.06)',
        polaroid: '0 12px 24px -8px rgba(34, 33, 30, 0.16), 0 2px 6px rgba(34, 33, 30, 0.08)',
        sticky: '0 6px 14px -4px rgba(34, 33, 30, 0.12)',
      },
    },
  },
  plugins: [],
};
