/** Independent fictional SEA seed. Never imports or mutates the AP story arrays. */
import { getRegionProfile, SEA_COUNTRIES } from '@/config/regions';
import { weekAt } from './calendar';
import type { SeaOpportunity, SeaPractitionerRemarks, SeaRoleStatus } from './sea-role-types';
import { SEA_ACTIVITIES, SEA_BOOKING_STATUSES, isRemovedSeaActivity, type SeaBooking } from './sea-bookings';
import { seaBookingEdits, seaTransfers } from './sea-history-store';
import { seaLevel, seaLevelText } from './sea-levels';
import { isRetiredEmployee, registerRetiredName, cleanWorkforceList } from './workforce-retirement';
import { seaSourceRows } from './sea-source-store';
import { workforceOrgPath, subOfferings } from './workforce-org';
import { GRADES, INDUSTRIES, PRODUCTS, SKILL_SETS, type Engagement, type Practitioner, type WorkingDay } from './types';

export const SEA_PERSONAS = [
  { profileId:'sea-scheduler', id:'resource-manager', name:'Mei Ling Tan', initials:'ML', role:'Scheduler', context:'Central SEA scheduling team', email:'mei.ling@atlas-demo.sg' },
  { profileId:'sea-rm-lead', id:'resource-manager', name:'Wei Ting Lim', initials:'WT', role:'SEA RM Lead', context:'SEA scheduling leadership', email:'wei.ting@atlas-demo.sg' },
  { profileId:'sea-admin', id:'resource-manager', name:'Jun Hao Chen', initials:'JH', role:'SEA Admin', context:'SEA administration', email:'jun.hao@atlas-demo.sg' },
] as const;
export interface SeaPractitioner extends Practitioner {employeeId:string;entity:string;office:string;seaLeaveByDay?:Record<string,number>;seaRemarks:SeaPractitionerRemarks}
export interface SeaDataset { practitioners:SeaPractitioner[]; engagements:Engagement[]; allocations:SeaBooking[]; opportunities:SeaOpportunity[] }
const targets=[650,550,600,400,350,450];
const cities=['Singapore','Kuala Lumpur','Jakarta','Bangkok','Ho Chi Minh City','Manila'];
const zones=['Asia/Singapore','Asia/Kuala_Lumpur','Asia/Jakarta','Asia/Bangkok','Asia/Ho_Chi_Minh','Asia/Manila'];
const names=[['Jia Hui','Arjun','Nurul','Daniel','Wei Jie','Priya','Hui Min','Marcus','Shu Fen','Ravi','Xin Yi','Farhan','Li Ting','Ethan','Kavitha','Zhi Hao','Rachel','Aisyah','Kai Wen','Deepa','Benjamin','Mei Xuan','Hafiz','Joanne','Rui En','Vikram'],['Aiman','Siti','Kumar','Wei Ling','Hafizah','Arif','Mei Yee','Syafiq','Nadia','Kok Wai','Farah','Ganesh','Aisyah','Chee Keong','Liyana','Rajesh','Hui Shan','Izzat','Shalini','Boon Hock','Amirah','Danial','Yen Ling','Haziq','Pavithra','Zul'],['Budi','Dewi','Fajar','Indah','Agus','Ratna','Rizky','Sari','Hendra','Putri','Yusuf','Maya','Bayu','Ayu','Dimas','Wulan','Eko','Fitri','Galih','Intan','Joko','Lestari','Rangga','Nadia','Teguh','Citra'],['Nattaya','Thanawat','Ploy','Wichai','Somchai','Kanya','Arthit','Pimchanok','Chaiwat','Siriporn','Kittipong','Napat','Wanida','Pongsak','Ratchada','Anan','Suda','Tanakorn','Jiraporn','Narong','Malee','Phichit','Orathai','Sakda','Kulap','Prasit'],['Minh Anh','Quoc Bao','Thuy Linh','Hoang Nam','Thu Trang','Duc Anh','Lan Huong','Van Long','Ngoc Mai','Tuan Kiet','Bich Ngoc','Gia Huy','Phuong Thao','Minh Khoa','Hai Yen','Thanh Tung','Khanh Linh','Dinh Phuc','My Duyen','Quang Huy','Kim Ngan','Trung Hieu','Ha Vy','Bao Long','Diem Quynh','Nhat Minh'],['Carlo','Angela','Miguel','Bianca','Paolo','Kristine','Rafael','Patricia','Joshua','Camille','Gabriel','Isabel','Mark','Andrea','Luis','Katrina','Jerome','Nicole','Ramon','Trisha','Enrique','Joy','Francis','Mae','Adrian','Liza']];
const families=[['Tan','Lim','Nair','Rahman','Ng','Goh','Chua','Ong','Koh','Teo','Pillai','Menon','Lee','Yeo','Seah','Chan','Ho','Low','Sim','Toh','Wee','Quek','Iyer','Salleh','Foo','Kwek'],['Wong','Ismail','Krishnan','Hassan','Abdullah','Lee','Chong','Yusof','Subramaniam','Ahmad','Tay','Ibrahim','Lau','Othman','Rajan','Cheah','Aziz','Loh','Ramasamy','Hamid','Yap','Zainal','Kaur','Ng','Mohd','Liew'],['Santoso','Wijaya','Pratama','Kusuma','Hidayat','Setiawan','Saputra','Nugroho','Wibowo','Siregar','Halim','Gunawan','Purnomo','Lubis','Hartono','Suryadi','Rahardjo','Utomo','Sitompul','Tanoto','Permana','Hakim','Susanto','Salim','Basuki','Firmansyah'],['Saetang','Boonmee','Sukjai','Prasert','Chaiyaporn','Srisuk','Wongsa','Thongdee','Rattanakul','Phromma','Kaewkla','Somsri','Chantra','Inthasorn','Jaidee','Meesuk','Panyawong','Raksa','Siriwan','Thepsiri','Udomsak','Wattana','Yindee','Kongkaew','Buncha','Pholsri'],['Nguyen','Tran','Le','Pham','Hoang','Phan','Vu','Dang','Bui','Do','Ho','Ngo','Duong','Ly','Truong','Dinh','Mai','Cao','Lam','Ta','Ha','Luong','Trinh','Vo','Quach','Chu'],['Reyes','Cruz','Garcia','Mendoza','Santos','Bautista','Ramos','Aquino','Flores','Villanueva','Castillo','Dela Cruz','Navarro','Torres','Lopez','Gonzales','Fernandez','Domingo','Pascual','Salazar','Rivera','Mercado','Del Rosario','Tolentino','Manalo','Soriano']];
/** Unique per country: given index i%26 with family offset by i/26 gives 676 distinct pairs (above the largest country target). */
const seaName=(c:number,i:number,used:Set<string>)=>{const g=names[c]??[],f=families[c]??[];for(let k=0;k<f.length*2;k++){const fam=k<f.length?f[(Math.floor(i/g.length)+i+k)%f.length]:families[(c+1)%families.length]?.[(i+k)%f.length];const n=`${g[i%g.length]} ${fam}`;if(!used.has(n)){used.add(n);return n;}}throw Error('SEA name pool exhausted');};

