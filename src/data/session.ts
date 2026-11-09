import { useSyncExternalStore } from "react";
import { getActiveRegion, setActiveRegion, type Region } from '@/config/regions';
import { SEA_PERSONAS } from './sea-seed';

export type PersonaId =
  | "partner"
  | "practice-manager"
  | "project-manager"
  | "regional-managing-partner"
  | "resource-manager"
  | "practitioner"
  | "engagement-manager"
  | "coach"
  | "pursuit-lead";

export type DemoPersona = {
  profileId?: string;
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
  { id: "partner", name: "James Okafor", initials: "JO", role: "Partner", context: "Finance Transformation Offering", email: "james@atlas-demo.sg" },
  {
    id: "regional-managing-partner",
    name: "Rob",
    initials: "RO",
    role: "Regional Managing Partner",
    context: "Core AP region",
    email: "rob@atlas-demo.sg",
  },
  {
    id: "practice-manager",
    name: "Kevin",
    initials: "KE",
    role: "Offering Lead",
    context: "AI & Data practice",
    email: "kevin@atlas-demo.sg",
  },
  {
    id: "project-manager",
    name: "Susan",
    initials: "SU",
    role: "Engagement Partner",
    context: "Bank A programme",
    email: "susan@atlas-demo.sg",
  },
  {
    id: "engagement-manager",
    name: "Marcus Tan",
    initials: "MT",
    role: "Engagement Manager",
    context: "Portfolio of 5 engagements",
    email: "marcus@atlas-demo.sg",
  },
  {
    id: "coach",
    name: "Aisha Rahman",
    initials: "AR",
    role: "Coach",
    context: "8 coachees",
    email: "aisha@atlas-demo.sg",
  },
  {
    id: "pursuit-lead",
    name: "Sarah Wong",
    initials: "SW",
    role: "Pursuit Lead",
    context: "Large cross-capability bids",
    email: "sarah@atlas-demo.sg",
  },
  {
    id: "resource-manager",
    name: "Lisa",
    initials: "LI",
    role: "Resource Manager",
    context: "",
    email: "lisa@atlas-demo.sg",
  },
  {
    id: "practitioner",
    name: "Jane",
    initials: "JA",
    role: "Practitioner",
    context: "Senior Consultant · AI & Data",
    email: "jane@atlas-demo.sg",
    practitionerId: "P-061",
  },
];

/** The roster record the Practitioner persona logs in as. */
export const DEMO_PRACTITIONER_ID = "P-061";

const STORAGE_KEY = "atlas-session";

let current: PersonaId | null = null;
let currentProfile: string | null = null;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const region=readStorage('atlas-region');
  setActiveRegion(region==='SEA'?'SEA':'AP');
  const saved = readStorage(STORAGE_KEY);
  const sea=SEA_PERSONAS.find(p=>p.profileId===saved);
  if(sea&&getActiveRegion()==='SEA'){current=sea.id;currentProfile=sea.profileId;emit();return;}
  if (
    saved === "partner" ||
    saved === "practice-manager" ||
    saved === "project-manager" ||
    saved === "regional-managing-partner" ||
    saved === "resource-manager" ||
    saved === "practitioner" ||
    saved === "engagement-manager" ||
    saved === "coach" ||
    saved === "pursuit-lead"
  ) {
    if(getActiveRegion()!=='AP')return;
    current = saved;
    emit();
  }
}

export function getVisiblePersonas(region:Region=getActiveRegion()):DemoPersona[]{return region==='SEA'?[...SEA_PERSONAS]:DEMO_PERSONAS;}
function readStorage(key:string){try{return typeof window==='undefined'?null:window.localStorage.getItem(key);}catch{return null;}}
function saveStorage(key:string,value:string|null){try{if(typeof window==='undefined')return;if(value===null)window.localStorage.removeItem(key);else window.localStorage.setItem(key,value);}catch{/* Workspace selection still works with storage blocked. */}}
export function rememberedWorkspace():Region{return readStorage('atlas-region')==='SEA'?'SEA':'AP';}
export function landingForProfile(id:string){return id==='sea-admin'?'/sea/admin':id==='sea-scheduler'?'/sea/dashboard':id==='sea-rm-lead'?'/sea/overview':'/dashboard';}
export function hasBothWorkspaces(persona:DemoPersona|null=getPersona()){return persona?.id==='regional-managing-partner'||persona?.profileId==='sea-admin'||persona?.profileId==='sea-rm-lead';}
export function switchSignedInWorkspace(region:Region):boolean{
 if(!hasBothWorkspaces())return false;
 const previous=getPersona();
 if(region===getActiveRegion())return true;
 if(previous?.profileId)saveStorage('atlas-workspace-switcher',previous.profileId);
 switchRegion(region);
 const remembered=readStorage('atlas-workspace-switcher');
 signIn(region==='AP'?'regional-managing-partner':remembered==='sea-admin'?'sea-admin':'sea-rm-lead');
 return true;
}
export function switchRegion(region:Region){
  setActiveRegion(region);current=null;currentProfile=null;hydrated=true;
  saveStorage('atlas-region',region);saveStorage(STORAGE_KEY,null);
  emit();
}
export function signIn(id: PersonaId | string) {
  const profile=getVisiblePersonas().find(p=>(p.profileId??p.id)===id);
  if(!profile)return;
  current = profile.id;
  currentProfile=profile.profileId??null;
  hydrated = true;
  saveStorage(STORAGE_KEY,id);saveStorage('atlas-region',getActiveRegion());
  emit();
}

export function signOut() {
  current = null;
  currentProfile=null;
  saveStorage(STORAGE_KEY,null);
  emit();
}

export function getPersonaId(): PersonaId | null {
  hydrate();
  return current;
}

export function getPersona(): DemoPersona | null {
  hydrate();return getVisiblePersonas().find((p) => currentProfile?p.profileId===currentProfile:p.id === current) ?? null;
}

function subscribe(cb: () => void) {
  hydrate();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** null while signed out (and during SSR / first paint). */
export function useSession(): DemoPersona | null {
  const snapshot=useSyncExternalStore(
    subscribe,
    () => currentProfile??current,
    () => null,
  );
  return snapshot?getVisiblePersonas().find(p=>currentProfile?p.profileId===snapshot:p.id===snapshot)??null:null;
}
