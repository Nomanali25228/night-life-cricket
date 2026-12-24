import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { deletePricingRule, updatePricingRule } from "@/lib/db/repository";

const patchSchema = z.object({
  rule_name: z.string().trim().min(2).max(100).optional(),
  day_of_week: z.array(z.coerce.number().int().min(0).max(6)).nullable().optional(),
  start_hour: z.coerce.number().int().min(0).max(23).nullable().optional(),
  end_hour: z.coerce.number().int().min(1).max(24).nullable().optional(),
  hourly_rate: z.coerce.number().min(0).optional(),
  priority: z.coerce.number().int().optional(),
  is_active: z.boolean().optional(),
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
        { error: parsed.error.issues[0]?.message || "Invalid rule update" },
        { status: 400 }
      );
    }

    const rule = await updatePricingRule(id, parsed.data);
    return NextResponse.json({ rule });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update rule" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await deletePricingRule(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete rule" },
      { status: 400 }
    );
  }
}
