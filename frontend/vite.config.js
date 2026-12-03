import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development the browser talks only to http://localhost:5173.
// Vite forwards every /api request to the FastAPI server on port 8000.
// Because the browser sees a single origin, cookies work without any
// cross-site configuration, exactly like behind Nginx in production.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: false,
      },
    },
  },
})
