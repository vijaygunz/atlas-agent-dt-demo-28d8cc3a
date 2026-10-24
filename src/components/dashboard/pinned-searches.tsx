import { Link } from "@tanstack/react-router";
import { Pin } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/data/session";
import { runTalentSearch, savedSearchStore, TOTAL_MATCHES } from "@/data/talent-search";

/** Saved talent searches this persona pinned, with live match counts. */
export function PinnedSearches() {
  const session = useSession();
  savedSearchStore.useVersion();
  const pinned = savedSearchStore.all().filter((s) => s.pinned && s.persona === session?.id);
  if (!pinned.length) return null;
  return (
    <Card className="mb-6 shadow-card">
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Pin className="size-4 text-primary" /> Pinned talent searches</CardTitle></CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {pinned.map((s) => {
          const r = runTalentSearch(s.filters, session?.name, 3);
          return (
            <Link key={s.id} to="/talent-search" search={{ saved: s.id }} className="rounded-md border p-3 hover:border-primary">
              <p className="text-sm font-medium">{s.name}</p>
              <p className="text-xs text-muted-foreground">{TOTAL_MATCHES(r)} people match · top: {r.results.map((x) => x.practitioner.name).join(", ") || "none"}</p>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
