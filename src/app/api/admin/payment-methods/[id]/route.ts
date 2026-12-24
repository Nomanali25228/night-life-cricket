import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import {
  deletePaymentMethod,
  updatePaymentMethod,
} from "@/lib/db/repository";

const patchSchema = z.object({
  type: z.enum(["bank", "jazzcash", "easypaisa"]).optional(),
  label: z.string().trim().min(2).max(100).optional(),
  bank_name: z.string().trim().max(100).nullable().optional(),
  account_title: z.string().trim().min(2).max(120).optional(),
  account_number: z.string().trim().max(80).nullable().optional(),
  iban: z.string().trim().max(80).nullable().optional(),
  mobile_number: z.string().trim().max(40).nullable().optional(),
  instructions: z.string().trim().max(400).nullable().optional(),
  is_enabled: z.boolean().optional(),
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
        { error: parsed.error.issues[0]?.message || "Invalid payment method update" },
        { status: 400 }
      );
    }

    const paymentMethod = await updatePaymentMethod(id, parsed.data);
    return NextResponse.json({ paymentMethod });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update method" },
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
    await deletePaymentMethod(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete method" },
      { status: 400 }
    );
  }
}
