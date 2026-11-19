import { afterEach, expect, it } from 'vitest';
import { experienceExplanation, projectSkillYears, rankExperience, type ExperienceProject } from '../search-experience';
import { emptySeaSkillFilters, parseSkillList, runSeaSkillSearch } from '../sea-skill-search';
import { buildSeaCv } from '../sea-cv';
import { parseTalentQuery, runTalentSearch } from '../talent-search';
import { getProfile } from '../profile';
import { executeSeaAsk, parseSeaAsk } from '../sea-ask';
import { signIn, switchRegion } from '../session';
afterEach(()=>switchRegion('AP'));
const projects:ExperienceProject[]=[{name:'Core banking uplift',client:'Bank A',industry:'Banking',role:'Delivery lead',start:'2024-01-01',end:'2025-01-01',skills:['SAP BTP'],anchor:'project-1'},{name:'Payments migration',client:'Bank D',industry:'Banking',role:'Consultant',start:'2023-01-01',end:'2024-01-01',skills:['SAP'],anchor:'project-2'},{name:'Hospital controls',client:'Hospital G',industry:'Healthcare',role:'Analyst',start:'2025-01-01',end:'2026-01-01',skills:['SAP'],anchor:'project-3'}];
it('ranks matching industry projects before skills and keeps all matching projects',()=>{
 const ranked=rankExperience(projects,['SAP'],'Banking');expect(ranked.map(p=>p.client)).toEqual(['Bank A','Bank D']);
 expect(experienceExplanation([{industry:'Banking',years:8}],ranked,[{skill:'SAP BTP',years:5}],['Thai','English'],'Free 16h/week from 7 Dec','Banking')).toBe('8 yrs in Banking. Delivery lead on Core banking uplift for Bank A (2024–2025); Consultant on Payments migration for Bank D (2023–2024). SAP BTP 5 yrs. Thai and English. Free 16h/week from 7 Dec.');
});
it('AP skill tenure sums only evidenced projects without double counting overlapping dates',()=>{expect(projectSkillYears(projects,'SAP')).toBe(3);expect(projectSkillYears([...projects,projects[0] as ExperienceProject],'SAP')).toBe(3);expect(projectSkillYears(projects,'Python')).toBeNull();});
it('SEA SAP, Banking matches actual CV industries, projects, minimum years and Atlas text',()=>{
 switchRegion('SEA');signIn('sea-scheduler');const f={...emptySeaSkillFilters(),terms:parseSkillList('SAP, Banking'),mode:'all' as const};const results=runSeaSkillSearch(f).results;expect(results.length).toBeGreaterThan(0);
 for(const r of results){const cv=buildSeaCv(r.person);expect(r.industryYears).toBe(cv.industries.find(i=>i.industry==='Banking')?.years);expect(r.projects.length).toBeGreaterThan(0);for(const p of r.projects){expect(p.industry).toBe('Banking');const source=cv.projects[Number(p.anchor.split('-')[1])-1];expect(source?.client).toBe(p.client);expect(source?.name).toBe(p.name);}}
 const restricted=runSeaSkillSearch({...f,industry:'Banking',minIndustryYears:2}).results;expect(restricted.length).toBeGreaterThan(0);expect(restricted.length).toBeLessThan(results.length);expect(restricted.every(r=>r.industryYears>=2)).toBe(true);
 const plan=parseSeaAsk('Who has SAP, Banking?');if(!plan)throw Error('Missing plan');const e=executeSeaAsk(plan),query=e.sources[0]?.filters['skillQuery'] as typeof f, search=runSeaSkillSearch(query);const col=e.tables[0]?.columns.indexOf('Why this person')??-1;expect(col).toBeGreaterThan(-1);for(const row of e.tables[0]?.rows??[]){const id=String(row[0]).slice(2,-2);expect(row[col]).toBe(search.results.find(r=>r.person.id===id)?.why);}
},60000);
it('AP SAP, Banking returns named projects from the unchanged profile history',()=>{
 switchRegion('AP');signIn('practice-manager');const f=parseTalentQuery('SAP, Banking').filters;expect(f.industry).toBe('Banking');expect(f.skills).toContain('SAP');const results=runTalentSearch(f).results;expect(results.length).toBeGreaterThan(0);for(const r of results){expect(r.projects.length).toBeGreaterThan(0);const profile=getProfile(r.practitioner.id);for(const p of r.projects){expect(p.industry).toBe('Banking');expect(profile?.projectHistory[Number(p.anchor.split('-')[1])-1]?.client).toBe(p.client);}expect(r.why.startsWith(`${profile?.industryExperience.find(i=>i.industry==='Banking')?.years} yrs in Banking`)).toBe(true);}
},60000);