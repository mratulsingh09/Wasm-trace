/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        wasm: {
          dark: '#0a0d14',
          card: '#0f141f',
          surface: '#151b2a',
          border: '#1f293d',
          accent: '#654ff0',
          cyan: '#00f0ff',
          green: '#10b981',
          red: '#f43f5e',
          amber: '#f59e0b',
        },
      },
      fontFamily: {
        mono: ['Fira Code', 'JetBrains Mono', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
}
