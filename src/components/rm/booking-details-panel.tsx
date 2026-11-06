import {canSeeField,currentRole,hasPermission,usePolicyVersion} from '@/data/admin-policy';
import { useEffect, useState } from 'react';
import { Check, CircleHelp, X, Pencil, CalendarPlus, CalendarMinus, UserRound, Unlink, CheckCheck } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ObjectThread } from '@/components/collab/object-thread';
import { bookingDetails, expiryCountdown } from '@/data/booking-details';
import { dateAfter, type TimelineBar } from '@/data/scheduling-timeline';
import { displayApprovalRole } from '@/data/role-labels';
import { useNow, useHoldsVersion } from '@/data/holds';
import { useRmViewing } from '@/data/rm-viewing';
import { formatDate, formatNumber, t } from '@/locales/i18n';
import type { Practitioner } from '@/data/types';
import type { ReactNode } from 'react';
import { newEditId, snapshot, savedBookingEdits, type BookingEdit, type BookingSnapshot } from '@/data/scheduling-edits';

export interface BookingSelection { person: Practitioner; bar: TimelineBar; bars: TimelineBar[]; bookingSnapshot?: BookingSnapshot }
const ACTIONS = [
  { name: 'Edit', icon: Pencil }, { name: 'Extend', icon: CalendarPlus }, { name: 'Shorten', icon: CalendarMinus },
  { name: 'Reassign', icon: UserRound }, { name: 'Release', icon: Unlink }, { name: 'Request confirmation', icon: CheckCheck },
] as const;
type Action = typeof ACTIONS[number]['name'];
function Row({ label, children }: { label: string; children: ReactNode }) { return <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 py-1 text-xs"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words">{children}</dd></div>; }
function Section({ title, children }: { title: string; children: ReactNode }) { return <AccordionItem value={title}><AccordionTrigger>{title}</AccordionTrigger><AccordionContent>{children}</AccordionContent></AccordionItem>; }

