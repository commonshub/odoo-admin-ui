import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // Replaced at build time. Run with: VITE_MOCK=true npm run dev
    __MOCK__: JSON.stringify(process.env.VITE_MOCK === 'true'),
  },
})
