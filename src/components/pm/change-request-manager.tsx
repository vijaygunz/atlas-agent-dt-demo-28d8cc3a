import { useState } from 'react';
import { getChangeRequests,saveChangeRequest,changeRequests,type ChangeRequest } from '@/data/change-requests';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@/components/ui/select';
import { Dialog,DialogContent,DialogHeader,DialogTitle } from '@/components/ui/dialog';
import { canSeeField,usePolicyVersion } from '@/data/admin-policy';
import { toast } from 'sonner';

export function ChangeRequestManager({engagementId}:{engagementId:string}){
 changeRequests.useVersion();usePolicyVersion();const [open,setOpen]=useState(false),[draft,setDraft]=useState<ChangeRequest|null>(null);
 const rows=getChangeRequests(engagementId);
 return <><Button variant="outline" size="sm" onClick={()=>setOpen(true)}>Change requests</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] overflow-auto"><DialogHeader><DialogTitle>Engagement change requests</DialogTitle></DialogHeader><div className="space-y-2">{rows.map(cr=><div key={cr.id} className="flex items-center justify-between gap-3 border-b border-border py-2"><div><p className="text-sm font-medium">{cr.code} · {cr.status}</p><p className="text-xs text-muted-foreground">{cr.description} · {cr.addedHours} hours · {canSeeField('revenue')?`SGD ${cr.addedBudget}`:'Restricted'}</p></div><Button variant="outline" size="sm" onClick={()=>setDraft(cr)}>Edit {cr.code}</Button></div>)}<Button size="sm" onClick={()=>{const code=`CR-${String(rows.length+1).padStart(2,'0')}`;setDraft({id:`${engagementId}:${code}`,engagementId,code,status:'draft',addedBudget:0,addedHours:0,description:''});}}>New CR</Button></div>
 {draft&&<form className="space-y-3 border-t border-border pt-3" onSubmit={e=>{e.preventDefault();try{saveChangeRequest(draft);setDraft(null);toast.success('Change request saved');}catch(err){toast.error(err instanceof Error?err.message:'Unable to save.');}}}><h3 className="text-sm font-semibold">{draft.code}</h3><Label>Status</Label><Select value={draft.status} onValueChange={status=>setDraft({...draft,status:status as ChangeRequest['status']})}><SelectTrigger aria-label="CR status"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="client-approved">Client-approved</SelectItem></SelectContent></Select><Label htmlFor="edit-cr-description">Description</Label><Textarea id="edit-cr-description" required value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/><Label htmlFor="edit-cr-budget">Added budget (SGD)</Label><Input id="edit-cr-budget" type="number" min="0" value={draft.addedBudget} onChange={e=>setDraft({...draft,addedBudget:Number(e.target.value)})}/><Label htmlFor="edit-cr-hours">Added hours</Label><Input id="edit-cr-hours" type="number" min="0" value={draft.addedHours} onChange={e=>setDraft({...draft,addedHours:Number(e.target.value)})}/><Button type="submit">Save CR</Button></form>}
 </DialogContent></Dialog></>;
}