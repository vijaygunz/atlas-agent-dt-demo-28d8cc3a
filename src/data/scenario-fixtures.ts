import { allocations, engagements, practitioners, auditEvents } from './seed';
import { getApWorkforce } from './ap-workforce';
import { MARCUS_TAN_ID } from './firm-pool';
import { replaceContents, withoutSync } from './remote/sync';
import { startOfWeek, weekAt } from './calendar';
import { setBookingDates } from './booking-dates';
import { isScenarioSandbox } from './scenario-mode';
import type { Allocation, Practitioner } from './types';

export const SCENARIO_BANK = 'ENG-SCENARIO-BANK';
export const SCENARIO_PEOPLE = { pm:'P-SCENARIO-PM', team:'P-SCENARIO-TEAM', returner:'P-SCENARIO-RTW', planner:'P-SCENARIO-SIX', leave:'P-SCENARIO-LEAVE' };
export const SCENARIO_CLIENTS = ['Bank A','Insurer D','Statutory Board B','Telco C','Retailer E','Logistics K'];
const baseline = { people:structuredClone([...practitioners]), engagements:structuredClone([...engagements]), allocations:structuredClone([...allocations]), audit:structuredClone([...auditEvents]) };
export function januaryWindow(from = new Date()) {
 const year=from.getUTCFullYear()+(from.getUTCMonth()>0?1:0);
 const start=weekAt(0,new Date(`${year}-01-04T00:00:00Z`)).startDate;
 return {start,end:weekAt(0,new Date(Date.parse(start)+27*86400000)).startDate, last:new Date(Date.parse(start)+27*86400000).toISOString().slice(0,10)};
}
export function seedScenarioFixtures() {
 if(!isScenarioSandbox())return;
 const template=practitioners.find(p=>p.country==='Singapore'); if(!template)throw Error('Scenario roster unavailable');
 const monday=weekAt(0).startDate;
 const defs=[['pm','Alex Chen · PM','Manager'],['team','Nadia Lim','Senior Consultant'],['returner','Priya Das','Senior Consultant'],['planner','Daniel Lee · six clients','Manager'],['leave','Mei Wong','Consultant']] as const;
 const people=defs.map(([key,name,grade])=>{const p:Practitioner={...structuredClone(template),id:SCENARIO_PEOPLE[key],name,grade,levelBand:grade,resourceManager:'Lisa',practiceManager:'Kevin',careerCoach:'Aisha Rahman',country:'Singapore',homeCountry:'Singapore',city:'Singapore',capability:'AI & Data',offeringId:'off-ai-data',status:'active',startDate:'2020-01-01',employmentType:'permanent',baseFTE:1,contractedFte:1,workingDays:['Mon','Tue','Wed','Thu','Fri'],onLeave:[],skills:['Python','Databricks'],clearance:'None'};delete p.leavingDate;delete p.contractEndDate;return p;});
 const base={industry:'Banking' as const,capability:'AI & Data' as const,country:'Singapore',startDate:monday,endDate:weekAt(12).startDate,soldMarginPct:40,marginFloorPct:20,partner:'Susan',projectManager:'Marcus Tan',engagementManagerId:MARCUS_TAN_ID,deliveryModel:'project' as const,clientConstraints:{clearance:'None' as const,onsiteDays:0,namedTeam:false,noOffshoreData:false}};
 const works=SCENARIO_CLIENTS.map((client,i)=>({...base,id:i===0?SCENARIO_BANK:`ENG-SCENARIO-${i}`,name:i===0?'Bank A · delivery programme':`${client} · advisory`,client,engagementCode:`ENG-SCENARIO-${i+1}`,opportunityCode:`OPP-SCENARIO-${i+1}`,letterRequiresChangeNotification:i===0}));
 withoutSync(()=>{
  replaceContents(practitioners,[...baseline.people,...people]); replaceContents(engagements,[...baseline.engagements,...works]);
  const fixtures:Allocation[]=[{id:'scenario-pm',practitionerId:SCENARIO_PEOPLE.pm,engagementId:SCENARIO_BANK,startWeek:1,endWeek:7,percent:50,status:'confirmed'},{id:'scenario-team',practitionerId:SCENARIO_PEOPLE.team,engagementId:SCENARIO_BANK,startWeek:1,endWeek:7,percent:80,status:'confirmed'},{id:'scenario-tuesday',practitionerId:SCENARIO_PEOPLE.returner,engagementId:SCENARIO_BANK,startWeek:1,endWeek:1,percent:100,status:'soft-hold'},...works.map((e,i)=>({id:`scenario-six-${i}`,practitionerId:SCENARIO_PEOPLE.planner,engagementId:e.id,startWeek:1,endWeek:1,percent:20,status:'soft-hold' as const}))];
  const jan=januaryWindow(); const week=Math.floor((Date.parse(jan.start)-startOfWeek(new Date()).getTime())/604800000);
  fixtures.push({id:'scenario-january',practitionerId:SCENARIO_PEOPLE.leave,engagementId:SCENARIO_BANK,startWeek:week,endWeek:week+3,percent:100,status:'soft-hold'});
  replaceContents(allocations,[...baseline.allocations,...fixtures]); replaceContents(auditEvents,baseline.audit);
 });
 const tue=new Date(Date.parse(weekAt(1).startDate)+86400000).toISOString().slice(0,10);setBookingDates('scenario-tuesday',tue,tue);
 // Clear two owned Finance people for the bid and evidenced HC OWT candidates for uplift.
 const pool=getApWorkforce(); const finance=pool.filter(p=>p.country==='Singapore'&&p.offeringId==='off-finance'&&p.resourceManager==='Lisa').slice(0,3);
 finance.slice(0,2).forEach((p,i)=>{p.name=i===0?'Daniel Lee':'Arjun Ismail';p.workingDays=['Mon','Tue','Wed','Thu','Fri'];p.contractedFte=1;p.baseFTE=1;});
 const hc=pool.filter(p=>p.subOfferingId==='sub-hc-owt'&&p.skills.some(s=>/M&A/i.test(s))&&['Senior Consultant','Manager'].includes(p.grade)).slice(0,3);
 [...finance,...hc].forEach(p=>{p.onLeave=[];p.status='active';p.startDate='2020-01-01';delete p.leavingDate;delete p.contractEndDate;p.employmentType='permanent';});
 const ids=new Set([...finance,...hc].map(p=>p.id));replaceContents(allocations,allocations.filter(a=>!ids.has(a.practitionerId)));
}