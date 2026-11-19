import { beforeEach,afterEach,expect,it } from 'vitest';
import { switchRegion,signIn } from '../session';
import { anonymiseSeaQuestion,executeSeaAsk,parseSeaAsk,resolveSeaNames } from '../sea-ask';
import { getSeaData } from '../sea-seed';
import { seaBookingEdits,seaChangeHistory } from '../sea-history-store';
import { currentFyPeriod,periodRange,runSeaReport,seaActualRanges } from '../sea-reports';
import { runSeaSkillSearch } from '../sea-skill-search';
import type { SeaSkillFilters } from '../sea-skill-search';
const now=new Date('2026-11-12T02:24:00Z');
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');});
afterEach(()=>switchRegion('AP'));
it('Vietnam SAP BTP December requires 16h in every week and Skill Search reproduces the table',()=>{
 const p=parseSeaAsk('Who has SAP BTP and is free 16h a week in December in Vietnam?',now);expect(p).toMatchObject({tool:'search_people',country:'Vietnam',from:'2026-12-01',to:'2026-12-31',minWeeklyHours:16});if(!p)throw Error('Missing plan');
 const e=executeSeaAsk(p,{},now),query=e.sources[0]?.filters['skillQuery'] as SeaSkillFilters;
 expect(query.minWeeklyFreeHours).toBe(16);expect(e.tables[0]?.rows.length).toBeGreaterThan(0);expect(e.tables[0]?.rows.every(r=>r[2]==='Vietnam'&&Number(r[4])>=16)).toBe(true);
 expect(runSeaSkillSearch(query).results.length).toBe(Number(e.answer.match(/^\d+/)?.[0]));
},30000);
it('Thailand utilisation and main contributors exactly reconcile with Reports without writes',()=>{
 const before=JSON.stringify([seaBookingEdits.all(),seaChangeHistory.all()]);const p=parseSeaAsk('Why is Thailand utilisation down this period?',now);if(!p)throw Error('Missing plan');const e=executeSeaAsk(p,{},now);
 const c=currentFyPeriod('2026-11-12'),range=seaActualRanges(now).period,report=runSeaReport('utilisation',range,{country:['Thailand']},'country',[],now);
 expect(e.tables.find(t=>t.title==='Country comparison')?.rows[0]?.slice(1)).toEqual([report.rows[0]?.values['actualPct'],report.rows[0]?.values['forecastPct'],report.rows[0]?.values['actual'],report.rows[0]?.values['forecast']]);
 const people=runSeaReport('forecast-actual',range,{country:['Thailand']},'employee',[],now);for(const row of e.tables.find(t=>t.title==='Main people with shortfall')?.rows??[]){const id=String(row[0]).slice(2,-2),r=people.rows.find(r=>r.key===id);expect(row[1]).toBe(r?.values['forecast']);expect(row[2]).toBe(r?.values['actual']);}
 expect(JSON.stringify([seaBookingEdits.all(),seaChangeHistory.all()])).toBe(before);
},30000);
it('model evidence and questions contain IDs not names or restricted fields',()=>{
 const person=getSeaData().practitioners[0];if(!person)throw Error('No person');expect(anonymiseSeaQuestion(`Show ${person.name}`)).toBe(`Show [[${person.id}]]`);expect(resolveSeaNames(`[[${person.id}]]`)).toBe(person.name);
 const p=parseSeaAsk('Why is Thailand utilisation down this period?',now);if(!p)throw Error('No plan');const evidence=JSON.stringify(executeSeaAsk(p,{},now));for(const person of getSeaData().practitioners)expect(evidence.includes(person.name)).toBe(false);expect(evidence).not.toContain('Compensation');expect(evidence).not.toContain('remarks');
},30000);