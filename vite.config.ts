import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'node',
    // Security rules tests need the Firestore emulator: run them with npm run test:rules
    exclude: [...configDefaults.exclude, 'firestore-tests/**'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          animations: ['framer-motion', 'react-countup'],
          ui: [
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-slot',
            'lucide-react',
          ],
          router: ['react-router-dom'],
          utils: ['class-variance-authority', 'clsx', 'tailwind-merge'],
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
