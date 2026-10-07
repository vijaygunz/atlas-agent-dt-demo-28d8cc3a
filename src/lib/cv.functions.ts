/**
 * CV storage for the Resource Manager detail panel. Files live in the private
 * "practitioner-cvs" bucket; the practitioner_cvs table holds only the file
 * reference. All access goes through these server functions.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BUCKET = "practitioner-cvs";
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

const pid = z.string().regex(/^P-[A-Z0-9-]{2,12}$/);

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface CvInfo {
  filename: string;
  uploadedAt: string;
  sizeBytes: number;
  url: string | null;
}

export const getCv = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ practitionerId: pid }).parse(d))
  .handler(async ({ data }): Promise<CvInfo | null> => {
    const db = await admin();
    const { data: row, error } = await db
      .from("practitioner_cvs")
      .select("storage_path, filename, size_bytes, uploaded_at")
      .eq("practitioner_id", data.practitionerId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    const { data: signed } = await db.storage
      .from(BUCKET)
      .createSignedUrl(row.storage_path, 300, { download: row.filename });
    return {
      filename: row.filename,
      uploadedAt: row.uploaded_at,
      sizeBytes: row.size_bytes,
      url: signed?.signedUrl ?? null,
    };
  });

const fileMeta = z.object({
  practitionerId: pid,
  filename: z.string().min(1).max(160),
  contentType: z.string().refine((t) => t in TYPES, "Only PDF or Word files"),
  sizeBytes: z.number().int().positive().max(MAX_BYTES, "File is larger than 10MB"),
});

export const createCvUpload = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => fileMeta.parse(d))
  .handler(async ({ data }) => {
    const db = await admin();
    const path = `${data.practitionerId}/${Date.now()}.${TYPES[data.contentType]}`;
    const { data: signed, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !signed) throw new Error(error?.message ?? "Could not prepare upload");
    return { path, token: signed.token };
  });

export const finalizeCvUpload = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => fileMeta.extend({ path: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    if (!data.path.startsWith(`${data.practitionerId}/`)) throw new Error("Invalid path");
    const db = await admin();
    const folder = data.practitionerId;
    const name = data.path.slice(folder.length + 1);
    const { data: listed } = await db.storage.from(BUCKET).list(folder, { search: name });
    if (!listed?.some((o) => o.name === name)) throw new Error("Upload not found");
    const safeName = data.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 160);
    const { error } = await db.from("practitioner_cvs").upsert({
      practitioner_id: data.practitionerId,
      storage_path: data.path,
      filename: safeName,
      content_type: data.contentType,
      size_bytes: data.sizeBytes,
      uploaded_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
