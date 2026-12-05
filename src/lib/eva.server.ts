import { streamResponse } from "@lovable.dev/ai-gateway";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { STAGE_IDS, clampScore } from "./stages";
import { sendWhatsApp } from "./messaging.server";

type EvaResult = { reply: string; score: number; suggested_stage: string; next_step: string };

/** Runs Eva on a conversation: replies, scores the lead 0-100 and suggests the next funnel stage. */
export async function runEva(conversationId: string) {
  const { data: conv } = await supabaseAdmin.from("conversations").select("*").eq("id", conversationId).single();
  if (!conv) throw new Error("Conversa não encontrada");
  const [{ data: agent }, { data: msgs }] = await Promise.all([
    supabaseAdmin.from("agent_settings").select("*").eq("company_id", conv.company_id).maybeSingle(),
    supabaseAdmin.from("messages").select("sender, body").eq("conversation_id", conversationId).order("created_at").limit(40),
  ]);
  const name = agent?.name ?? "Eva";
  const history = (msgs ?? []).map((m) => `${m.sender === "lead" ? "Cliente" : name}: ${m.body}`).join("\n");

  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions: `Você é ${name}, SDR virtual de vendas no WhatsApp. Tom: ${agent?.tone ?? "consultivo"}. Responda em português brasileiro, mensagens curtas e naturais de WhatsApp.
Roteiro da empresa:
${agent?.script || "Entenda a necessidade, o orçamento, o prazo e quem decide. Proponha uma reunião quando o lead estiver qualificado."}
Avalie também o lead: score de 0 a 100 (interesse, orçamento, autoridade, necessidade, prazo) e a próxima etapa do funil entre: ${STAGE_IDS.join(", ")}.`,
    input: `Conversa até agora:\n${history}\n\nEscreva a próxima resposta de ${name} e a avaliação.`,
    text: {
      format: {
        type: "json_schema",
        name: "eva_reply",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["reply", "score", "suggested_stage", "next_step"],
          properties: {
            reply: { type: "string" },
            score: { type: "number" },
            suggested_stage: { type: "string", enum: STAGE_IDS },
            next_step: { type: "string", description: "Ação recomendada ao vendedor, curta" },
          },
        },
      },
    },
  });
  let out = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") out += ev.delta;
  }
  const result = JSON.parse(out) as EvaResult;
  const score = clampScore(result.score);

  await supabaseAdmin.from("messages").insert({ company_id: conv.company_id, conversation_id: conv.id, sender: "eva", body: result.reply });
  await supabaseAdmin.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conv.id);

  let leadId = conv.lead_id;
  if (!leadId) {
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .insert({ company_id: conv.company_id, name: conv.contact_name, phone: conv.phone, source: "WhatsApp", stage: "contato" })
      .select("id")
      .single();
    leadId = lead?.id ?? null;
    if (leadId) await supabaseAdmin.from("conversations").update({ lead_id: leadId }).eq("id", conv.id);
  }
  if (leadId) {
    await supabaseAdmin
      .from("leads")
      .update({ score, next_step: `${result.next_step} (sugestão: ${result.suggested_stage})`, updated_at: new Date().toISOString() })
      .eq("id", leadId);
  }

  let delivered = false;
  if (conv.phone) {
    try {
      delivered = await sendWhatsApp(conv.company_id, conv.phone, result.reply);
    } catch (e) {
      console.error("Falha ao enviar WhatsApp", e);
    }
  }
  return { reply: result.reply, score, suggestedStage: result.suggested_stage, nextStep: result.next_step, delivered };
}
