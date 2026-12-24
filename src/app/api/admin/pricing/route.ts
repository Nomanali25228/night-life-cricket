import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { createPricingRule, listPricingRules } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

const pricingSchema = z.object({
  facility_id: z.string().min(1),
  rule_name: z.string().trim().min(2).max(100),
  day_of_week: z.array(z.coerce.number().int().min(0).max(6)).nullable().optional(),
  start_hour: z.coerce.number().int().min(0).max(23).nullable().optional(),
  end_hour: z.coerce.number().int().min(1).max(24).nullable().optional(),
  hourly_rate: z.coerce.number().min(0),
  priority: z.coerce.number().int().default(10),
  is_active: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const facilityId = req.nextUrl.searchParams.get("facilityId") || undefined;
  const rules = await listPricingRules(facilityId);
  return NextResponse.json({ rules });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = pricingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid pricing rule" },
        { status: 400 }
      );
    }

    const rule = await createPricingRule({
      facility_id: parsed.data.facility_id,
      rule_name: parsed.data.rule_name,
      day_of_week:
        parsed.data.day_of_week && parsed.data.day_of_week.length > 0
          ? parsed.data.day_of_week
          : null,
      start_hour: parsed.data.start_hour ?? null,
      end_hour: parsed.data.end_hour ?? null,
      hourly_rate: parsed.data.hourly_rate,
      priority: parsed.data.priority,
      is_active: parsed.data.is_active,
    });
    return NextResponse.json({ rule }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create rule" },
      { status: 400 }
    );
  }
}
