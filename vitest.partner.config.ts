import {defineConfig} from 'vitest/config';
import {fileURLToPath} from 'node:url';
export default defineConfig({resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},test:{include:['src/data/__tests__/partner.test.ts','src/data/__tests__/scheduling-timeline.test.ts','src/data/__tests__/client-scheduling.test.ts'],testTimeout:20000}});
