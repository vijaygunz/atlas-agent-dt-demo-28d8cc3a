/** Shared team notes board for Resource Managers and staff (browser storage, not audit-logged). */
import { createLocalList } from "./local-store";

export interface TeamNote {
  id: string;
  author: string;
  text: string;
  timestamp: string;
}

const store = createLocalList<TeamNote>("atlas-team-notes");
export const useTeamNotesVersion = store.useVersion;

const SEED: TeamNote[] = [
  { id: "tn-seed-1", author: "Rajesh Kumar", text: "Two Architects roll off Bank A in three weeks — flag me before soft-booking them.", timestamp: "2026-10-15T02:00:00.000Z" },
  { id: "tn-seed-2", author: "Hannah Lee", text: "Public-holiday week coming up: expect lower availability across the Singapore pool.", timestamp: "2026-10-12T06:30:00.000Z" },
];

export function getTeamNotes(): TeamNote[] {
  return [...store.all(), ...SEED];
}

export function addTeamNote(author: string, text: string) {
  const t = text.trim();
  if (!t) return;
  store.set([{ id: `tn-${Date.now()}`, author, text: t.slice(0, 500), timestamp: new Date().toISOString() }, ...store.all()]);
}
