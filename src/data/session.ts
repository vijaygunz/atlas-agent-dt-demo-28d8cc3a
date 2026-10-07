import { useSyncExternalStore } from "react";

export type PersonaId =
  | "practice-manager"
  | "project-manager"
  | "regional-managing-partner"
  | "resource-manager"
  | "practitioner";

export type DemoPersona = {
  id: PersonaId;
  name: string;
  initials: string;
  role: string;
  context: string;
  email: string;
  /** Set for the Practitioner persona: the seeded roster record they log in as. */
  practitionerId?: string;
};

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: "regional-managing-partner",
    name: "Kim Lao",
    initials: "KL",
    role: "Regional Managing Partner",
    context: "Core AP region",
    email: "kim.lao@atlas-demo.sg",
  },
  {
    id: "practice-manager",
    name: "Priya Nair",
    initials: "PN",
    role: "Offering Lead",
    context: "AI & Data practice",
    email: "priya.nair@atlas-demo.sg",
  },
  {
    id: "project-manager",
    name: "Daniel Lim",
    initials: "DL",
    role: "Engagement Partner",
    context: "Bank A programme",
    email: "daniel.lim@atlas-demo.sg",
  },
  {
    id: "resource-manager",
    name: "Mei Lin Tan",
    initials: "MT",
    role: "Resource Manager",
    context: "AI & Data",
    email: "meilin.tan@atlas-demo.sg",
  },
  {
    id: "practitioner",
    name: "Terence Menon",
    initials: "TM",
    role: "Practitioner",
    context: "Senior Consultant · AI & Data",
    email: "terence.menon@atlas-demo.sg",
    practitionerId: "P-061",
  },
];

/** The roster record the Practitioner persona logs in as. */
export const DEMO_PRACTITIONER_ID = "P-061";

const STORAGE_KEY = "atlas-session";

let current: PersonaId | null = null;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (
    saved === "practice-manager" ||
    saved === "project-manager" ||
    saved === "regional-managing-partner" ||
    saved === "resource-manager" ||
    saved === "practitioner"
  ) {
    current = saved;
    emit();
  }
}

export function signIn(id: PersonaId) {
  current = id;
  hydrated = true;
  if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, id);
  emit();
}

export function signOut() {
  current = null;
  if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  emit();
}

export function getPersonaId(): PersonaId | null {
  return current;
}

export function getPersona(): DemoPersona | null {
  return DEMO_PERSONAS.find((p) => p.id === current) ?? null;
}

function subscribe(cb: () => void) {
  hydrate();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** null while signed out (and during SSR / first paint). */
export function useSession(): DemoPersona | null {
  const id = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  return DEMO_PERSONAS.find((p) => p.id === id) ?? null;
}
