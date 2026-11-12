
import {test} from 'vitest';import {getSeaData} from '@/data/sea-seed';test('x',()=>{
const t0=Date.now();const d=getSeaData();console.log('ms',Date.now()-t0);
const cnt=(a:any[],f:(x:any)=>any)=>{const m:Record<string,number>={};for(const x of a){for(const v of [f(x)].flat())m[v]=(m[v]??0)+1}return m};
const P=d.practitioners;console.log('people',P.length,'eng',d.engagements.length,'book',d.allocations.length,'opps',d.opportunities.length);
console.log(Object.keys(P[0]).join(','));
for(const k of ['country','levelBand','grade','capability','industry','fte','workforceStatus','employmentType','offering','offeringPortfolio']) console.log(k,JSON.stringify(cnt(P,(p:any)=>p[k])));
console.log('skills',JSON.stringify(cnt(P,(p:any)=>p.skills)));
console.log('languages',JSON.stringify(cnt(P,(p:any)=>p.languages)));
console.log('winbands',JSON.stringify(cnt(d.opportunities,(o:any)=>o.winBand)));
console.log('bookStatus',JSON.stringify(cnt(d.allocations,(b:any)=>b.bookingStatus)));
console.log('activity',JSON.stringify(cnt(d.allocations,(b:any)=>b.activityType??b.activity)));
console.log(JSON.stringify(d.allocations[0]).slice(0,600));
console.log(JSON.stringify(P[0]).slice(0,1500));
});
