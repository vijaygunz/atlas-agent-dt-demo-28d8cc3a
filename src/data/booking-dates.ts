/** Day-precise display dates for allocations edited on the Scheduling board; weekly fields stay the capacity record. */
import { createLocalList } from './local-store';

export const bookingDates = createLocalList<{ id: string; start: string; end: string }>('atlas-booking-dates');
export function getBookingDates(id: string) { return bookingDates.all().find(d => d.id === id); }
export function setBookingDates(id: string, start: string, end: string) { const current=getBookingDates(id);if(current?.start===start&&current.end===end)return;bookingDates.set([{ id, start, end }, ...bookingDates.all().filter(d => d.id !== id)]); }
export function clearBookingDates(id: string) { if(getBookingDates(id))bookingDates.set(bookingDates.all().filter(d => d.id !== id)); }
