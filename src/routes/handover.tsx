import { createFileRoute } from "@tanstack/react-router";
import { ArrowRightLeft, CalendarClock, CheckCircle2, FileText, Link2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  approvePack,
  draftSections,
  getHandoverItems,
  getPack,
  handoverEngagements,
  handoverPacks,
  reopenPack,
  savePack,
  type HandoverItem,
  type HandoverSections,
} from "@/data/handover";
import { cn } from "@/lib/utils";
import { isRun } from "@/data/operate";

export const Route = createFileRoute("/handover")({
  component: HandoverPage,
  head: () => ({
    meta: [
      { title: "Handover · Atlas Resourcing" },
      {
        name: "description",
        content: "Draft, edit and approve handover packs for every roll-off and phase transition on your engagement.",
      },
      { property: "og:title", content: "Handover · Atlas Resourcing" },
      { property: "og:description", content: "Roll-off and phase-transition handover packs in the Atlas Resourcing prototype." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function HandoverPage() {
  handoverPacks.useVersion();
  const engs = useMemo(() => handoverEngagements(), []);
  const [engId, setEngId] = useState(engs[0]?.id ?? "");
  const eng = engs.find((e) => e.id === engId) ?? engs[0];
  const items = useMemo(() => (eng ? getHandoverItems(eng) : []), [eng]);
  const [sel, setSel] = useState<string | null>(null);
  const item = items.find((i) => i.id === sel) ?? items[0];

  return (
    <AppShell title="Handover" description="Atlas drafts a handover pack for each roll-off or phase transition. You edit and approve it.">
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Engagement</p>
          <Select value={eng?.id ?? ""} onValueChange={(v) => { setEngId(v); setSel(null); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {engs.map((e) => (
                <SelectItem key={e.id} value={e.id}>{e.name} · {e.deliveryModel ?? "project"}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          {items.map((i) => {
            const pack = getPack(i.id);
            return (
              <button
                key={i.id}
                onClick={() => setSel(i.id)}
                className={cn("w-full rounded-lg border border-border bg-card p-3 text-left text-sm transition-colors hover:bg-secondary", item?.id === i.id && "border-primary")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{i.outgoing.name}</span>
                  <Badge variant={pack?.status === "approved" ? "default" : "secondary"} className="font-normal">
                    {pack?.status === "approved" ? "Approved" : pack ? "Edited draft" : "Draft"}
                  </Badge>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarClock className="size-3.5" /> {i.kind} · {i.weekLabel}
                </p>
              </button>
            );
          })}
          {items.length === 0 ? <p className="text-sm text-muted-foreground">No roll-offs or transitions in the next 13 weeks.</p> : null}
        </div>
        {item ? <PackEditor key={item.id} item={item} /> : null}
      </div>
    </AppShell>
  );
}

const LIST_FIELDS: { key: Exclude<keyof HandoverSections, "roleContext">; label: string; operateOnly?: boolean }[] = [
  { key: "openItems", label: "Open items" },
  { key: "stakeholders", label: "Key client stakeholders" },
  { key: "access", label: "Access and tools to transfer" },
  { key: "knowledgeRisks", label: "Knowledge risks" },
  { key: "applications", label: "Supported applications", operateOnly: true },
  { key: "runbooks", label: "Runbook links", operateOnly: true },
];

function PackEditor({ item }: { item: HandoverItem }) {
  const saved = getPack(item.id);
  const [sections, setSections] = useState<HandoverSections>(() => saved?.sections ?? draftSections(item));
  const [incoming, setIncoming] = useState<string | null>(saved?.incomingId ?? item.suggestedIncomingId);
  const [dirty, setDirty] = useState(false);
  const approved = saved?.status === "approved";
  const isOperate = isRun(item.engagement);
  const incomingPerson = item.candidates.find((c) => c.id === incoming);
  useEffect(() => setDirty(false), [item.id]);

  const update = (next: HandoverSections) => { setSections(next); setDirty(true); };

  return (
    <Card className="shadow-card">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">
            <PersonLink id={item.outgoing.id} from="direct">{item.outgoing.name}</PersonLink>
          </CardTitle>
          <ArrowRightLeft className="size-4 text-muted-foreground" />
          {incomingPerson ? <PersonLink id={incomingPerson.id} from="direct">{incomingPerson.name}</PersonLink> : <Badge variant="destructive" className="font-normal">No incoming person</Badge>}
          {approved ? <Badge className="gap-1 font-normal"><CheckCircle2 className="size-3" /> Approved by {saved?.approvedBy}</Badge> : null}
        </div>
        <CardDescription>{item.kind} · {item.weekLabel} · {item.engagement.name}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Incoming person</p>
          <Select value={incoming ?? "none"} disabled={approved} onValueChange={(v) => { setIncoming(v === "none" ? null : v); setDirty(true); }}>
            <SelectTrigger className="max-w-md"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not yet assigned</SelectItem>
              {item.candidates.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name} · {c.grade} · {c.skillSet}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><FileText className="size-3.5" /> Role context</p>
          <Textarea value={sections.roleContext} disabled={approved} rows={3} onChange={(e) => update({ ...sections, roleContext: e.target.value })} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {LIST_FIELDS.filter((f) => !f.operateOnly || isOperate).map((f) => (
            <div key={f.key} className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {f.key === "runbooks" ? <Link2 className="size-3.5" /> : null}{f.label}
                <span className="font-normal">(one per line)</span>
              </p>
              <Textarea
                value={sections[f.key].join("\n")}
                disabled={approved}
                rows={4}
                onChange={(e) => update({ ...sections, [f.key]: e.target.value.split("\n") })}
              />
            </div>
          ))}
        </div>
        {isOperate ? <p className="text-xs text-muted-foreground">Runbook links are demo placeholders in the client's runbook library.</p> : null}
        <div className="flex flex-wrap gap-2">
          {approved ? (
            <Button variant="outline" onClick={() => reopenPack(item.id)}>Reopen for edits</Button>
          ) : (
            <>
              <Button variant="outline" disabled={!dirty} onClick={() => { savePack(item, clean(sections), incoming); setDirty(false); }}>Save draft</Button>
              <Button onClick={() => { approvePack(item, clean(sections), incoming, "Susan"); setDirty(false); }}>Approve handover pack</Button>
              <Button variant="ghost" onClick={() => { setSections(draftSections(item)); setIncoming(item.suggestedIncomingId); setDirty(true); }}>Regenerate draft</Button>
            </>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Approving records the pack and logs it to the audit trail. It does not change anyone's booking.</p>
      </CardContent>
    </Card>
  );
}

function clean(s: HandoverSections): HandoverSections {
  const t = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);
  return { ...s, openItems: t(s.openItems), stakeholders: t(s.stakeholders), access: t(s.access), knowledgeRisks: t(s.knowledgeRisks), applications: t(s.applications), runbooks: t(s.runbooks) };
}
