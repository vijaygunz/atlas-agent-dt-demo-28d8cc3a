/**
 * Resource Manager notes. PrivateNote is Resource Manager-only and must never
 * be rendered to other personas. NoteThread is a two-way model (either side may
 * post); only the Resource Manager side can post in this demo. Stored in this
 * browser only. Not audit-logged: notes are not resourcing decisions.
 */
import { useSyncExternalStore } from "react";

import { practitioners } from "./seed";
import { DEMO_RESOURCE_MANAGER } from "./rm-fields";
import { assertRmAction, rmActor, getRmView, logRmAction } from './rm-viewing';

export interface PrivateNote {
  id: string;
  practitionerId: string;
  authorId: string;
  text: string;
  timestamp: string;
}

export type NoteAuthorRole = "practitioner" | "resourceManager";

export interface NoteMessage {
  id: string;
  authorRole: NoteAuthorRole;
  authorName: string;
  text: string;
  timestamp: string;
}

export interface NoteThread {
  practitionerId: string;
  messages: NoteMessage[];
}

const KEY = "atlas-rm-notes";
type Store = { privateNotes: PrivateNote[]; threads: NoteThread[] };

const daysAgo = (d: number, h = 9) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(h, 15, 0, 0);
  return t.toISOString();
};

type Script = Array<[NoteAuthorRole, string, number]>;
const SCRIPTS: Script[] = [
  [
    ["practitioner", "Hi Lisa — my Bank A role wraps up end of next month. Anything in the pipeline I could line up for?", 9],
    ["resourceManager", "Thanks for the heads-up. There's a Sold Risk Programme starting around week 7 that fits your profile. I'll put you forward.", 8],
    ["practitioner", "Great, happy to go 80% if they need a ramp-up.", 8],
  ],
  [
    ["practitioner", "Just passed my AWS Solutions Architect – Professional exam. Could you update my profile?", 6],
    ["resourceManager", "Congratulations! Added. That opens up the Cloud Programme architect roles too.", 5],
  ],
  [
    ["practitioner", "I'd prefer to move from on-site to hybrid from next quarter. Family reasons — school run.", 12],
    ["resourceManager", "Understood. I've updated your work preference to Hybrid and will flag it on any new soft-bookings.", 11],
    ["practitioner", "Thank you, much appreciated.", 11],
  ],
  [
    ["resourceManager", "You're showing two weeks of annual leave in weeks 10–11. Is that confirmed? A client is asking for continuity.", 4],
    ["practitioner", "Yes, flights are booked. I can do a handover the week before though.", 4],
    ["resourceManager", "Perfect, I'll plan the handover into the booking.", 3],
  ],
  [
    ["practitioner", "Is there any chance of a Healthcare engagement next? I'd like to broaden beyond Banking.", 15],
    ["resourceManager", "Noted. Healthcare Cluster D has Verbally sold work from week 3 — I'll shortlist you once it's Sold.", 14],
  ],
  [
    ["practitioner", "I'm open to a short regional stint — Malaysia or Thailand — if something comes up.", 20],
    ["resourceManager", "Good to know. I've changed you to 'Open to travel'. Nothing confirmed yet, I'll keep you posted.", 19],
    ["practitioner", "Thanks! Up to 3 months would work.", 19],
  ],
  [
    ["resourceManager", "Your Databricks pod lead mentioned you'd like to mentor juniors. Want me to factor that into your next booking?", 7],
    ["practitioner", "Yes please — ideally a team with a couple of Analysts.", 6],
  ],
  [
    ["practitioner", "My PMP renewal is due — can I block two study days next month?", 3],
    ["resourceManager", "Of course. Send me the dates and I'll mark them as study leave so nothing gets booked over them.", 2],
    ["practitioner", "The 14th and 15th, thanks.", 2],
    ["resourceManager", "Done — both days blocked.", 1],
  ],
  [
    ["practitioner", "I'm on the bench this week. Anything internal I can help with in the meantime?", 2],
    ["resourceManager", "Yes — the GenAI pod needs help on a proposal demo. I'll introduce you to the lead today.", 1],
  ],
];

