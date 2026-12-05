import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function adminCompany(supabase: { rpc: Function; from: Function } & any, userId: string) {
  const { data: p } = await supabase.from("profiles").select("company_id").eq("id", userId).maybeSingle();
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "company_admin" });
  if (!p?.company_id || !isAdmin) throw new Error("Apenas administradores da empresa podem alterar integrações");
  return p.company_id as string;
}

export const connectEvolution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ url: z.string().url(), api_key: z.string().min(4), instance: z.string().regex(/^[a-zA-Z0-9_-]{3,40}$/), origin: z.string().url() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const companyId = await adminCompany(context.supabase, context.userId);
    const { evolutionFetch } = await import("./messaging.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cfg = { url: data.url, api_key: data.api_key, instance: data.instance, webhook_token: crypto.randomUUID() };
    try {
      await evolutionFetch(cfg, "/instance/create", { method: "POST", body: { instanceName: data.instance, qrcode: true, integration: "WHATSAPP-BAILEYS" } });
    } catch (e) {
      // Instance may already exist; connect below still returns its QR code.
      console.warn(e);
    }
    const webhookUrl = `${data.origin}/api/public/whatsapp/evolution?company=${companyId}&token=${cfg.webhook_token}`;
    try {
      await evolutionFetch(cfg, `/webhook/set/${data.instance}`, {
        method: "POST",
        body: { webhook: { enabled: true, url: webhookUrl, events: ["MESSAGES_UPSERT"] } },
      });
    } catch (e) {
      console.warn(e);
    }
    let qr: string | null = null;
    try {
      const r = await evolutionFetch(cfg, `/instance/connect/${data.instance}`);
      qr = typeof r["base64"] === "string" ? (r["base64"] as string) : null;
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "Falha ao conectar", qr: null };
    }
    await supabaseAdmin.from("integrations").upsert({ company_id: companyId, provider: "evolution", status: "aguardando_qr", config: cfg, updated_at: new Date().toISOString() }, { onConflict: "company_id,provider" });
    return { ok: true as const, error: null, qr };
  });

export const checkEvolution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const companyId = await adminCompany(context.supabase, context.userId);
    const { evolutionFetch, getIntegration } = await import("./messaging.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const integ = await getIntegration(companyId, "evolution");
    if (!integ) return { state: "desconectado" };
    try {
      const r = await evolutionFetch(integ.config, `/instance/connectionState/${integ.config["instance"]}`);
      const inst = r["instance"] as { state?: string } | undefined;
      const open = inst?.state === "open";
      if (open) await supabaseAdmin.from("integrations").update({ status: "conectado" }).eq("id", integ.id);
      return { state: open ? "conectado" : (inst?.state ?? "desconhecido") };
    } catch (e) {
      return { state: "erro", error: e instanceof Error ? e.message : "erro" };
    }
  });

export const saveProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.discriminatedUnion("provider", [
      z.object({ provider: z.literal("meta"), token: z.string().min(10), phone_number_id: z.string().min(3) }),
      z.object({ provider: z.literal("twilio"), account_sid: z.string().startsWith("AC"), auth_token: z.string().min(10), from_number: z.string().min(8) }),
    ]).parse(d),
  )
  .handler(async ({ data, context }) => {
    const companyId = await adminCompany(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let ok = false;
    let error: string | null = null;
    if (data.provider === "meta") {
      const r = await fetch(`https://graph.facebook.com/v21.0/${data.phone_number_id}?fields=display_phone_number`, { headers: { Authorization: `Bearer ${data.token}` } });
      ok = r.ok;
      if (!ok) error = `Meta recusou o token (${r.status})`;
    } else {
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${data.account_sid}.json`, { headers: { Authorization: `Basic ${btoa(`${data.account_sid}:${data.auth_token}`)}` } });
      ok = r.ok;
      if (!ok) error = `Twilio recusou as credenciais (${r.status})`;
    }
    const { provider, ...config } = data;
    await supabaseAdmin.from("integrations").upsert({ company_id: companyId, provider, status: ok ? "conectado" : "erro", config, updated_at: new Date().toISOString() }, { onConflict: "company_id,provider" });
    return { ok, error };
  });

export const disconnectProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ provider: z.enum(["evolution", "meta", "twilio"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const companyId = await adminCompany(context.supabase, context.userId);
    await context.supabase.from("integrations").delete().eq("company_id", companyId).eq("provider", data.provider);
    return { ok: true };
  });

export const listIntegrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Never return credentials to the browser: only provider + status.
    const { data } = await context.supabase.from("integrations").select("provider, status, updated_at");
    return data ?? [];
  });
