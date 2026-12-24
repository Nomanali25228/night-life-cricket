import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { createPaymentMethod, listPaymentMethods } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

const methodSchema = z.object({
  type: z.enum(["bank", "jazzcash", "easypaisa"]),
  label: z.string().trim().min(2).max(100),
  bank_name: z.string().trim().max(100).nullable().optional(),
  account_title: z.string().trim().min(2).max(120),
  account_number: z.string().trim().max(80).nullable().optional(),
  iban: z.string().trim().max(80).nullable().optional(),
  mobile_number: z.string().trim().max(40).nullable().optional(),
  instructions: z.string().trim().max(400).nullable().optional(),
  is_enabled: z.boolean().default(true),
  sort_order: z.coerce.number().int().default(10),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const paymentMethods = await listPaymentMethods(false);
  return NextResponse.json({ paymentMethods });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = methodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment method" },
        { status: 400 }
      );
    }

    const paymentMethod = await createPaymentMethod({
      type: parsed.data.type,
      label: parsed.data.label,
      bank_name: parsed.data.bank_name || null,
      account_title: parsed.data.account_title,
      account_number: parsed.data.account_number || null,
      iban: parsed.data.iban || null,
      mobile_number: parsed.data.mobile_number || null,
      instructions: parsed.data.instructions || null,
      is_enabled: parsed.data.is_enabled,
      sort_order: parsed.data.sort_order,
    });
    return NextResponse.json({ paymentMethod }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save payment method" },
      { status: 400 }
    );
  }
}
