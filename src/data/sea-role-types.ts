import type { Opportunity } from './types';
import type { SeaBookingStatus } from './sea-bookings';
export const SEA_ROLE_STATUSES=['open','filled','started','ended'] as const;
export type SeaRoleStatus=typeof SEA_ROLE_STATUSES[number];
export type FulfilmentChannel='Internal'|'Cross-border'|'Recruitment';
export interface SeaRole {
 id:string;opportunityId:string;engagementId:string;name:string;status:SeaRoleStatus;
 assignedPersonId?:string;proposedPersonId?:string;level:string;hoursPerWeek:number;
 start:string;end:string;fulfilmentChannel:FulfilmentChannel;remarks:string;
 recruitmentStatus?:string;candidateName?:string;joiningDate?:string;preferredLevel?:string;mustHaveSkills?:string[];
}
export interface SeaOpportunity extends Opportunity {region:'SEA';winBand:SeaBookingStatus;roles:SeaRole[]}
export interface SeaPractitionerRemarks {preferences:string;feedback:string;conflicts:string}