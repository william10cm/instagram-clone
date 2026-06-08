import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development the React app runs on http://localhost:5173 and the
// backend API runs on http://localhost:4000. The "proxy" below tells Vite:
// any request starting with /api or /uploads should be forwarded to the
// backend. This lets our frontend code use simple paths like "/api/posts"
// and avoids browser cross-origin (CORS) problems.
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
    },
  },
})
