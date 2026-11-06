import { getCalendarSettings } from './admin-calendar';
import { createLocalList } from './local-store';
export const workforceSettings = createLocalList<{id:string;weekDisplay:'date'|'fy';benchContractors:boolean;availabilityContractors:boolean}>('atlas-workforce-settings');
export function getWorkforceSettings(){return workforceSettings.all()[0]??{id:'default',weekDisplay:getCalendarSettings().weekDisplay,benchContractors:false,availabilityContractors:true};}
export function saveWorkforceSettings(update:Partial<ReturnType<typeof getWorkforceSettings>>){workforceSettings.set([{...getWorkforceSettings(),...update,id:'default'}]);}
export function countablePeople<T extends {employmentType:string}>(people:readonly T[],kind:'bench'|'availability',include?:boolean):T[]{const settings=getWorkforceSettings();const allowed=include??(kind==='bench'?settings.benchContractors:settings.availabilityContractors);return people.filter(p=>allowed||p.employmentType!=='contractor');}