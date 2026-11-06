import { assertAdmin } from './admin-policy';
import { createLocalList } from './local-store';
import { getApWorkforce } from './ap-workforce';
export interface SkillGroup { id:string; name:string; skills:string[] }
const store=createLocalList<SkillGroup>('atlas-skill-taxonomy');
export const useTaxonomyVersion=store.useVersion;
export function skillGroupFor(skill:string):string {
 if(/sap.*(finance|fi\b|co\b)|s\/4.*finance/i.test(skill))return 'SAP Finance';
 if(/sap.*(supply|mm\b|sd\b|logistics|ibp)|supply chain/i.test(skill))return 'SAP Supply Chain';
 if(/sap|s\/4|abap/i.test(skill))return 'SAP Platform';
 if(/sql|python|data|spark|etl|dbt|snowflake|databricks/i.test(skill))return 'Data Engineering';
 if(/cloud|aws|azure|kubernetes|terraform/i.test(skill))return 'Cloud Engineering';
 return 'Other skills';
}
export function getSkillGroups():SkillGroup[] {
 const skills=[...new Set(getApWorkforce().flatMap(p=>p.skills))].sort();
 const saved=store.all();const assigned=new Set(saved.flatMap(g=>g.skills));
 const groups=new Map<string,string[]>(); skills.filter(s=>!assigned.has(s)).forEach(s=>{const g=skillGroupFor(s);groups.set(g,[...(groups.get(g)??[]),s]);});
 if(!saved.length)return [...groups].map(([name,skills])=>({id:name,name,skills}));
 return [...saved,...[...groups].map(([name,skills])=>({id:`generated-${name}`,name,skills}))];
}
export function saveSkillGroups(groups:SkillGroup[],isLead:boolean) {
 assertAdmin();
 if(!isLead)throw Error('Only the RM Lead can edit skill groupings.');
 const known=new Set(getApWorkforce().flatMap(p=>p.skills));
 if(groups.some(g=>!g.name.trim()||g.skills.some(s=>!known.has(s))))throw Error('Use a group name and skills from the roster.');
 if(new Set(groups.flatMap(g=>g.skills)).size!==groups.flatMap(g=>g.skills).length)throw Error('Each skill belongs to one group.');
 store.set(groups);
}