export function BookingDetailsPanel({ selection, onClose, onStage }: { selection: BookingSelection | null; onClose: () => void; onStage: (edit: BookingEdit) => void }) {
  usePolicyVersion();const now = useNow();
  useHoldsVersion();
  savedBookingEdits.useVersion();
  const viewing = useRmViewing();
  const [action, setAction] = useState<Action | null>(null);
  useEffect(() => { setAction(null); }, [selection?.bar.id]);
  if (!selection) return null;
  const { person: p, bar, bars } = selection;
  const saved = savedBookingEdits.all().find(e=>e.state==='pending'&&(e.before?.bar.id===bar.id || `pending-${e.id}`===bar.id));
  const linked = selection.bookingSnapshot ?? saved?.after ?? saved?.before;
  const raw = bookingDetails(p, bar, bars, linked??undefined);
  const d = {...raw, confirmation:saved?{steps:saved.chain.map(s=>({role:s.role,actor:s.name,status:s.status,detail:s.note})),complete:false}:raw.confirmation};
  const countdown = expiryCountdown(d.expiresAt, now);
  const date = (value: string) => formatDate(value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const recordedPending = bar.pendingApproval || !!d.pending || d.approval?.status === 'pending' || (!!d.confirmation && !d.confirmation.complete);
  const status = recordedPending ? 'Pending approval' : bar.kind === 'confirmed' ? 'Confirmed' : bar.kind === 'soft' ? 'Soft-booked' : t(`timeline_kind_${bar.kind}`);
  return <Sheet open onOpenChange={open => { if (!open) { setAction(null); onClose(); } }}><SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-[480px]" aria-describedby="booking-detail-description">
    <SheetHeader className="border-b border-border px-5 py-5 pr-12 text-left"><SheetTitle>{bar.title}</SheetTitle><SheetDescription id="booking-detail-description">{p.name} · {p.grade} · {p.contractedFte} FTE</SheetDescription><Badge variant="outline" className="w-fit">{status}</Badge></SheetHeader>
    <div className="min-h-0 flex-1 overflow-y-auto px-5"><Accordion type="multiple" defaultValue={['Engagement', 'Schedule', 'Status', 'Errors and warnings']}>
      <Section title="Engagement"><dl><Row label="Client">{d.engagement?.client ?? 'Not linked'}</Row><Row label="Engagement code">{d.codes?.engagementCode ?? 'Not linked'}</Row><Row label="Opportunity code">{d.codes?.opportunityCode??'Not linked'}</Row><Row label="Workstream">{d.commercial?.workstreamCode??'Not recorded'} · {d.codes?.workstreams.find(w=>w.code===d.commercial?.workstreamCode)?.name}</Row><Row label="Partner">{d.engagement?.partner ?? 'Not recorded'}</Row><Row label="Project Manager">{d.engagement?.projectManager ?? 'Not recorded'}</Row></dl></Section>
      <Section title="Schedule"><dl><Row label="Start">{date(bar.start)}</Row><Row label="End">{date(bar.end)}</Row><Row label="Allocation">{bar.percent === null ? 'Not specified' : `${formatNumber(bar.percent)}%`}</Row><Row label="Recurring pattern">{p.workingDays.join(', ')}</Row><Row label="Working days">{formatNumber(d.days.working)}</Row><Row label="Total allocated days">{d.days.effort === null ? 'Not specified' : formatNumber(d.days.effort, { maximumFractionDigits: 2 })}</Row></dl></Section>
      <Section title="Resource requirement">{d.requirement ? <dl><Row label="Role code">{d.requirement.code}</Row><Row label="Grade">{d.requirement.grade}</Row><Row label="Skills"><div className="flex flex-wrap gap-1">{d.requirement.skills.map(skill => <Badge variant="secondary" key={skill}>{skill}</Badge>)}</div></Row></dl> : <p className="text-xs text-muted-foreground">No explicit role is linked to this booking. Practitioner skills are not assumed to be the requirement.</p>}</Section>
      <Section title="Status"><p className="mb-2 text-sm font-medium">{status}</p>{bar.kind === 'soft' && <p className="mb-3 text-xs text-muted-foreground">{countdown ? countdown.expired ? 'Soft-booking expired' : `${countdown.days}d ${countdown.hours}h ${countdown.minutes}m ${countdown.seconds}s until expiry` : 'Expiry not recorded'}</p>}{d.confirmation ? <ol className="space-y-3">{d.confirmation.steps.map((step, i) => <li key={`${step.role}-${i}`} className="border-l-2 border-border pl-3 text-xs"><p className="font-medium">{displayApprovalRole(step.role)} · {step.actor}</p><p className="text-muted-foreground">{step.status} · {step.detail}</p></li>)}</ol> : <p className="text-xs text-muted-foreground">No recorded approval chain or named approvers for this booking.</p>}{d.pending && <p className="mt-3 text-xs text-muted-foreground">A date-change proposal is awaiting approval; this booking has not changed.</p>}{d.approval?.decidedBy && <p className="mt-2 text-xs">Decided by {d.approval.decidedBy}</p>}</Section>
      <Section title="Errors and warnings"><div className="space-y-3">{d.checks.map(check => <div key={check.label}><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-medium">{check.label}</span><Badge variant="outline" className={check.passed === null ? 'text-muted-foreground' : check.passed ? 'border-success text-success' : 'border-destructive text-destructive'}>{check.passed === null ? <CircleHelp className="mr-1 size-3" /> : check.passed ? <Check className="mr-1 size-3" /> : <X className="mr-1 size-3" />}{check.passed === null ? 'Not verified' : check.passed ? 'Pass' : 'Fail'}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{check.label==='Margin floor'&&!canSeeField('revenue')?'Restricted':check.reason}</p></div>)}</div></Section>
      <Section title="Economics"><dl><Row label="Hours">{d.commercial?formatNumber(d.commercial.hours,{maximumFractionDigits:2}):'Not available'}</Row><Row label="Bill rate / hour">{!canSeeField('rates')?'Restricted':d.commercial?`SGD ${formatNumber(d.commercial.billRate)}`:'Not available'}</Row><Row label="Cost rate / hour">{!canSeeField('rates')?'Restricted':d.commercial?`SGD ${formatNumber(d.commercial.costRate)}`:'Not available'}</Row><Row label="Booked revenue">{!canSeeField('revenue')?'Restricted':d.commercial?`SGD ${formatNumber(d.commercial.revenue)}`:'Not available'}</Row><Row label="Booked cost">{!canSeeField('rates')?'Restricted':d.commercial?`SGD ${formatNumber(d.commercial.cost)}`:'Not available'}</Row><Row label="Margin impact">{!canSeeField('revenue')||!canSeeField('rates')?'Restricted':d.commercial?`SGD ${formatNumber(d.commercial.margin)} · ${d.commercial.marginPct===null?'—':formatNumber(d.commercial.marginPct,{maximumFractionDigits:1})+'%'}`:'Not available'}</Row></dl></Section>
      <Section title="Location"><dl><Row label="Base location">{p.city} · {p.country}</Row><Row label="Work preference">{p.workPreference}</Row><Row label="Required on-site">{d.engagement ? `${d.engagement.clientConstraints.onsiteDays} days per week` : 'Not recorded'}</Row><Row label="Actual on-site / remote">Not recorded</Row></dl></Section>
      <Section title="Notes and discussion"><ObjectThread objKey={d.threadKey} label={bar.title} defaultOpen /></Section>
    </Accordion></div>
    <div className="grid grid-cols-3 gap-2 border-t border-border bg-background p-4">{ACTIONS.map(a => <Button key={a.name} variant="outline" size="sm" disabled={!hasPermission(currentRole(),'edit bookings') || !viewing.actIds.has(p.id) || bar.pendingApproval || !['soft','confirmed'].includes(bar.kind)} className="h-auto min-h-10 whitespace-normal px-2 text-xs" onClick={() => setAction(a.name)}><a.icon className="size-3.5 shrink-0" />{a.name}</Button>)}</div>
    <Dialog open={action !== null} onOpenChange={open => { if (!open) setAction(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>{action}</DialogTitle><DialogDescription>{p.name} · {bar.title}</DialogDescription></DialogHeader>{action && <BookingActionForm key={`${bar.id}-${action}`} action={action} selection={selection} people={viewing.people.filter(p=>viewing.actIds.has(p.id))} onClose={() => setAction(null)} onStage={edit=>{onStage(edit);setAction(null);onClose();}} />}</DialogContent></Dialog>
  </SheetContent></Sheet>;
}

function BookingActionForm({ action, selection, people, onClose, onStage }: { action: Action; selection: BookingSelection; people: Practitioner[]; onClose: () => void; onStage:(edit:BookingEdit)=>void }) {
  const { bar, person } = selection;
  const [start, setStart] = useState(bar.start);
  const [end, setEnd] = useState(action === 'Extend' ? dateAfter(bar.end, 7) : action === 'Shorten' ? dateAfter(bar.end, -7) < bar.start ? bar.start : dateAfter(bar.end, -7) : bar.end);
  const [pct, setPct] = useState(String(bar.percent ?? 100));
  const [replacement, setReplacement] = useState('');
  const [reason, setReason] = useState('');
  const [pattern,setPattern] = useState(person.workingDays.join(', '));
  const [releaseFrom,setReleaseFrom] = useState(bar.start);
  function submit(){ const before=selection.bookingSnapshot??snapshot(person.id,bar); const release=action==='Release'; const after=release&&releaseFrom===bar.start?null:{...before,personId:action==='Reassign'?replacement:person.id,pattern:action==='Edit'?pattern.split(',').map(s=>s.trim()):undefined,bar:{...bar,start,end:release?dateAfter(releaseFrom,-1):end,percent:Number(pct),kind:action==='Request confirmation'?'confirmed' as const:bar.kind}};onStage({id:newEditId(),before,after,reason:reason||action}); }
  return <form className="space-y-4" onSubmit={e => {e.preventDefault();submit();}}>
    {action === 'Edit' && <div><Label htmlFor="draft-start">Start date</Label><Input id="draft-start" type="date" value={start} onChange={e => setStart(e.target.value)} /></div>}
    {['Edit', 'Extend', 'Shorten'].includes(action) && <div><Label htmlFor="draft-end">{action === 'Extend' ? 'New end date' : action === 'Shorten' ? 'Earlier end date' : 'End date'}</Label><Input id="draft-end" type="date" min={action === 'Extend' ? dateAfter(bar.end, 1) : bar.start} max={action === 'Shorten' ? bar.end : undefined} value={end} onChange={e => setEnd(e.target.value)} /></div>}
    {action === 'Edit' && <><div><Label htmlFor="draft-percent">Allocation %</Label><Input id="draft-percent" type="number" min="1" max="100" value={pct} onChange={e => setPct(e.target.value)} /></div><div><Label htmlFor="draft-pattern">Recurring pattern</Label><Input id="draft-pattern" value={pattern} onChange={e=>setPattern(e.target.value)} /></div></>}
    {action === 'Reassign' && <div className="space-y-1"><Label>Replacement practitioner</Label><Select value={replacement} onValueChange={setReplacement}><SelectTrigger aria-label="Replacement practitioner"><SelectValue placeholder="Choose a practitioner" /></SelectTrigger><SelectContent>{people.filter(p => p.id !== person.id).map(p => <SelectItem key={p.id} value={p.id}>{p.name} · {p.grade}</SelectItem>)}</SelectContent></Select></div>}
    {action === 'Release' && <div><Label htmlFor="draft-release">Release from</Label><Input id="draft-release" type="date" min={bar.start} max={bar.end} value={releaseFrom} onChange={e=>setReleaseFrom(e.target.value)} /></div>}
    {action === 'Request confirmation' && <div><Label htmlFor="draft-confirm">Message to approvers</Label><Textarea id="draft-confirm" placeholder="Confirmation context" rows={3} /></div>}
    <div><Label htmlFor="draft-reason">Reason / notes</Label><Textarea id="draft-reason" value={reason} onChange={e => setReason(e.target.value)} rows={3} /></div>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Close form</Button><Button type="submit" disabled={start>end||!start||!end||Number(pct)<=0||Number(pct)>100||(action==='Reassign'&&!replacement)}>Add to pending changes</Button></div>
  </form>;
}