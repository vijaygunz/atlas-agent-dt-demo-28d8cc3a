import { createLocalList } from './local-store';
import type { SeaBooking } from './sea-bookings';
import type { SeaRole } from './sea-role-types';

export type SeaChangeSource = 'grid edit' | 'upload batch' | 'mass update';
export interface SeaTransfer { id:string; employeeId:string; fromEntity:string; toEntity:string; fromOffice:string; toOffice:string; fromCountry:string; toCountry:string; date:string }
export interface SeaChange { id:string; kind:'booking'|'role'; recordId:string; employeeId?:string; previousValue:SeaBooking|SeaRole|null; newValue:SeaBooking|SeaRole|null; user:string; time:string; source:SeaChangeSource }
export const seaChangeHistory=createLocalList<SeaChange>('atlas-sea-change-history');
export const seaTransfers=createLocalList<SeaTransfer>('atlas-sea-transfers');
export const seaBookingEdits=createLocalList<{id:string;value:SeaBooking|null}>('atlas-sea-booking-history-overlay');
export function recordSeaChange(kind:SeaChange['kind'],previousValue:SeaChange['previousValue'],newValue:SeaChange['newValue'],user:string,source:SeaChangeSource='grid edit') {
  if(JSON.stringify(previousValue)===JSON.stringify(newValue))return;
  const value=newValue??previousValue;if(!value)return;
  const employeeId=kind==='booking'?(value as SeaBooking).practitionerId:(value as SeaRole).assignedPersonId??(value as SeaRole).proposedPersonId;
  const change:SeaChange={id:crypto.randomUUID(),kind,recordId:value.id,...(employeeId?{employeeId}:{}),previousValue:structuredClone(previousValue),newValue:structuredClone(newValue),user,time:new Date().toISOString(),source};
  seaChangeHistory.set([...seaChangeHistory.all(),change]);
}