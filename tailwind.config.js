/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './public/**/*.html',
    './public/js/**/*.js'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"IBM Plex Sans Thai"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        thai: ['"IBM Plex Sans Thai"', '"Plus Jakarta Sans"', 'sans-serif'],
        brand: ['"Plus Jakarta Sans"', '"IBM Plex Sans Thai"', 'sans-serif']
      },
      colors: {
        studio: {
          bg: '#F8FAFC',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          accent: '#4F46E5',
          accentHover: '#4338CA'
        },
        command: {
          bg: '#0F172A',
          surface: '#1E293B',
          border: '#334155',
          accent: '#10B981',
          accentHover: '#059669'
        },
        status: {
          green: '#10B981',
          amber: '#F59E0B',
          red: '#EF4444',
          gray: '#64748B'
        }
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        cardHover: '0 10px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.04)',
        drawer: '-12px 0 40px -8px rgba(15, 23, 42, 0.2)'
      }
    }
  },
  plugins: []
};
