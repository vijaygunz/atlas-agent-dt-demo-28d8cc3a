import type { SeaBriefing } from '@/data/sea-briefings';
import { briefingText,summariseChangesNames } from '@/data/sea-briefings';
export async function exportSeaBriefing(b:SeaBriefing){
 const {jsPDF}=await import('jspdf');const pdf=new jsPDF({format:'a4',unit:'mm'});let y=16;
 pdf.setFont('helvetica','normal');pdf.setFontSize(10);
 const entries=[... [b.title,b.scope,`Data as of ${b.asOf}`].map(text=>({text,url:''})),...b.sections.flatMap(s=>[{text:s.title,url:''},...s.lines.map(l=>({text:summariseChangesNames(l.text),url:new URL(l.page+'?'+new URLSearchParams(Object.entries(l.search).map(([k,v])=>[k,JSON.stringify(v)])),window.location.origin).href}))])];
 for(const entry of entries){
  const lines:string[]=pdf.splitTextToSize(entry.text,178);for(const l of lines){if(y>278){pdf.addPage();y=16;}pdf.text(l,16,y);if(entry.url)pdf.link(16,y-3.5,Math.min(178,pdf.getTextWidth(l)),4.5,{url:entry.url});y+=4.5;}y+=2;
 }
 pdf.setProperties({title:b.title,subject:briefingText(b)});pdf.save(`atlas-sea-${b.title.toLowerCase().replaceAll(' ','-')}.pdf`);
}