import { expect, it } from 'vitest';
import { SEA_LEVELS } from '../sea-levels';
import { LEVEL_BANDS } from '../workforce-fields';
import { generateSeaData } from '../sea-seed';
import { generateApWorkforce } from '../ap-workforce';
import { cleanWorkforceList, isRetiredEmployee } from '../workforce-retirement';
import { sourceSample, sourceMapping, planSourceUpload } from '../sea-source-upload';
import { roleUploadSample, roleUploadMapping, planSeaUpload } from '../sea-upload-apply';
import { sampleUploadSheets, autoUploadMapping, validateUploadSheet } from '../sea-schedule-upload';
import { executeSeaAsk, logSeaAsk, resolveSeaNames } from '../sea-ask';
import { seaAskPlanSchema } from '../sea-ask-contract';
import { auditEvents } from '../seed';
const removed = 'In' + 'tern';
it('has exactly six SEA levels and no retired AP level', () => {
  expect(SEA_LEVELS).toEqual(['Analyst','Consultant','Senior Consultant','Manager','Senior Manager','Director']);
  expect(LEVEL_BANDS).not.toContain(removed);
  expect(generateApWorkforce().some(p => String(p.levelBand) === removed || String(p.grade) === removed)).toBe(false);
});
it('deletes the original identities and replenishes only with new junior identities', () => {
  const d = generateSeaData(new Date('2026-11-19T01:44:00Z'), 'scale');
  expect(d.practitioners).toHaveLength(3000);
  expect(d.practitioners.some(p => isRetiredEmployee(p.id))).toBe(false);
  expect(d.practitioners.find(p => p.id === 'SEA-102405')).toBeUndefined();
  const additions = d.practitioners.filter(p => Number(p.id.slice(4)) > 103000);
  expect(additions).toHaveLength(253);
  expect(additions.every(p => ['Analyst','Consultant'].includes(p.levelBand))).toBe(true);
  expect(JSON.stringify(d)).not.toMatch(new RegExp('\\b'+removed+'\\b','i'));
  const ids = new Set(d.practitioners.map(p => p.id));
  expect(ids.size).toBe(3000);
  expect(d.allocations.every(b => ids.has(b.practitionerId))).toBe(true);
  expect(d.opportunities.flatMap(o=>o.roles).every(r=>(!r.assignedPersonId||ids.has(r.assignedPersonId))&&(!r.proposedPersonId||ids.has(r.proposedPersonId)))).toBe(true);
});
it('never returns the removed level or logs its references through Ask Atlas',()=>{
 const plan=seaAskPlanSchema.parse({tool:'search_people',level:removed});
 const evidence=executeSeaAsk(plan);
 expect(evidence.tables).toEqual([]);
 expect(evidence.answer).toBe('No matching people or roles. Choose a supported level.');
 expect(resolveSeaNames(`Level: ${removed}`)).toBe('Level: unsupported level');
 const count=auditEvents.length;logSeaAsk(`Who is ${removed}?`,evidence,'deterministic');expect(auditEvents.length).toBe(count);
});
it('deletes dependent saved data while retaining unrelated history', () => {
  expect(cleanWorkforceList([{employeeId:'SEA-102405',actualHours:32},{employeeId:'SEA-100231',actualHours:24}])).toEqual([{employeeId:'SEA-100231',actualHours:24}]);
  expect(cleanWorkforceList([{id:'batch',changes:[{after:{practitionerId:'SEA-100001'}},{after:{practitionerId:'SEA-100231'}}]}])).toEqual([{id:'batch',changes:[{after:{practitionerId:'SEA-100231'}}]}]);
});
it('rejects the retired level in all three upload validators', () => {
  const employee=sourceSample('employees'); const er=employee.rows[0]; if(!er)throw Error('Missing sample'); er[5]=removed;
  expect(planSourceUpload('employees',employee,sourceMapping('employees',employee.headers)).issues.some(i=>i.severity==='Error'&&i.column==='Level')).toBe(true);
  const roles=roleUploadSample();const rr=roles.rows[0];if(!rr)throw Error('Missing sample');rr[2]=removed;
  expect(planSeaUpload(roles,roleUploadMapping(roles.headers),'Update','roles').issues.some(i=>i.severity==='Error'&&i.column==='Level')).toBe(true);
  const schedule=sampleUploadSheets()[0];if(!schedule)throw Error('Missing sample');const sr=schedule.rows[0];if(!sr)throw Error('Missing row');sr[4]=removed;
  expect(validateUploadSheet(schedule,autoUploadMapping(schedule.headers)).some(i=>i.severity==='Error'&&i.column==='Level')).toBe(true);
});