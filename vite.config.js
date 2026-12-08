import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Di-host di GitHub Pages: https://khadiam.github.io/catatan-keuangan/
export default defineConfig({
  base: '/catatan-keuangan/',
  plugins: [react(), tailwindcss()],
})
