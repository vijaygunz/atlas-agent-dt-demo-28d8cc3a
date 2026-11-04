import {afterEach,describe,expect,it} from 'vitest';
import {filterPeople,parseGlobalFilters,setGlobalFilters,pinFilterSet,savedFilterSets} from '../rm-global-filters';
import {getApWorkforce} from '../ap-workforce';
import {getSkillGroups,saveSkillGroups} from '../skill-taxonomy';
import {getRmView,setRmUser} from '../rm-viewing';
afterEach(()=>{setGlobalFilters({});setRmUser('rm-lisa');savedFilterSets.set([]);});
describe('global RM filters',()=>{
 it('combines fields with AND and selected values within a field with OR',()=>{const all=getApWorkforce();const result=filterPeople(all,{country:['Australia','Singapore'],levelGroup:['Leadership'],fte:['0.8']},'2026-11-04');expect(result.people.length).toBeGreaterThan(0);expect(result.people.every(p=>['Australia','Singapore'].includes(p.country)&&p.levelGroup==='Leadership'&&p.contractedFte===0.8)).toBe(true);});
 it('explains the field that removes the remaining people',()=>{const all=getApWorkforce();const result=filterPeople(all,{country:['Australia'],city:['not-a-city']},'2026-11-04');expect(result.people).toHaveLength(0);expect(result.removedBy).toBe('city');});
 it('ignores restricted performance filters for an RM including direct URL input',()=>{const p=getApWorkforce()[0];if(!p)throw Error('fixture');expect(filterPeople([p],{perf:['impossible']},'2026-11-04').people).toHaveLength(1);expect(filterPeople([p],{perf:['impossible']},'2026-11-04',true).people).toHaveLength(0);});
 it('global filters intersect ownership without expanding action access',()=>{setRmUser('rm-natasha');const before=getRmView();setGlobalFilters({country:['Australia']});const after=getRmView();expect(after.people.length).toBeLessThan(before.people.length);expect(after.people.every(p=>p.country==='Australia')).toBe(true);expect([...after.actIds].every(id=>before.actIds.has(id))).toBe(true);});
 it('parses shareable multi-select state without accepting unknown fields',()=>expect(parseGlobalFilters({country:['Australia','Australia',7],bad:['secret']})).toEqual({country:['Australia']}));
 it('pins exactly one default per user',()=>{savedFilterSets.set([{id:'a',userId:'u',name:'A',filters:{},pinned:true},{id:'b',userId:'u',name:'B',filters:{country:['Australia']},pinned:false}]);pinFilterSet('b','u');expect(savedFilterSets.all().filter(s=>s.pinned).map(s=>s.id)).toEqual(['b']);});
 it('generated taxonomy covers every roster skill',()=>{const groups=getSkillGroups();const skills=new Set(groups.flatMap(g=>g.skills));expect(getApWorkforce().every(p=>p.skills.every(s=>skills.has(s)))).toBe(true);});
 it('only the RM Lead can save taxonomy',()=>expect(()=>saveSkillGroups(getSkillGroups(),false)).toThrow('Only the RM Lead'));
});
