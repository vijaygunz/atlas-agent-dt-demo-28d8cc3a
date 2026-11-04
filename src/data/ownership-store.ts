import { createLocalList } from './local-store';
import type { Book, CoverArrangement } from './books';

export interface BookChange { id: string; bookId: string; who: string; when: string; why: string; detail: string }
export const editedBooks = createLocalList<Book>('atlas-book-overrides');
export const addedCovers = createLocalList<CoverArrangement>('atlas-book-cover');
export const bookChanges = createLocalList<BookChange>('atlas-book-changes');