import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { bookAssignments, getBookMembers, getOwnershipBooks, type Book } from '@/data/books';
import { bookChanges } from '@/data/ownership-store';
import { getUnassignedPeople, saveBookOverrides, useRmViewing } from '@/data/rm-viewing';
import { offeringPortfolios, workforceOfferings, subOfferings } from '@/data/workforce-org';
import { PersonLink } from '@/components/people/person-link';
import {filterPeople,getGlobalFilters} from '@/data/rm-global-filters';

export const Route = createFileRoute('/book-admin')({ component: BookAdminPage, head: () => ({ meta: [
  { title: 'Book Admin · Atlas Resourcing' }, { name: 'description', content: 'Resource Manager book membership, scope rules, change history and unassigned practitioners.' }, { property: 'og:title', content: 'Book Admin · Atlas Resourcing' }, { property: 'og:description', content: 'Explicit ownership rules and temporary cover across RM books.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
] }) });
function BookAdminPage() {
  const v = useRmViewing(); const books = getOwnershipBooks();
  const [bookId, setBookId] = useState('book-sap');
  const [query, setQuery] = useState(''); const [page, setPage] = useState(0);
  const book = books.find(b => b.id === bookId);
  const all = filterPeople(getUnassignedPeople(),getGlobalFilters(),v.date).people;
  const people = all.filter(p => `${p.name} ${p.id} ${p.country} ${p.offering}`.toLowerCase().includes(query.toLowerCase()));
  const entries = bookChanges.all().filter(c => c.bookId === bookId);
  return <AppShell title="Book Admin" description="Book membership and ownership across Asia Pacific.">
    {!v.isRm ? <p className="text-muted-foreground">Book Admin is available to Resource Managers and the RM Lead.</p> : <div className="space-y-8">
      <Select value={bookId} onValueChange={setBookId}><SelectTrigger className="w-full sm:w-96" aria-label="Admin book"><SelectValue /></SelectTrigger><SelectContent>{books.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select>
      {book && <section className="space-y-4"><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold">{book.name}</h2><Badge variant="secondary">{getBookMembers(book).length} people</Badge></div>
        <p className="text-sm text-muted-foreground">Source: HR org data, refreshed nightly <Badge variant="outline" className="ml-2">Simulated demo source</Badge></p>
        <h3 className="font-medium">How Atlas decides who is in this book</h3><p className="text-sm text-muted-foreground">A person must match every populated scope filter; values within a filter are alternatives. Manual includes add people outside the scope. Manual excludes take priority.</p>
        <dl className="grid gap-3 border-y py-4 sm:grid-cols-2">{Object.entries(book.scopeRules).map(([key, values]) => <div key={key}><dt className="text-xs font-medium text-muted-foreground">{key.replace(/Ids$/, '').replace(/([A-Z])/g, ' $1')}</dt><dd className="text-sm">{(values as string[] | undefined)?.map(id => [...offeringPortfolios, ...workforceOfferings, ...subOfferings].find(n => n.id === id)?.name ?? id).join(', ') || 'No matches'}</dd></div>)}</dl>
        <Overrides key={`${book.id}-${v.userId}`} book={book} editable={!v.readOnly && (v.user?.role === 'rm-lead-director' || bookAssignments.some(a => a.rmId === v.userId && a.bookId === book.id))} />
        <h3 className="font-medium">Change log</h3><div className="divide-y border-y"><div className="py-3 text-sm"><p className="font-medium">Atlas seed import · 1 Jun 2026</p><p className="text-muted-foreground">Initial scope and manual membership imported to establish ownership.</p></div>{entries.map(c => <div key={c.id} className="py-3 text-sm"><p className="font-medium">{c.who} · {new Date(c.when).toLocaleString('en-GB')}</p><p>{c.detail}</p><p className="text-muted-foreground">Why: {c.why}</p></div>)}</div>
      </section>}
      <section className="space-y-3"><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold">Unassigned people</h2><Badge variant="outline">{all.length.toLocaleString()}</Badge></div><Input aria-label="Search unassigned people" placeholder="Search name, country, offering or ID" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /><p className="text-sm text-muted-foreground">{people.length.toLocaleString()} people match no book.</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[550px] text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Practitioner</th><th>Country</th><th>Offering</th><th>Level</th></tr></thead><tbody>{people.slice(page * 30, (page + 1) * 30).map(p => <tr key={p.id} className="border-t"><td className="py-2"><PersonLink id={p.id}>{p.name}</PersonLink><span className="block text-xs text-muted-foreground">{p.id}</span></td><td>{p.country}</td><td>{p.offering}</td><td>{p.levelBand}</td></tr>)}</tbody></table></div>
        <div className="flex items-center gap-3"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(x => x - 1)}>Previous</Button><span className="text-xs text-muted-foreground">Page {page + 1} of {Math.max(1, Math.ceil(people.length / 30))}</span><Button variant="outline" size="sm" disabled={(page + 1) * 30 >= people.length} onClick={() => setPage(x => x + 1)}>Next</Button></div>
      </section>
    </div>}
  </AppShell>;
}
function Overrides({ book, editable }: { book: Book; editable: boolean }) {
  const [includes, setIncludes] = useState(book.manualIncludes.join(', ')); const [excludes, setExcludes] = useState(book.manualExcludes.join(', ')); const [why, setWhy] = useState(''); const [msg, setMsg] = useState('');
  const parse = (s: string) => s.split(/[\s,]+/).map(x => x.trim()).filter(Boolean);
  return <form className="space-y-3" onSubmit={e => { e.preventDefault(); try { saveBookOverrides(book.id, parse(includes), parse(excludes), why); setWhy(''); setMsg('Membership saved and change logged.'); } catch(e) { setMsg(e instanceof Error ? e.message : 'Could not save'); } }}>
    <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="book-includes">Manual includes ({book.manualIncludes.length})</Label><Textarea id="book-includes" value={includes} onChange={e => setIncludes(e.target.value)} disabled={!editable} placeholder="Practitioner IDs, separated by commas" /></div><div className="space-y-1"><Label htmlFor="book-excludes">Manual excludes ({book.manualExcludes.length})</Label><Textarea id="book-excludes" value={excludes} onChange={e => setExcludes(e.target.value)} disabled={!editable} placeholder="Practitioner IDs, separated by commas" /></div></div>
    {editable && <><Label htmlFor="book-reason">Reason for change</Label><Input id="book-reason" value={why} onChange={e => setWhy(e.target.value)} required /><Button size="sm" type="submit">Save membership</Button></>}{msg && <p role="status" className="text-sm">{msg}</p>}
  </form>;
}