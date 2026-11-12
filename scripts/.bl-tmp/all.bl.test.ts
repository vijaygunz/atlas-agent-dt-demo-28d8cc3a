import {test} from 'vitest';
import {getSeaData} from '@/data/sea-seed';
const out:Record<string,unknown>={};
const S=(k:string,f:()=>unknown)=>{try{out[k]=f()}catch(e){out[k]='ERR '+(e as Error).message}};
const cnt=(a:any[],f:(x:any)=>any)=>{const m:Record<string,number>={};for(const x of a)for(const v of [f(x)].flat())m[String(v)]=(m[String(v)]??0)+1;return m};
test('baseline',async()=>{
 const d=getSeaData();const P=d.practitioners;
 S('ids',()=>({p231:P.find(p=>p.employeeId==='SEA-100231'),e1042:d.engagements.find(e=>e.engagementCode==='ENG-26-1042'),e1107:d.engagements.find(e=>e.engagementCode==='ENG-26-1107'),havy:P.filter(p=>/Ha Vy|Pham/.test(p.name)).map(p=>[p.employeeId,p.name,p.skills.join('/'),p.country]).slice(0,40)}));
 S('btpVN',()=>P.filter(p=>p.country==='Vietnam'&&p.skills.includes('SAP BTP')).map(p=>p.employeeId+' '+p.name+' '+p.levelBand));
 const w=await import('@/data/sea-walkthrough');S('walk',()=>{const x=w.walkthroughPeople();return {x,names:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,P.find(p=>p.employeeId===v)?.name??d.engagements.find(e=>e.id===v||e.engagementCode===v)?.name]))}});
 S('walkSteps',()=>w.SEA_WALKTHROUGH_STEPS);
 const a=await import('@/data/sea-ask');S('starters',()=>a.SEA_STARTERS);
 S('starterAnswers',()=>Object.values(a.SEA_STARTERS).flat().map(q=>{const pl=a.parseSeaAsk(q);if(!pl)return [q,'no parser'];const ev:any=a.executeSeaAsk(pl);return [q,ev.answer??ev.summary,(ev.rows??ev.table?.rows??[]).length, JSON.stringify(ev.table?.rows?.slice?.(0,8)??ev.rows?.slice?.(0,8))?.slice(0,900)]}));
 const q=await import('@/data/sea-quick-ask');S('pills',()=>({s:q.SCHEDULER_PILLS,l:q.LEAD_PILLS}));
 S('pillAnswers',()=>[...new Set([...q.SCHEDULER_PILLS,...q.LEAD_PILLS])].filter(x=>x!=='Person snapshot'&&x!=='Upload help').map(l=>{const ev:any=q.quickEvidence(l);return [l,ev.answer??ev.summary,JSON.stringify(ev.table?.rows?.slice(0,5)??ev.rows?.slice(0,5))?.slice(0,600)]}));
 S('lists',()=>({levels:cnt(P,p=>p.levelBand),countries:cnt(P,p=>p.country),offerings:cnt(P,p=>p.offering),subOfferings:cnt(P,p=>p.subOffering),portfolios:cnt(P,p=>p.offeringPortfolio),capability:cnt(P,p=>p.capability),skills:cnt(P,p=>p.skills),languages:cnt(P,p=>p.languageSkills),employment:cnt(P,p=>p.employmentType),status:cnt(P,p=>p.status),fte:cnt(P,p=>p.contractedFte),workingDays:cnt(P,p=>p.workingDays.join('')),winBands:cnt(d.opportunities,o=>o.winBand),bookingStatus:cnt(d.allocations,b=>b.bookingStatus),activity:cnt(d.allocations,b=>b.activityType),roleStatus:cnt(d.opportunities.flatMap(o=>o.roles),r=>r.status),leaving:P.filter((p:any)=>p.leavingDate).length,leaveKeys:Object.keys(P[0])}));
 S('activityList',async()=>0);
 const bk=await import('@/data/sea-bookings');S('constants',()=>({acts:bk.SEA_ACTIVITIES,stat:bk.SEA_BOOKING_STATUSES}));
 S('edge',()=>{const wk=new Map<string,Map<string,{b:number,all:number}>>();for(const b of d.allocations){const pid=(b as any).practitionerId??(b as any).employeeId;for(const [k,h] of Object.entries(b.hoursByWeek)){const m=wk.get(pid)??new Map();wk.set(pid,m);const c=m.get(k)??{b:0,all:0};c.all+=h;if(b.activityType==='Billable')c.b+=h;m.set(k,c)}}
  const projects=new Map<string,Set<string>>();for(const b of d.allocations){const pid=(b as any).practitionerId??(b as any).employeeId;const s=projects.get(pid)??new Set();s.add(b.engagementCode);projects.set(pid,s)}
  const over40=[...wk].filter(([,m])=>[...m.values()].some(c=>c.b>40)).map(([k])=>k);
  const under4=[...wk].filter(([,m])=>[...m.values()].some(c=>c.all>0&&c.all<4)).map(([k])=>k);
  const multi=[...projects].filter(([,s])=>s.size>1);
  return {bookingKeys:Object.keys(d.allocations[0]),partTime:P.filter(p=>p.contractedFte<1).length,partTimeEx:P.filter(p=>p.contractedFte<1).slice(0,3).map(p=>p.employeeId+' '+p.name+' '+p.contractedFte),multiProject:multi.length,multiMax:Math.max(...multi.map(([,s])=>s.size)),multiEx:multi.slice(0,3).map(([k,s])=>k+' '+[...s].join(',')),over40:over40.length,over40Ex:over40.slice(0,5),under4:under4.length,under4Ex:under4.slice(0,5),contractors:P.filter(p=>p.employmentType==='contractor').length,partialLeave:P.filter(p=>p.seaLeaveByDay).map(p=>p.employeeId)}});
 const cb=await import('@/data/sea-capacity-bench');S('supply',()=>{const rows=cb.seaSupplyRows(P,d.allocations);return {totals:cb.supplyTotals(rows),ages:cb.benchAges(rows),defs:Object.values(cb.SUPPLY_DEFINITIONS).map(x=>x.label),row0:Object.keys(rows[0]??{})}});
 const hs=await import('@/data/sea-history');S('transfers',async()=>0);
 const al=await import('@/data/sea-alerts');S('alerts',()=>{const x=al.getSeaAlerts();return {total:x.length,byRule:cnt(x,(a:any)=>a.ruleId??a.type),bySev:cnt(x,(a:any)=>a.severity)}});
 const ar=await import('@/data/sea-alert-rules');const rg=await import('@/config/regions');S('rules',()=>ar.seedSeaAlertRules(rg.getRegionProfile('SEA')).map(r=>[r.id,r.name,r.threshold,r.severity]));
 S('util',()=>{const r:any=hs.getSeaUtilisation('month' as any);return JSON.stringify(r).slice(0,1500)});
 const ov=await import('@/data/sea-overview');S('overview',()=>{const rows=cb.seaSupplyRows(P,d.allocations);const ids=new Set(P.map(p=>p.id));const ac=ov.actualSeries(ids,'country');const fc=ov.forecastSeries(rows,'country');const alerts=al.getSeaAlerts();const n=ov.overviewNumbers(rows,ac,fc,d.opportunities as any,alerts,()=>0,'country');return {n,summary:ov.overviewSummary(n),dvs:JSON.stringify(ov.demandVsSupply(d.allocations,d.opportunities as any,fc)).slice(0,800)}});
 const lk=await import('@/data/sea-leakage');S('leak',()=>{const r=lk.leakageRows(lk.leakageRange('month' as any));return {rows:r.length,tiles:lk.leakageTiles(r)}});
 // AP
 const rv=await import('@/data/rm-viewing');const bks=await import('@/data/books');
 S('apBooks',()=>rv.rmUsers.map(u=>{const t=rv.resolveViewing(u.id,'today','2026-11-12');const all=rv.resolveViewing(u.id,'all','2026-11-12');return {id:u.id,name:u.name,role:u.role,todayHead:t.people.length,allHead:all.people.length,books:all.available.map(b=>({name:b.book.name,access:b.access,src:b.sources.join('+'),head:rv.resolveViewing(u.id,b.book.id as any,'2026-11-12').people.length}))}}));
 S('helen',()=>{const r=bks.getRollup('rm-helen');return {headcount:r.headcount,fte:+r.contractedFte.toFixed(1),bookCount:r.bookCount,rmIds:r.rmIds,books:r.books.map(b=>({name:b.book.name,head:b.headcount,fte:+b.contractedFte.toFixed(1),rms:b.assignments.map(a=>a.rmId+':'+a.daysOfWeek.join(''))}))}});
 const ap=await import('@/data/admin-policy');S('admin',()=>ap.ADMIN_ROLES.map(r=>[r,ap.defaultPermission(r,'access Admin')]));
 const sc=await import('@/data/scenario-tours');const fx=await import('@/data/scenario-fixtures');S('scen',()=>({list:sc.GUIDED_SCENARIOS.map(s=>({id:s.id,title:s.title,persona:s.persona,route:s.route,steps:s.steps.map(x=>x.caption)})),people:fx.SCENARIO_PEOPLE,bank:fx.SCENARIO_BANK,clients:fx.SCENARIO_CLIENTS}));
 S('fixtures',()=>{fx.seedScenarioFixtures();return 'seeded'});
 const db=await import('@/data/dashboard');S('practice',()=>JSON.stringify(db.getPracticeDashboard()).slice(0,2500));
 S('project',()=>JSON.stringify((db as any).getProjectDashboard()).slice(0,2000));
 const cfg=await import('@/data/rm-dashboard-config');S('rmTiles',()=>({all:Object.fromEntries(Object.entries(cfg.TILE_DEFINITIONS).map(([k,v])=>[k,v[0]])),defaults:['rm','floating-rm','rm-lead-director','pod-leader','national-rm-admin'].map(r=>[r,cfg.roleDefaults(r as any)])}));
 for(const k of Object.keys(out)) if(out[k] instanceof Promise) out[k]=await out[k];
 (await import('node:fs')).writeFileSync('/tmp/bl/out.json',JSON.stringify(out,null,1));
},300000);
