import { createLocalList } from './local-store';
import type { SeaRole } from './sea-role-types';
import type { SeaBookingStatus } from './sea-bookings';
export const seaImportedRoles=createLocalList<{id:string;value:SeaRole|null}>('atlas-sea-imported-roles');
export const seaImportedBands=createLocalList<{id:string;value:SeaBookingStatus}>('atlas-sea-imported-bands');