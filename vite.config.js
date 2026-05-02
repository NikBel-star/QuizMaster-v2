import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return

          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router-dom/')) {
            return 'react-core'
          }

          if (id.includes('/@radix-ui/') || id.includes('/lucide-react/') || id.includes('/framer-motion/')) {
            return 'ui-vendor'
          }

          if (id.includes('/recharts/') || id.includes('/react-markdown/') || id.includes('/react-quill/')) {
            return 'content-vendor'
          }

          if (id.includes('/three/') || id.includes('/react-leaflet/')) {
            return 'viz-vendor'
          }

          if (id.includes('/@stripe/')) {
            return 'stripe-vendor'
          }

          return
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
});
