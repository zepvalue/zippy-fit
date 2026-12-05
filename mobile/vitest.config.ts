import { defineConfig } from 'vitest/config';

// Convex functions only. The React Native app and scripts/ stay on Jest (jest-expo) —
// convex-test needs Vitest's import.meta.glob and an edge runtime, which don't fit the
// jest-expo preset.
export default defineConfig({
  test: {
    include: ['convex/**/*.test.ts'],
    environment: 'edge-runtime',
    server: { deps: { inline: ['convex-test'] } },
  },
});
