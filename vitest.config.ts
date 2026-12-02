// Separate from vite.config.ts so unit tests never load the IWSDK dev plugin.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
