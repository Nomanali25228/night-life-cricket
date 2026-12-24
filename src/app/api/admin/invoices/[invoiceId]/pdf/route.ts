import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/api-guard";
import { getInvoicePdfData } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ invoiceId: string }> }
) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { invoiceId } = await context.params;
    const download = req.nextUrl.searchParams.get("download") === "1";
    const { invoice, buffer } = await getInvoicePdfData(invoiceId);
    const filename = invoice.pdf_filename || `${invoice.invoice_number}.pdf`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load PDF" },
      { status: 404 }
    );
  }
}
