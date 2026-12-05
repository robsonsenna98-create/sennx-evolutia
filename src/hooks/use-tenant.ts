import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useTenant() {
  return useQuery({
    queryKey: ["tenant"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Sem sessão");
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*, companies(*, plans(*))").eq("id", uid).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", uid),
      ]);
      const r = (roles ?? []).map((x) => x.role);
      return {
        userId: uid,
        email: u.user?.email ?? "",
        profile,
        companyId: profile?.company_id ?? null,
        company: profile?.companies ?? null,
        isSuperAdmin: r.includes("super_admin"),
        isCompanyAdmin: r.includes("company_admin") || r.includes("super_admin"),
      };
    },
  });
}
