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

  const instructions = `Você é ${name}, SDR virtual de vendas no WhatsApp. Tom: ${agent?.tone ?? "consultivo"}. Responda em português brasileiro, mensagens curtas e naturais de WhatsApp.
Roteiro da empresa:
${agent?.script || "Entenda a necessidade, o orçamento, o prazo e quem decide. Proponha uma reunião quando o lead estiver qualificado."}
Avalie também o lead: score de 0 a 100 (interesse, orçamento, autoridade, necessidade, prazo) e a próxima etapa do funil entre: ${STAGE_IDS.join(", ")}.`;
  const input = `Conversa até agora:\n${history}\n\nEscreva a próxima resposta de ${name} e a avaliação.`;

  // Gemini direto primeiro (chave gratuita GEMINI_API_KEY na Vercel, sem
  // depender de créditos Lovable); gateway Lovable como fallback.
  const geminiKey = process.env["GEMINI_API_KEY"];
  if (geminiKey) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${geminiKey}` },
      body: JSON.stringify({
        model: process.env["GEMINI_MODEL"] || "gemini-3.5-flash-lite",
        temperature: 0.3,
        max_tokens: 600,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `${instructions}\nResponda SOMENTE com JSON válido: {"reply": string, "score": number, "suggested_stage": uma de ${STAGE_IDS.join("|")}, "next_step": string curta}.`,
          },
          { role: "user", content: input },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Gemini respondeu ${res.status} — confira a GEMINI_API_KEY na Vercel`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content ?? "";
    const result = JSON.parse(text.replace(/^```json\s*|\s*```$/g, "")) as EvaResult;
    return finishEva(conv, result);
  }
  if (!process.env["LOVABLE_API_KEY"]) {
    throw new Error("Eva sem chave de IA: cadastre GEMINI_API_KEY nas variáveis da Vercel (projeto sennx-evolutia) e faça redeploy");
  }

  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input,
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
  return finishEva(conv, result);
}

type Conversation = { id: string; company_id: string; lead_id: string | null; contact_name: string | null; phone: string | null };

async function finishEva(conv: Conversation, result: EvaResult) {
  const score = clampScore(result.score);

  await supabaseAdmin.from("messages").insert({ company_id: conv.company_id, conversation_id: conv.id, sender: "eva", body: result.reply });
  await supabaseAdmin.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conv.id);

  let leadId = conv.lead_id;
  if (!leadId) {
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .insert({ company_id: conv.company_id, name: conv.contact_name ?? "Cliente", phone: conv.phone, source: "WhatsApp", stage: "contato" })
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
