/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          orange: '#F97316',   // raccoon warm orange — primary actions
          grey:   '#6B7280',   // raccoon grey — secondary text
          dark:   '#1F2937',   // near-black — headings
          light:  '#F9FAFB',   // off-white — backgrounds
        },
        status: {
          available: '#22C55E',   // green
          claimed:   '#3B82F6',   // blue
          expired:   '#9CA3AF',   // grey
          removed:   '#EF4444',   // red
        },
      },
    },
  },
  plugins: [],
};
