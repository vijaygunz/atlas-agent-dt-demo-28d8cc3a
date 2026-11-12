import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
import type { BriefPage } from '@/data/sea-briefings';
import type { SeaFilters } from '@/data/sea-workspace';
export interface SummaryRequest {page:BriefPage;filters:SeaFilters;lines:string[]}
export function SummarisePage({page,filters,lines}:{page:BriefPage;filters:SeaFilters;lines:string[]}){return <div className="flex justify-end"><Button size="sm" variant="outline" onClick={()=>window.dispatchEvent(new CustomEvent<SummaryRequest>('sea-page-summary',{detail:{page,filters,lines}}))}><FileText className="size-4"/>Summarise this page</Button></div>;}