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
