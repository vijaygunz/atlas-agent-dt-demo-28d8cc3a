import {describe,it,expect} from 'vitest';
import {localizeSource} from './localization-transform.mjs';
describe('translation extraction boundaries',()=>{
 it('never translates conditional styling',()=>{const {code}=localizeSource('export function Test(){return <p className={compact?"text-sm":"text-lg"}>Hello</p>;}','/dev-server/src/components/test.tsx');expect(code).toContain('compact?"text-sm":"text-lg"');expect(code).toContain('atlasT(');});
 it('preserves names and skill data modules',()=>{const source='export const name="Jane"; export const skills=["MuleSoft"];';expect(localizeSource(source,'/dev-server/src/data/seed.ts').code).toBe(source);});
 it('never translates business tile identifiers',()=>{const {code}=localizeSource("export function roleDefaults(){return ['resources','bench','demand'];}",'/dev-server/src/data/rm-dashboard-config.ts');expect(code).toContain("['resources','bench','demand']");expect(code).not.toContain('atlasT');});
 it('extracts interpolated templates without changing values',()=>{const {code,catalogue}=localizeSource('export function Test(){return <p>{`Hello ${person.name}`}</p>;}','/dev-server/src/components/test.tsx');expect(Object.values(catalogue)).toContain('Hello {{value0}}');expect(code).toContain('person.name');});
});