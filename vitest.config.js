import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
    globals: false,
    define: {
      __MOCK__: 'false',
    },
  },
  define: {
    __MOCK__: 'false',
  },
});
