import { ObjectThread } from "@/components/collab/object-thread";
import { createFileRoute } from "@tanstack/react-router";
import { FileDown, Presentation, Send } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dimLabel, openPursuits, savedQueries } from "@/data/capability-query";
import { pursuits } from "@/data/pursuits";
import {
  buildPackContent, DECISION_LABEL, generatedLabel, generatePack, packStore, pendingSections, sendForValidation,
  type PackContent, type ResponsePack,
} from "@/data/response-packs";

export const Route = createFileRoute("/response-packs")({
  validateSearch: (s: Record<string, unknown>): { pack?: string } => (typeof s["pack"] === "string" ? { pack: s["pack"] } : {}),
  component: ResponsePacksPage,
  head: () => ({
    meta: [
      { title: "Response Packs · Atlas Resourcing" },
      { name: "description", content: "Generate bid response packs from saved capability queries, validated by Practice Managers inside Atlas." },
      { property: "og:title", content: "Response Packs · Atlas Resourcing" },
      { property: "og:description", content: "Footnoted capability packs with credentials, certifications and a method appendix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ResponsePacksPage() {
  savedQueries.useVersion();
  packStore.useVersion();
  const { pack: requested } = Route.useSearch();
  const [openRef, setOpenRef] = useState<string | null>(requested ?? null);
  const open = packStore.all().find((p) => p.ref === openRef) ?? null;
  return (
    <AppShell title="Response Packs" description="Pick saved capability queries, generate a pack, and have Practice Managers confirm the numbers in Atlas.">
      {open ? (
        <PackView pack={open} onBack={() => setOpenRef(null)} />
      ) : (
        <div className="space-y-4">
          {openPursuits().map((p) => <PursuitPacks key={p.id} pursuitId={p.id} onOpen={setOpenRef} />)}
        </div>
      )}
    </AppShell>
  );
}

function PursuitPacks({ pursuitId, onOpen }: { pursuitId: string; onOpen: (ref: string) => void }) {
  const p = pursuits.find((x) => x.id === pursuitId)!;
  const qs = savedQueries.all().filter((s) => s.pursuitId === p.id);
  const packs = packStore.all().filter((x) => x.pursuitId === p.id);
  const [sel, setSel] = useState<string[]>([]);
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="text-base">{p.name}</CardTitle>
        <CardDescription>{p.id} · {p.client} · due {p.submissionDate}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {qs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Save a capability query against this pursuit to build a pack.</p>
        ) : (
          <div className="space-y-2">
            {qs.map((q) => (
              <label key={q.ref} className="flex items-start gap-2 text-sm">
                <Checkbox checked={sel.includes(q.ref)} onCheckedChange={(v) => setSel(v ? [...sel, q.ref] : sel.filter((r) => r !== q.ref))} />
                <span><span className="font-mono text-xs">{q.ref}</span> · {q.query.dims.map(dimLabel).join(" + ")} · {q.headline.strict}–{q.headline.broad} people</span>
              </label>
            ))}
            {qs.map((q) => <ObjectThread key={`t-${q.ref}`} objKey={`query:${q.ref}`} label={`${q.ref} · ${p.name}`} />)}
            <Button size="sm" disabled={!sel.length} onClick={() => { const pk = generatePack(p, sel); setSel([]); onOpen(pk.ref); }}>Generate pack</Button>
          </div>
        )}
        {packs.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            {packs.map((pk) => {
              const pending = pendingSections(pk).length;
              return (
                <Button key={pk.ref} size="sm" variant="outline" onClick={() => onOpen(pk.ref)}>
                  {pk.ref}
                  <Badge variant="secondary" className="ml-1">{!pk.sentForValidation ? "Draft" : pending ? `${pending} to confirm` : "Validated"}</Badge>
                </Button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PackView({ pack, onBack }: { pack: ResponsePack; onBack: () => void }) {
  const content = useMemo(() => buildPackContent(pack), [pack]);
  const p = pursuits.find((x) => x.id === pack.pursuitId)!;
  const ref = useRef<HTMLDivElement>(null);
  const [slides, setSlides] = useState(false);

  const exportPdf = () => {
    const w = window.open("", "_blank");
    if (!w || !ref.current) { toast.error("Allow pop-ups to export the PDF"); return; }
    w.document.write(`<html><head><title>${pack.ref}</title>${document.head.innerHTML}</head><body style="padding:24px">${ref.current.outerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 600);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={onBack}>← All packs</Button>
        <div className="ml-auto flex flex-wrap gap-2">
          {!pack.sentForValidation && <Button size="sm" onClick={() => { sendForValidation(pack.ref); toast.success("Sent to Practice Managers"); }}><Send className="size-4" /> Send for validation</Button>}
          <Button size="sm" variant="outline" onClick={exportPdf}><FileDown className="size-4" /> Export PDF</Button>
          <Button size="sm" variant="outline" onClick={() => setSlides(true)}><Presentation className="size-4" /> Slide preview</Button>
        </div>
      </div>
      <ValidationStatus pack={pack} />
      <ObjectThread objKey={`pack:${pack.ref}`} label={`${pack.ref} · ${p.name}`} />
      <div ref={ref}>
        <PackDocument pack={pack} content={content} pursuitName={`${p.name} · ${p.client}`} />
      </div>
      <Dialog open={slides} onOpenChange={setSlides}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>Slide preview · {pack.ref}</DialogTitle></DialogHeader>
          <SlidePreview pack={pack} content={content} title={p.name} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ValidationStatus({ pack }: { pack: ResponsePack }) {
  return (
    <Card className="shadow-card">
      <CardHeader>
        <CardTitle className="text-base">Validation</CardTitle>
        <CardDescription>{pack.sentForValidation ? "Practice Managers confirm each capability figure inside Atlas." : "Not yet sent. Send the pack to collect typed decisions."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {pack.sections.map((s) => (
          <div key={s.key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2 text-sm">
            <span>{s.label} <span className="font-mono text-xs text-muted-foreground">[{s.queryRef}]</span></span>
            <span className="flex items-center gap-2">
              {s.decision ? (
                <Badge variant={s.decision === "reject" ? "destructive" : "default"}>{DECISION_LABEL[s.decision]}{s.changedTo !== undefined ? ` → ${s.changedTo}` : ""}</Badge>
              ) : (
                <Badge variant="outline">{pack.sentForValidation ? "Awaiting Practice Manager" : "Draft"}</Badge>
              )}
              {s.reason && <span className="text-xs text-muted-foreground">{s.reason}</span>}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function figureFor(pack: ResponsePack, queryRef: string, label: string, strict: number, broad: number) {
  const s = pack.sections.find((x) => x.queryRef === queryRef && x.label === label);
  if (s?.decision === "confirm-with-change" && s.changedTo !== undefined) return `${s.changedTo}`;
  return `${strict}–${broad}`;
}

function PackDocument({ pack, content, pursuitName }: { pack: ResponsePack; content: PackContent; pursuitName: string }) {
  const fn = (r: string) => content.footnotes.findIndex((f) => f.startsWith(`[${r}]`)) + 1;
  const chart = useMemo(() => {
    const m = new Map<string, { country: string; strict: number; broad: number }>();
    content.queries.forEach((q) => q.broad.byCountry.forEach((c, i) => {
      const e = m.get(c.country) ?? { country: c.country, strict: 0, broad: 0 };
      e.broad = Math.max(e.broad, c.total);
      e.strict = Math.max(e.strict, q.strict.byCountry[i]?.total ?? 0);
      m.set(c.country, e);
    }));
    return [...m.values()];
  }, [content]);

  return (
    <Card className="shadow-card">
      <CardHeader>
        <p className="text-xs text-muted-foreground">{generatedLabel(pack)}</p>
        <CardTitle>Capability response · {pursuitName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 text-sm">
        <section>
          <h3 className="mb-2 font-semibold">Executive summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-1 pr-3">Capability</th>{content.queries[0]?.broad.countries.map((c) => <th key={c} className="py-1 pr-3">{c}</th>)}<th className="py-1">Total (strict–broad)</th></tr></thead>
              <tbody>
                {content.queries.flatMap((q) => q.broad.rows.map((r, i) => (
                  <tr key={`${q.saved.ref}-${r.dim.id}`} className="border-b border-border/60">
                    <td className="py-1 pr-3">{dimLabel(r.dim)}</td>
                    {q.broad.countries.map((c) => <td key={c} className="py-1 pr-3">{q.strict.rows[i]?.cells[c]?.count ?? 0}–{r.cells[c]?.count ?? 0}</td>)}
                    <td className="py-1 font-medium">{figureFor(pack, q.saved.ref, dimLabel(r.dim), q.strict.rows[i]?.total.count ?? 0, r.total.count)}<sup className="ml-0.5 text-muted-foreground">{fn(q.saved.ref)}</sup></td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h3 className="mb-2 font-semibold">Headcount by geography</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="country" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="strict" name="Strict" fill="var(--primary)" />
                <Bar dataKey="broad" name="Broad" fill="var(--chart-2)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground">Largest single-query headcount per market.{content.footnotes.map((_, i) => <sup key={i}> {i + 1}</sup>)}</p>
        </section>
        <section>
          <h3 className="mb-2 font-semibold">Credentials (anonymised)</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {content.credentials.map((c) => (
              <div key={c.id} className="rounded-md border border-border p-2">
                <p className="font-medium">{c.id} · {c.industry} client</p>
                <p className="text-xs text-muted-foreground">{c.scope} · {c.deliveryModel} · team of {c.teamSize} from this pool · {c.period}</p>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h3 className="mb-2 font-semibold">Certifications held</h3>
          <div className="flex flex-wrap gap-2">
            {content.certifications.map((c) => <Badge key={c.name} variant="secondary">{c.name}: {c.count}</Badge>)}
            {!content.certifications.length && <span className="text-muted-foreground">None recorded in this pool.</span>}
          </div>
        </section>
        <section className="border-t border-border pt-3">
          <h3 className="mb-2 font-semibold">Footnotes</h3>
          <ol className="list-decimal pl-5 text-xs text-muted-foreground">{content.footnotes.map((f) => <li key={f}>Capability query {f}</li>)}</ol>
        </section>
        <section className="border-t border-border pt-3">
          <h3 className="mb-2 font-semibold">Method appendix</h3>
          <div className="space-y-3">
            {content.queries.map((q) => {
              const ev = q.broad.allMatch.evidence;
              return (
                <div key={q.saved.ref} className="rounded-md bg-muted/40 p-2 text-xs">
                  <p className="font-mono font-medium">{q.saved.ref} · as of {q.broad.allMatch.asOf}</p>
                  <ul className="list-disc pl-4">{q.broad.allMatch.method.map((m) => <li key={m}>{m}</li>)}</ul>
                  <p>Evidence mix (all dimensions met): {Object.entries(ev).map(([k, v]) => `${v} ${k}`).join(", ") || "no matches"} · confidence {q.broad.allMatch.confidence}</p>
                  <p>Sources: {q.broad.allMatch.sources.join(", ")}</p>
                </div>
              );
            })}
          </div>
        </section>
      </CardContent>
    </Card>
  );
}

function SlidePreview({ pack, content, title }: { pack: ResponsePack; content: PackContent; title: string }) {
  const slides: { h: string; body: string[] }[] = [
    { h: title, body: ["Capability response pack", `Ref ${pack.ref}`] },
    { h: "Executive summary", body: content.queries.flatMap((q) => q.broad.rows.map((r, i) => `${dimLabel(r.dim)}: ${figureFor(pack, q.saved.ref, dimLabel(r.dim), q.strict.rows[i]?.total.count ?? 0, r.total.count)} people [${q.saved.ref}]`)) },
    { h: "Credentials", body: content.credentials.slice(0, 5).map((c) => `${c.id}: ${c.industry} · ${c.scope} · ${c.deliveryModel} · team of ${c.teamSize}`) },
    { h: "Certifications", body: content.certifications.slice(0, 6).map((c) => `${c.name}: ${c.count}`) },
    { h: "Method", body: content.queries.map((q) => `${q.saved.ref}: ${q.saved.query.dims.map(dimLabel).join(" + ")} · ${q.saved.query.scope.countries.join(", ")}`) },
  ];
  return (
    <div className="max-h-[70vh] space-y-3 overflow-y-auto">
      {slides.map((s, i) => (
        <div key={i} className="relative flex aspect-video flex-col rounded-md border border-border bg-card p-6 shadow-card">
          <div className="mb-3 h-1 w-12 bg-primary" />
          <h4 className="text-lg font-semibold">{s.h}</h4>
          <ul className="mt-2 space-y-1 text-sm">{s.body.map((b) => <li key={b}>• {b}</li>)}</ul>
          <p className="mt-auto text-[10px] text-muted-foreground">{generatedLabel(pack)} · {i + 1}/{slides.length}</p>
        </div>
      ))}
    </div>
  );
}
