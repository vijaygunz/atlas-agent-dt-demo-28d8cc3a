import { useDraggable, useDroppable } from '@dnd-kit/core';
import { Button } from '@/components/ui/button';
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem } from '@/components/ui/context-menu';
import { formatNumber } from '@/locales/i18n';
import { cn } from '@/lib/utils';
import type { TimelineBar } from '@/data/scheduling-timeline';
import type { CSSProperties, ReactNode, PointerEvent } from 'react';

export function BookingDropRow({ id,children,onPointerDown,onPointerUp }: {id:string;children:ReactNode;onPointerDown:(e:PointerEvent<HTMLDivElement>)=>void;onPointerUp:(e:PointerEvent<HTMLDivElement>)=>void}) {
 const {setNodeRef}=useDroppable({id,data:{personId:id}});
 return <div ref={setNodeRef} data-person-row={id} className="relative overflow-hidden" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>{children}</div>;
}
export function EditableBooking({ bar,personId,enabled,selected,label,style,onSelect,onContext,onKeyboard,displayTitle }: {bar:TimelineBar;personId:string;enabled:boolean;selected:boolean;label:string;style:CSSProperties;onSelect:(shift:boolean)=>void;onContext:(action:'split'|'copy'|'release')=>void;onKeyboard:(days:number)=>void;displayTitle?:string}) {
 const editable=enabled&&!bar.pendingApproval&&['soft','confirmed'].includes(bar.kind);
 const {setNodeRef,listeners,attributes,transform,isDragging}=useDraggable({id:bar.id,disabled:!editable,data:{bar,personId,mode:'move'}});
 const left=useDraggable({id:`resize-start-${bar.id}`,disabled:!editable,data:{bar,personId,mode:'start'}});
 const right=useDraggable({id:`resize-end-${bar.id}`,disabled:!editable,data:{bar,personId,mode:'end'}});
 return <ContextMenu><ContextMenuTrigger asChild><Button ref={setNodeRef} variant="ghost" {...(editable?attributes:{})} {...(editable?listeners:{})} aria-disabled={false} aria-pressed={selected} aria-label={label} title={`${bar.title} · ${bar.start} – ${bar.end}`} onClick={e=>{if(!isDragging)onSelect(e.shiftKey);}} onKeyDown={e=>{if(editable&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();onKeyboard(e.key==='ArrowLeft'?-1:1);}}} className={cn('timeline-booking absolute justify-start overflow-hidden rounded-sm px-2 text-[11px]',`timeline-${bar.kind}`,selected&&'ring-2 ring-foreground ring-offset-1',editable&&'cursor-grab touch-none',bar.draft&&'outline-dashed outline-2 outline-foreground',isDragging&&'z-30 opacity-60')} style={{...style,...(transform?{transform:`translate(${transform.x}px, ${transform.y}px)`}: {})}}>{editable&&<span ref={left.setNodeRef} {...left.attributes} {...left.listeners} onPointerDown={e=>{e.stopPropagation();left.listeners?.['onPointerDown']?.(e);}} aria-label="Resize booking start" className="absolute inset-y-0 left-0 w-2 cursor-ew-resize border-r border-current" onClick={e=>e.stopPropagation()}/>}<span className="truncate">{displayTitle??bar.title}{bar.percent===null?'':` · ${formatNumber(bar.percent)}%`}{bar.pendingApproval?' · Pending approval':''}{bar.draft?' · Unsaved':''}</span>{editable&&<span ref={right.setNodeRef} {...right.attributes} {...right.listeners} onPointerDown={e=>{e.stopPropagation();right.listeners?.['onPointerDown']?.(e);}} aria-label="Resize booking end" className="absolute inset-y-0 right-0 w-2 cursor-ew-resize border-l border-current" onClick={e=>e.stopPropagation()}/>}</Button></ContextMenuTrigger><ContextMenuContent><ContextMenuItem disabled={!editable} onSelect={()=>onContext('split')}>Split booking</ContextMenuItem><ContextMenuItem disabled={!editable} onSelect={()=>onContext('copy')}>Copy booking</ContextMenuItem><ContextMenuItem disabled={!editable} onSelect={()=>onContext('release')}>Release booking</ContextMenuItem></ContextMenuContent></ContextMenu>;
}
