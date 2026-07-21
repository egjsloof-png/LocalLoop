import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const bboxSchema = z.object({
  minLng: z.number().min(-180).max(180),
  minLat: z.number().min(-90).max(90),
  maxLng: z.number().min(-180).max(180),
  maxLat: z.number().min(-90).max(90),
  type: z.enum(["klus", "verhuur", "beide"]).default("beide"),
  categoryId: z.string().nullable().optional(),
  maxPriceCents: z.number().int().nonnegative().nullable().optional(),
  hideBieden: z.boolean().optional(),
});

const idSchema = z.object({ id: z.string().uuid() });

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}

export type MapPin = {
  id: string;
  type: "klus" | "verhuur";
  category_id: string;
  title: string;
  price_cents: number | null;
  price_unit: "vast" | "per_uur" | "per_dag" | "per_week" | "bieden";
  lat: number;
  lng: number;
  created_at: string;
  is_urgent: boolean;
  urgent_until: string | null;
};

/**
 * Public map query. Returns only fuzzy coordinates — precise lat/lng
 * are revoked from the anon role at the column level (see migration).
 */
export const getListingsInBbox = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => bboxSchema.parse(d))
  .handler(async ({ data }): Promise<MapPin[]> => {
    const supabase = publicClient();
    let q = supabase
      .from("listings")
      .select(
        "id, type, category_id, title, price_cents, price_unit, lat_fuzzy, lng_fuzzy, created_at, is_urgent, urgent_until",
      )
      .eq("status", "actief")
      .not("lat_fuzzy", "is", null)
      .gte("lat_fuzzy", data.minLat)
      .lte("lat_fuzzy", data.maxLat)
      .gte("lng_fuzzy", data.minLng)
      .lte("lng_fuzzy", data.maxLng)
      .limit(500);
    if (data.type !== "beide") q = q.eq("type", data.type);
    if (data.categoryId) q = q.eq("category_id", data.categoryId);
    if (data.hideBieden) q = q.neq("price_unit", "bieden");
    if (typeof data.maxPriceCents === "number") {
      // Include listings without a price only when 'bieden' is allowed.
      q = data.hideBieden
        ? q.lte("price_cents", data.maxPriceCents)
        : q.or(`price_cents.lte.${data.maxPriceCents},price_cents.is.null`);
    }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const now = Date.now();
    return (rows ?? []).map((r) => ({
      id: r.id,
      type: r.type as "klus" | "verhuur",
      category_id: r.category_id,
      title: r.title,
      price_cents: r.price_cents,
      price_unit: r.price_unit as MapPin["price_unit"],
      lat: r.lat_fuzzy as number,
      lng: r.lng_fuzzy as number,
      created_at: r.created_at as string,
      is_urgent:
        r.is_urgent === true &&
        (!r.urgent_until || new Date(r.urgent_until as string).getTime() > now),
      urgent_until: (r.urgent_until as string | null) ?? null,
    }));
  });

export type ListingPreview = {
  id: string;
  type: "klus" | "verhuur";
  category_id: string;
  title: string;
  description: string;
  price_cents: number | null;
  price_unit: MapPin["price_unit"];
  neighborhood: string | null;
  postcode_area: string; // only PC4, never full postcode
  cover_image: string | null;
  is_urgent: boolean;
  urgent_until: string | null;
};

/**
 * Preview shown in the marker popup. Never leaks exact address:
 * only the 4-digit postcode area + neighborhood name.
 */
export const getListingPreview = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ data }): Promise<ListingPreview | null> => {
    const supabase = publicClient();
    const { data: row, error } = await supabase
      .from("listings")
      .select(
        "id, type, category_id, title, description, price_cents, price_unit, neighborhood, postcode_area, images, is_urgent, urgent_until",
      )
      .eq("id", data.id)
      .eq("status", "actief")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    const imgs = (row.images ?? []) as string[];
    return {
      id: row.id,
      type: row.type as "klus" | "verhuur",
      category_id: row.category_id,
      title: row.title,
      description: row.description,
      price_cents: row.price_cents,
      price_unit: row.price_unit as MapPin["price_unit"],
      neighborhood: row.neighborhood,
      postcode_area: (row.postcode_area ?? "") as string,
      cover_image: imgs[0] ?? null,
      is_urgent:
        row.is_urgent === true &&
        (!row.urgent_until || new Date(row.urgent_until as string).getTime() > Date.now()),
      urgent_until: (row.urgent_until as string | null) ?? null,
    };
  });

export type Category = { id: string; label: string; icon: string | null };

export const getCategories = createServerFn({ method: "GET" }).handler(
  async (): Promise<Category[]> => {
    const supabase = publicClient();
    const { data, error } = await supabase
      .from("listing_categories")
      .select("id, label, icon")
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  },
);
