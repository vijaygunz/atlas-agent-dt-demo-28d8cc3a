/** Day-precise display dates for allocations edited on the Scheduling board; weekly fields stay the capacity record. */
import { createLocalList } from './local-store';

export const bookingDates = createLocalList<{ id: string; start: string; end: string }>('atlas-booking-dates');
export function getBookingDates(id: string) { return bookingDates.all().find(d => d.id === id); }
export function setBookingDates(id: string, start: string, end: string) { bookingDates.set([{ id, start, end }, ...bookingDates.all().filter(d => d.id !== id)]); }
export function clearBookingDates(id: string) { bookingDates.set(bookingDates.all().filter(d => d.id !== id)); }