/** Full SEA roster (3,000, default) or smaller Demo sample from the same fixed generator. */
export type SeaDataSize='demo'|'scale';
export const SEA_DATA_SIZE_KEY='atlas-sea-data-size';
export const SEA_DATA_SIZES:{id:SeaDataSize;label:string}[]=[{id:'demo',label:'Demo (500)'},{id:'scale',label:'Scale test (3,000)'}];
let sizeOverride:SeaDataSize|null=null;
export function getSeaDataSize():SeaDataSize{if(sizeOverride)return sizeOverride;try{return typeof window!=='undefined'&&window.localStorage.getItem(SEA_DATA_SIZE_KEY)==='demo'?'demo':'scale';}catch{return 'scale';}}
/** Stores the choice and reloads, so every SEA cache rebuilds from the chosen dataset. */
export function setSeaDataSize(size:SeaDataSize,reload=true){sizeOverride=reload?null:size;try{window.localStorage.setItem(SEA_DATA_SIZE_KEY,size);}catch{/* storage unavailable */}if(reload&&typeof window!=='undefined'&&typeof window.location?.reload==='function')window.location.reload();}
/** Baseline records (docs/data-baseline.md) that Demo must keep with their exact bookings. */
export const SEA_NAMED_PEOPLE=['SEA-100002','SEA-100003','SEA-100005','SEA-100008','SEA-100081','SEA-100150','SEA-100231'];
export const SEA_NAMED_ENGAGEMENTS=['SEA-ENG-1042','SEA-ENG-1060','SEA-ENG-1107'];
/** Engagements carrying seeded role exceptions (overdue, imminent High Win starts). */
const NAMED_INDEX=new Set(SEA_NAMED_PEOPLE.map(id=>Number(id.slice(4))-100001));
const EXCEPTION_ENGAGEMENTS=[9,33,57,5,17,29].map(i=>`SEA-ENG-${1042+i}`);
export function generateSeaData(asOf=new Date(),size:SeaDataSize=getSeaDataSize()):SeaDataset {
  const full=generateFullSeaData(asOf);
  return size==='scale'?full:demoSubset(full);
}
/** Picks ≈500 people and ≈50–60 engagements. Engagements per country follow a step-3 progression, matching
 * how bookings pick projects, so single- and multi-project people stay in proportion. People are kept only
 * with every booking intact; stride sampling keeps level/offering/skill mix proportional. */