const PRIVATE_SEED: Array<[number, string, number]> = [
  [0, "Strong client feedback from Bank A. Good candidate for the next Senior Consultant cycle.", 10],
  [3, "Leave in weeks 10–11 confirmed — avoid single-person coverage on anything starting week 9.", 4],
  [8, "Third bench week this quarter. Prioritise for the next Sold AI & Data role.", 1],
];

function seed(): Store {
  const book = practitioners
    .filter((p) => p.resourceManager === DEMO_RESOURCE_MANAGER)
    .sort((a, b) => a.id.localeCompare(b.id));
  const threads = SCRIPTS.flatMap((script, i) => {
    const p = book[i];
    if (!p) return [];
    return [{
      practitionerId: p.id,
      messages: script.map(([role, text, d], j) => ({
        id: `seed-${p.id}-${j}`,
        authorRole: role,
        authorName: role === "practitioner" ? p.name : DEMO_RESOURCE_MANAGER,
        text,
        timestamp: daysAgo(d, 9 + j),
      })),
    }];
  });
  const privateNotes = PRIVATE_SEED.flatMap(([i, text, d]) => {
    const p = book[i];
    return p ? [{ id: `pn-seed-${p.id}`, practitionerId: p.id, authorId: DEMO_RESOURCE_MANAGER, text, timestamp: daysAgo(d) }] : [];
  });
  return { privateNotes, threads };
}

let store: Store | null = null;
let version = 0;
const listeners = new Set<() => void>();

function get(): Store {
  if (store) return store;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Store | null;
      if (saved && Array.isArray(saved.privateNotes) && Array.isArray(saved.threads)) {
        store = saved;
        return store;
      }
    } catch {
      /* ignore */
    }
  }
  store = seed();
  return store;
}

function commit() {
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify(store));
  version += 1;
  listeners.forEach((l) => l());
}

export function useNotesVersion(): number {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => version,
    () => 0,
  );
}

export function getPrivateNotes(practitionerId: string): PrivateNote[] {
  return get().privateNotes
    .filter((n) => n.practitionerId === practitionerId)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function addPrivateNote(practitionerId: string, text: string) {
  assertRmAction(practitionerId);
  const t = text.trim().slice(0, 1000);
  if (!t) return;
  get().privateNotes.push({
    id: `pn-${Date.now()}`,
    practitionerId,
    authorId: rmActor(practitionerId),
    text: t,
    timestamp: new Date().toISOString(),
  });
  commit();
  if (getRmView().covers.length) logRmAction('Private note added under cover (content not logged)', practitionerId);
}

export function getThread(practitionerId: string): NoteMessage[] {
  return get().threads.find((t) => t.practitionerId === practitionerId)?.messages ?? [];
}

export function hasThread(practitionerId: string): boolean {
  return getThread(practitionerId).length > 0;
}

/** Either side may post; the demo UI only posts as the Resource Manager. */
export function postMessage(practitionerId: string, authorRole: NoteAuthorRole, authorName: string, text: string) {
  if (authorRole === 'resourceManager') { assertRmAction(practitionerId); authorName = rmActor(practitionerId); }
  const t = text.trim().slice(0, 1000);
  if (!t) return;
  const s = get();
  let thread = s.threads.find((x) => x.practitionerId === practitionerId);
  if (!thread) {
    thread = { practitionerId, messages: [] };
    s.threads.push(thread);
  }
  thread.messages.push({ id: `msg-${Date.now()}`, authorRole, authorName, text: t, timestamp: new Date().toISOString() });
  commit();
  if (authorRole === 'resourceManager' && getRmView().covers.length) logRmAction('Discussion reply sent under cover (content not logged)', practitionerId);
}
