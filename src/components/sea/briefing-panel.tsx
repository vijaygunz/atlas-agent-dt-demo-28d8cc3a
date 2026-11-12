import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Copy,Download,Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { briefingText,partnerDraft,practitionerDraft,summariseChangesNames,type SeaBriefing } from '@/data/sea-briefings';
import type { SeaFilters } from '@/data/sea-workspace';
import { exportSeaBriefing } from '@/lib/sea-briefing-export';

export function BriefingPanel({brief,filters}:{brief:SeaBriefing;filters:SeaFilters}){
 const [draft,setDraft]=useState<{subject:string;body:string}|null>(null),[drafts,setDrafts]=useState<ReturnType<typeof practitionerDraft>>([]),[recipient,setRecipient]=useState(''),[loading,setLoading]=useState(false);
 const copy=async(text:string)=>{try{await navigator.clipboard.writeText(summariseChangesNames(text));toast.success('Copied');}catch{toast.error('Copy was unavailable. Select and copy the text instead.');}};
 return <section aria-label={brief.title} className="space-y-3 border-b border-border pb-4"><h2 className="text-base font-semibold">{brief.title}</h2><p className="text-xs text-muted-foreground">{brief.scope}</p>
 {brief.sections.map(s=><div key={s.title}><h3 className="mb-1 text-xs font-semibold">{s.title}</h3><ul className="space-y-1 text-sm">{s.lines.map((l,i)=><li key={i}><Link to={l.page} search={l.search} className="underline decoration-border underline-offset-4 hover:text-primary">{summariseChangesNames(l.text)}</Link></li>)}</ul></div>)}
 <p className="text-xs text-muted-foreground">Data as of · {brief.asOf}</p>
 <div className="flex flex-wrap gap-1"><Button size="sm" variant="outline" onClick={()=>void copy(briefingText(brief))}><Copy className="size-4"/>Copy as text</Button><Button size="sm" variant="outline" disabled={loading} onClick={async()=>{setLoading(true);try{await exportSeaBriefing(brief);}catch{toast.error('PDF could not be exported. Try Copy as text.');}finally{setLoading(false);}}}><Download className="size-4"/>Export PDF</Button>
 <Button size="sm" variant="outline" onClick={()=>{setDraft(partnerDraft(brief));setDrafts([]);}}>Note to Partners</Button><Button size="sm" variant="outline" onClick={()=>{const d=practitionerDraft(filters);setDrafts(d);const first=d[0];if(first)setDraft(first);else toast.info('No recorded shortfalls are available for a practitioner draft in this scope.');}}>Email to a practitioner</Button></div>
 {draft&&<div className="space-y-2 border-t border-border pt-3"><h3 className="text-sm font-semibold">Editable draft · not sent</h3>{drafts.length>0&&<select aria-label="Practitioner for draft" className="h-9 w-full rounded border border-input bg-background px-2 text-sm" onChange={e=>{const d=drafts.find(d=>d.id===e.target.value);if(d)setDraft(d);}}>{drafts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select>}<Input aria-label="Draft recipient" placeholder="Recipient email (optional)" value={recipient} onChange={e=>setRecipient(e.target.value)}/><Input aria-label="Draft subject" value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/><Textarea aria-label="Editable draft" rows={12} value={summariseChangesNames(draft.body)} onChange={e=>setDraft({...draft,body:e.target.value})}/><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>void copy(`${draft.subject}\n\n${draft.body}`)}><Copy className="size-4"/>Copy draft</Button><Button size="sm" variant="outline" onClick={()=>{window.location.href=`mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(summariseChangesNames(draft.body))}`;}}><Mail className="size-4"/>Open in mail app</Button></div></div>}
 </section>;
}