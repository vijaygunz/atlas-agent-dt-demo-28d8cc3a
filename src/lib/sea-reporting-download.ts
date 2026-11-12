import { getSeaData } from '@/data/sea-seed';
import { getSeaActuals,getSeaForecastSnapshots } from '@/data/sea-history';
import { getSeaOpportunities } from '@/data/sea-opportunities';
import { seaScope,type SeaFilters } from '@/data/sea-workspace';
import { csvText } from '@/components/sea/standard-rules';
import { downloadUploadBlob } from './sea-upload-files';
export async function downloadReportingDataset(filters:SeaFilters){
 const {zipSync,strToU8}=await import('fflate'),d=getSeaData(),scope=seaScope(filters),ids=new Set(scope.people.map(p=>p.employeeId)),eng=new Set(scope.engagements.map(e=>e.id)),codes=new Set(scope.engagements.map(e=>e.engagementCode));
 const files:Record<string,Uint8Array>={};
 const add=(name:string,headers:string[],rows:(string|number)[][])=>{files[name+'.csv']=strToU8('\uFEFF'+csvText(headers,rows));};
 add('people',['Employee ID','Name','Country','Level','Offering','Contracted FTE'],scope.people.map(p=>[p.employeeId,p.name,p.homeCountry,p.levelBand,p.offeringId??'',p.contractedFte]));
 add('bookings',['Employee ID','Engagement Code','Role','Activity','Status','Week','Hours'],d.allocations.filter(b=>ids.has(b.practitionerId)&&eng.has(b.engagementId)&&(!filters.bookingStatus?.length||filters.bookingStatus.includes(b.bookingStatus))&&(!filters.activityType?.length||filters.activityType.includes(b.activityType))).flatMap(b=>Object.entries(b.hoursByWeek).map(([week,hours])=>[b.practitionerId,b.engagementCode,b.role,b.activityType,b.bookingStatus,week,hours])));
 add('roles',['Project','Engagement Code','Role','Level','Status','Win band','Start','End','Hours per week'],getSeaOpportunities().filter(o=>!filters.bookingStatus?.length||filters.bookingStatus.includes(o.winBand)).flatMap(o=>o.roles.filter(r=>eng.has(r.engagementId)).map(r=>{const e=d.engagements.find(e=>e.id===r.engagementId);return [e?.name??'',e?.engagementCode??'',r.name,r.level,r.status,o.winBand,r.start,r.end,r.hoursPerWeek];})));
 add('actuals',['Employee ID','Engagement Code','Week','Actual Hours'],getSeaActuals().filter(r=>ids.has(r.employeeId)&&(!r.engagementCode||codes.has(r.engagementCode))).map(r=>[r.employeeId,r.engagementCode,r.week,r.actualHours]));
 add('snapshots',['Employee ID','Engagement Code','Captured Week','Week','Forecast Hours','Capacity Hours','Country','Level'],getSeaForecastSnapshots().filter(r=>ids.has(r.employeeId)&&(!r.engagementCode||codes.has(r.engagementCode))).map(r=>[r.employeeId,r.engagementCode,r.capturedWeek,r.week,r.forecastHours,r.capacityHours,r.country,r.level]));
 downloadUploadBlob(new Blob([new Uint8Array(zipSync(files))],{type:'application/zip'}),'atlas-sea-reporting-dataset.zip');
}
