import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served from https://<user>.github.io/christmas-tracker/, so assets live under that path.
export default defineConfig({
  base: process.env.BASE_PATH || '/christmas-tracker/',
  plugins: [react()]
})
