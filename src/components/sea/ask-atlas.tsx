import { useEffect, useRef, useState } from 'react';
import { Link, useSearch } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { MessageSquare, Send, Loader2, Maximize2, Minimize2, X, ChevronDown, ChevronUp } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { getPersona } from '@/data/session';
import { SEA_STARTERS, anonymiseSeaQuestion, resolveSeaNames, parseSeaAsk, executeSeaAsk, logSeaAsk } from '@/data/sea-ask';
import type { SeaAskEvidence } from '@/data/sea-ask-contract';
import { askAtlasSeaAI } from '@/lib/sea-ask.functions';
import { buildSeaBriefing,buildPageSummary,type SeaBriefing } from '@/data/sea-briefings';
import { BriefingPanel } from './briefing-panel';
import type { SummaryRequest } from './briefing-controls';
import { QuickEnquiries, PersonSnapshotCard } from './quick-enquiries';
import { personSnapshot, quickEvidence, uploadHelp, type PersonSnapshot } from '@/data/sea-quick-ask';
import { openRolesFor } from '@/data/sea-capacity-bench';
import { hasRetiredReference } from '@/data/workforce-retirement';

interface Answer {id?:number;question:string;evidence:SeaAskEvidence;intro:string;mode:string;followups:string[];snapshot?:PersonSnapshot;snapshotSummary?:string}
const destinations:Record<string,'/sea/skill-search'|'/sea/reports'|'/sea/master-schedule'|'/sea/capacity-bench'|'/sea/pipeline'|'/sea/dashboard'|'/sea/data'>={'skill-search':'/sea/skill-search',reports:'/sea/reports','master-schedule':'/sea/master-schedule','capacity-bench':'/sea/capacity-bench',pipeline:'/sea/pipeline',dashboard:'/sea/dashboard',data:'/sea/data'};
export function SeaAskAtlas(){
 const [open,setOpen]=useState(false),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[answers,setAnswers]=useState<Answer[]>([]);
 const [brief,setBrief]=useState<SeaBriefing|null>(null);
 const {seaFilters={}}=useSearch({from:'/sea'}),ask=useServerFn(askAtlasSeaAI),persona=getPersona(),role=persona?.role==='SEA RM Lead'?'SEA RM Lead':persona?.role==='SEA Admin'?'SEA Admin':'Scheduler';
 const starters=SEA_STARTERS[role],scroller=useRef<HTMLDivElement>(null);
 const [expanded,setExpanded]=useState(false),[showQuick,setShowQuick]=useState(true),[mounted,setMounted]=useState(false);
 useEffect(()=>setMounted(true),[]);
 useEffect(()=>{if(!open)return;const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc);},[open]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(v=>!v);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 useEffect(()=>{const el=scroller.current;if(el)requestAnimationFrame(()=>{el.scrollTop=el.scrollHeight;});if(answers.length||brief)setShowQuick(false);},[answers,busy,brief,open,expanded]);
 useEffect(()=>{const show=(e:Event)=>{const request=(e as CustomEvent<SummaryRequest>).detail,b=buildPageSummary(request.page,request.filters,request.lines);if(request.reportRange)for(const s of b.sections)for(const l of s.lines)l.search.reportRange=request.reportRange;setBrief(b);setOpen(true);};window.addEventListener('sea-page-summary',show);return()=>window.removeEventListener('sea-page-summary',show);},[]);
 function generateBrief(kind:'weekly'|'leadership'){setBusy(true);setOpen(true);requestAnimationFrame(()=>setTimeout(()=>{try{const b=buildSeaBriefing(kind,seaFilters);setBrief(b);logSeaAsk(b.title,{answer:'',tables:[],sources:[{page:'overview',filters:{seaFilters},detail:b.scope}],asOf:b.asOf,tools:['overview','utilisation','alerts','change_history']},'deterministic briefing');}catch(e){console.error(e);}finally{setBusy(false);}},50));}
 function addQuick(label:string,evidence:SeaAskEvidence){logSeaAsk(label,evidence,'deterministic quick enquiry');setAnswers(a=>[...a,{question:label,evidence,intro:'',mode:'deterministic',followups:[...starters]}]);}
 function runQuick(label:string){setBrief(null);if(label==='Leadership brief'||label==='How is SEA doing?'){generateBrief(label==='Leadership brief'?'leadership':'weekly');return;}setBusy(true);setTimeout(()=>{try{addQuick(label,label==='Upload help'?uploadHelp():quickEvidence(label,seaFilters));}finally{setBusy(false);}},30);}
 async function showPerson(id:string){setBusy(true);setBrief(null);setTimeout(()=>{const s=personSnapshot(id);if(!s){setBusy(false);return;}const entryId=Date.now()+Math.random();setAnswers(a=>[...a,{id:entryId,question:`Person snapshot · ${s.person.name}`,evidence:s.evidence,intro:'',mode:'deterministic',followups:[],snapshot:s,snapshotSummary:resolveSeaNames(s.summary)}]);logSeaAsk(`Person snapshot [[${id}]]`,s.evidence,'selector snapshot');setBusy(false);void ask({data:{question:`Write a two-line person snapshot for [[${id}]] using only supplied facts.`,role,filters:{employee:[id]},evidence:JSON.stringify(s.evidence)}}).then(r=>{if(r.intro)setAnswers(a=>a.map(x=>x.id===entryId?{...x,snapshotSummary:resolveSeaNames(r.intro)}:x));}).catch(()=>{});},30);}
 function findRole(snapshot:PersonSnapshot){const rows=openRolesFor(snapshot.person);addQuick(`Roles for ${snapshot.person.name}`,{answer:`${rows.length} open roles, prioritised by level and Sold status. Review fit in Pipeline before proposing.`,tables:[{title:'Potential open roles',columns:['Project','Role','Level','h/week','Win band'],rows:rows.map(x=>[`[[${x.role.engagementId}]]`,x.role.name,x.role.level,x.role.hoursPerWeek,x.winBand])}],sources:[{page:'pipeline',detail:'Open roles by person level',filters:{seaFilters:{level:[snapshot.person.levelBand]}}}],asOf:new Date().toLocaleString('en-SG'),tools:['open_roles']});}
 async function submit(value:string){if(busy||!value.trim())return;setBusy(true);setQuestion('');
  if(hasRetiredReference(value)){setAnswers(a=>[...a,{question:'Unsupported level or removed record',evidence:{answer:'No matching people or roles. Choose a supported level.',tables:[],sources:[],asOf:new Date().toISOString(),tools:[]},intro:'',mode:'deterministic',followups:[...starters]}]);setBusy(false);return;}
  if(role==='SEA RM Lead'&&/weekly sea update|leadership brief/i.test(value)){generateBrief(/leadership/i.test(value)?'leadership':'weekly');return;}
  setBrief(null);
  let mode='off',intro='',followups=[...starters],plan=parseSeaAsk(value),evidence:SeaAskEvidence={answer:'This data is not available. Try a question about people, schedules, utilisation, alerts, or open roles.',tables:[],sources:[],asOf:'No source was read.',tools:[]};
  try{
   const safe=anonymiseSeaQuestion(value);
   // Familiar questions use exact parser constraints; AI chooses tools for other phrasing.
   if(!plan){const selected=await ask({data:{question:safe,role,filters:seaFilters}});plan=selected.plan;mode=selected.mode;}
   if(plan){evidence=executeSeaAsk(plan,seaFilters);const effectiveFilters=evidence.sources[0]?.filters['seaFilters']??seaFilters;const explained=await ask({data:{question:safe,role,filters:effectiveFilters as typeof seaFilters,evidence:JSON.stringify(evidence)}});mode=explained.mode;intro=explained.intro;followups=explained.followups.length===3?explained.followups:plan.tool==='search_people'?['Which open roles need these skills?','What are the alerts in Vietnam?','Explain weekly free hours.']:plan.tool==='utilisation'?['Compare utilisation by country this period.','Show Thailand leakage this period.','What are the top risks in Thailand?']:starters;}
  }catch{if(plan){try{evidence=executeSeaAsk(plan,seaFilters);}catch{evidence.answer='This data is not available in the current view.';}}}
  finally{logSeaAsk(value,evidence,mode);setAnswers(a=>[...a,{question:value,evidence,intro,mode,followups}]);setBusy(false);}
 }
 const panel=<>{!open&&<Button aria-label="Ask Atlas SEA" title="Ask Atlas · Ctrl+K" onClick={()=>setOpen(true)} className="fixed bottom-5 right-5 z-50 size-14 rounded-full shadow-lg"><MessageSquare className="size-6"/></Button>}
 {open&&<div role="dialog" aria-label="Ask Atlas · SEA" className={`fixed bottom-5 right-5 z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl ${expanded?'h-[calc(100vh-2.5rem)] w-[min(820px,calc(100vw-2.5rem))]':'h-[min(600px,calc(100vh-2.5rem))] w-[min(400px,calc(100vw-2.5rem))]'}`}>
  <div className="flex items-center gap-2 border-b border-border px-3 py-2"><div className="min-w-0 flex-1"><p className="text-sm font-semibold">Ask Atlas · SEA</p><p className="text-xs text-muted-foreground">Read-only · SEA data</p></div>
   <Button size="icon" variant="ghost" className="size-8" aria-label={showQuick?'Hide quick prompts':'Show quick prompts'} onClick={()=>setShowQuick(v=>!v)}>{showQuick?<ChevronUp className="size-4"/>:<ChevronDown className="size-4"/>}</Button>
   <Button size="icon" variant="ghost" className="size-8" aria-label={expanded?'Shrink chat':'Expand chat'} onClick={()=>setExpanded(v=>!v)}>{expanded?<Minimize2 className="size-4"/>:<Maximize2 className="size-4"/>}</Button>
   <Button size="icon" variant="ghost" className="size-8" aria-label="Close Ask Atlas" onClick={()=>setOpen(false)}><X className="size-4"/></Button></div>
  {showQuick&&<div className="max-h-[40%] shrink-0 overflow-y-auto border-b border-border p-3"><QuickEnquiries role={role} busy={busy} onPick={runQuick} onPerson={id=>void showPerson(id)} onQuestion={q=>{if(q.startsWith('Summarise project'))void submit(q);else setQuestion(q);}}/></div>}
  <div ref={scroller} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
  {role==='SEA RM Lead'&&<div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={()=>generateBrief('weekly')}>Weekly SEA update</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>generateBrief('leadership')}>Leadership brief</Button></div>}
  {!answers.length&&<div className="space-y-2"><h2 className="text-sm font-medium">Ask a question</h2>{starters.map(q=><Button key={q} variant="outline" className="h-auto w-full justify-start whitespace-normal py-2 text-left text-xs" onClick={()=>void submit(q)}>{q}</Button>)}</div>}
  {answers.map((a,i)=>a.snapshot?<PersonSnapshotCard key={a.id??i} snapshot={a.snapshot} summary={a.snapshotSummary??''} onClose={()=>setOpen(false)} onFindRole={()=>findRole(a.snapshot as PersonSnapshot)}/>:<section key={i} className="space-y-3 border-b border-border pb-4"><p className="text-sm font-semibold">{a.question}</p>{a.mode==='off'&&<p className="text-xs text-muted-foreground">AI answers are off in this environment</p>}{a.intro&&<p className="text-sm">{resolveSeaNames(a.intro)}</p>}<p className="text-sm">{resolveSeaNames(a.evidence.answer)}</p>
   {a.evidence.tables.map((t,j)=><div key={j}><h3 className="mb-1 text-xs font-semibold">{resolveSeaNames(t.title)}</h3><div className="max-h-80 overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-muted"><tr>{t.columns.map(c=><th key={c} className="whitespace-nowrap p-2 text-left font-medium">{c}</th>)}</tr></thead><tbody>{t.rows.map((r,k)=><tr key={k} className="border-b border-border">{r.map((c,l)=><td key={l} className={`p-2 ${typeof c==='number'?'text-right tabular-nums':''}`}>{typeof c==='string'?resolveSeaNames(c):c??'Not available'}</td>)}</tr>)}</tbody></table>{!t.rows.length&&<p className="py-3 text-xs text-muted-foreground">No matching records.</p>}</div></div>)}
   <div><h3 className="text-xs font-semibold">Sources</h3>{a.evidence.sources.map((s,j)=><Link key={j} to={destinations[s.page]??'/sea/data'} search={s.filters} onClick={()=>setOpen(false)} className="mt-1 block text-xs text-primary underline">{s.page.replaceAll('-',' ')} · {s.detail}</Link>)}</div><p className="text-xs text-muted-foreground">Data as of · {a.evidence.asOf}</p>
   <div className="flex flex-col gap-1">{a.followups.map(q=><Button key={q} disabled={busy} variant="ghost" className="h-auto justify-start whitespace-normal px-0 py-1 text-left text-xs text-primary" onClick={()=>void submit(q)}>{resolveSeaNames(q)}</Button>)}</div>
  </section>)}{brief&&<BriefingPanel key={brief.title+brief.asOf+brief.scope} brief={brief} filters={seaFilters}/>}{busy&&<p role="status" className="flex items-center gap-2 text-xs"><Loader2 className="size-4 animate-spin"/>Reading SEA data…</p>}</div>
  <form className="flex items-end gap-2 border-t border-border p-3" onSubmit={e=>{e.preventDefault();void submit(question);}}><Textarea autoFocus aria-label="SEA question" placeholder="Ask about SEA people, projects or hours…" value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void submit(question);}}} className="min-h-12 resize-none text-sm"/><Button type="submit" size="icon" disabled={busy||!question.trim()} aria-label="Send SEA question"><Send className="size-4"/></Button></form>
  </div>}</>;
 return <><Button variant="outline" size="sm" aria-label="Open Ask Atlas" title="Ask Atlas · Ctrl+K" onClick={()=>setOpen(true)} className="h-9 shrink-0 gap-1"><MessageSquare className="size-4"/><span className="hidden md:inline">Ask Atlas</span></Button>{mounted&&createPortal(panel,document.body)}</>;
}