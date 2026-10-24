import { createFileRoute } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AS_OF, dimLabel, openPursuits, outstandingQueries, savedQueries, type SavedQuery } from "@/data/capability-query";
import type { Pursuit } from "@/data/pursuits";

export const Route = createFileRoute("/response-packs")({
  component: ResponsePacksPage,
  head: () => ({
    meta: [
      { title: "Response Packs · Atlas Resourcing" },
      { name: "description", content: "Bid-ready capability statements compiled from saved, referenced capability queries." },
      { property: "og:title", content: "Response Packs · Atlas Resourcing" },
      { property: "og:description", content: "Quotable strict-to-broad headcounts with reference IDs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function packText(p: Pursuit, qs: SavedQuery[]): string {
  const lines = [`${p.name} (${p.id}) — capability statement`, `Counts as of ${AS_OF}. Ranges are strict (certified or manager-validated) to broad (all evidence).`, ""];
  for (const q of qs) {
    lines.push(`• [${q.ref}] ${q.query.dims.map(dimLabel).join(" + ")} across ${q.query.scope.countries.join(", ")}: ${q.headline.strict}–${q.headline.broad} people${q.query.scope.window ? `, ${q.headline.available} available in the stated window` : ""}. Confidence: ${q.headline.confidence}.`);
  }
  return lines.join("\n");
}

function ResponsePacksPage() {
  savedQueries.useVersion();
  return (
    <AppShell title="Response Packs" description="Saved queries compiled into quotable statements. Every figure carries its reference ID.">
      <div className="space-y-4">
        {openPursuits().map((p) => {
          const qs = savedQueries.all().filter((s) => s.pursuitId === p.id);
          const out = outstandingQueries(p);
          const text = packText(p, qs);
          return (
            <Card key={p.id} className="shadow-card">
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle className="text-base">{p.name}</CardTitle>
                  <CardDescription>
                    {qs.length} saved {qs.length === 1 ? "query" : "queries"}
                    {out.length ? ` · still to answer: ${out.join(", ")}` : " · all capability questions answered"}
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!qs.length}
                  onClick={() => {
                    void navigator.clipboard?.writeText(text);
                    toast.success("Pack copied");
                  }}
                >
                  <Copy className="size-4" /> Copy pack
                </Button>
              </CardHeader>
              <CardContent>
                {qs.length ? (
                  <pre className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-xs">{text}</pre>
                ) : (
                  <p className="text-sm text-muted-foreground">Save a capability query against this pursuit to build its pack.</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
