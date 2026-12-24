import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { recordVenueFinalPayment } from "@/lib/db/repository";

const venuePaySchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  paymentMethod: z.enum(["Cash", "JazzCash", "Easypaisa", "Bank Transfer"]),
  transactionReference: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  generateReceipt: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = venuePaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid venue payment input" },
        { status: 400 }
      );
    }

    const result = await recordVenueFinalPayment({
      bookingId: id,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      transactionReference: parsed.data.transactionReference,
      notes: parsed.data.notes,
      generateReceipt: parsed.data.generateReceipt ?? true,
      actor: admin.email,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record venue payment" },
      { status: 400 }
    );
  }
}
