import { createLocalList } from './local-store';
export type SeaSource = 'employees'|'engagements'|'hr'|'leave'|'skills'|'actuals'|'holidays';
export interface SourceRow {id:string;source:SeaSource;values:Record<string,string>}
export const seaSourceRows=createLocalList<SourceRow>('atlas-sea-source-rows');