function demoSubset(full:SeaDataset):SeaDataset{
  const byPerson=new Map<string,Set<string>>();for(const b of full.allocations){const s=byPerson.get(b.practitionerId)??new Set<string>();s.add(b.engagementId);byPerson.set(b.practitionerId,s);}
  const E=new Set<string>([...SEA_NAMED_ENGAGEMENTS,...EXCEPTION_ENGAGEMENTS]);
  SEA_COUNTRIES.forEach((country,c)=>{const local=full.engagements.filter(e=>e.country===country);const start=country==='Philippines'?1:0;const count=country==='Thailand'||country==='Philippines'?6:7;for(let k=0;k<count;k++){const e=local[(start+k*3)%local.length];if(e)E.add(e.id);}void c;});
  const keep=new Set<string>();
  const add=(id:string)=>{if(keep.has(id))return;keep.add(id);for(const e of byPerson.get(id)??[])E.add(e);};
  SEA_NAMED_PEOPLE.forEach(add);
  const fits=(id:string)=>[...(byPerson.get(id)??[])].every(e=>E.has(e));
  SEA_COUNTRIES.forEach((country,c)=>{
    const quota=Math.round((targets[c]??0)/6),eligible=full.practitioners.filter(p=>p.country===country&&fits(p.id)),have=[...keep].filter(id=>full.practitioners.find(p=>p.id===id)?.country===country).length;
    const need=Math.max(0,quota-have);for(let k=0;k<need&&k<eligible.length;k++){const p=eligible[Math.floor(k*eligible.length/need)];if(p)keep.add(p.id);}
  });
  // Coverage: every seed value still appears, and every bench age 1–10 weeks is represented.
  const index=(p:SeaPractitioner)=>Number(p.employeeId.slice(4))-100001;
  const kept=()=>full.practitioners.filter(p=>keep.has(p.id));
  const ensure=(has:(p:SeaPractitioner)=>boolean)=>{if(!kept().some(has)){const p=full.practitioners.find(p=>has(p)&&fits(p.id))??full.practitioners.find(has);if(p)add(p.id);}};
  for(const v of new Set(full.practitioners.flatMap(p=>p.skills)))ensure(p=>p.skills.includes(v));
  for(const v of new Set(full.practitioners.map(p=>p.subOfferingId)))ensure(p=>p.subOfferingId===v);
  for(const v of new Set(full.practitioners.map(p=>p.levelBand)))ensure(p=>p.levelBand===v);
  for(const v of [0.6,0.8])ensure(p=>p.contractedFte===v);
  ensure(p=>p.employmentType==='contractor');ensure(p=>index(p)%43===0&&index(p)%8!==0);for(const i of [24,104,184,298,447])ensure(p=>index(p)===i);ensure(p=>!!p.seaLeaveByDay);
  for(let age=1;age<=10;age++)ensure(p=>{const i=index(p);return i%8===0&&1+Math.floor(i/8)%10===age;});
  for(const p of full.practitioners){if(keep.size>=500)break;if(!keep.has(p.id)&&fits(p.id))keep.add(p.id);}
  const people=kept(),ids=new Set(people.map(p=>p.id));
  const engagements=full.engagements.filter(e=>E.has(e.id));
  // Role holders outside the subset move to a kept person of the same country and level; named engagements keep theirs.
  const swap=(id:string|undefined,country:string,level:string)=>!id||ids.has(id)?id:(people.find(p=>p.country===country&&p.levelBand===level)??people.find(p=>p.country===country))?.id;
  const opportunities=full.opportunities.filter(o=>engagements.some(e=>e.opportunityCode===o.id)).map(o=>({...o,roles:o.roles.map(r=>({...r,assignedPersonId:swap(r.assignedPersonId,o.country,r.level),proposedPersonId:swap(r.proposedPersonId,o.country,r.level)}))}));
  return {practitioners:people,engagements,allocations:full.allocations.filter(b=>ids.has(b.practitionerId)),opportunities};
}
function generateFullSeaData(asOf=new Date()):SeaDataset {
  const practitioners:SeaPractitioner[]=[],engagements:Engagement[]=[],allocations:SeaBooking[]=[],opportunities:SeaOpportunity[]=[];
  const weeks=new Map(Array.from({length:67},(_,i)=>[i-26,weekAt(i-26,asOf).startDate]));
  let serial=100000;const usedNames=new Set<string>();
  SEA_COUNTRIES.forEach((country,c)=>{
    const target=targets[c]??0;
    const replacements=Math.ceil(target/12);
    for(let i=0;i<target+replacements;i++){
      const id=i<target?`SEA-${++serial}`:`SEA-${103001+targets.slice(0,c).reduce((n,t)=>n+Math.ceil(t/12),0)+i-target}`;
      const name=seaName(c,i,usedNames);
      if(isRetiredEmployee(id)){registerRetiredName(name);continue;}
      const sub=subOfferings[(i*7+c)%subOfferings.length],grade=i>=target?(i%2===0?'Analyst':'Consultant'):GRADES[i%GRADES.length],industry=INDUSTRIES[(i+c)%INDUSTRIES.length],skillSet=SKILL_SETS[i%SKILL_SETS.length],product=PRODUCTS[i%PRODUCTS.length];
      if(!sub||!grade||!industry||!skillSet||!product)throw Error('SEA catalogue incomplete');
      const path=workforceOrgPath({capability:sub.capability,subOfferingId:sub.id});
      const fte=i%10===0?0.6:i%10===1?0.8:1;
      const workingDays:WorkingDay[]=fte===0.6?['Mon','Wed','Fri']:fte===0.8?['Mon','Tue','Wed','Thu']:['Mon','Tue','Wed','Thu','Fri'];
      const levelBand=grade;
      const identity={employeeId:id,entity:`SEA ${country}`,office:cities[c]??country};
      const partialLeave=i%211===7?{seaLeaveByDay:{[weekAt(1,asOf).startDate]:4}}:{};
      practitioners.push({id,...identity,...partialLeave,name,region:'SEA',country,homeCountry:country,city:cities[c]??country,timezone:zones[c]??'Asia/Singapore',grade,levelBand,levelGroup:levelBand==='Analyst'?'Junior':['Consultant','Senior Consultant'].includes(levelBand)?'Mid':grade==='Director'?'Leadership':'Senior',capability:sub.capability,industry,skillSet,product,skills:[...sub.skills],location:'Singapore',clearance:'None',onLeave:i%31===0?[{startWeek:3,endWeek:3,type:'Annual'}]:[],noticePeriod:false,careerCoach:`SEA Coach ${c+1}`,practiceManager:'Wei Ting Lim',resourceManager:'Mei Ling Tan',travelPreference:'Open to travel',workPreference:i%3===0?'Remote-first':'Hybrid',industryPreference:industry,businessUnit:path.offeringPortfolio,portfolio:path.offeringPortfolio,offering:path.offeringId,...path,certs:[],languageSkills:['English'],pod:`SEA ${sub.name} Pod`,baseFTE:fte,contractedFte:fte,workingDays,startDate:'2020-01-06',status:'active',employmentType:i%17===0?'contractor':'permanent',...(i%17===0?{contractEndDate:weekAt(40,asOf).startDate}:{}),performanceRating:'Meets',willingToTravel:true,seaRemarks:{preferences:i%3===0?'Prefers remote project work.':'Open to hybrid project work.',feedback:'Fictional scheduling feedback: confirm availability before placement.',conflicts:i%23===0?'Check existing client commitments before proposing.':'No scheduling conflicts recorded.'}});
    }
  });
  for(let i=0;i<250;i++){
    const originalId=`SEA-${100001+(i*11)%3000}`;
    const removed=isRetiredEmployee(originalId);
    const country=SEA_COUNTRIES[i%6],p=practitioners.find(p=>p.id===originalId)??practitioners[(i*11)%practitioners.length];if(!country||!p)throw Error('SEA engagement catalogue incomplete');
    const id=`SEA-ENG-${1042+i}`,engagementCode=`ENG-26-${1042+i}`,opportunityCode=`SEA-OPP-${700000+i}`;
    engagements.push({id,region:'SEA',engagementCode,opportunityCode,name:`${p.capability} programme ${i+1}`,client:`${country} ${p.industry} Group ${Math.floor(i/6)+1}`,country,industry:p.industry,capability:p.capability,startDate:weekAt(-26,asOf).startDate,endDate:weekAt(11,asOf).startDate,soldMarginPct:35,marginFloorPct:20,partner:'SEA Client Partner',projectManager:`SEA Project Lead ${i%20+1}`,clientConstraints:{clearance:'None',onsiteDays:i%3,namedTeam:false,noOffshoreData:false},workstreams:[{code:`${engagementCode}.01`,name:'Delivery'}],deliveryModel:i%7===0?'operate':i%7===1?'hybrid':'project'});
    const band=SEA_BOOKING_STATUSES[i%4]??'Sold';
    const roles=Array.from({length:removed?0:2+i%3},(_,j)=>{
      const status:SeaRoleStatus=j===0?'open':j===1?'ended':j===2?'filled':'started';
      return {id:`SEA-ROLE-${i}-${j}`,opportunityId:opportunityCode,engagementId:id,name:`${p.levelBand} delivery role ${j+1}`,status,level:p.levelBand,hoursPerWeek:j===0?24:8,start:weekAt(j===1?-8:i%6,asOf).startDate,end:weekAt(j===1?-1:i%6+5,asOf).startDate,assignedPersonId:status==='open'?undefined:p.id,proposedPersonId:status==='open'&&i%3===0?p.id:undefined,fulfilmentChannel:(i%5===0?'Recruitment':i%3===0?'Cross-border':'Internal') as 'Recruitment'|'Cross-border'|'Internal',remarks:'Fictional role planning notes.',recruitmentStatus:i%5===0?'Sourcing':undefined,candidateName:i%5===0?`Fictional Candidate ${i+1}`:undefined,joiningDate:i%5===0?weekAt(i%6,asOf).startDate:undefined,preferredLevel:i%5===0?p.levelBand:undefined,mustHaveSkills:i%5===0?p.skills.slice(0,2):undefined};
    });
    opportunities.push({id:opportunityCode,region:'SEA',winBand:band,roles,name:`${engagementCode} · ${band}`,client:engagements[i]?.client??'',industry:p.industry,capability:p.capability,country,probabilityPct:getRegionProfile('SEA').winBands[band]??100,expectedStartWeek:i%6,durationWeeks:6,pipelineStage:band==='Sold'?'Sold':band==='High Win'?'Verbally sold':'Proposed',estimatedValueSgd:250000+i*1000,partner:'SEA Client Partner',requiredRoles:removed?[]:[{grade:p.grade,skills:p.skills,skillSet:p.skillSet,product:p.product,clearance:'None',count:1+i%3,filledCount:0,percent:100,offeringId:p.offeringId}]});
  }
  practitioners.forEach((p)=>{
    const i=Number(p.employeeId.slice(4))-100001;
    const projects=engagements.filter(e=>e.country===p.country);
    const bench=i%8===0,age=1+Math.floor(i/8)%10;
    // Some booked people roll off within six weeks so upcoming bench is visible.
    const rollOff=!bench&&i%16===4&&i!==2;
    const periods=bench?[{start:-26,end:-age-1} ,{start:2+i%5,end:11}]:rollOff?[{start:-26,end:1+Math.floor(i/16)%5}]:[{start:-26,end:11}];
    periods.forEach(({start,end},period)=>{
      {
        const weeklyHours=i===2?32:i%149===0?44:i%43===0?2:i%5===0?24:p.contractedFte*getRegionProfile('SEA').standardWeekHours;
        const projectCount=i===2?2:i%7===0?3:i%5===0?2:1;
        for(let j=0;j<projectCount;j++){
          const e=projects[(i+j*3)%projects.length];if(!e)continue;
          const hours=i===2?(j===0?24:8):weeklyHours/projectCount;
          // Extra concurrent lines are usually Sold, so "multiple soft bookings" stays a genuine exception; baseline people keep their original mix.
          const bookingStatus=i===2?'Sold':j>0&&i%12!==0&&!NAMED_INDEX.has(i)?'Sold':SEA_BOOKING_STATUSES[(i+j)%4]??'Sold';
          // Keep the historical activity assignment stable when deleting the retired lines.
          if(i===2&&j===1||(i!==2&&(i+j)%5===1))continue;
          const activityType=i===2?'Billable':['Billable','','Firm initiative','Business development','Proposal support'][(i+j)%5]??'Billable';
          const hoursByWeek=Object.fromEntries(Array.from({length:end-start+1},(_,w)=>[weeks.get(start+w)??'',hours]));
          allocations.push({id:`SEA-BK-${p.id}-${period}-${j}`,region:'SEA',engagementCode:e.engagementCode??e.id,role:p.levelBand,activityType,bookingStatus,hoursByWeek,remarks:'Fictional SEA planning booking',practitionerId:p.id,engagementId:e.id,startWeek:start,endWeek:end,percent:hours/(p.contractedFte*getRegionProfile('SEA').standardWeekHours)*100,status:bookingStatus==='Sold'?'confirmed':'soft-hold',hours:hours*(end-start+1),hoursPerWeek:hours,billRate:160,costRate:85,workstreamCode:e.workstreams?.[0]?.code??'',crossBorder:false,chips:[]});
        }
      }
    });
  });
  // Keep the established roster examples intact; a handful of explicit planning exceptions
  // supply overdue demand, longer bench horizons and >40 Billable hours, rather than synthetic alerts.
  for(const i of [9,33,57]){
    const role=opportunities[i]?.roles[0];if(role){role.start=weekAt(-1-i%3,asOf).startDate;role.end=weekAt(4,asOf).startDate;}
  }
  for(const i of [5,17,29]){
    const role=opportunities[i]?.roles[0];if(role){role.start=weekAt(2,asOf).startDate;role.end=weekAt(7,asOf).startDate;}
  }
  for(const i of [24,104,184]){
    const p=practitioners.find(p=>p.id===`SEA-${100001+i}`);if(!p)continue;
    for(const b of allocations.filter(b=>b.practitionerId===p.id&&b.startWeek>0)){
      b.startWeek=8;for(const [date] of Object.entries(b.hoursByWeek))if(date<weekAt(8,asOf).startDate)delete b.hoursByWeek[date];
      b.hours=(b.hoursPerWeek??0)*(b.endWeek-b.startWeek+1);
    }
  }
  for(const i of [149,298,447]){
    const p=practitioners.find(p=>p.id===`SEA-${100001+i}`);if(!p)continue;
    for(const b of allocations.filter(b=>b.practitionerId===p.id))b.activityType='Billable';
  }
  // Forecast cohorts are interleaved by name inside every country × level, not clustered by ID.
  // Historical lines remain intact (except the deleted activity); forward planning uses separate lines.
  const forecastStart=weekAt(0,asOf).startDate;
  const exceptions=new Set([...SEA_NAMED_PEOPLE,...[24,104,184,298,447].map(i=>`SEA-${100001+i}`)]);
  const history=allocations.filter(b=>b.startWeek<0&&!exceptions.has(b.practitionerId)).map(b=>{
    const hoursByWeek=Object.fromEntries(Object.entries(b.hoursByWeek).filter(([date])=>date<forecastStart));
    return {...b,endWeek:Math.min(-1,b.endWeek),hoursByWeek,hours:(b.hoursPerWeek??0)*(Math.min(-1,b.endWeek)-b.startWeek+1)};
  });
  const buckets=new Map<string,SeaPractitioner[]>();
  for(const p of practitioners){const key=`${p.country}:${p.levelBand}`;const list=buckets.get(key)??[];list.push(p);buckets.set(key,list);}
  const forecast:SeaBooking[]=[];
  const historicalProjects=new Map<string,string[]>();for(const b of history){const ids=historicalProjects.get(b.practitionerId)??[];if(!ids.includes(b.engagementId))ids.push(b.engagementId);historicalProjects.set(b.practitionerId,ids);}
  for(const b of allocations)if(exceptions.has(b.practitionerId))forecast.push(b);
  for(const people of buckets.values()){
    people.sort((a,b)=>a.name.localeCompare(b.name));
    people.forEach((p,index)=>{
      if(exceptions.has(p.id))return;
      const slot=(4+(index*7)+SEA_COUNTRIES.findIndex(country=>country===p.country)*3)%20,kind=slot<11?'full':slot<14?'partial':slot<16?'rolloff':slot<18?'tentative':'free';
      if(kind==='free')return;
      const serial=Number(p.employeeId.slice(4)),projects=engagements.filter(e=>e.country===p.country);
      const weekly=kind==='partial'?8+(serial%5)*4:32+(serial%3)*4;
      const total=Math.min(p.contractedFte*40,weekly),end=kind==='rolloff'?2+serial%7:11;
      const status=kind==='tentative'?(serial%2?'High Win':'Medium Win'):'Sold';
      const count=kind==='tentative'?(index%20===0?2:1):serial%7===0?2:1;
      for(let j=0;j<count;j++){
        const existing=historicalProjects.get(p.id)??[],e=projects.find(e=>e.id===existing[j%existing.length])??projects[(serial+j*3)%projects.length];if(!e)continue;
        const hours=total/count,hoursByWeek=Object.fromEntries(Array.from({length:end+1},(_,w)=>[weekAt(w,asOf).startDate,hours]));
        forecast.push({id:`SEA-FC-${p.id}-${j}`,region:'SEA',practitionerId:p.id,engagementId:e.id,engagementCode:e.engagementCode??e.id,role:p.levelBand,activityType:kind==='partial'&&j===1?SEA_ACTIVITIES[1+serial%3]??'Firm initiative':'Billable',bookingStatus:status,hoursByWeek,remarks:'Fictional SEA forecast booking',startWeek:0,endWeek:end,percent:hours/(p.contractedFte*40)*100,status:status==='Sold'?'confirmed':'soft-hold',hours:hours*(end+1),hoursPerWeek:hours,billRate:160,costRate:85,workstreamCode:e.workstreams?.[0]?.code??'',crossBorder:false,chips:[]});
      }
    });
  }
  return {practitioners,engagements,allocations:[...history,...forecast],opportunities};
}
let cached:SeaDataset|undefined;
let sourceBase:Pick<SeaDataset,'practitioners'|'engagements'>|undefined;
let appliedSources:ReturnType<typeof seaSourceRows.all>|undefined;
let appliedBookingEdits:ReturnType<typeof seaBookingEdits.all>|undefined;
export function getSeaData():SeaDataset {
  cached??=generateSeaData();
  const sources=seaSourceRows.all();
  if(sources!==appliedSources){
    sourceBase??=structuredClone({practitioners:cached.practitioners,engagements:cached.engagements});
    cached.practitioners=structuredClone(sourceBase.practitioners);cached.engagements=structuredClone(sourceBase.engagements);
    for(const row of sources){const v=row.values,p=cached.practitioners.find(p=>p.employeeId===v['Employee ID']);
      if(row.source==='employees'&&p)Object.assign(p,{name:v['Name'],country:v['Country'],homeCountry:v['Country'],office:v['Office'],city:v['Office'],entity:v['Entity'],levelBand:seaLevel(v['Level']??''),grade:v['Level'],levelGroup:seaLevel(v['Level']??'')==='Analyst'?'Junior':['Consultant','Senior Consultant'].includes(v['Level']??'')?'Mid':v['Level']==='Director'?'Leadership':'Senior'});
      if(row.source==='hr'&&p){const fte=Number(v['Contracted FTE']);Object.assign(p,{contractedFte:fte,baseFTE:fte,workingDays:(v['Working Days']??'').split(/[;,]/).map(d=>d.trim()),startDate:v['Start Date'],leavingDate:v['Leaving Date']||undefined,employmentType:v['Employment Type']});}
      if(row.source==='skills'&&p){const skill=v['Skill']??'';if(!p.skills.includes(skill))p.skills.push(skill);p.languageSkills=[...new Set([...p.languageSkills,...(v['Languages']??'').split(/[;,]/).map(s=>s.trim()).filter(Boolean)])];}
      if(row.source==='engagements'){const e=cached.engagements.find(e=>e.engagementCode===v['Engagement Code']);if(e)Object.assign(e,{name:v['Project Name'],client:v['Client'],country:v['Country'],startDate:v['Start Date'],endDate:v['End Date']});}
    }
    appliedSources=sources;
  }
  const edits=seaBookingEdits.all();
  if(edits!==appliedBookingEdits)for(const edit of edits){
    const index=cached.allocations.findIndex(a=>a.id===edit.id);
    if(index>=0){if(edit.value)cached.allocations[index]=structuredClone(edit.value);else cached.allocations.splice(index,1);}
    else if(edit.value&&!isRetiredEmployee(edit.value.practitionerId))cached.allocations.push(structuredClone(edit.value));
  }
  if(edits!==appliedBookingEdits)cached.allocations=cleanWorkforceList(cached.allocations);
  appliedBookingEdits=edits;
  for(const transfer of [...seaTransfers.all()].sort((a,b)=>a.date.localeCompare(b.date))){
    if(transfer.date>new Date().toISOString().slice(0,10))continue;
    const p=cached.practitioners.find(p=>p.employeeId===transfer.employeeId);
    if(p)Object.assign(p,{entity:transfer.toEntity,office:transfer.toOffice,city:transfer.toOffice,country:transfer.toCountry,homeCountry:transfer.toCountry});
  }
  for(const b of cached.allocations)b.role=seaLevelText(b.role);
  if(cached.allocations.some(b=>isRemovedSeaActivity(b.activityType)))cached.allocations=cached.allocations.filter(b=>!isRemovedSeaActivity(b.activityType));
  return cached;
}