import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { getCoachPractitioners, getNote, getPrepSummary, saveNote, useCoachVersion } from "@/data/coach";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/conversations")({
  component: ConversationsPage,
  head: () => ({
    meta: [
      { title: "Conversations · Atlas Resourcing" },
      { name: "description", content: "Prepare development conversations with an auto-generated prep summary and private notes." },
      { property: "og:title", content: "Conversations · Atlas Resourcing" },
      { property: "og:description", content: "Coach prep: recent work, utilisation, skills growth, opportunities and wellbeing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ConversationsPage() {
  useCoachVersion();
  const people = getCoachPractitioners();
  const [id, setId] = useState(people[0]?.id ?? "");
  const p = people.find((x) => x.id === id) ?? people[0];
  const [text, setText] = useState("");
  useEffect(() => setText(p ? (getNote(p.id)?.text ?? "") : ""), [p]);
  if (!p) return null;
  const prep = getPrepSummary(p);
  const saved = getNote(p.id);

  return (
    <AppShell title="Conversations" description="Prep for development conversations. Generated from the data by a fixed template; notes stay in this browser.">
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col" aria-label="Coachees">
          {people.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setId(x.id)}
              className={cn(
                "shrink-0 rounded-md border px-3 py-2 text-left text-sm",
                x.id === p.id ? "border-primary bg-primary/10" : "border-border hover:bg-muted/50",
              )}
            >
              {x.name}
              <span className="block text-xs text-muted-foreground">{x.grade}</span>
            </button>
          ))}
        </nav>
        <div className="space-y-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">
                Prep summary · <PersonLink id={p.id} from="direct">{p.name}</PersonLink>
              </CardTitle>
              <CardDescription>Atlas prepares you; it never contacts {p.name.split(" ")[0]}.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {prep.map((s) => (
                <section key={s.heading}>
                  <h3 className="text-sm font-semibold">{s.heading}</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                    {s.lines.map((l, i) => <li key={i}>{l}</li>)}
                  </ul>
                </section>
              ))}
            </CardContent>
          </Card>
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base">My notes</CardTitle>
              <CardDescription>
                {saved ? `Last saved ${new Date(saved.updatedAt).toLocaleString("en-SG")}` : "Private to you."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} aria-label="Conversation notes" placeholder="Questions to ask, things to follow up…" />
              <Button
                size="sm"
                onClick={() => {
                  saveNote(p.id, text);
                  toast.success("Notes saved");
                }}
              >
                Save notes
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
