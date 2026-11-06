import { useEffect, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

import { retryDataLayer, startDataLayer } from "@/data/remote/db";
import { useDataStatus } from "@/data/remote/status";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { restoreSupport } from '@/data/partner';
import { deliverRfpDigests, restoreRfpPursuits } from '@/data/rfp-teams';

function LoadingShell() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading live data">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Loads the shared dataset once per page load. Reads stay synchronous inside
 * the app, so this only guards the very first paint.
 */
export function DataBoundary({ children }: { children: ReactNode }) {
  const { state, error, writeError } = useDataStatus();

  useEffect(() => {
    startDataLayer();
  }, []);
  useEffect(()=>{
    if(state!=='ready')return;
    restoreSupport(); restoreRfpPursuits(); deliverRfpDigests();
    const timer=window.setInterval(()=>deliverRfpDigests(),60000);
    return ()=>window.clearInterval(timer);
  },[state]);

  if (state === "error") {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
        <AlertTriangle className="mx-auto h-6 w-6 text-destructive" />
        <h2 className="mt-3 text-base font-semibold">Couldn&apos;t load the shared data</h2>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        <Button className="mt-4" size="sm" onClick={retryDataLayer}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Try again
        </Button>
      </div>
    );
  }

  if (state !== "ready") return <LoadingShell />;

  return (
    <>
      {writeError ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Your last change is shown here but hasn&apos;t saved yet — it will retry on the next action.
        </div>
      ) : null}
      {children}
    </>
  );
}
