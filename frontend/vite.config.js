import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development /api is proxied to the local FastAPI server.
// In production set VITE_API_URL (e.g. https://cinematch-api.onrender.com).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8000' } },
})
