import { defineConfig } from 'vitest/config'

// Firestore security rules tests: they need the Firestore emulator, so they run
// separately from the normal unit tests (npm run test:rules).
export default defineConfig({
  test: {
    include: ['firestore-tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 15000,
    fileParallelism: false,
  },
})
