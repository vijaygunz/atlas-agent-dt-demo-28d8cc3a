import { Lock, MessageSquare } from "lucide-react";
import { PersonLink } from "@/components/people/person-link";
import { useState, type FormEvent } from "react";

import { CvSection } from "@/components/rm/cv-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  addPrivateNote,
  getPrivateNotes,
  getThread,
  postMessage,
  useNotesVersion,
} from "@/data/notes";
import { DEMO_RESOURCE_MANAGER } from "@/data/rm-fields";
import { weeks } from "@/data/calendar";
import { getAllocatedPercent } from "@/data/selectors";
import { useRmViewing } from '@/data/rm-viewing';
import { canSeeField, usePolicyVersion } from '@/data/admin-policy';

const tag = "whitespace-nowrap px-1.5 py-0 text-[10px] font-normal";

function TagRow({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      <span className="mr-1 text-[11px] text-muted-foreground">{label}</span>
      {items.length ? items.map((t) => <Badge key={t} variant="secondary" className={tag}>{t}</Badge>) : <span className="text-[11px] text-muted-foreground">—</span>}
    </div>
  );
}
import type { Practitioner } from "@/data/types";
import { cn } from "@/lib/utils";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function PractitionerNotesPanel({
  practitioner,
  onClose,
}: {
  practitioner: Practitioner | null;
  onClose: () => void;
}) {
  const viewing = useRmViewing();
  usePolicyVersion();
  useNotesVersion();
  const [note, setNote] = useState("");
  const [reply, setReply] = useState("");
  const p = practitioner && (!viewing.isRm || viewing.ids.has(practitioner.id)) ? practitioner : null;
  const first = p?.name.split(" ")[0] ?? "";

  function submitNote(e: FormEvent) {
    e.preventDefault();
    if (!p || !viewing.actIds.has(p.id)) return;
    addPrivateNote(p.id, note);
    setNote("");
  }
  function submitReply(e: FormEvent) {
    e.preventDefault();
    if (!p || !viewing.actIds.has(p.id)) return;
    postMessage(p.id, "resourceManager", DEMO_RESOURCE_MANAGER, reply);
    setReply("");
  }

  const notes = p ? getPrivateNotes(p.id) : [];
  const thread = p ? getThread(p.id) : [];

  return (
    <Sheet open={p !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg">
        {p ? (
          <>
            <SheetHeader className="border-b border-border">
              <SheetTitle><PersonLink id={p.id} from="schedule">{p.name}</PersonLink></SheetTitle>
              <SheetDescription>
                {p.grade} · {p.baseFTE ?? 1} FTE · {p.capability} · {p.skillSet} · {p.country}
                {p.pod ? ` · Pod: ${p.pod}` : ""}
              </SheetDescription>
              <p className="pt-1 text-xs">
                <span className="text-muted-foreground">Performance + utilisation: </span>
                <span className="rounded bg-muted/60 px-1 text-muted-foreground">{canSeeField('perf util %')?p.performanceRating:'•••••• restricted'}</span>
                {" · "}
                {Math.round(weeks.reduce((sum, w) => sum + getAllocatedPercent(p.id, w.index), 0) / weeks.length)}% avg utilisation (13 wks)
              </p>
              <TagRow label="Preferences" items={[p.travelPreference, p.workPreference, `Prefers ${p.industryPreference}`, ...p.languageSkills]} />
              <TagRow label="Skills" items={p.skills} />
              <TagRow label="Certifications" items={p.certs} />
              <CvSection key={p.id} practitionerId={p.id} name={p.name} />
            </SheetHeader>
            <Tabs defaultValue="private" className="flex-1 p-4">
              <TabsList className="w-full">
                <TabsTrigger value="private" className="flex-1 gap-1.5">
                  <Lock className="size-3.5" /> Private notes
                </TabsTrigger>
                <TabsTrigger value="thread" className="flex-1 gap-1.5">
                  <MessageSquare className="size-3.5" /> Notes with {first}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="private" className="space-y-4">
                <p className="flex items-center gap-1.5 rounded-md border border-dashed border-border bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
                  <Lock className="size-3.5" /> Resource Managers only — not visible to {first} or other roles.
                </p>
                <form onSubmit={submitNote} className="space-y-2">
                  <Textarea
                    value={note}
                    maxLength={1000}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add a private note…"
                    rows={3}
                  />
                  <Button type="submit" size="sm" disabled={!note.trim() || !viewing.actIds.has(p.id)}>Add note</Button>
                </form>
                {notes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No private notes yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {notes.map((n) => (
                      <li key={n.id} className="rounded-lg border border-border p-3">
                        <p className="whitespace-pre-wrap text-sm">{n.text}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{n.authorId} · {fmt(n.timestamp)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="thread" className="space-y-4">
                <p className="text-xs text-muted-foreground">Shared with {p.name}. Either of you can add to it.</p>
                {thread.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No messages yet — start the conversation below.</p>
                ) : (
                  <ul className="space-y-3">
                    {thread.map((m) => {
                      const mine = m.authorRole === "resourceManager";
                      return (
                        <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                              mine ? "bg-primary text-primary-foreground" : "border border-border bg-secondary",
                            )}
                          >
                            <p className="whitespace-pre-wrap">{m.text}</p>
                            <p className={cn("mt-1 text-[11px]", mine ? "text-primary-foreground/75" : "text-muted-foreground")}>
                              {m.authorName} · {fmt(m.timestamp)}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <form onSubmit={submitReply} className="space-y-2">
                  <Textarea
                    value={reply}
                    maxLength={1000}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={`Reply to ${first}…`}
                    rows={3}
                  />
                  <Button type="submit" size="sm" disabled={!reply.trim() || !viewing.actIds.has(p.id)}>Send</Button>
                </form>
              </TabsContent>
            </Tabs>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
