import {defineConfig} from 'vitest/config';
import {fileURLToPath} from 'node:url';
export default defineConfig({resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},test:{include:['src/data/__tests__/cr-uplift.test.ts','src/data/__tests__/ap-workforce.test.ts','src/data/__tests__/commercial.test.ts','src/data/__tests__/collab.test.ts'],testTimeout:20000}});