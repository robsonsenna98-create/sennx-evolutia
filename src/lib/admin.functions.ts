import { supabase } from "@/integrations/supabase/client";

/* Admin Sennx: chama a Edge Function "sennx-admin" no Supabase
   (service role automática lá dentro). Antes eram server functions
   TanStack na Vercel, que dependiam de SUPABASE_SERVICE_ROLE_KEY no
   ambiente da Vercel e falhavam ao criar empresa/usuário. */

export const SENNX_PROJECTS = ["mobilidade", "sennx-crm", "sennx-sdr-ia"] as const;
export type SennxProject = (typeof SENNX_PROJECTS)[number];

type Company = { id: string; name: string; status: string };

async function callAdmin<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("sennx-admin", { body });
  if (error) {
    // Tenta ler a mensagem de erro devolvida pela função
    let msg = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        const payload = (await ctx.clone().json()) as { error?: string };
        if (payload?.error) msg = payload.error;
      }
    } catch {
      /* mantém msg original */
    }
    throw new Error(msg);
  }
  return data as T;
}

export async function createClientCompany(opts: {
  data: {
    name: string;
    responsible: string;
    contact: string;
    project: SennxProject;
    monthly_cents: number;
  };
}): Promise<{ ok: boolean; error: string | null; company: Company | null }> {
  return callAdmin({ action: "create_company", ...opts.data });
}

export async function createCompanyUser(opts: {
  data: {
    email: string;
    password: string;
    full_name: string;
    company_id: string;
    role: "company_admin" | "agent";
  };
}): Promise<{ ok: boolean; error: string | null }> {
  return callAdmin({ action: "create_user", ...opts.data });
}

export async function listClientCompanies(): Promise<unknown[]> {
  const r = await callAdmin<{ ok: boolean; companies?: unknown[]; error?: string }>({
    action: "list_companies",
  });
  if (!r.ok) throw new Error(r.error ?? "erro ao listar empresas");
  return r.companies ?? [];
}

export type CompanyStatusOption = "ativado" | "cancelado" | "bloqueado";

export async function setCompanyStatus(opts: {
  data: { company_id: string; status: CompanyStatusOption };
}): Promise<{ ok: boolean; error: string | null; company?: Company | null; users_affected?: number }> {
  return callAdmin({ action: "set_company_status", ...opts.data });
}

export async function markInvoicePaid(opts: {
  data: { invoice_id: string };
}): Promise<{ ok: boolean; error: string | null }> {
  return callAdmin({ action: "mark_paid", invoice_id: opts.data.invoice_id });
}
