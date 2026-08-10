/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        accent: '#0e4a72',
        accentDark: '#082f4a',
        gold: '#c8962c',
        goldDark: '#a67820'
      }
    }
  }
}
