import { createFileRoute } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { useState, type DragEvent } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { weeks } from "@/data/calendar";
import { getScheduleRows, myBook } from "@/data/resource-manager";
import {
  getDecision,
  getRoleQueue,
  matchScore,
  MIN_MATCH,
  getCandidates,
  recordDecision,
  undoDecision,
  useRoleFillVersion,
} from "@/data/role-fill";
import { useSession } from "@/data/session";
import { addTeamNote, getTeamNotes, useTeamNotesVersion } from "@/data/team-notes";
import { cn } from "@/lib/utils";
import { useRmViewing, rmActor } from '@/data/rm-viewing';

export const Route = createFileRoute("/master-schedule")({
  component: MasterSchedulePage,
  head: () => ({
    meta: [
      { title: "Master Schedule · Atlas Resourcing" },
      { name: "description", content: "Drag available people onto open roles and share team notes." },
      { property: "og:title", content: "Master Schedule · Atlas Resourcing" },
      { property: "og:description", content: "Drag-to-propose placements with live match checks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const wk = (i: number) => weeks[i]?.label ?? `W${i + 1}`;

function MasterSchedulePage() {
  const viewing = useRmViewing();
  useRoleFillVersion();
  useTeamNotesVersion();
  const session = useSession();
  const by = viewing.isRm ? rmActor() : session?.name ?? 'Resource Manager';
  const people = getScheduleRows(myBook()).filter((r) => r.benchState !== "Fully booked");
  const roles = getRoleQueue().slice(0, 14);
  const [dragging, setDragging] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [note, setNote] = useState("");

  function place(personId: string, roleId: string) {
    const d = roles.find((r) => r.id === roleId);
    const row = people.find((r) => r.practitioner.id === personId);
    if (!d || !row) return;
    if (viewing.isRm && !viewing.actIds.has(personId)) return setMsg('This book is view-only. Ask its owner for act cover.');
    const match = matchScore(row.practitioner, d);
    if (match < MIN_MATCH) {
      setMsg(`${row.practitioner.name} matches ${d.grade} ${d.skillSet} at only ${match}% — below the 60% minimum.`);
      return;
    }
    const c = getCandidates(d).find((x) => x.practitioner.id === personId) ?? {
      practitioner: row.practitioner, match, missingSkills: [], weeksFree: 0, totalWeeks: 0, costSgd: 0, marginPct: 0,
    };
    recordDecision(d, "proposed", by, c);
    setMsg(`Proposed ${row.practitioner.name} for ${d.opportunity.name} at ${match}%${match < 90 ? " — upskill plan needed" : ""}. Nothing is booked until confirmed.`);
    setSelected(null);
  }

  const onDrop = (roleId: string) => (e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || dragging;
    if (id) place(id, roleId);
    setDragging(null);
  };

  return (
    <AppShell title="Master Schedule" description="Drag someone from your book onto an open role (or tap a person, then a role). Placements become proposals.">
      {msg && <p className="mb-4 rounded-md bg-secondary p-3 text-sm">{msg}</p>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Available people</CardTitle>
            <CardDescription>Your book · on bench or partly free</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[640px] space-y-2 overflow-y-auto">
            {people.map((r) => (
              <div
                key={r.practitioner.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", r.practitioner.id);
                  setDragging(r.practitioner.id);
                }}
                onClick={() => setSelected(selected === r.practitioner.id ? null : r.practitioner.id)}
                className={cn(
                  "cursor-grab rounded-md border p-2 text-sm active:cursor-grabbing",
                  selected === r.practitioner.id && "border-primary bg-primary/10",
                )}
              >
                <div className="font-medium"><PersonLink id={r.practitioner.id} from="schedule">{r.practitioner.name}</PersonLink></div>
                <div className="text-xs text-muted-foreground">
                  {r.practitioner.grade} · {r.practitioner.skillSet} · {r.benchDays} free days
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2">
          {roles.map((d) => {
            const dec = getDecision(d.id);
            return (
              <div
                key={d.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop(d.id)}
                onClick={() => selected && !dec && place(selected, d.id)}
                className={cn(
                  "rounded-lg border-2 border-dashed p-3 text-sm transition-colors",
                  dec ? "border-solid border-success/50 bg-success/10" : "hover:border-primary",
                  (dragging || selected) && !dec && "border-primary/60 bg-primary/5",
                )}
              >
                <div className="font-medium">{d.count}× {d.grade} · {d.skillSet}</div>
                <div className="text-xs text-muted-foreground">{d.opportunity.name} · {d.opportunity.country} · {wk(d.startWeek)}–{wk(d.endWeek)}</div>
                {dec ? (
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="secondary">{dec.action === "proposed" ? `Proposed ${dec.practitionerId}` : dec.action}</Badge>
                    <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); undoDecision(d.id); }}>Undo</Button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">Drop a person here</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Team notes — Resource Managers and staff</CardTitle>
          <CardDescription>Shared board on this device</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Post a note for the team…" maxLength={500} />
            <Button disabled={!note.trim()} onClick={() => { addTeamNote(by, note); setNote(""); }}>Post</Button>
          </div>
          {getTeamNotes().map((n) => (
            <div key={n.id} className="rounded-md bg-secondary/60 p-2 text-sm">
              <div className="text-xs text-muted-foreground">{n.author} · {new Date(n.timestamp).toLocaleDateString()}</div>
              {n.text}
            </div>
          ))}
        </CardContent>
      </Card>
    </AppShell>
  );
}
