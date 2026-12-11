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
  server: allowedHosts.length ? { allowedHosts } : {},
})
