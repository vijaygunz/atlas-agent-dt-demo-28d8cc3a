import { sampleUploadSheets,type UploadSheet } from '@/data/sea-schedule-upload';
import { roleUploadSample } from '@/data/sea-upload-apply';
export async function makeRolesTemplate(){const XLSX=await import('xlsx'),wb=XLSX.utils.book_new(),s=roleUploadSample();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Roles demand upload'],['Create or update open roles by engagement, role name and level. Filled/ended roles remain history.'],['Dates: YYYY-MM-DD. Skills separated by semicolons. Hours: 0–80. One win band per engagement.'],['Preview changes, apply directly and undo within 24 hours.']]),'Instructions');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([s.headers,...s.rows]),s.name);return new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
export function downloadUploadBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
export async function makeScheduleTemplate(){
 const XLSX=await import('xlsx'),wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([
 ['Upload project schedule · Atlas SEA'],['Fictional sample: two projects, eight people, a part-time practitioner and a 2-hour booking.'],
 ['Choose either Weekly hours or Date range when uploading; the two sheets are alternative formats.'],
 ['Update: blank hours mean no change; 0 removes hours. Replace project schedule: file replaces the covered projects and weeks.'],
 ['Dates: YYYY-MM-DD. Working Days: comma-separated Mon, Tue, Wed, Thu, Fri. Maximum 2,000 rows, 80 hours per cell.'],
 ['Validate, review the before-and-after preview, then Apply upload. Undo is available for 24 hours.'],
 ]),'Instructions');
 for(const s of sampleUploadSheets()){const ws=XLSX.utils.aoa_to_sheet([s.headers,...s.rows]);ws['!cols']=s.headers.map(h=>({wch:h.startsWith('w/c')?18:Math.max(18,h.length+4)}));XLSX.utils.book_append_sheet(wb,ws,s.name);}
 return new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export async function readScheduleUpload(file:File):Promise<UploadSheet[]>{
 if(!/\.(xlsx|csv)$/i.test(file.name))throw Error('Choose an .xlsx or .csv file.');
 if(file.size>20*1024*1024)throw Error('Choose a file smaller than 20 MB.');
 const XLSX=await import('xlsx'),wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});
 const sheets=wb.SheetNames.filter(n=>n!=='Instructions').map(name=>{
  const ws=wb.Sheets[name];if(!ws)throw Error('Sheet could not be read.');
  const all=XLSX.utils.sheet_to_json<unknown[]>(ws,{header:1,defval:'',raw:true}).map(r=>r.map(v=>v instanceof Date?v.toISOString().slice(0,10):String(v)));
  const headers=all.shift()??[],rows=all.filter(r=>r.some(v=>v.trim()));if(rows.length>2000)throw Error('Upload at most 2,000 rows per selected sheet.');
  return {name,headers,rows};
 });if(!sheets.length)throw Error('No schedule sheet found.');return sheets;
}