import type {Allocation,Engagement,LevelBand,Practitioner} from './types';
import { GRADES } from './types';
import {createLocalList} from './local-store';
import {HOLIDAY_COUNTRIES,isPublicHoliday} from './admin-calendar';
import {startOfWeek} from './calendar';
import {assertAdmin} from './admin-policy';
import {workingDaysOn} from './workforce-patterns';

export interface Workstream {code:string;name:string}
export interface BookingCommercial {workstreamCode:string;billRate:number;costRate:number;hours:number}
export interface RateCardRow {id:string;country:string;levelBand:LevelBand;billRate:number;costRate:number}
export const rateCardStore=createLocalList<RateCardRow>('atlas-grade-rate-card');
export const COMMERCIAL_CURRENCY='SGD';
export const STANDARD_HOURS_PER_DAY=8;
const levels:LevelBand[]=['Graduate',...GRADES];
const multipliers:Record<string,number>={'Australia':1.25,'New Zealand':1.15,'Singapore':1,'Malaysia':0.65,'Indonesia':0.55,'Thailand':0.6,'Vietnam':0.5,'Philippines':0.55,'Japan':1.2,'China':0.85,'Hong Kong':1.15,'Taiwan':0.8,'South Korea':1.05};
export function getRateCard():RateCardRow[]{return Object.values(HOLIDAY_COUNTRIES).flatMap(country=>levels.map((levelBand,i)=>{const id=`${country}:${levelBand}`;return rateCardStore.all().find(r=>r.id===id)??{id,country,levelBand,billRate:Math.round((90+i*35)*(multipliers[country]??1)),costRate:Math.round((48+i*19)*(multipliers[country]??1))};}));}
export function standardRate(p:Pick<Practitioner,'homeCountry'|'country'|'levelBand'>){return getRateCard().find(r=>r.country===(p.homeCountry||p.country)&&r.levelBand===p.levelBand)??{billRate:160,costRate:86};}
export async function saveRateCard(row:RateCardRow){assertAdmin();if(!getRateCard().some(r=>r.id===row.id&&r.country===row.country&&r.levelBand===row.levelBand)||![row.billRate,row.costRate].every(n=>Number.isFinite(n)&&n>=0))throw Error('Choose valid non-negative hourly rates.');const {recordAdminChange}=await import('./admin-changes');recordAdminChange('rate-card',`${row.country} · ${row.levelBand}: ${row.billRate}/${row.costRate} SGD per hour`);rateCardStore.set([row,...rateCardStore.all().filter(r=>r.id!==row.id)]);}
function codeNumber(id:string){let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return h;}
export function commercialEngagement(e:Engagement){const h=codeNumber(e.id);return {engagementCode:e.engagementCode??(e.id==='E-001'?'ENG-24-10387':`ENG-24-${10000+h}`),opportunityCode:e.opportunityCode??(e.id==='E-001'?'OPP-889214':`OPP-${800000+h}`),workstreams:e.workstreams??[{code:`${e.id}.01`,name:'Mobilisation'},{code:`${e.id}.02`,name:'Delivery'},{code:`${e.id}.03`,name:'Transition'}]};}
export function enrichCommercialEngagement(e:Engagement){Object.assign(e,commercialEngagement(e));return e;}
export function bookingHours(p:Practitioner,start:string,end:string,percent:number){if(start>end||!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end)))return 0;const first=new Date(start+'T00:00:00Z'),last=new Date(end+'T00:00:00Z');let days=0;const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];for(const d=new Date(first);d<=last;d.setUTCDate(d.getUTCDate()+1)){const date=d.toISOString().slice(0,10);if(workingDaysOn(p,date).some(day=>day===dayNames[d.getUTCDay()])&&!isPublicHoliday(p,date)&&date>=p.startDate&&(!p.leavingDate||date<=p.leavingDate)&&(!p.contractEndDate||date<=p.contractEndDate))days++;}return Math.round(days*STANDARD_HOURS_PER_DAY*percent/100*100)/100;}
export function bookedMoney(hours:number,billRate:number,costRate:number){const revenue=Math.round(hours*billRate*100)/100,cost=Math.round(hours*costRate*100)/100;return {hours,revenue,cost,margin:Math.round((revenue-cost)*100)/100,marginPct:revenue===0?null:(revenue-cost)/revenue*100};}
export function bookingCommercial(p:Practitioner,e:Engagement,start:string,end:string,percent:number,override:Partial<BookingCommercial>={},range?:{start:string;end:string}){const rates=standardRate(p);const workstreamCode=override.workstreamCode??commercialEngagement(e).workstreams[1]?.code??'';const billRate=override.billRate??rates.billRate,costRate=override.costRate??rates.costRate;const full=bookingHours(p,start,end,percent);const clipped=range?bookingHours(p,start>range.start?start:range.start,end<range.end?end:range.end,percent):full;const hours=override.hours===undefined?clipped:full?override.hours*clipped/full:0;return {workstreamCode,billRate,costRate,...bookedMoney(hours,billRate,costRate)};}
export function enrichCommercialAllocation(a:Allocation,p:Practitioner,e:Engagement){const monday=startOfWeek(new Date());const start=new Date(monday);start.setUTCDate(start.getUTCDate()+a.startWeek*7);const end=new Date(monday);end.setUTCDate(end.getUTCDate()+a.endWeek*7+6);const money=bookingCommercial(p,e,start.toISOString().slice(0,10),end.toISOString().slice(0,10),a.percent,a);a.workstreamCode??=money.workstreamCode;a.billRate??=money.billRate;a.costRate??=money.costRate;a.hours??=money.hours;return a;}