import {test} from 'vitest';
import {switchRegion} from '../session';
test('probe',async()=>{switchRegion('SEA');
 const {getSeaData}=await import('../sea-seed');const t=performance.now();const d=getSeaData();console.log('gen',performance.now()-t);
 const cnt=(a:any[],f:(x:any)=>any)=>{const m:Record<string,number>={};for(const x of a)for(const v of [f(x)].flat())m[String(v)]=(m[String(v)]??0)+1;return m};
 console.log(d.practitioners.length,d.engagements.length,d.allocations.length,d.opportunities.length,JSON.stringify(cnt(d.practitioners,p=>p.country)),JSON.stringify(cnt(d.opportunities,o=>o.winBand)),JSON.stringify(cnt(d.opportunities.flatMap(o=>o.roles),r=>r.status)));
 const {getSeaAlerts}=await import('../sea-alerts');const t2=performance.now();const a=getSeaAlerts();console.log('alerts',performance.now()-t2,a.length,JSON.stringify(cnt(a,x=>x.ruleId)));
 const ov=a.filter(x=>x.ruleId==='overlap').slice(0,3);console.log(JSON.stringify(ov));
},120000);
