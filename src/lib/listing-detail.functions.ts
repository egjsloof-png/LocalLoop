import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const idSchema = z.object({ id: z.string().uuid() });

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    },
  );
}

export type ListingDetail = {
  id: string;
  type: "klus" | "verhuur";
  category_id: string;
  category_label: string | null;
  title: string;
  description: string;
  price_cents: number | null;
  price_unit: "vast" | "per_uur" | "per_dag" | "per_week" | "bieden";
  neighborhood: string | null;
  postcode_area: string;
  images: string[];
  created_at: string;
  is_urgent: boolean;
  urgent_until: string | null;
  owner: {
    id: string | null;
    display_name: string | null;
    avatar_url: string | null;
    id_verified: boolean;
    phone_verified: boolean;
    buurt: string | null;
    joined_at: string | null;
  } | null;
};

export const getListingDetail = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ data }): Promise<ListingDetail | null> => {
    const supabase = publicClient();
    const { data: row, error } = await supabase
      .from("listings")
      .select(
        "id, type, category_id, title, description, price_cents, price_unit, neighborhood, postcode_area, images, created_at, owner_id, is_urgent, urgent_until",
      )
      .eq("id", data.id)
      .eq("status", "actief")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;

    const [catRes, ownerRes] = await Promise.all([
      supabase
        .from("listing_categories")
        .select("label")
        .eq("id", row.category_id)
        .maybeSingle(),
      row.owner_id
        ? supabase
            .from("profiles")
            .select("id, display_name, avatar_url, id_verified, phone_verified, buurt, created_at")
            .eq("id", row.owner_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null } as const),
    ]);

    return {
      id: row.id,
      type: row.type as "klus" | "verhuur",
      category_id: row.category_id,
      category_label: catRes.data?.label ?? null,
      title: row.title,
      description: row.description,
      price_cents: row.price_cents,
      price_unit: row.price_unit as ListingDetail["price_unit"],
      neighborhood: row.neighborhood,
      postcode_area: (row.postcode_area ?? "") as string,
      images: (row.images ?? []) as string[],
      created_at: row.created_at as string,
      is_urgent: row.is_urgent === true && (!row.urgent_until || new Date(row.urgent_until) > new Date()),
      urgent_until: row.urgent_until,
      owner: ownerRes.data
        ? {
            id: ownerRes.data.id,
            display_name: ownerRes.data.display_name,
            avatar_url: ownerRes.data.avatar_url,
            id_verified: ownerRes.data.id_verified,
            phone_verified: ownerRes.data.phone_verified,
            buurt: ownerRes.data.buurt,
            joined_at: ownerRes.data.created_at as string,
          }
        : null,
    };
  });
