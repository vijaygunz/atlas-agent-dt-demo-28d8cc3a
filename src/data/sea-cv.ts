import { generateSeaData, getSeaData, type SeaPractitioner } from './sea-seed';
import { seaSkillProfile, SEA_SKILL_CATALOGUE, offeringName } from './sea-skill-search';
import { gridCell, gridWeeks } from './sea-master-grid';
import { seaWeeklyCapacity, seaBookingWeekHours } from './sea-bookings';
import { getPersona } from './session';
import { auditEvents } from './seed';

const hash = (s:string) => { let h=2166136261; for (const c of s) {h^=c.charCodeAt(0);h=Math.imul(h,16777619);} return h>>>0; };
const date = (d:Date) => d.toISOString().slice(0,10);
const monthsBefore = (now:Date,n:number) => {const d=new Date(now);d.setUTCMonth(d.getUTCMonth()-n);return date(d);};
const PROJECT_COUNTS:Record<string,[number,number]>={Analyst:[2,3],Consultant:[3,5],'Senior Consultant':[4,6],Manager:[6,8],'Senior Manager':[7,10],Director:[8,10]};
const INDUSTRIES=['Banking','Insurance','Telco','Government','Retail','Healthcare','Energy','Logistics'];
const CLIENTS=['Bank','Insurer','Telco','Agency','Retailer','Hospital','Energy company','Logistics company'];
const PROGRAMMES=[
 {title:'Finance modernisation',description:'Redesigned reporting and month-end processes, aligning business requirements with a phased systems rollout.',bullets:['Mapped finance processes with business owners and agreed a prioritised backlog.','Reduced month-end close from 10 to 6 days in a fictional pilot.','Introduced reconciliation checks that cut manual exceptions by 24%.','Delivered handover guides and stakeholder sign-off for the new process.']},
 {title:'Digital service transformation',description:'Delivered a new digital service journey across operations and technology teams, with incremental releases and measurable service outcomes.',bullets:['Translated user research into acceptance criteria and delivery priorities.','Reduced average service turnaround from 5 to 3 days in the pilot.','Coordinated integration testing and resolved critical defects before release.','Established a service dashboard and an operational handover plan.']},
 {title:'Data and controls uplift',description:'Improved the reliability of management data and operational controls, combining diagnostic work with practical implementation.',bullets:['Assessed source data quality and documented remediation ownership.','Improved first-pass data completeness from 82% to 96%.','Designed reusable controls and tested them with process owners.','Presented a phased improvement roadmap to the steering committee.']},
 {title:'Operating model redesign',description:'Developed an operating model spanning people, process and technology, with a transition plan tailored to local delivery teams.',bullets:['Interviewed business leads and mapped responsibilities across teams.','Removed duplicate approvals, reducing process steps by 18%.','Supported change-impact workshops and transition readiness reviews.','Defined service measures and a post-launch improvement backlog.']},
 {title:'Platform integration',description:'Connected core systems and standardised delivery practices, supporting a controlled migration with clear ownership and release gates.',bullets:['Documented interfaces and aligned integration designs with architecture standards.','Reduced repetitive support tasks by 30% in the fictional rollout.','Coordinated release testing, defect triage and business acceptance.','Produced support runbooks and facilitated knowledge-transfer sessions.']},
];
export type SkillGroup='Technical'|'Functional'|'Industry'|'Tools';
export interface CvSkill {name:string;years:number;group:SkillGroup;proficiency:string;evidence:string;lastValidated:string}
export interface CvProject {name:string;client:string;industry:string;country:string;start:string;end:string;months:number;role:string;teamSize:number;description:string;bullets:string[];skills:string[];tools:string[]}
export interface CvCertification {name:string;issuer:string;issued:string;expires:string|null}
export interface SeaCv {summary:string;yearsAtFirm:number;experienceYears:number;skills:CvSkill[];languages:string[];projects:CvProject[];industries:{industry:string;years:number}[];certifications:CvCertification[];education:{degree:string;institution:string;year:number};interests:{roles:string[];industries:string[];grow:string[];mobility:string;shareWithStaffing:boolean}|null;interestsHidden:boolean;nextMoves:string[]}
let demoIds:Set<string>|undefined;
/** Demo membership is independent of the active size: Scale's extra identities retain the snapshot. */
export function isSeaCvPerson(id:string){demoIds??=new Set(generateSeaData(new Date(),'demo').practitioners.map(p=>p.id));return demoIds.has(id);}
const cvCache=new Map<string,{key:string;value:SeaCv}>();
export function buildSeaCv(p:SeaPractitioner,now=new Date()):SeaCv {
 const skillProfile=seaSkillProfile(p.employeeId),key=JSON.stringify([p.levelBand,p.skills,p.certs,p.startDate,p.homeCountry,p.city,p.offeringId,p.industry,p.industryPreference,p.travelPreference,p.workPreference,[...(skillProfile?.skills??[])],skillProfile?.languages,date(now)]);
 const cached=cvCache.get(p.id);if(cached?.key===key)return cached.value;
 const h=hash(p.id),[min,max]=PROJECT_COUNTS[p.levelBand]??[3,5],count=min+h%(max-min+1);
 const skillGroup=(name:string):SkillGroup=>/bank|insurance|health|retail|energy|industry|government|telco/i.test(name)?'Industry':/sap|azure|aws|salesforce|servicenow|power bi|tableau|jira|excel|mulesoft|databricks/i.test(name)?'Tools':/python|java|cloud|data|cyber|sql|kubernetes|api|engineering|integration/i.test(name)?'Technical':'Functional';
 const skills:CvSkill[]=[...(skillProfile?.skills??new Map(p.skills.map(s=>[s.toLowerCase(),1])))].map(([name,years],i)=>({name:SEA_SKILL_CATALOGUE.find(s=>s.toLowerCase()===name)??p.skills.find(s=>s.toLowerCase()===name)??name,years,group:skillGroup(name),proficiency:years<2?'Aware':years<5?'Practitioner':years<10?'Expert':'Thought leader',evidence:['project-evidenced','manager-validated','self-declared'][hash(`${p.id}:${name}`)%3]??'project-evidenced',lastValidated:monthsBefore(now,1+(i+h)%12)}));
 const tools=skills.filter(s=>s.group==='Tools').map(s=>s.name);
 let cursor=1;
 const projects:CvProject[]=Array.from({length:count},(_,i)=>{
  const n=hash(`${p.id}:project:${i}`),industryIndex=i===0?Math.max(0,INDUSTRIES.indexOf(p.industry)):n%INDUSTRIES.length,industry=INDUSTRIES[industryIndex]??'Banking',programme=PROGRAMMES[(n+i)%PROGRAMMES.length]??PROGRAMMES[0];
  if(!programme)throw Error('Project catalogue unavailable');
  const months=p.levelBand==='Analyst'?3+n%4:4+n%9,end=monthsBefore(now,cursor),start=monthsBefore(now,cursor+months);cursor+=months+1;
  const role=p.levelBand==='Analyst'?'Business analyst':p.levelBand==='Consultant'?'Consultant':p.levelBand==='Senior Consultant'?'Workstream lead':p.levelBand==='Manager'?'Project manager':p.levelBand==='Senior Manager'?'Delivery lead':'Engagement director';
  return {name:`${industry} · ${programme.title}`,client:`${CLIENTS[industryIndex]} ${String.fromCharCode(65+n%6)}`,industry,country:p.homeCountry,start,end,months,role,teamSize:4+n%13,description:`${programme.description} The ${role.toLowerCase()} worked with a ${4+n%13}-person team in ${p.homeCountry}.`,bullets:[...programme.bullets],skills:skills.filter(s=>s.group!=='Tools').slice(i%3,i%3+4).map(s=>s.name),tools:tools.slice(0,3)};
 });
 const industries=[...new Set(projects.map(x=>x.industry))].map(industry=>({industry,years:Math.round(projects.filter(x=>x.industry===industry).reduce((n,x)=>n+x.months/12,0)*10)/10})).sort((a,b)=>b.years-a.years);
 const yearsAtFirm=Math.max(0,Math.round((now.getTime()-Date.parse(p.startDate))/31557600000*10)/10),experienceYears=Math.max(Math.ceil(cursor/12),Math.ceil(yearsAtFirm)+(['Analyst','Consultant'].includes(p.levelBand)?0:3));
 const certificationNames=p.certs?.length?p.certs:[/sap/i.test(skills.map(s=>s.name).join(' '))?'SAP Certified Associate':/cloud|azure|aws/i.test(p.capability)?'Cloud Practitioner':'Professional Scrum Master I'];
 const certifications=certificationNames.map((name,i)=>({name,issuer:/sap/i.test(name)?'SAP':/azure/i.test(name)?'Microsoft':/aws|cloud/i.test(name)?'AWS':'Scrum.org',issued:monthsBefore(now,18+i*4),expires:h%4===0?monthsBefore(now,1):h%4===1?date(new Date(now.getTime()+45*86400000)):null}));
 // Same stable opt-out distribution as rich AP profiles; never reveal private interests to staffing.
 const shareHash=hash(`${p.id}-share`),shareWithStaffing=Math.abs(shareHash|0)%5!==0;
 const value:SeaCv={summary:`${p.levelBand} specialising in ${offeringName(p.offeringId)}, with ${experienceYears} years of consulting and delivery experience. Project experience spans ${industries.slice(0,3).map(x=>x.industry).join(', ')} in ${p.homeCountry}. Brings practical experience in ${skills.slice(0,3).map(s=>s.name).join(', ')} and a focus on measurable process and service improvements. Recent assignments include ${projects[0]?.name.toLowerCase()??'consulting delivery'}, combining stakeholder collaboration with disciplined implementation.`,yearsAtFirm,experienceYears,skills,languages:skillProfile?.languages??p.languageSkills,projects,industries,certifications,education:{degree:p.capability.includes('Finance')?'Bachelor of Business (Accounting)':'Bachelor of Science (Information Systems)',institution:`${p.city} Metropolitan Institute (fictional)`,year:new Date(now).getUTCFullYear()-experienceYears-1},interests:shareWithStaffing?{roles:[projects[0]?.role??p.levelBand,'Solution lead'],industries:[p.industryPreference||p.industry],grow:skills.slice(-2).map(s=>s.name),mobility:p.travelPreference,shareWithStaffing}:null,interestsHidden:!shareWithStaffing,nextMoves:[`Consider ${p.levelBand==='Analyst'?'a supported delivery assignment':'a '+(projects[0]?.industry??p.industry)+' workstream'} using ${skills[0]?.name??p.skillSet}.`,`Develop ${skills.at(-1)?.name??p.product} through project mentoring.`,`Review ${p.workPreference.toLowerCase()} opportunities against the next 12 weeks of availability.`]};
 cvCache.set(p.id,{key,value});return value;
}
export function seaCvSchedule(p:SeaPractitioner,now=new Date(),bookings=getSeaData().allocations.filter(b=>b.practitionerId===p.employeeId)){
 const weeks=gridWeeks(false,now).map(w=>({date:w.startDate,cell:gridCell(p,bookings,w.startDate,undefined,now),capacity:seaWeeklyCapacity(p,w.index,bookings,now)}));
 const lines=bookings.filter(b=>weeks.some(w=>w.capacity.lines.some(l=>l.booking.id===b.id))).map(booking=>({booking,name:getSeaData().engagements.find(e=>e.id===booking.engagementId)?.name??booking.engagementCode,hours:weeks.map(w=>w.capacity.lines.find(l=>l.booking.id===booking.id)?.hours??0),cells:weeks.map(w=>gridCell(p,[booking],w.date,undefined,now))}));
 const totalBooked=weeks.reduce((n,w)=>n+w.cell.booked,0),capacity=weeks.reduce((n,w)=>n+w.cell.capacity,0),free=weeks.reduce((n,w)=>n+w.cell.remaining,0),empty=weeks.filter(w=>w.cell.booked===0).length;
 const planned=(index:number)=>bookings.reduce((n,b)=>n+seaBookingWeekHours(b,index,now),0);
 const drop=weeks.find((_,i)=>i>0&&planned(i)<planned(i-1));
 const firstFree=weeks.find(w=>w.cell.booked===0&&w.cell.capacity>0);
 return {weeks,lines,totalBooked,free,empty,average:capacity?totalBooked/capacity*100:0,rollOff:drop?.date??null,availability:weeks[0]?.cell.booked===0?'Free':firstFree?`Free from ${firstFree.date}`:(weeks[0]?.cell.remaining??0)>0?'Partly free':'Engaged'};
}
export function logSeaProfileView(id:string){auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:getPersona()?.name??'SEA viewer',action:'SEA practitioner profile viewed',dataAccessed:['sea.profile','sea.schedule','sea.utilisation'],outcome:`Viewed ${id}`,humanOverride:false});}