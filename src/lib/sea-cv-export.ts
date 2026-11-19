import type { SeaCv, seaCvSchedule } from '@/data/sea-cv';
import type { PersonSnapshot } from '@/data/sea-quick-ask';
import regularFont from '@/assets/sea-cv-regular.ttf.asset.json';
import boldFont from '@/assets/sea-cv-bold.ttf.asset.json';
let fontData:Promise<string[]>|undefined;
function fonts(){return fontData??=Promise.all([regularFont.url,boldFont.url].map(async url=>{const response=await fetch(url);if(!response.ok)throw Error('CV font could not load');const bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);})).catch(e=>{fontData=undefined;throw e;});}
export function cvSummaryText(snapshot:PersonSnapshot,cv:SeaCv){return `${snapshot.person.name}\n${snapshot.person.levelBand} · ${snapshot.person.employeeId} · ${snapshot.person.homeCountry}\n\n${cv.summary}\n\nKey skills: ${cv.skills.map(s=>`${s.name} (${s.years} years)`).join(', ')}\nLanguages: ${cv.languages.join(', ')}`;}
export async function downloadSeaCv(snapshot:PersonSnapshot,cv:SeaCv,schedule:ReturnType<typeof seaCvSchedule>){
 const [{jsPDF},fontFiles]=await Promise.all([import('jspdf'),fonts()]);const pdf=new jsPDF({format:'a4',unit:'mm'});let y=18;
 fontFiles.forEach((file,i)=>{const name=i===0?'sea-cv-regular.ttf':'sea-cv-bold.ttf';pdf.addFileToVFS(name,file);pdf.addFont(name,'SeaCV',i===0?'normal':'bold');});
 const safe=(s:string)=>s.replaceAll('·',' | ').replaceAll('–','-').replaceAll('→','to').replaceAll('÷','/');
 const text=(s:string,bold=false)=>{pdf.setFont('SeaCV',bold?'bold':'normal');pdf.setFontSize(bold?12:10);const lines:string[]=pdf.splitTextToSize(safe(s),176);for(const l of lines){if(y>276){pdf.addPage('a4','portrait');y=18;}pdf.text(l,17,y);y+=5;}y+=2;};
 const section=(s:string)=>{if(y>253){pdf.addPage('a4','portrait');y=18;}y+=3;text(s,true);};
 const p=snapshot.person;text(p.name,true);text(`${p.levelBand} | ${p.employeeId} | ${p.offering} | ${p.homeCountry}, ${p.city}`);text(`${cv.yearsAtFirm} years at the firm | ${cv.experienceYears} years of experience | Languages: ${cv.languages.join(', ')}`);text(`Availability: ${schedule.availability} | ${p.workingDays.join('/')} | ${p.contractedFte*40}h/week`);
 section('Professional summary');text(cv.summary);
 section('Key skills');cv.skills.forEach(s=>text(`${s.group}: ${s.name} | ${s.years} years | ${s.proficiency} | ${s.evidence} | Last validated ${s.lastValidated}`));
 section('Industry experience');cv.industries.forEach(i=>text(`${i.industry}: ${i.years} years`));
 section('Past projects (fictional)');cv.projects.forEach(x=>{if(y>225){pdf.addPage('a4','portrait');y=18;}text(x.name,true);text(`${x.client} | ${x.industry} | ${x.country} | ${x.start} to ${x.end} (${x.months} months) | ${x.role} | Team: ${x.teamSize}`);text(x.description);x.bullets.forEach(b=>text(`- ${b}`));text(`Skills and tools: ${[...x.skills,...x.tools].join(', ')}`);});
 section('Certifications');cv.certifications.forEach(c=>text(`${c.name} | ${c.issuer} | Issued ${c.issued} | ${c.expires?`${Date.parse(c.expires)<Date.now()?'Expired':Date.parse(c.expires)<Date.now()+90*86400000?'Expires soon':'Expires'} ${c.expires}`:'No expiry'}`));
 section('Education');text(`${cv.education.degree} | ${cv.education.institution} | ${cv.education.year}`);
 section('Interests and aspirations');text(cv.interests?`Preferred roles: ${cv.interests.roles.join(', ')} | Industries: ${cv.interests.industries.join(', ')} | Skills to grow: ${cv.interests.grow.join(', ')} | ${cv.interests.mobility}`:'Not shared with staffing.');
 section('Good next moves');cv.nextMoves.forEach(x=>text(`- ${x}`));
 section('Utilisation');for(const [label,r] of [['Year to date',snapshot.ytd],['Period to date',snapshot.report],['Week to date',snapshot.actuals.week]] as const)text(`${label}: ${r.total.values['actual']===null?'No timesheet data for this period':`${r.total.values['actual']}h actual | ${r.total.values['actualPct']}% actual utilisation`}`);text(`Forecast this period: ${snapshot.report.total.values['forecastPct']??'Not available'}% | Actuals as of ${snapshot.actuals.asOf}`);
 section('Bench and alerts');text(snapshot.bench?.onBench?`On bench for ${snapshot.bench.benchAge} completed weeks`:'Not on bench now');text(snapshot.bench?.next?`Next: ${snapshot.bench.next.engagement} | ${snapshot.bench.next.date} | ${snapshot.bench.next.status}`:'No later booking recorded.');snapshot.alerts.forEach(a=>text(`${a.kind}: ${a.observed} / ${a.threshold} | ${a.weekCommencing}`));if(!snapshot.alerts.length)text('No person alerts.');
 if(snapshot.remarks){section('Remarks');Object.entries(snapshot.remarks).forEach(([k,v])=>text(`${k}: ${v}`));}
 pdf.addPage('a4','landscape');pdf.setFont('SeaCV','bold');pdf.setFontSize(12);pdf.text(`${safe(p.name)} | Next 12 weeks schedule`,12,15);pdf.setFont('SeaCV','normal');pdf.setFontSize(9);pdf.text(`Average utilisation ${schedule.average.toFixed(1)}% | ${schedule.free.toFixed(1)}h free | Next roll-off ${schedule.rollOff??'Not recorded'} | ${schedule.empty} weeks without booking`,12,22);
 const widths=[70,...schedule.weeks.map(()=>17)],row=(label:string,values:string[],top:number)=>{pdf.setFontSize(7);let x=12;[label,...values].forEach((v,i)=>{const width=widths[i]??17;pdf.rect(x,top,width,12);const lines:string[]=pdf.splitTextToSize(safe(v),width-2);pdf.text(lines.slice(0,3),x+1,top+3);x+=width;});};
 row('Booking / role / activity / status',schedule.weeks.map(w=>`w/c ${w.date.slice(5)}`),29);let top=41;
 if(!schedule.lines.length){pdf.text('Free for 12 weeks',12,top+5);top+=12;}
 const ensureRows=(count:number)=>{if(top+count*12>190){pdf.addPage('a4','landscape');row('Booking / role / activity / status',schedule.weeks.map(w=>`w/c ${w.date.slice(5)}`),15);top=27;}};
 for(const line of schedule.lines){ensureRows(1);row(`${line.booking.engagementCode} ${line.name}\n${line.booking.role} | ${line.booking.activityType} | ${line.booking.bookingStatus}`,line.hours.map(h=>`${h.toFixed(1)}h`),top);top+=12;}
 ensureRows(3);
 row('Leave (hours removed)',schedule.weeks.map(w=>`${w.capacity.leaveHours.toFixed(1)}h`),top);top+=12;
 row('Public holiday (hours removed)',schedule.weeks.map(w=>`${w.capacity.days.reduce((n,d)=>n+Math.min(d.patternHours,d.holidayHours),0).toFixed(1)}h`),top);top+=12;
 row('Totals: booked / free / utilisation',schedule.weeks.map(w=>`${w.cell.booked.toFixed(1)}h booked\n${w.cell.remaining.toFixed(1)}h free\n${Number.isFinite(w.cell.percent)?w.cell.percent.toFixed(1):'Over'}%`),top);
 for(let i=1;i<=pdf.getNumberOfPages();i++){pdf.setPage(i);pdf.setFontSize(8);pdf.text(`Atlas SEA | Fictional CV | ${p.employeeId} | ${i}/${pdf.getNumberOfPages()}`,12,pdf.internal.pageSize.getHeight()-8);}
 pdf.setProperties({title:`${p.name} | Atlas SEA CV`,subject:'Fictional consulting profile and 12-week schedule'});pdf.save(`atlas-sea-cv-${p.employeeId}.pdf`);
}