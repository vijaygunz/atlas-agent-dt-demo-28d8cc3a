import {useRouterState,Link} from '@tanstack/react-router';
import {isScenarioSandbox} from '@/data/scenario-mode';
import {auditEvents} from '@/data/seed';
import {useRequestVersion} from '@/data/request-store';
import {rfpPursuits} from '@/data/rfp-teams';
import {savedBookingEdits} from '@/data/scheduling-edits';
import {supportRequests,partnerMetrics} from '@/data/partner';
import {formatDate,formatNumber} from '@/locales/i18n';
export function ScenarioResult(){
 const path=useRouterState({select:s=>s.location.pathname});useRequestVersion();rfpPursuits.useVersion();savedBookingEdits.useVersion();supportRequests.useVersion();
 if(!isScenarioSandbox()||!['/scheduling','/approvals','/audit'].includes(path))return null;
 let review:{id:string;baseline:string[];benchBefore:number}|null=null;
 try{const raw=typeof window!=='undefined'?localStorage.getItem('atlas-scenario-review'):null;if(raw)review=JSON.parse(raw);}catch{/* A standalone result panel can show recent actions. */}
 const baseline=new Set(review?.baseline??[]);
 const events=[...auditEvents].filter(e=>!baseline.has(e.id)&&e.action!=='Viewed practitioner profile').reverse().slice(0,8);
 return <section className="mb-3 space-y-2 border-l-2 border-primary bg-secondary/40 p-3" data-scenario={path==='/audit'?'audit':'result'}>
  <h2 className="text-sm font-semibold">Scenario result and audit</h2>
  {review?.id==='bid'&&<p className="text-xs">Bench next two weeks: {formatNumber(review.benchBefore)} → {formatNumber(partnerMetrics().benchNext)} · {supportRequests.all().filter(r=>r.status==='approved').length} approved pursuit-support bookings</p>}
  {rfpPursuits.all().slice(0,1).map(p=><p className="text-xs" key={p.id}>{p.name} · indicative team · no bookings or holds</p>)}
  {events.map((e,i)=><details key={e.id} open={path==='/audit'&&i===0} data-scenario={i===0?'audit-entry':undefined} className="text-xs"><summary className="cursor-pointer font-medium">{e.action} · {e.agent}</summary><p className="mt-1">{e.outcome} · {formatDate(e.timestamp,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Singapore'})}</p></details>)}
  {events.length===0&&<p className="text-xs">No saved action recorded yet.</p>}
  <Link to="/audit" className="text-xs underline">Audit log</Link>
 </section>;
}