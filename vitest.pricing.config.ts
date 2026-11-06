import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
export default defineConfig({resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},test:{include:['src/data/__tests__/pricing-import.test.ts','src/data/__tests__/commercial.test.ts','src/data/__tests__/client-scheduling.test.ts'],testTimeout:20000}});