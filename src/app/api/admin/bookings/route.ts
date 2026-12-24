import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/api-guard";
import { listBookings } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const sp = req.nextUrl.searchParams;
    const view = (sp.get("view") || "all") as "all" | "today" | "upcoming";
    const search = sp.get("search") || undefined;
    const date = sp.get("date") || undefined;
    const facilityId = sp.get("facilityId") || undefined;
    const status = sp.get("status") || undefined;

    const bookings = await listBookings({
      view,
      search,
      date,
      facilityId,
      status,
    });
    return NextResponse.json(
      { bookings },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load bookings" },
      { status: 500 }
    );
  }
}
