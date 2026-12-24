import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { createInvoiceAndPdf, getBookingById } from "@/lib/db/repository";

const createInvoiceSchema = z.object({
  advanceRequired: z.coerce.number().min(0).optional(),
  invoiceType: z.enum(["advance_invoice", "final_receipt"]).optional(),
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
    const parsed = createInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invoice parameters" },
        { status: 400 }
      );
    }

    const invoice = await createInvoiceAndPdf(id, {
      advanceRequired: parsed.data.advanceRequired,
      invoiceType: parsed.data.invoiceType,
      actor: admin.email,
    });

    const booking = await getBookingById(id);
    return NextResponse.json({ invoice, booking }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "PDF invoice generation failed. Please try again.",
      },
      { status: 400 }
    );
  }
}
