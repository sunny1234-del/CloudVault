/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Primary brand colour: deep navy. Chosen for trust and security,
        // which is what people expect from a place that keeps their files.
        navy: {
          50: '#F2F5FA',
          100: '#E1E8F2',
          600: '#23487F',
          700: '#1A3A69',
          800: '#12305A',
          900: '#0B1F3A',
          950: '#071428',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(11, 31, 58, 0.04), 0 1px 3px rgba(11, 31, 58, 0.06)',
        raised: '0 10px 30px -10px rgba(11, 31, 58, 0.25)',
      },
      maxWidth: {
        content: '1200px',
      },
    },
  },
  plugins: [],
}
