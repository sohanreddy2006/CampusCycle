/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        campus: {
          green: '#10b981',
          teal: '#0d9488',
          amber: '#f59e0b',
          blue: '#3b82f6',
          orange: '#f97316',
        }
      },
      boxShadow: {
        neo: '3px 3px 0px #1c1917',
        'neo-sm': '2px 2px 0px #1c1917',
        'neo-lg': '5px 5px 0px #1c1917',
        'neo-dark': '3px 3px 0px #000000',
        'neo-dark-sm': '2px 2px 0px #000000',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
}
