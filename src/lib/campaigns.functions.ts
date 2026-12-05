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
    await context.supabase
      .from("campaigns")
      .update({ status: noProvider ? "sem_integracao" : "enviada", total: leads?.length ?? 0, sent, failed })
      .eq("id", camp.id);
    return { total: leads?.length ?? 0, sent, failed, noProvider };
  });
