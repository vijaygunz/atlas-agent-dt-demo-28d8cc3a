import { weekRange } from '@/data/calendar';
import { PersonLink } from '@/components/people/person-link';
import { createFileRoute } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { decideSecondment } from "@/data/regional-actions";
import { getCrossBorderSecondments } from "@/data/selectors";
import { practitioners } from "@/data/seed";

export const Route = createFileRoute("/cross-border-mobility")({
  component: CrossBorderMobilityPage,
  head: () => ({ meta: [
    { title: "Cross-Border Mobility · Atlas Resourcing" },
    { name: "description", content: "Review and decide proposed practitioner secondments between AP countries." },
    { property: "og:title", content: "Cross-Border Mobility · Atlas Resourcing" },
    { property: "og:description", content: "Regional mobility proposals, dates, status, and recorded decisions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

function CrossBorderMobilityPage() {
  const [version, setVersion] = useState(0);
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [attempted, setAttempted] = useState<string | null>(null);
  void version;
  const items = getCrossBorderSecondments();
  function decide(id: string, decision: "approved" | "rejected") { const rationale = rationales[id]?.trim() ?? ""; if (rationale.length < 10) { setAttempted(id); return; } if (decideSecondment(id, decision, rationale)) { setAttempted(null); setVersion((value) => value + 1); } }
  return <AppShell title="Cross-Border Mobility" description="Regional secondments between AP markets, with every decision written to approvals and the audit trail."><div className="space-y-4">{items.map((item) => { const person = practitioners.find((entry) => entry.id === item.practitionerId); const proposed = item.status === "proposed"; return <Card key={item.id}><CardContent className="grid gap-4 p-5 lg:grid-cols-[minmax(220px,1fr)_minmax(220px,1fr)_auto] lg:items-center"><div><div className="flex items-center gap-2"><p className="font-medium"><PersonLink id={item.practitionerId}>{person?.name ?? item.practitionerId}</PersonLink></p><Badge variant="outline">{person?.grade ?? "Practitioner"}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{person?.capability} · {person?.skillSet}</p></div><div><p className="text-sm font-medium">{item.fromCountry} → {item.toCountry}</p><p className="text-xs text-muted-foreground">{weekRange(item.startWeek,item.endWeek)}</p></div><Badge variant="outline" className={item.status === "approved" ? "border-primary/40 bg-primary/10 text-primary" : item.status === "rejected" ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"}>{item.status}</Badge>{proposed ? <div className="space-y-2 lg:col-span-3"><label htmlFor={`mobility-${item.id}`} className="text-sm font-medium">Decision rationale <span className="text-destructive">*</span></label><Textarea id={`mobility-${item.id}`} value={rationales[item.id] ?? ""} onChange={(event) => setRationales((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Explain the regional decision — this is written to the audit log." />{attempted === item.id && (rationales[item.id]?.trim().length ?? 0) < 10 ? <p className="text-xs text-destructive">A rationale of at least 10 characters is required.</p> : null}<div className="flex gap-2"><Button size="sm" onClick={() => decide(item.id, "approved")}><Check className="size-4" />Approve</Button><Button size="sm" variant="outline" className="border-destructive/40 text-destructive" onClick={() => decide(item.id, "rejected")}><X className="size-4" />Reject</Button></div></div> : null}</CardContent></Card>; })}</div></AppShell>;
}