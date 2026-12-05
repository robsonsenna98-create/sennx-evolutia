import { supabaseAdmin } from "@/integrations/supabase/client.server";

type Cfg = Record<string, string | undefined>;

export async function getIntegration(companyId: string, provider: string) {
  const { data } = await supabaseAdmin
    .from("integrations")
    .select("*")
    .eq("company_id", companyId)
    .eq("provider", provider)
    .maybeSingle();
  return data ? { ...data, config: (data.config ?? {}) as Cfg } : null;
}

function digits(phone: string) {
  return phone.replace(/\D/g, "");
}

export async function evolutionFetch(cfg: Cfg, path: string, init?: { method?: string; body?: unknown }) {
  const base = (cfg["url"] ?? "").replace(/\/$/, "");
  if (!base || !cfg["api_key"]) throw new Error("Evolution API não configurada");
  const res = await fetch(`${base}${path}`, {
    method: init?.method ?? "GET",
    headers: { apikey: cfg["api_key"] ?? "", "Content-Type": "application/json" },
    ...(init?.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Evolution respondeu ${res.status}: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Sends a WhatsApp text through whichever provider the company connected. Returns false when none is connected. */
export async function sendWhatsApp(companyId: string, phone: string, text: string): Promise<boolean> {
  const evo = await getIntegration(companyId, "evolution");
  if (evo?.status === "conectado") {
    await evolutionFetch(evo.config, `/message/sendText/${evo.config["instance"]}`, {
      method: "POST",
      body: { number: digits(phone), text },
    });
    return true;
  }
  const meta = await getIntegration(companyId, "meta");
  if (meta?.status === "conectado") {
    const res = await fetch(`https://graph.facebook.com/v21.0/${meta.config["phone_number_id"]}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${meta.config["token"]}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: digits(phone), type: "text", text: { body: text } }),
    });
    if (!res.ok) throw new Error(`Meta respondeu ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return true;
  }
  return false;
}

export async function placeCall(companyId: string, phone: string, script: string): Promise<boolean> {
  const tw = await getIntegration(companyId, "twilio");
  if (tw?.status !== "conectado") return false;
  const sid = tw.config["account_sid"] ?? "";
  const auth = btoa(`${sid}:${tw.config["auth_token"] ?? ""}`);
  const esc = script.replace(/[<>&]/g, " ");
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      To: `+${digits(phone)}`,
      From: tw.config["from_number"] ?? "",
      Twiml: `<Response><Say language="pt-BR">${esc}</Say></Response>`,
    }),
  });
  if (!res.ok) throw new Error(`Twilio respondeu ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return true;
}
