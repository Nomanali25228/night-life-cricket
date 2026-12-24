import { NextRequest, NextResponse } from "next/server";
import { getSlotAvailability } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const facilityId = req.nextUrl.searchParams.get("facilityId") || "";
    const date = req.nextUrl.searchParams.get("date") || "";

    if (!facilityId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Valid facilityId and date (YYYY-MM-DD) are required." },
        { status: 400 }
      );
    }

    const data = await getSlotAvailability(facilityId, date);
    return NextResponse.json(
      {
        facilityId: data.facility.id,
        facilityName: data.facility.name,
        isBookingEnabled:
          data.facility.is_booking_enabled && !data.facility.is_coming_soon,
        currencySymbol: data.settings.currency_symbol,
        openingHour: data.settings.opening_hour,
        closingHour: data.settings.closing_hour,
        slots: data.slots,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to check availability",
      },
      { status: 400 }
    );
  }
}
