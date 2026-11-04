import { useServerFn } from "@tanstack/react-start";
import { Download, FileText, Loader2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { auditEvents } from "@/data/seed";
import { createCvUpload, finalizeCvUpload, getCv, type CvInfo } from "@/lib/cv.functions";
import { useRmViewing } from '@/data/rm-viewing';

const ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ALLOWED = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function CvSection({ practitionerId, name }: { practitionerId: string; name: string }) {
  const viewing = useRmViewing();
  const fetchCv = useServerFn(getCv);
  const prepare = useServerFn(createCvUpload);
  const finalize = useServerFn(finalizeCvUpload);
  const input = useRef<HTMLInputElement>(null);
  const [cv, setCv] = useState<CvInfo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setCv(undefined);
    try {
      setCv(await fetchCv({ data: { practitionerId } }));
    } catch {
      setCv(null);
      setError("Couldn't check for a CV right now.");
    }
  }, [fetchCv, practitionerId]);

  useEffect(() => {
    setError(null);
    void load();
  }, [load]);

  async function onFile(file: File) {
    if (viewing.isRm && !viewing.actIds.has(practitionerId)) return;
    setError(null);
    if (!ALLOWED.has(file.type)) return setError("Only PDF or Word files can be uploaded.");
    if (file.size > 10 * 1024 * 1024) return setError("That file is larger than 10MB.");
    setBusy(true);
    try {
      const meta = { practitionerId, filename: file.name, contentType: file.type, sizeBytes: file.size };
      const { path, token } = await prepare({ data: meta });
      const { error: upErr } = await supabase.storage
        .from("practitioner-cvs")
        .uploadToSignedUrl(path, token, file, { contentType: file.type });
      if (upErr) throw upErr;
      await finalize({ data: { ...meta, path } });
      auditEvents.push({
        id: `aud-cv-${practitionerId}-${Date.now()}`,
        timestamp: new Date().toISOString(),
        agent: "Resource Manager",
        action: `CV uploaded for ${practitionerId}`,
        dataAccessed: ["practitioner.cv"],
        outcome: "File stored; reference saved to the practitioner record",
        humanOverride: false,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-xs">
      <FileText className="size-4 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        {cv === undefined ? (
          <span className="text-muted-foreground">Checking for a CV…</span>
        ) : cv ? (
          <>
            CV on file, last updated{" "}
            {new Date(cv.uploadedAt).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}
          </>
        ) : (
          <span className="text-muted-foreground">No CV on file</span>
        )}
        {error ? <span className="block text-destructive">{error}</span> : null}
      </span>
      {cv?.url ? (
        <Button asChild size="sm" variant="outline" className="h-7">
          <a href={cv.url} target="_blank" rel="noreferrer" aria-label={`Download CV for ${name}`}>
            <Download className="size-3.5" /> View
          </a>
        </Button>
      ) : null}
      <Button size="sm" variant="outline" className="h-7" disabled={busy || (viewing.isRm && !viewing.actIds.has(practitionerId))} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {cv ? "Replace" : "Upload"}
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
        }}
      />
    </div>
  );
}
