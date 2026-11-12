import { useDeferredValue, useMemo, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { reviewDraft, draftTotals, saveUploadDraft, discardUploadDraft, approveUploadDraft, reviewLabel, type UploadDraft, type ApprovalTotals } from '@/data/sea-upload-review';
import { formatNumber } from '@/locales/i18n';
import { cn } from '@/lib/utils';

type Filter='All'|'Errors'|'Warnings'|'Changed by me';
const ROW=36;

/** Editable review grid for any SEA upload draft. Nothing is applied until "Approve and upload". */
export function UploadReviewDialog({draft:initial,onClose,onApproved}:{draft:UploadDraft;onClose:()=>void;onApproved?:(batchId:string)=>void}){
 const [draft,setDraft]=useState(initial),[filter,setFilter]=useState<Filter>('All'),[confirm,setConfirm]=useState<ApprovalTotals|null>(null),[error,setError]=useState('');
 const deferred=useDeferredValue(draft),review=useMemo(()=>reviewDraft(deferred),[deferred]);
 const [scrollEl,setScrollEl]=useState<HTMLDivElement|null>(null);
 const edited=(n:number)=>{const r=draft.rows[n];return !!r&&(!r.original||r.cells.some((c,i)=>c!==r.original?.[i]));};
 const visible=useMemo(()=>draft.rows.map((_,n)=>n).filter(n=>{const l=review.byRow.get(n)??[];return filter==='All'||filter==='Errors'&&l.some(i=>i.severity==='Error')||filter==='Warnings'&&l.some(i=>i.severity==='Warning')||filter==='Changed by me'&&edited(n);}),[draft,review,filter]);
 const virtual=useVirtualizer({count:visible.length,getScrollElement:()=>scrollEl,estimateSize:()=>ROW,overscan:8});
 const setRows=(fn:(rows:UploadDraft['rows'])=>UploadDraft['rows'])=>setDraft(d=>({...d,rows:fn(d.rows)}));
 const setCell=(n:number,c:number,v:string)=>setRows(rows=>rows.map((r,i)=>i===n?{...r,cells:r.cells.map((x,j)=>j===c?v:x)}:r));
 const focus=(pos:number,c:number)=>{const n=visible[pos];if(n===undefined)return;virtual.scrollToIndex(pos);requestAnimationFrame(()=>(document.querySelector(`[data-cell="${n}:${c}"]`) as HTMLInputElement|null)?.focus());};
 const onKey=(e:React.KeyboardEvent<HTMLInputElement>,pos:number,c:number)=>{const el=e.currentTarget;
  if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();focus(Math.min(pos+1,visible.length-1),c);}
  else if(e.key==='ArrowUp'){e.preventDefault();focus(Math.max(pos-1,0),c);}
  else if(e.key==='ArrowLeft'&&el.selectionStart===0&&el.selectionEnd===0&&c>0){e.preventDefault();focus(pos,c-1);}
  else if(e.key==='ArrowRight'&&el.selectionStart===el.value.length&&c<draft.headers.length-1){e.preventDefault();focus(pos,c+1);}};
 const onPaste=(e:React.ClipboardEvent,n:number,c:number)=>{const text=e.clipboardData.getData('text/plain');if(!/[\t\n]/.test(text.replace(/\n$/,'')))return;e.preventDefault();
  const grid=text.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(r=>r.split('\t'));
  setRows(rows=>{const next=rows.map(r=>({...r,cells:[...r.cells]}));grid.forEach((line,i)=>{let row=next[n+i];if(!row){row={id:crypto.randomUUID(),cells:draft.headers.map(()=>''),original:null};next.push(row);}line.forEach((v,j)=>{if(c+j<draft.headers.length)row.cells[c+j]=v;});});return next;});};
 const addRow=()=>{setRows(rows=>[...rows,{id:crypto.randomUUID(),cells:draft.headers.map(()=>''),original:null}]);setFilter('All');requestAnimationFrame(()=>focus(draft.rows.length,0));};
 const save=()=>{setDraft(saveUploadDraft(draft));toast.success('Draft saved — find it in Data > Uploads');};
 const ask=()=>{setError('');try{setConfirm(draftTotals(draft));}catch(e){setError(e instanceof Error?e.message:'Could not prepare the upload.');}};
 const approve=()=>{try{const id=approveUploadDraft(draft);toast.success('Upload approved and applied — undo from Data > Uploads for 24 hours');setConfirm(null);onApproved?.(id);onClose();}catch(e){setConfirm(null);setError(e instanceof Error?e.message:'Approve failed.');}};
 const cols=`44px 96px ${draft.headers.map(h=>/^w\/c/i.test(draft.mapping[h]??h)?'78px':'minmax(120px,1fr)').join(' ')} minmax(220px,1.5fr) 36px`;
 const width=44+96+draft.headers.reduce((s,h)=>s+(/^w\/c/i.test(draft.mapping[h]??h)?78:140),0)+260;
 const stale=deferred!==draft;
 return <><Dialog open onOpenChange={o=>!o&&onClose()}><DialogContent className="flex max-h-[92vh] flex-col sm:max-w-[95vw]">
  <DialogHeader><DialogTitle>Review upload · {reviewLabel(draft.kind)}</DialogTitle><DialogDescription>{draft.filename} · {draft.rows.length} rows · nothing is applied until you approve. Type to change a cell; Tab and arrow keys move; paste from Excel fills from the selected cell.</DialogDescription></DialogHeader>
  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter rows">{(['All','Errors','Warnings','Changed by me'] as Filter[]).map(f=><Button key={f} size="sm" variant={filter===f?'default':'outline'} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</Button>)}<Button size="sm" variant="outline" className="ml-auto" onClick={addRow}><Plus className="size-4"/>Add row</Button></div>
  {review.general.length>0&&<ul role="alert" className="rounded border border-destructive p-2 text-xs text-destructive">{review.general.map((i,n)=><li key={n}>{i.fix}</li>)}</ul>}
  {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  <div ref={setScrollEl} className="overflow-auto rounded border border-border" style={{height:`min(55vh, ${Math.max(3,visible.length)*ROW+44}px)`}}>
   <div style={{minWidth:width}} role="grid" aria-label="Upload rows" aria-rowcount={visible.length+1}>
    <div role="row" className="sticky top-0 z-10 grid h-9 items-center gap-1 border-b border-border bg-muted px-1 text-xs font-medium" style={{gridTemplateColumns:cols}}><span role="columnheader">Row</span><span role="columnheader">Outcome</span>{draft.headers.map(h=><span role="columnheader" key={h} className="truncate" title={h}>{h}</span>)}<span role="columnheader">Issues</span><span/></div>
    <div style={{height:virtual.getTotalSize(),position:'relative'}}>
     {virtual.getVirtualItems().map(v=>{const n=visible[v.index]!,row=draft.rows[n]!,issues=review.byRow.get(n)??[],err=issues.some(i=>i.severity==='Error'),warn=!err&&issues.length>0,o=review.outcomes[n],bad=new Set(issues.map(i=>i.columnIndex));
      return <div key={row.id} role="row" aria-rowindex={v.index+2} className={cn('absolute left-0 grid w-full items-center gap-1 border-b border-border px-1 text-xs',err&&'bg-destructive/10',warn&&'bg-sea-partial/15')} style={{top:v.start,height:ROW,gridTemplateColumns:cols}}>
       <span role="rowheader" className="tabular-nums text-muted-foreground">{n+2}{edited(n)?' ✎':''}</span>
       <span role="gridcell" className={cn('truncate',o?.kind==='Changed'&&'font-medium',o?.kind==='New'&&'text-primary')} title={o?.kind==='Changed'?Object.entries(o.old).map(([i,v])=>`${draft.headers[Number(i)]}: was ${v}`).join('\n'):undefined}>{stale?'…':o?.kind??'New'}</span>
       {row.cells.map((cell,c)=>{const was=o?.old[c];return <input key={c} role="gridcell" data-cell={`${n}:${c}`} aria-label={`Row ${n+2} ${draft.headers[c]}`} aria-invalid={bad.has(c)||undefined} title={was!==undefined?`Was ${was}`:undefined} value={cell} onChange={e=>setCell(n,c,e.target.value)} onKeyDown={e=>onKey(e,v.index,c)} onPaste={e=>onPaste(e,n,c)} className={cn('h-7 min-w-0 rounded-sm border border-transparent bg-transparent px-1 focus:border-ring focus:bg-background focus:outline-none',bad.has(c)&&(err?'border-destructive':'border-sea-partial'),was!==undefined&&'underline decoration-dotted')}/>;})}
       <span role="gridcell" className={cn('truncate',err?'text-destructive':'text-sea-partial')} title={issues.map(i=>`${i.severity}: ${i.column} — ${i.fix}`).join('\n')}>{issues.map(i=>`${i.severity==='Error'?'Error':'Warning'}: ${i.fix}`).join(' · ')}</span>
       <Button size="icon" variant="ghost" className="size-7" aria-label={`Delete row ${n+2}`} tabIndex={-1} onClick={()=>setRows(rows=>rows.filter((_,i)=>i!==n))}><Trash2 className="size-3.5"/></Button>
      </div>;})}
    </div>
    {!visible.length&&<p className="p-4 text-sm text-muted-foreground">No rows match this filter.</p>}
   </div>
  </div>
  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm"><span role="status" className="tabular-nums">{formatNumber(review.ready)} rows ready, <span className={review.errors?'font-semibold text-destructive':''}>{formatNumber(review.errors)} errors</span>, {formatNumber(review.warnings)} warnings</span>
   <span className="ml-auto flex gap-2"><Button variant="outline" onClick={save}>Save draft</Button><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={review.errors>0||stale||!draft.rows.length} onClick={ask}>Approve and upload</Button></span></div>
 </DialogContent></Dialog>
 <AlertDialog open={!!confirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Approve and upload?</AlertDialogTitle><AlertDialogDescription>{confirm&&`${formatNumber(confirm.rows)} rows · ${formatNumber(confirm.people)} people affected · ${formatNumber(confirm.hoursAdded)} h added · ${formatNumber(confirm.hoursRemoved)} h removed. ${review.warnings?`${review.warnings} warnings will be kept. `:''}You can undo for 24 hours from Data > Uploads.`}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={()=>setConfirm(null)}>Back to review</AlertDialogCancel><AlertDialogAction onClick={approve}>Approve and upload</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}
