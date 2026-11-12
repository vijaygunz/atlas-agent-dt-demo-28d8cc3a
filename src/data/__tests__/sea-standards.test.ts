// Scale test (3,000): these assertions pin full-dataset counts.
import {afterEach,expect,it} from 'vitest';
import {utilisationTone,canUndoBatch,SAVED_UNDO_MS,csvText} from '@/components/sea/standard-rules';
import {seaScope} from '../sea-workspace';
import {getSeaSettings,saveSeaSettings,undoSeaSettingsBatch,seaSettingsStore,seaSettingsBatches,seaChanges} from '../sea-settings';
import {switchRegion,signIn} from '../session';
import { setSeaDataSize } from '../sea-seed';
setSeaDataSize('scale',false);
afterEach(()=>{seaSettingsStore.set([]);seaSettingsBatches.set([]);seaChanges.set([]);switchRegion('AP');});
it('marks over 100% as over-capacity',()=>{expect(utilisationTone(100.01)).toBe('over');});
it('marks 80–100% as well booked',()=>{expect(utilisationTone(80)).toBe('good');expect(utilisationTone(100)).toBe('good');});
it('marks 50–79% as partly booked',()=>{expect(utilisationTone(50)).toBe('partial');expect(utilisationTone(79.99)).toBe('partial');});
it('marks under 50% as low bookings',()=>{expect(utilisationTone(49.99)).toBe('low');});
it('does not turn unknown capacity into zero',()=>expect(utilisationTone(NaN)).toBe('unknown'));
it('allows saved batch undo for exactly 24 hours',()=>{expect(SAVED_UNDO_MS).toBe(86400000);expect(canUndoBatch(1000,86400999)).toBe(true);expect(canUndoBatch(1000,86401000)).toBe(false);});
it('exports only supplied filtered rows and neutralises formulas',()=>{const result=csvText(['Name'],[['=HYPERLINK("bad")'],['Safe Person']]);expect(result).toContain("'=HYPERLINK");expect(result.split('\r\n')).toHaveLength(3);});
it('filters 3,000 people in under 300ms after generation',()=>{expect(seaScope({}).total).toBe(3000);const start=performance.now();const scope=seaScope({country:['Singapore'],level:['Manager'],activityType:['Billable']});expect(scope.people.length).toBeGreaterThan(0);expect(performance.now()-start).toBeLessThan(300);});
it('restores saved SEA settings and audits reversal',()=>{switchRegion('SEA');signIn('sea-admin');const next=structuredClone(getSeaSettings());next.profile.forecastWeeks=18;saveSeaSettings(next);const batch=seaSettingsBatches.all()[0];if(!batch)throw Error('Missing batch');undoSeaSettingsBatch(batch.id,batch.savedAt+1000);expect(getSeaSettings().profile.forecastWeeks).toBe(12);expect(seaChanges.all()[0]?.detail).toBe('Undid saved settings batch');});
it('rejects saved undo after 24 hours',()=>{switchRegion('SEA');signIn('sea-admin');const next=structuredClone(getSeaSettings());next.profile.forecastWeeks=18;saveSeaSettings(next);const batch=seaSettingsBatches.all()[0];if(!batch)throw Error('Missing batch');expect(()=>undoSeaSettingsBatch(batch.id,batch.savedAt+86400000)).toThrow();expect(getSeaSettings().profile.forecastWeeks).toBe(18);});