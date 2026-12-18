/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F2F4F6',
        card: '#FFFFFF',
        ink: '#191F28',
        secondary: '#6B7684',
        divider: '#E5E8EB',
        accent: '#3A4BE0',
        'accent-hover': '#2F3EC7',
        'accent-soft': '#EBEEFD',
        'risk-low': '#087A52',
        'risk-caution': '#9A5200',
        'risk-high': '#C4262D',
      },
      fontFamily: {
        sans: ['Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '20px',
      },
    },
  },
  plugins: [],
};
