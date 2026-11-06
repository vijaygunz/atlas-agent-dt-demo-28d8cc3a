import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
  test:{include:['src/data/__tests__/languages.test.ts','src/data/__tests__/language-preferences.test.ts']},
});