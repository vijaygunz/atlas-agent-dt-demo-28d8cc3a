import {canAccessAdmin} from '@/data/admin-policy';
import { getActiveRegion } from '@/config/regions';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRightLeft, BookOpen } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bookAssignments } from '@/data/books';
import { rmUsers, setRmUser, setViewing, setUpCover, useRmViewing } from '@/data/rm-viewing';
import { LeadershipReadOnlyBanner } from './leadership-dashboard';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export const shortDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export function ViewingCount({ shown, total }: { shown: number; total: number }) {
  return <p className="text-sm text-muted-foreground" data-testid="viewing-count">Showing {shown.toLocaleString()} of {total.toLocaleString()} people in this view</p>;
}
export function ViewingSwitcher({ compact = false }: { compact?: boolean }) {
  const v = useRmViewing();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState('rm-natasha');
  const [book, setBook] = useState('book-sap');
  const [from, setFrom] = useState(v.date);
  const [to, setTo] = useState(v.date);
  const [access, setAccess] = useState<'view' | 'act'>('view');
  const [reason, setReason] = useState<'leave' | 'sick' | 'other'>('leave');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  if (compact) return <Popover><PopoverTrigger asChild><Button variant="outline" size="sm" className="max-w-[220px]" aria-label="Viewing books"><BookOpen className="size-3.5 shrink-0" /><span className="min-w-0 truncate">Viewing · {v.viewing === 'today' ? 'Today’s books' : v.viewing === 'all' ? 'All my books' : v.available.find(b => b.book.id === v.viewing)?.book.name ?? v.viewing}</span></Button></PopoverTrigger><PopoverContent align="end" className="max-h-[75dvh] w-[min(560px,calc(100vw-24px))] overflow-auto"><ViewingSwitcher /></PopoverContent></Popover>;
  if (!v.isRm) return null;
  if(getActiveRegion()==='SEA')return <section className="mb-3 flex flex-wrap items-center gap-3 border-y border-border py-3"><Badge variant="outline">SEA central scheduling</Badge><span className="text-sm">{v.user?.name}</span>{canAccessAdmin()&&<Button asChild variant="ghost" size="sm"><Link to="/admin">Admin</Link></Button>}</section>;
  if (v.readOnly) return <LeadershipReadOnlyBanner />;
  const own = v.available.filter(b => bookAssignments.some(a => a.rmId === v.userId && a.bookId === b.book.id));
  return <section className="mb-6 space-y-3 border-y border-border py-4" aria-label="Viewing books">
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-full min-w-0 space-y-1 sm:w-auto sm:flex-none">
        <Label className="text-xs">Resource Manager</Label>
        <Select value={v.userId} onValueChange={setRmUser}>
          <SelectTrigger className="w-full sm:w-56" aria-label="Resource Manager identity"><SelectValue /></SelectTrigger>
          <SelectContent>{rmUsers.map(u => <SelectItem key={u.id} value={u.id}>{u.name}{u.role === 'rm-lead-director' ? ' · RM Lead' : ''}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="w-full min-w-0 space-y-1 sm:w-auto sm:flex-1">
        <Label className="text-xs">{v.user?.role === 'floating-rm' ? 'Which book are you helping with today?' : 'Viewing'}</Label>
        <Select value={v.viewing} onValueChange={setViewing}>
          <SelectTrigger className="w-full" aria-label="Viewing"><SelectValue placeholder="Choose a book" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today’s books</SelectItem><SelectItem value="all">All my books</SelectItem>
            {v.available.map(b => <SelectItem key={b.book.id} value={b.book.id}>{b.book.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Button variant="outline" size="sm" disabled={!own.length} onClick={() => { setBook(own[0]?.book.id ?? ''); setTarget(rmUsers.find(u => u.id !== v.userId && u.role !== 'rm-lead-director')?.id ?? ''); setError(''); setOpen(true); }}><ArrowRightLeft className="size-4" />Set up cover</Button>
      {canAccessAdmin()&&<Button asChild variant="ghost" size="sm"><Link to="/admin/$page" params={{page:'books'}}><BookOpen className="size-4" />Book Admin</Link></Button>}
    </div>
    <div className="flex flex-wrap gap-2">
      {v.books.some(b => b.sources.includes('assignment')) && <Badge variant="secondary">My books</Badge>}
      {v.books.flatMap(b => b.assignments).filter(a => a.role === 'shared').map(a => <Badge key={a.bookId} variant="outline">Shared ({a.daysOfWeek[0]}-{a.daysOfWeek.at(-1)})</Badge>)}
      {v.books.length > 0 && !v.canAct && <Badge variant="outline">View only</Badge>}
      {v.books.length === 0 && <p className="text-sm text-muted-foreground">No books assigned for today.</p>}
      {v.books.map(b => <Badge key={b.book.id} variant="outline" className="max-w-full whitespace-normal">{b.book.name}</Badge>)}
    </div>
    {v.covers.map(c => <div key={c.id} role="status" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">Covering for {rmUsers.find(u => u.id === c.coveredRmId)?.name} until {shortDate(c.to)} · {c.access === 'act' ? 'Act access' : 'View only'}</div>)}
    {success && <p role="status" className="text-sm text-success">{success}</p>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Set up cover</DialogTitle></DialogHeader>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); try { setUpCover({ coveringRmId: target, bookIds: [book], from, to, reason, access }); setOpen(false); setSuccess('Cover arranged. It expires automatically after the end date.'); } catch(e) { setError(e instanceof Error ? e.message : 'Could not arrange cover.'); } }}>
        <Label>Book</Label><Select value={book} onValueChange={setBook}><SelectTrigger aria-label="Cover book"><SelectValue /></SelectTrigger><SelectContent>{own.map(b => <SelectItem key={b.book.id} value={b.book.id}>{b.book.name}</SelectItem>)}</SelectContent></Select>
        <Label>Covering Resource Manager</Label><Select value={target} onValueChange={setTarget}><SelectTrigger aria-label="Covering Resource Manager"><SelectValue /></SelectTrigger><SelectContent>{rmUsers.filter(u => u.id !== v.userId && u.id !== 'rm-lisa' && u.role !== 'rm-lead-director').map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent></Select>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label htmlFor="cover-from">From</Label><Input id="cover-from" type="date" min={v.date} value={from} onChange={e => setFrom(e.target.value)} required /></div><div className="space-y-1"><Label htmlFor="cover-to">To</Label><Input id="cover-to" type="date" min={from} value={to} onChange={e => setTo(e.target.value)} required /></div></div>
        <Label>Access</Label><Select value={access} onValueChange={x => setAccess(x as 'view' | 'act')}><SelectTrigger aria-label="Cover access"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="view">View only</SelectItem><SelectItem value="act">View and act</SelectItem></SelectContent></Select>
        <Label>Reason</Label><Select value={reason} onValueChange={x => setReason(x as typeof reason)}><SelectTrigger aria-label="Cover reason"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="leave">Leave</SelectItem><SelectItem value="sick">Sick</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full">Confirm cover</Button>
      </form>
    </DialogContent></Dialog>
  </section>;
}