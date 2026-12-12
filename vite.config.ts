import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The cloud preview hostname is passed per process, so no hostname is committed.
const allowedHosts = (process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    ...(allowedHosts.length ? { allowedHosts } : {}),
    proxy: {
      // The Express API in backend/ runs on 5000. Live mode (the default) uses it.
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
