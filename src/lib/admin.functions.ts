import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const createCompanyUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      email: z.string().email(),
      password: z.string().min(8),
      full_name: z.string().min(2).max(100),
      company_id: z.string().uuid(),
      role: z.enum(["company_admin", "agent"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: isSuper } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
    if (!isSuper) throw new Error("Apenas a equipe Sennx pode criar usuários");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      app_metadata: { company_id: data.company_id, role: data.role },
      user_metadata: { full_name: data.full_name },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, error: null };
  });

/* ------------------------------------------------------------------ */
/* Empresas clientes (Sennx Mobilidade / Sennx CRM / Sennx SDR IA)   */
/* Reaproveita companies + invoices; projeto/responsável/contato e     */
/* mensalidade ficam em integrations (provider "sennx_project").       */
/* Bloqueio: fatura pendente vencida há mais de 7 dias => bloqueada.  */
/* ------------------------------------------------------------------ */

export const SENNX_PROJECTS = ["mobilidade", "sennx-crm", "sennx-sdr-ia"] as const;

/* Compatibilidade de leitura: registros antigos dos projetos CRM e SDR
   (ids anteriores) são exibidos como Sennx CRM e Sennx SDR IA, sem
   mostrar o nome antigo. */
function normalizeProject(p: unknown): string | null {
  if (typeof p !== "string" || !p) return null;
  if ((SENNX_PROJECTS as readonly string[]).includes(p)) return p;
  if (p.includes("crm")) return "sennx-crm";
  if (p.includes("sdr")) return "sennx-sdr-ia";
  return p;
}

async function requireSuperAdmin(context: { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string }) {
  const { data: isSuper } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
  if (!isSuper) throw new Error("Apenas a equipe Sennx pode gerenciar empresas clientes");
}

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}
function refMonth(d: Date) {
  return d.toISOString().slice(0, 7);
}

export const createClientCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      name: z.string().min(2).max(120),
      responsible: z.string().min(2).max(100),
      contact: z.string().min(3).max(120),
      project: z.enum(SENNX_PROJECTS),
      monthly_cents: z.number().int().min(0).max(10_000_000),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: company, error } = await supabaseAdmin
      .from("companies")
      .insert({ name: data.name.trim(), status: "ativa" })
      .select("id, name, status")
      .single();
    if (error || !company) return { ok: false, error: error?.message ?? "erro ao criar empresa", company: null };
    const { error: intErr } = await supabaseAdmin.from("integrations").insert({
      company_id: company.id,
      provider: "sennx_project",
      status: "ativo",
      config: {
        project: data.project,
        responsible: data.responsible.trim(),
        contact: data.contact.trim(),
        monthly_cents: data.monthly_cents,
      },
    });
    if (intErr) return { ok: false, error: intErr.message, company };
    if (data.monthly_cents > 0) {
      const due = new Date();
      due.setDate(due.getDate() + 30);
      const { error: invErr } = await supabaseAdmin.from("invoices").insert({
        company_id: company.id,
        amount_cents: data.monthly_cents,
        due_date: isoDate(due),
        reference_month: refMonth(due),
        status: "pendente",
      });
      if (invErr) return { ok: false, error: invErr.message, company };
    }
    return { ok: true, error: null, company };
  });

export const listClientCompanies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: companies }, { data: links }, { data: invoices }] = await Promise.all([
      supabaseAdmin.from("companies").select("id, name, status, created_at").order("name"),
      supabaseAdmin.from("integrations").select("company_id, config").eq("provider", "sennx_project"),
      supabaseAdmin.from("invoices").select("id, company_id, amount_cents, due_date, reference_month, status").order("due_date", { ascending: false }),
    ]);
    const today = new Date();
    const result = [];
    for (const c of companies ?? []) {
      const cfg = ((links ?? []).find((l) => l.company_id === c.id)?.config ?? {}) as Record<string, unknown>;
      const companyInvoices = (invoices ?? []).filter((i) => i.company_id === c.id);
      const latest = companyInvoices[0] ?? null;
      const overdue = companyInvoices.find(
        (i) => i.status === "pendente" && new Date(i.due_date).getTime() + 7 * 86400000 < today.getTime(),
      );
      let status = c.status;
      if (overdue && status !== "bloqueada") {
        await supabaseAdmin.from("companies").update({ status: "bloqueada" }).eq("id", c.id);
        status = "bloqueada";
      }
      result.push({
        id: c.id,
        name: c.name,
        status,
        project: normalizeProject(cfg["project"]),
        responsible: typeof cfg["responsible"] === "string" ? cfg["responsible"] : null,
        contact: typeof cfg["contact"] === "string" ? cfg["contact"] : null,
        monthly_cents: typeof cfg["monthly_cents"] === "number" ? cfg["monthly_cents"] : null,
        latest_invoice: latest,
      });
    }
    return result;
  });

export const markInvoicePaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ invoice_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invoice, error } = await supabaseAdmin
      .from("invoices")
      .update({ status: "paga" })
      .eq("id", data.invoice_id)
      .select("company_id, amount_cents, due_date")
      .single();
    if (error || !invoice) return { ok: false, error: error?.message ?? "fatura não encontrada" };
    await supabaseAdmin.from("companies").update({ status: "ativa" }).eq("id", invoice.company_id);
    const nextDue = new Date(invoice.due_date);
    nextDue.setMonth(nextDue.getMonth() + 1);
    await supabaseAdmin.from("invoices").insert({
      company_id: invoice.company_id,
      amount_cents: invoice.amount_cents,
      due_date: isoDate(nextDue),
      reference_month: refMonth(nextDue),
      status: "pendente",
    });
    return { ok: true, error: null };
  });
