/**
 * In-platform collaboration: discussion threads, @mentions, notifications, typed
 * "Ask for information" requests and offline-step markers. Browser storage only.
 * Threads are keyed by object ("request:req-1", "hold:…", "approval:…", "pursuit:…",
 * "query:…", "pack:…"). Status changes are posted by the action functions themselves.
 */
import { createLocalList } from "./local-store";
import { DEMO_PERSONAS, getPersona, type PersonaId } from "./session";

export type ObjectKind = "request" | "hold" | "approval" | "pursuit" | "query" | "pack";
export const objKey = (kind: ObjectKind, id: string) => `${kind}:${id}`;
export const parseKey = (key: string) => {
  const i = key.indexOf(":");
  return { kind: key.slice(0, i) as ObjectKind, id: key.slice(i + 1) };
};

export interface ThreadComment {
  id: string; objKey: string; objLabel: string; authorId: PersonaId | "atlas"; authorName: string;
  text: string; mentions: PersonaId[]; attachments: string[]; system: boolean; createdAt: string;
}
export type NotificationKind = "action" | "mention" | "update";
export interface AppNotification {
  recipientPractitionerId?: string;
  recipientRmName?: string;
  id: string; to: PersonaId; kind: NotificationKind; objKey: string; objLabel: string;
  title: string; body: string; createdAt: string; read: boolean; approvable?: boolean;
}
export interface InfoAsk {
  id: string; objKey: string; objLabel: string; question: string; fromId: PersonaId; fromName: string;
  assigneeId: PersonaId; due: string; status: "open" | "answered"; answer?: string; createdAt: string;
}
export const STAFFING_STEPS = ["request", "search", "shortlist", "hold", "negotiation", "approval", "confirmation", "handover"] as const;
export type StaffingStep = (typeof STAFFING_STEPS)[number];
export interface OfflineMark { objKey: string; step: StaffingStep; by: string; at: string }

export const comments = createLocalList<ThreadComment>("atlas-collab-comments");
export const notifications = createLocalList<AppNotification>("atlas-collab-notifications");
export const asks = createLocalList<InfoAsk>("atlas-collab-asks");
export const offlineMarks = createLocalList<OfflineMark>("atlas-collab-offline");

const uid = (p: string) => `${p}-${Date.now()}-${Math.round(Math.random() * 1e5)}`;
const firstName = (n: string) => n.split(" ")[0]!.toLowerCase();
export const personaName = (id: PersonaId) => DEMO_PERSONAS.find((p) => p.id === id)?.name ?? id;
export const personaLabel = (id: PersonaId) => {
  const p = DEMO_PERSONAS.find((x) => x.id === id);
  return p ? `${p.name} (${p.role})` : id;
};

export function parseMentions(text: string): PersonaId[] {
  const t = text.toLowerCase();
  return DEMO_PERSONAS.filter((p) => t.includes(`@${firstName(p.name)}`)).map((p) => p.id);
}

export function notify(to: PersonaId[], n: Omit<AppNotification, "id" | "to" | "createdAt" | "read">) {
  const me = getPersona()?.id;
  const created = [...new Set(to)].filter((id) => id !== me || n.kind === "action").map((id): AppNotification => ({ ...n, id: uid("ntf"), to: id, createdAt: new Date().toISOString(), read: false }));
  if (created.length) notifications.set([...created, ...notifications.all()]);
}

export const threadFor = (key: string) => comments.all().filter((c) => c.objKey === key).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const humanComments = (key: string) => threadFor(key).filter((c) => !c.system);

/** Human comment with @mentions and placeholder attachments. */
export function postComment(key: string, label: string, text: string, attachments: string[] = []) {
  const me = getPersona();
  const mentions = parseMentions(text);
  const c: ThreadComment = { id: uid("cmt"), objKey: key, objLabel: label, authorId: me?.id ?? "atlas", authorName: me?.name ?? "Guest", text, mentions, attachments, system: false, createdAt: new Date().toISOString() };
  const participants = threadFor(key).filter((x) => !x.system && x.authorId !== "atlas").map((x) => x.authorId as PersonaId);
  comments.set([c, ...comments.all()]);
  notify(mentions, { kind: "mention", objKey: key, objLabel: label, title: `${c.authorName} mentioned you`, body: text });
  notify(participants.filter((p) => !mentions.includes(p)), { kind: "update", objKey: key, objLabel: label, title: `New reply from ${c.authorName}`, body: text });
}

/** Automatic status post into an object's thread, optionally notifying personas. */
export function postStatus(key: string, label: string, text: string, notifyTo: { to: PersonaId[]; kind: NotificationKind; approvable?: boolean } | null = null) {
  try {
    comments.set([{ id: uid("sys"), objKey: key, objLabel: label, authorId: "atlas", authorName: "Atlas", text, mentions: [], attachments: [], system: true, createdAt: new Date().toISOString() }, ...comments.all()]);
    if (notifyTo) notify(notifyTo.to, { kind: notifyTo.kind, objKey: key, objLabel: label, title: text, body: label, ...(notifyTo.approvable ? { approvable: true } : {}) });
  } catch {
    /* never block the underlying action */
  }
}

export function askForInfo(key: string, label: string, question: string, assigneeId: PersonaId, due: string) {
  const me = getPersona();
  const a: InfoAsk = { id: uid("ask"), objKey: key, objLabel: label, question, fromId: me?.id ?? "practice-manager", fromName: me?.name ?? "Atlas", assigneeId, due, status: "open", createdAt: new Date().toISOString() };
  asks.set([a, ...asks.all()]);
  postStatus(key, label, `${a.fromName} asked ${personaName(assigneeId)}: "${question}" (due ${due})`, { to: [assigneeId], kind: "action" });
}

export function answerAsk(id: string, answer: string) {
  const a = asks.all().find((x) => x.id === id);
  if (!a) return;
  asks.set(asks.all().map((x) => (x.id === id ? { ...x, status: "answered" as const, answer } : x)));
  postStatus(a.objKey, a.objLabel, `${personaName(a.assigneeId)} answered "${a.question}": ${answer}`, { to: [a.fromId], kind: "update" });
}

export const openAsksFor = (id: PersonaId) => asks.all().filter((a) => a.assigneeId === id && a.status === "open");

export function markOffline(key: string, label: string, step: StaffingStep, offline: boolean) {
  const rest = offlineMarks.all().filter((m) => !(m.objKey === key && m.step === step));
  const by = getPersona()?.name ?? "Atlas";
  offlineMarks.set(offline ? [{ objKey: key, step, by, at: new Date().toISOString() }, ...rest] : rest);
  if (offline) postStatus(key, label, `${by} recorded that "${step}" happened outside Atlas`);
}
export const isOffline = (key: string, step: StaffingStep) => offlineMarks.all().some((m) => m.objKey === key && m.step === step);

export function useCollabVersion() {
  return comments.useVersion() + notifications.useVersion() + asks.useVersion() + offlineMarks.useVersion();
}
