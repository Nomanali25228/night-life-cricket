import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { updateFacility } from "@/lib/db/repository";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  sport_type: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(1000).optional(),
  image_url: z.string().trim().nullable().optional(),
  base_hourly_rate: z.coerce.number().min(0).optional(),
  is_active: z.boolean().optional(),
  is_booking_enabled: z.boolean().optional(),
  is_coming_soon: z.boolean().optional(),
  coming_soon_price_label: z.string().trim().nullable().optional(),
  specs: z.array(z.string()).optional(),
  sort_order: z.coerce.number().int().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid facility update" },
        { status: 400 }
      );
    }

    const facility = await updateFacility(id, parsed.data);
    return NextResponse.json({ facility });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update facility" },
      { status: 400 }
    );
  }
}
