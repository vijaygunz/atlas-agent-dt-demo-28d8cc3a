import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog,DialogContent,DialogHeader,DialogTitle } from '@/components/ui/dialog';
import { getAllHolds,getRequest } from '@/data/request-store';
import { crBudgetCheck,raiseCrBudget,changeRequests,crCommitments,budgetRaises } from '@/data/change-requests';
import type { HoldView } from '@/data/holds';
import { canSeeField } from '@/data/admin-policy';
import { toast } from 'sonner';
export function holdCrBudget(hold:HoldView){const h=getAllHolds().find(h=>h.id===hold.id);return crBudgetCheck(h?getRequest(h.requestId):undefined,hold.practitioner,hold.allocationId);}
export function CrBudgetCheck({hold}:{hold:HoldView}){
 changeRequests.useVersion();crCommitments.useVersion();budgetRaises.useVersion();const budget=holdCrBudget(hold);const [open,setOpen]=useState(false),[amount,setAmount]=useState(0),[reason,setReason]=useState('Additional staffing uplift');
 if(!budget.cr)return null;
 return <section className="space-y-2 border-y border-border py-3"><p className="text-sm font-medium">{budget.cr.code} budget check · {budget.passed?'Pass':'Blocked'}</p><p className="text-xs text-muted-foreground">{budget.cr.status} · {canSeeField('rates')?budget.reason:'Budget validation complete; amounts restricted.'}</p>{!budget.passed&&<Button variant="outline" size="sm" onClick={()=>{setAmount(Math.max(1,Math.ceil(budget.required-budget.remaining)));setOpen(true);}}>Raise budget on CR</Button>}{!budget.passed&&budgetRaises.all().some(r=>r.crId===budget.cr?.id)&&<p className="text-xs text-muted-foreground">Budget increase requested; client approval pending.</p>}<Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Raise budget on CR</DialogTitle></DialogHeader><Label htmlFor="raise-cr-amount">Requested increase (SGD)</Label><Input id="raise-cr-amount" type="number" min="1" value={amount} onChange={e=>setAmount(Number(e.target.value))}/><Label htmlFor="raise-cr-reason">Reason</Label><Input id="raise-cr-reason" value={reason} onChange={e=>setReason(e.target.value)}/><Button onClick={()=>{try{if(budget.cr)raiseCrBudget(budget.cr.id,amount,reason);setOpen(false);toast.success('Budget increase requested; current budget unchanged');}catch(err){toast.error(err instanceof Error?err.message:'Unable to request increase.');}}}>Request budget increase</Button></DialogContent></Dialog></section>;
}