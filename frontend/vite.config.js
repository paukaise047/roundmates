import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Dev-only proxy: the browser calls our own dev server at a relative path
  // like "/api/games/mine", and Vite forwards it to the backend on :8080.
  // Because the forwarding happens server-to-server (not in the browser), this
  // sidesteps CORS — the backend doesn't need to send CORS headers in dev.
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
