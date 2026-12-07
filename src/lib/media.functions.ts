import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { detectImage } from "@/lib/image-validate";
import { setCoverOrRollback } from "@/lib/image-import";

const MAX_BYTES = 5 * 1024 * 1024;

// Upload administrativo de imagem: o servidor confere o papel no banco,
// valida o conteúdo real do arquivo e grava com o tipo canônico.
export const uploadActivityImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    activityId: z.string().uuid(),
    base64: z.string().min(1).max(Math.ceil(MAX_BYTES / 3) * 4 + 8),
    alt: z.string().trim().min(1).max(300),
    caption: z.string().trim().max(300).default(""),
    stepIndex: z.number().int().min(0).max(50).nullable(),
    sortOrder: z.number().int().min(0).max(30000),
    asCover: z.boolean().default(false),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Acesso negado");
    const { data: act } = await context.supabase.from("activities").select("id").eq("id", data.activityId).maybeSingle();
    if (!act) throw new Error("Atividade não encontrada");
    let bytes: Uint8Array;
    try { const bin = atob(data.base64); bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0)); }
    catch { throw new Error("Arquivo inválido"); }
    if (bytes.length === 0 || bytes.length > MAX_BYTES) throw new Error("A imagem deve ter até 5 MB.");
    const kind = detectImage(bytes);
    if (!kind) throw new Error("O conteúdo do arquivo não é uma imagem JPG, PNG ou WebP válida.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${data.activityId}/${crypto.randomUUID()}.${kind.ext}`;
    const up = await supabaseAdmin.storage.from("activity-media").upload(path, bytes, { contentType: kind.mime, upsert: false });
    if (up.error) throw new Error("Falha no envio da imagem");
    const { data: row, error } = await context.supabase.from("activity_media").insert({
      activity_id: data.activityId, media_type: "image", storage_path: path, alt_text: data.alt,
      caption: data.caption, step_index: data.stepIndex, sort_order: data.sortOrder,
    }).select("id").single();
    if (error || !row) { await supabaseAdmin.storage.from("activity-media").remove([path]); throw new Error(error?.message ?? "Falha ao registrar a imagem"); }
    const meta = { id: row.id, path, mime: kind.mime, width: kind.width, height: kind.height };
    if (!data.asCover) return { ok: true as const, ...meta };
    // Capa: só conta como enviada depois de marcada; se a marcação falhar, a imagem é desfeita
    // (o chamador já foi conferido como administrador, então a limpeza não depende da sessão dele).
    const res = await setCoverOrRollback({
      setCover: async () => {
        const r = await context.supabase.rpc("admin_set_media_cover", { p_media_id: row.id, p_is_cover: true });
        if (r.error) throw new Error(r.error.message);
      },
      removeRow: async () => {
        const r = await supabaseAdmin.from("activity_media").delete().eq("id", row.id).eq("is_cover", false);
        if (r.error) throw new Error(r.error.message);
      },
      removeFile: async () => {
        const r = await supabaseAdmin.storage.from("activity-media").remove([path]);
        if (r.error) throw new Error(r.error.message);
      },
    });
    return res.ok ? { ok: true as const, ...meta } : { ok: false as const, cleaned: res.cleaned };
  });
