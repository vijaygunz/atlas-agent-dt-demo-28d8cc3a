import { SEA_LEAVE_TYPES,type SeaDayLeave } from './sea-bookings';
import { getSeaData } from './sea-seed';
/** Shared ingestion boundary for Admin and the future leave-upload module. */
export function parseSeaLeaveCsv(text:string):SeaDayLeave[]{
  const rows=text.trim().split(/\r?\n/).map(line=>line.split(',').map(v=>v.trim()));
  const headers=rows.shift()?.map(s=>s.replace(/^\uFEFF/,'').toLowerCase())??[];
  const keys=['employeeid','date','hours','type','status'],indices=keys.map(k=>headers.indexOf(k));
  if(indices.slice(0,4).some(i=>i<0))throw Error('CSV requires employeeId,date,hours,type; status is optional.');
  const people=new Set(getSeaData().practitioners.map(p=>p.employeeId));
  return rows.filter(r=>r.some(Boolean)).map((r,i)=>{
    const employeeId=r[indices[0]??-1]??'',date=r[indices[1]??-1]??'',hours=Number(r[indices[2]??-1]),type=SEA_LEAVE_TYPES.find(t=>t.toLowerCase()===r[indices[3]??-1]?.toLowerCase()),status=(r[indices[4]??-1]??'approved').toLowerCase();
    if(!people.has(employeeId)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Number.isFinite(hours)||hours<=0||hours>8||!type||!['approved','pending','rejected'].includes(status))throw Error(`Check leave upload row ${i+2}.`);
    return {id:`leave-${employeeId}-${date}-${type}`,employeeId,date,hours,type,status:status as 'approved'|'pending'|'rejected'};
  });
}