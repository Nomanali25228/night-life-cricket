import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { updateInvoiceStatus } from "@/lib/db/repository";

const statusSchema = z.object({
  status: z.enum(["Draft", "Generated", "Ready to Share", "Shared", "Sent"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> }
) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { invoiceId } = await context.params;
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid invoice status" },
        { status: 400 }
      );
    }

    const invoice = await updateInvoiceStatus(
      invoiceId,
      parsed.data.status,
      admin.email
    );
    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update invoice" },
      { status: 400 }
    );
  }
}
