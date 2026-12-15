import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const askEva = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ conversationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // RLS check: the caller must be able to see this conversation.
    const { data: conv } = await context.supabase.from("conversations").select("id").eq("id", data.conversationId).maybeSingle();
    if (!conv) throw new Error("Conversa não encontrada");
    const { runEva } = await import("./eva.server");
    return runEva(data.conversationId);
  });

export const sendHumanMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ conversationId: z.string().uuid(), body: z.string().min(1).max(4000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conv } = await context.supabase.from("conversations").select("*").eq("id", data.conversationId).maybeSingle();
    if (!conv) throw new Error("Conversa não encontrada");
    const { error: insErr } = await context.supabase.from("messages").insert({ company_id: conv.company_id, conversation_id: conv.id, sender: "humano", body: data.body });
    if (insErr) throw new Error(`Não foi possível registrar a mensagem: ${insErr.message}`);
    await context.supabase.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conv.id);
    let delivered = false;
    if (conv.phone) {
      const { sendWhatsApp } = await import("./messaging.server");
      try {
        delivered = await sendWhatsApp(conv.company_id, conv.phone, data.body);
      } catch (e) {
        console.error(e);
      }
    }
    return { delivered };
  });
