import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/api-guard";
import { listContactInquiries } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const inquiries = await listContactInquiries(200);
    return NextResponse.json(
      { inquiries },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load inquiries" },
      { status: 500 }
    );
  }
}
