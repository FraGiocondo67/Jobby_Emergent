import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        jobby: {
          navy: '#01122A',
          accent: '#E25C45',
        },
      },
    },
  },
  plugins: [],
}
export default config
