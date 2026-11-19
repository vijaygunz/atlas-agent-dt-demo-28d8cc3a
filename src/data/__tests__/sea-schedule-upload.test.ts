import {beforeEach,afterEach,expect,it} from 'vitest';
import {sampleUploadSheets,autoUploadMapping,validateUploadSheet,uploadCellIntent,rememberUploadMapping,seaUploadMappings,uploadErrorCsv} from '../sea-schedule-upload';
import {getSeaData} from '../sea-seed';
import {switchRegion,signIn} from '../session';
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');seaUploadMappings.set([]);});
afterEach(()=>switchRegion('AP'));
it('both sample sheets contain two projects, eight people, a part-time person and sub-4h booking, with no errors',()=>{
 const data=getSeaData(),sheets=sampleUploadSheets();
 for(const sheet of sheets){const mapping=autoUploadMapping(sheet.headers);expect(sheet.rows).toHaveLength(8);expect(new Set(sheet.rows.map(r=>r[0])).size).toBe(2);expect(new Set(sheet.rows.map(r=>r[2])).size).toBe(8);expect(sheet.rows.some(r=>(data.practitioners.find(p=>p.employeeId===r[2])?.contractedFte??1)<1)).toBe(true);expect(validateUploadSheet(sheet,mapping)).toEqual([]);}
 const weekly=sheets[0];if(!weekly)throw Error('Missing sheet');expect(weekly.headers.filter(h=>h.startsWith('w/c'))).toHaveLength(12);expect(weekly.rows.some(r=>Number(r[9])>0&&Number(r[9])<4)).toBe(true);
});
it('three deliberate mistakes produce exactly three errors, each with row, column, value and fix',()=>{
 const sheet=sampleUploadSheets()[0];if(!sheet)throw Error('Missing sheet');const a=sheet.rows[0],b=sheet.rows[1],c=sheet.rows[2];if(!a||!b||!c)throw Error('Missing rows');
 a[2]='SEA-NOT-FOUND';b[0]='UNKNOWN-CODE';c[9]='banana';
 const errors=validateUploadSheet(sheet,autoUploadMapping(sheet.headers)).filter(i=>i.severity==='Error');expect(errors).toHaveLength(3);
 expect(errors.map(i=>i.value)).toEqual(['SEA-NOT-FOUND','UNKNOWN-CODE','banana']);expect(errors.every(i=>i.row>=2&&!!i.column&&i.fix.length>10)).toBe(true);expect(uploadErrorCsv(errors).split('\r\n')).toHaveLength(4);
});
it('Update blank does not change and zero removes; Replace blank removes',()=>{expect(uploadCellIntent('','Update')).toBe('unchanged');expect(uploadCellIntent('0','Update')).toBe('remove');expect(uploadCellIntent('','Replace project schedule')).toBe('remove');});
it('rejects over 2000 rows and invalid hours over 80',()=>{
 const sheet=sampleUploadSheets()[0];if(!sheet)throw Error('Missing sheet');sheet.rows=Array.from({length:2001},()=>[...sheet.rows[0]??[]]);expect(()=>validateUploadSheet(sheet,autoUploadMapping(sheet.headers))).toThrow();
 sheet.rows=sheet.rows.slice(0,1);const row=sheet.rows[0];if(!row)throw Error('Missing row');row[9]='81';expect(validateUploadSheet(sheet,autoUploadMapping(sheet.headers)).filter(i=>i.severity==='Error')).toHaveLength(1);
});
it('remembers corrected mapping and rejects end-before-start, unknown activity and booking status',()=>{
 const sheet=sampleUploadSheets()[1];if(!sheet)throw Error('Missing sheet');sheet.headers[2]='Staff number';const map=autoUploadMapping(sheet.headers);map['Staff number']='Employee ID';rememberUploadMapping(sheet.headers,map);expect(autoUploadMapping(sheet.headers)['Staff number']).toBe('Employee ID');
 const row=sheet.rows[0];if(!row)throw Error('Missing row');row[6]='Unknown';row[7]='Maybe';row[9]='2020-01-01';expect(validateUploadSheet(sheet,map).filter(i=>i.severity==='Error')).toHaveLength(3);
});
it('warns for over 40 billable hours, mismatched name, leave/holiday, leaving dates and exceeded part-time pattern',()=>{
 const sheet=sampleUploadSheets(new Date('2026-11-09'))[0];if(!sheet)throw Error('Missing sheet');sheet.rows=sheet.rows.slice(0,1);const row=sheet.rows[0];if(!row)throw Error('Missing row');
 const data=structuredClone(getSeaData()),p=data.practitioners.find(p=>p.employeeId===row[2]);if(!p)throw Error('Missing person');p.contractedFte=0.6;p.workingDays=['Mon','Wed','Fri'];p.leavingDate='2026-11-10';p.onLeave=[{startWeek:0,endWeek:0,type:'Annual'}];row[3]='Wrong name';row[9]='48';
 const issues=validateUploadSheet(sheet,autoUploadMapping(sheet.headers),new Date('2026-11-09'),data);
 expect(issues.filter(i=>i.severity==='Error')).toHaveLength(0);expect(issues.some(i=>i.fix.includes('40'))).toBe(true);expect(issues.some(i=>i.fix.includes('matching'))).toBe(true);expect(issues.some(i=>i.fix.includes('clash'))).toBe(true);expect(issues.some(i=>i.fix.includes('leaving'))).toBe(true);expect(issues.some(i=>i.fix.includes('part-time'))).toBe(true);
});