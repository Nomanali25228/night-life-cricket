import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { verifyAdvancePayment } from "@/lib/db/repository";

const verifySchema = z.object({
  screenshotId: z.string().optional(),
  decision: z.enum(["verify", "reject"]),
  amount: z.coerce.number().optional(),
  paymentMethod: z
    .enum(["Bank Transfer", "JazzCash", "Easypaisa", "Cash"])
    .optional(),
  transactionReference: z.string().max(120).optional(),
  confirmBooking: z.boolean().optional(),
  notes: z.string().max(500).optional(),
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
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment verification data" },
        { status: 400 }
      );
    }

    const booking = await verifyAdvancePayment({
      bookingId: id,
      screenshotId: parsed.data.screenshotId,
      decision: parsed.data.decision,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      transactionReference: parsed.data.transactionReference,
      confirmBooking: parsed.data.confirmBooking,
      notes: parsed.data.notes,
      actor: admin.email,
    });

    return NextResponse.json({ booking });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed" },
      { status: 400 }
    );
  }
}
