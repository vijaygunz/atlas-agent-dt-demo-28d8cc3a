import { afterEach, expect, it } from 'vitest';
import { SEA_LEVELS, seaLevel } from '../sea-levels';
import { LEVEL_BANDS } from '../workforce-fields';
import { generateSeaData, getSeaData } from '../sea-seed';
import { sourceSample, sourceMapping, planSourceUpload, applySourceUpload, seaSourceBatches } from '../sea-source-upload';
import { seaSourceRows } from '../sea-source-store';
import { roleUploadSample, roleUploadMapping, planSeaUpload } from '../sea-upload-apply';
import { sampleUploadSheets, autoUploadMapping, validateUploadSheet } from '../sea-schedule-upload';
import { seaFilterOptions } from '../sea-workspace';
import { signIn, switchRegion } from '../session';

function firstRow(sheet:{rows:string[][]}){const row=sheet.rows[0];if(!row)throw Error('Missing sample row');return row;}

afterEach(()=>{seaSourceRows.set([]);seaSourceBatches.set([]);switchRegion('AP');});
it('keeps the seven SEA levels in the requested order',()=>{
  expect(SEA_LEVELS).toEqual(['Intern','Analyst','Consultant','Senior Consultant','Manager','Senior Manager','Director']);
  expect(seaFilterOptions().level.map(o=>o.value)).toEqual(SEA_LEVELS);
});
it('preserves AP Graduate while replacing SEA seed labels',()=>{
  expect(LEVEL_BANDS[0]).toBe('Graduate');
  const d=generateSeaData();
  expect(d.practitioners[0]?.levelBand).toBe('Intern');
  expect(d.practitioners[0]?.levelGroup).toBe('Junior');
  expect(JSON.stringify(d)).not.toContain('Graduate');
});
it('applies an employee upload using Graduate as Intern with a warning',()=>{
  switchRegion('SEA');signIn('sea-scheduler');
  const sheet=sourceSample('employees');firstRow(sheet)[5]='Graduate';
  const plan=planSourceUpload('employees',sheet,sourceMapping('employees',sheet.headers));
  expect(plan.issues.filter(i=>i.severity==='Error')).toHaveLength(0);
  expect(plan.issues.some(i=>i.severity==='Warning'&&i.fix.includes('converted to Intern'))).toBe(true);
  expect(plan.changes[0]?.after.values['Level']).toBe('Intern');
  applySourceUpload(plan,'Legacy employee level');
  expect(getSeaData().practitioners.find(p=>p.employeeId===firstRow(sheet)[0])?.levelBand).toBe('Intern');
  expect(seaSourceBatches.all()[0]?.status).toBe('Warnings');
});
it('accepts Intern without a level warning in employee uploads',()=>{
  const sheet=sourceSample('employees');firstRow(sheet)[5]='Intern';
  expect(planSourceUpload('employees',sheet,sourceMapping('employees',sheet.headers)).issues).toEqual([]);
});
it('normalizes role imports and warns on the old level',()=>{
  const sheet=roleUploadSample();firstRow(sheet)[2]='Graduate';firstRow(sheet)[1]='Graduate support';
  const plan=planSeaUpload(sheet,roleUploadMapping(sheet.headers),'Update','roles');
  expect(plan.issues.filter(i=>i.severity==='Error')).toHaveLength(0);
  expect(plan.issues.filter(i=>i.severity==='Warning')).toHaveLength(2);
  expect(plan.changes[0]?.after).toMatchObject({level:'Intern',name:'Intern support'});
});
it('warns and accepts legacy schedule levels; all templates use current labels',()=>{
  const sheets=sampleUploadSheets();
  expect(JSON.stringify([...sheets,roleUploadSample(),sourceSample('employees')])).not.toContain('Graduate');
  const sheet=sheets[0];if(!sheet)throw Error('Missing sheet');firstRow(sheet)[4]='Graduate';
  const issues=validateUploadSheet(sheet,autoUploadMapping(sheet.headers));
  expect(issues.filter(i=>i.severity==='Error')).toHaveLength(0);
  expect(issues.some(i=>i.column==='Level'&&i.severity==='Warning')).toBe(true);
  expect(seaLevel('Graduate')).toBe('Intern');
});