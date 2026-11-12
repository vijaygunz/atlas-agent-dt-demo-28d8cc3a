import type { SeaBriefing } from '@/data/sea-briefings';
import { briefingText,summariseChangesNames } from '@/data/sea-briefings';
export async function exportSeaBriefing(b:SeaBriefing){
 const {jsPDF}=await import('jspdf');const pdf=new jsPDF({format:'a4',unit:'mm'});let y=16;
 pdf.setFont('helvetica','normal');pdf.setFontSize(10);
 for(const section of [b.title,b.scope,`Data as of ${b.asOf}`,...b.sections.flatMap(s=>[s.title,...s.lines.map(l=>summariseChangesNames(l.text))])]){
  const lines:string[]=pdf.splitTextToSize(section,178);for(const l of lines){if(y>278){pdf.addPage();y=16;}pdf.text(l,16,y);y+=4.5;}y+=2;
 }
 pdf.setProperties({title:b.title,subject:briefingText(b)});pdf.save(`atlas-sea-${b.title.toLowerCase().replaceAll(' ','-')}.pdf`);
}