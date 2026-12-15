import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const dispatchCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ campaignId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: camp } = await context.supabase.from("campaigns").select("*").eq("id", data.campaignId).maybeSingle();
    if (!camp) throw new Error("Campanha não encontrada");
    let q = context.supabase.from("leads").select("id, name, phone").eq("company_id", camp.company_id).not("phone", "is", null).limit(200);
    if (camp.target_stage) q = q.eq("stage", camp.target_stage);
    const { data: leads } = await q;
    const { sendWhatsApp, placeCall } = await import("./messaging.server");
    let sent = 0;
    let failed = 0;
    let noProvider = false;
    for (const l of leads ?? []) {
      const text = camp.message.replaceAll("{nome}", l.name.split(" ")[0] ?? l.name);
      try {
        const ok = camp.channel === "ligacao" ? await placeCall(camp.company_id, l.phone ?? "", text) : await sendWhatsApp(camp.company_id, l.phone ?? "", text);
        if (ok) sent++;
        else {
          noProvider = true;
          break;
        }
      } catch (e) {
        console.error(e);
        failed++;
      }
    }
    const total = leads?.length ?? 0;
    const status = total === 0 ? "sem_leads" : noProvider ? "sem_integracao" : failed > 0 && sent === 0 ? "falhou" : "enviada";
    const { error: updErr } = await context.supabase
      .from("campaigns")
      .update({ status, total, sent, failed })
      .eq("id", camp.id);
    if (updErr) throw new Error(`Disparo feito, mas não foi possível atualizar a campanha: ${updErr.message}`);
    return { total, sent, failed, noProvider };
  });
