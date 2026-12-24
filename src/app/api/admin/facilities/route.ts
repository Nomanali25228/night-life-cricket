import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { createFacility, listFacilities } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

const facilitySchema = z.object({
  name: z.string().trim().min(2).max(120),
  sport_type: z.string().trim().min(2).max(60).default("Cricket"),
  description: z.string().trim().max(1000).default(""),
  image_url: z.string().trim().nullable().optional(),
  base_hourly_rate: z.coerce.number().min(0),
  is_active: z.boolean().default(true),
  is_booking_enabled: z.boolean().default(true),
  is_coming_soon: z.boolean().default(false),
  coming_soon_price_label: z.string().trim().nullable().optional(),
  specs: z.array(z.string()).default([]),
  sort_order: z.coerce.number().int().default(10),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const facilities = await listFacilities({ includeInactive: true });
  return NextResponse.json({ facilities });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = facilitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid facility data" },
        { status: 400 }
      );
    }

    const slug =
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString().slice(-4);

    const facility = await createFacility({
      ...parsed.data,
      slug,
      image_url: parsed.data.image_url || "/images/cricket-turf.svg",
      coming_soon_price_label: parsed.data.coming_soon_price_label || null,
    });

    return NextResponse.json({ facility }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create facility" },
      { status: 400 }
    );
  }
}
