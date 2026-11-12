import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
import type { BriefPage } from '@/data/sea-briefings';
import type { SeaFilters } from '@/data/sea-workspace';
export interface SummaryRequest {page:BriefPage;filters:SeaFilters;lines:string[];reportRange?:{from:string;to:string}}
export function SummarisePage({page,filters,lines,reportRange}:SummaryRequest){return <div className="flex justify-end"><Button size="sm" variant="outline" onClick={()=>window.dispatchEvent(new CustomEvent<SummaryRequest>('sea-page-summary',{detail:{page,filters,lines,...(reportRange?{reportRange}:{})}}))}><FileText className="size-4"/>Summarise this page</Button></div>;}