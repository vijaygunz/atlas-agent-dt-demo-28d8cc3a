import { createFileRoute } from "@tanstack/react-router";
import { Send, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { digestAsTeamsMessage, getWeeklyDigest, type SignalTone } from "@/data/digest";
import { cn } from "@/lib/utils";
import { useTranslation } from 'react-i18next';

export const Route = createFileRoute("/digest")({
  component: DigestPage,
  head: () => ({
    meta: [
      { title: "Weekly digest · Atlas Resourcing" },
      {
        name: "description",
        content:
          "A five-signal briefing on risks, opportunities, pyramid drift, bench trend and forecast accuracy, ready to send to the leadership channel.",
      },
      { property: "og:title", content: "Weekly digest · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Five signals from the resourcing picture instead of raw tables.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const TONE: Record<SignalTone, { icon: typeof TrendingUp; className: string; label: string }> = {
  risk: { icon: TrendingDown, className: "text-destructive", label: "Needs attention" },
  opportunity: { icon: TrendingUp, className: "text-primary", label: "Upside" },
  neutral: { icon: Minus, className: "text-muted-foreground", label: "Watch" },
};

function DigestPage() {
  const { i18n } = useTranslation();
  const digest = useMemo(() => getWeeklyDigest(), [i18n.language]);
  const [open, setOpen] = useState(false);
  const message = useMemo(() => digestAsTeamsMessage(digest), [digest]);

  return (
    <AppShell
      title="Weekly digest"
      description="Five signals from this week's resourcing picture, written as a briefing rather than a table."
    >
      <Card className="shadow-card">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">
              Practice briefing · week of {digest.weekLabel}
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{digest.summary}</p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Send className="size-4" /> Send to Teams
          </Button>
        </CardHeader>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {digest.signals.map((s) => {
          const tone = TONE[s.tone];
          const Icon = tone.icon;
          return (
            <Card key={s.id} className="shadow-card">
              <CardContent className="pt-1">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="secondary" className="font-normal">
                    {s.kind}
                  </Badge>
                  <span className={cn("flex items-center gap-1 text-xs font-medium", tone.className)}>
                    <Icon className="size-3.5" />
                    {s.metric}
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold leading-snug">{s.headline}</p>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.detail}</p>
                <p className="mt-3 text-xs">
                  <span className="font-medium">Suggested next step · </span>
                  <span className="text-muted-foreground">{s.action}</span>
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Generated from seeded demo data. Signals are indicative, not a commitment.
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Teams message preview</DialogTitle>
            <DialogDescription>
              This is a mock preview — nothing is sent from the prototype.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-secondary/40 p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                AR
              </span>
              <div>
                <p className="text-sm font-medium">Atlas Resourcing</p>
                <p className="text-xs text-muted-foreground">
                  to SG Practice Leadership · just now
                </p>
              </div>
            </div>
            <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-sm leading-relaxed">
              {message}
            </pre>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button onClick={() => setOpen(false)}>
              <Send className="size-4" /> Post to channel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
