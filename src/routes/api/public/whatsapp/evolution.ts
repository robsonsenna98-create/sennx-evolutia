import { createFileRoute } from "@tanstack/react-router";

// Inbound WhatsApp messages from a company's Evolution API instance.
// Caller is verified by the per-company random token stored when the instance was connected.
export const Route = createFileRoute("/api/public/whatsapp/evolution")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const company = url.searchParams.get("company") ?? "";
        const token = url.searchParams.get("token") ?? "";
        const { getIntegration } = await import("@/lib/messaging.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        if (!/^[0-9a-f-]{36}$/.test(company)) return new Response("bad request", { status: 400 });
        const integ = await getIntegration(company, "evolution");
        if (!integ || !token || integ.config["webhook_token"] !== token) return new Response("unauthorized", { status: 401 });

        const body = (await request.json().catch(() => null)) as {
          event?: string;
          data?: { key?: { remoteJid?: string; fromMe?: boolean }; pushName?: string; message?: { conversation?: string; extendedTextMessage?: { text?: string } } };
        } | null;
        if (integ.status !== "conectado") await supabaseAdmin.from("integrations").update({ status: "conectado" }).eq("id", integ.id);
        const d = body?.data;
        const text = d?.message?.conversation ?? d?.message?.extendedTextMessage?.text;
        const jid = d?.key?.remoteJid ?? "";
        if (!d || d.key?.fromMe || !text || !jid.endsWith("@s.whatsapp.net")) return Response.json({ ignored: true });
        const phone = jid.split("@")[0] ?? "";

        let { data: conv } = await supabaseAdmin.from("conversations").select("*").eq("company_id", company).eq("phone", phone).maybeSingle();
        if (!conv) {
          const ins = await supabaseAdmin.from("conversations").insert({ company_id: company, phone, contact_name: d.pushName || phone }).select("*").single();
          conv = ins.data;
        }
        if (!conv) return new Response("db error", { status: 500 });
        const { error } = await supabaseAdmin.from("messages").insert({ company_id: company, conversation_id: conv.id, sender: "lead", body: text });
        if (error) return new Response("db error", { status: 500 });
        await supabaseAdmin.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conv.id);
        if (conv.eva_active) {
          const { runEva } = await import("@/lib/eva.server");
          try {
            await runEva(conv.id);
          } catch (e) {
            console.error("Eva falhou", e);
          }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
