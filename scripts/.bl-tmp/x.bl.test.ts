import {test} from 'vitest';
test('x',async()=>{const o:any={};
 const ss=await import('@/data/sea-skill-search');const {getSeaData}=await import('@/data/sea-seed');const P=getSeaData().practitioners;
 const L:Record<string,number>={};for(const p of P){for(const l of ss.seaSkillProfile(p.employeeId)?.languages??[])L[l]=(L[l]??0)+1}o.lang=L;
 o.havy=[...(ss.seaSkillProfile('SEA-102405')?.skills??new Map())];o.havyLang=ss.seaSkillProfile('SEA-102405')?.languages;
 const a=await import('@/data/sea-ask');const ev:any=a.executeSeaAsk(a.parseSeaAsk('Who has SAP BTP and is free 16h a week in December in Vietnam?')!);o.keys=Object.keys(ev);o.ev=JSON.stringify(ev).slice(0,2500);
 const fx=await import('@/data/scenario-fixtures');fx.seedScenarioFixtures();const st=await import('@/data/store');const ps:any[]=(st as any).practitioners?.all?.()??(st as any).getPractitioners?.()??[];o.stKeys=Object.keys(st).slice(0,40);
 const sel=await import('@/data/selectors');o.sel=Object.keys(sel).slice(0,60);
 (await import('node:fs')).writeFileSync('/tmp/bl/x.json',JSON.stringify(o,null,1));},200000);
