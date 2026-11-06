import {canAccessAdmin} from '@/data/admin-policy';
import {recordAdminChange} from '@/data/admin-changes';
import {createFileRoute} from '@tanstack/react-router';
import {useState} from 'react';
import {AppShell} from '@/components/layout/app-shell';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useRmViewing} from '@/data/rm-viewing';
import {getSkillGroups,saveSkillGroups,useTaxonomyVersion,type SkillGroup} from '@/data/skill-taxonomy';
import {FilterMultiSelect} from '@/components/rm/filter-multiselect';
export function SkillGroupingPage(){const v=useRmViewing();useTaxonomyVersion();const [draft,setDraft]=useState<SkillGroup[]|null>(null);const [message,setMessage]=useState('');const groups=draft??getSkillGroups();const editable=canAccessAdmin();const allSkills=getSkillGroups().flatMap(g=>g.skills.map(s=>({value:s,label:s,group:g.name})));return <><div className="space-y-4"><p className="text-sm text-muted-foreground">{editable?'RM Lead editing':'Read-only'} · {allSkills.length} skills · {groups.length} groups</p>{groups.map((g,i)=><section key={g.id} className="border-b border-border pb-4 space-y-2"><Input aria-label={`Group name ${g.name}`} value={g.name} disabled={!editable} onChange={e=>setDraft(groups.map((x,j)=>j===i?{...x,name:e.target.value}:x))} /><FilterMultiSelect label={`Skills in ${g.name}`} options={allSkills} selected={g.skills} disabled={!editable} onChange={skills=>{const chosen=new Set(skills);setDraft(groups.map((x,j)=>j===i?{...x,skills}:{...x,skills:x.skills.filter(s=>!chosen.has(s))}));}} /></section>)}{editable&&<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setDraft([...groups,{id:`group-${Date.now()}`,name:'New grouping',skills:[]}])}>Add grouping</Button><Button onClick={()=>{try{saveSkillGroups(groups,editable);recordAdminChange('skill-groupings',`${groups.length} skill groupings saved`);setDraft(null);setMessage('Skill groupings saved.');}catch(e){setMessage(e instanceof Error?e.message:'Could not save');}}}>Save taxonomy</Button></div>}{message&&<p role="status" className="text-sm">{message}</p>}</div></>;}
