import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Exercise server handlers directly, without replacing them with Start RPC stubs.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/data/__tests__/ai-language.test.ts'] },
});