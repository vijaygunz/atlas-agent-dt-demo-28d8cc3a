import { createLocalList } from './local-store';
import { getActiveRegion } from '@/config/regions';
let seaCalendarReader:(()=>{fyStart:string;holidays:PublicHoliday[]})|undefined;
export function registerSeaCalendar(reader:()=>{fyStart:string;holidays:PublicHoliday[]}){seaCalendarReader=reader;}
export const HOLIDAY_COUNTRIES={AU:'Australia',NZ:'New Zealand',SG:'Singapore',MY:'Malaysia',ID:'Indonesia',TH:'Thailand',VN:'Vietnam',PH:'Philippines',JP:'Japan',CN:'China',HK:'Hong Kong',TW:'Taiwan',KR:'South Korea'} as const;
export type HolidayCountry=keyof typeof HOLIDAY_COUNTRIES;
export interface PublicHoliday {id:string;country:HolidayCountry;date:string;name:string;hours?:number}
export const holidayStore=createLocalList<PublicHoliday>('atlas-admin-holidays');
export const calendarSettings=createLocalList<{id:string;fyStart:string;weekDisplay:'date'|'fy';opportunityCodeLabel:string}>('atlas-admin-calendar');
export function getCalendarSettings(){const settings=calendarSettings.all()[0]??{id:'default',fyStart:'06-01',weekDisplay:'date' as const,opportunityCodeLabel:'Opportunity code'};return getActiveRegion()==='SEA'&&seaCalendarReader?{...settings,fyStart:seaCalendarReader().fyStart}:settings;}
const countryDates:Record<HolidayCountry,[string,string][]>= {
 AU:[['01-26','Australia Day'],['04-25','ANZAC Day'],['12-26','Boxing Day']],NZ:[['02-06','Waitangi Day'],['04-25','ANZAC Day'],['12-26','Boxing Day']],
 SG:[['02-17','Lunar New Year (illustrative)'],['05-01','Labour Day'],['08-09','National Day']],MY:[['02-17','Lunar New Year (illustrative)'],['05-01','Labour Day'],['08-31','National Day']],
 ID:[['03-20','Eid holiday (illustrative)'],['06-01','Pancasila Day'],['08-17','Independence Day']],TH:[['04-13','Songkran'],['04-14','Songkran'],['12-05','National Day']],
 VN:[['02-17','Tet (illustrative)'],['04-30','Reunification Day'],['09-02','National Day']],PH:[['04-09','Day of Valor'],['06-12','Independence Day'],['11-30','Bonifacio Day']],
 JP:[['02-11','National Foundation Day'],['05-03','Constitution Memorial Day'],['11-03','Culture Day']],CN:[['02-17','Spring Festival (illustrative)'],['05-01','Labour Day'],['10-01','National Day']],
 HK:[['02-17','Lunar New Year (illustrative)'],['07-01','Establishment Day'],['10-01','National Day']],TW:[['02-28','Peace Memorial Day'],['04-04','Children’s Day'],['10-10','National Day']],
 KR:[['03-01','Independence Movement Day'],['05-05','Children’s Day'],['08-15','Liberation Day']],
};
/** Fictional planning calendar, not an official statutory or regional calendar. */
export function seedHolidays():PublicHoliday[]{return ([2026,2027]).flatMap(year=>(Object.keys(HOLIDAY_COUNTRIES) as HolidayCountry[]).flatMap(country=>[['01-01','New Year’s Day'],...countryDates[country],...(country==='CN'||country==='JP'||country==='KR'||country==='TW'?[]:[['12-25','Christmas Day']])].map(([md,name])=>({id:`holiday-${country}-${year}-${md}`,country,date:`${year}-${md}`,name:name??'Public holiday'}))));}
const seeds=seedHolidays();
export function getHolidays(){if(getActiveRegion()==='SEA'&&seaCalendarReader)return seaCalendarReader().holidays;return holidayStore.all().length?holidayStore.all():seeds;}
export function holidayCountry(value:string):HolidayCountry|undefined {return (Object.keys(HOLIDAY_COUNTRIES) as HolidayCountry[]).find(c=>c===value||HOLIDAY_COUNTRIES[c]===value||c==='KR'&&value==='Korea');}
export function holidayOn(country:string,date:string){const code=holidayCountry(country);return code?getHolidays().find(h=>h.country===code&&h.date===date):undefined;}
export function isPublicHoliday(p:{homeCountry?:string;country:string},date:string){return !!holidayOn(p.homeCountry||p.country,date);}
export function validHoliday(h:PublicHoliday){const date=new Date(`${h.date}T00:00:00Z`);return h.country in HOLIDAY_COUNTRIES&&!!h.name.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(h.date)&&!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===h.date;}
/** Quoted RFC-style CSV, including commas/escaped quotes in holiday names. */
export function parseHolidayCsv(text:string):PublicHoliday[]{
 const rows:string[][]=[];let row:string[]=[],cell='',quote=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}else if(c===','&&!quote){row.push(cell.trim());cell='';}else if((c==='\n'||c==='\r')&&!quote){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=c;}
 if(quote)throw Error('CSV contains an unclosed quote.');row.push(cell.trim());if(row.some(Boolean))rows.push(row);
 const headers=rows.shift()?.map(s=>s.replace(/^\uFEFF/,'').toLowerCase())??[];const ci=headers.indexOf('country'),di=headers.indexOf('date'),ni=headers.indexOf('name');if([ci,di,ni].some(i=>i<0))throw Error('CSV headers must include country,date,name.');
 return rows.map((r,i)=>{const country=holidayCountry(r[ci]??'');const h={id:`import-${country}-${r[di]}`,country:country??'SG',date:r[di]??'',name:r[ni]??''};if(!country||!validHoliday(h))throw Error(`Invalid holiday on CSV row ${i+2}.`);return h;});
}