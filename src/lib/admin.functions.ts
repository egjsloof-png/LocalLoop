import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type AdminRole = "admin" | "moderator";

// Admin/moderator access is enforced here, server-side, with the service-role
// client — never trust the beforeLoad redirect in the /admin route alone,
// that's UX only. Every admin server function re-checks this independently.
async function requireAdminRole(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["admin", "moderator"]);
  if (error || !data || data.length === 0) {
    throw new Error("Geen toegang: je hebt geen admin- of moderatorrechten.");
  }
  return { supabaseAdmin, role: data[0].role as AdminRole };
}

export const getMyAdminRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ role: AdminRole | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "moderator"]);
    const role = data?.[0]?.role as AdminRole | undefined;
    return { role: role ?? null };
  });

const REPORT_STATUSES = ["open", "in_behandeling", "afgehandeld", "afgewezen"] as const;
const AD_INQUIRY_STATUSES = ["nieuw", "in_behandeling", "afgerond", "afgewezen"] as const;

const listReportsInput = z.object({
  status: z.enum(REPORT_STATUSES).optional(),
});

export type AdminReportRow = {
  id: string;
  target_type: "listing" | "user";
  reason: string;
  details: string | null;
  status: (typeof REPORT_STATUSES)[number];
  admin_note: string | null;
  created_at: string;
  listing_id: string | null;
  reported_user_id: string | null;
  listing: { id: string; title: string } | null;
  reporter: { display_name: string } | null;
  reported: { display_name: string } | null;
};

export const listReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => listReportsInput.parse(d ?? {}))
  .handler(async ({ data, context }): Promise<AdminReportRow[]> => {
    const { supabaseAdmin } = await requireAdminRole(context.userId);
    let query = supabaseAdmin
      .from("reports")
      .select(
        "id,target_type,reason,details,status,admin_note,created_at,listing_id,reported_user_id," +
          "listing:listings(id,title)," +
          "reporter:profiles!reports_reporter_id_fkey(display_name)," +
          "reported:profiles!reports_reported_user_id_fkey(display_name)",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status) query = query.eq("status", data.status);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return rows as unknown as AdminReportRow[];
  });

const updateReportInput = z.object({
  id: z.string().uuid(),
  status: z.enum(REPORT_STATUSES),
  adminNote: z.string().max(2000).optional(),
});

export const updateReportStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateReportInput.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { supabaseAdmin } = await requireAdminRole(context.userId);
    const { error } = await supabaseAdmin
      .from("reports")
      .update({
        status: data.status,
        ...(data.adminNote !== undefined ? { admin_note: data.adminNote } : {}),
      })
      .eq("id", data.id);
    if (error) return { error: error.message };
    return { ok: true };
  });

const listAdInquiriesInput = z.object({
  status: z.enum(AD_INQUIRY_STATUSES).optional(),
});

export type AdminAdInquiryRow = {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  message: string;
  status: (typeof AD_INQUIRY_STATUSES)[number];
  admin_note: string | null;
  created_at: string;
};

export const listAdInquiries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => listAdInquiriesInput.parse(d ?? {}))
  .handler(async ({ data, context }): Promise<AdminAdInquiryRow[]> => {
    const { supabaseAdmin } = await requireAdminRole(context.userId);
    let query = supabaseAdmin
      .from("ad_inquiries")
      .select("id,company_name,contact_name,email,phone,message,status,admin_note,created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status) query = query.eq("status", data.status);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return rows as unknown as AdminAdInquiryRow[];
  });

const updateAdInquiryInput = z.object({
  id: z.string().uuid(),
  status: z.enum(AD_INQUIRY_STATUSES),
  adminNote: z.string().max(2000).optional(),
});

export const updateAdInquiryStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateAdInquiryInput.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { supabaseAdmin } = await requireAdminRole(context.userId);
    const { error } = await supabaseAdmin
      .from("ad_inquiries")
      .update({
        status: data.status,
        ...(data.adminNote !== undefined ? { admin_note: data.adminNote } : {}),
      })
      .eq("id", data.id);
    if (error) return { error: error.message };
    return { ok: true };
  });
