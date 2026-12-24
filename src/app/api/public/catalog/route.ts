import { NextResponse } from "next/server";
import {
  getSettings,
  listFacilities,
  listPricingRules,
} from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [facilities, pricingRules, settings] = await Promise.all([
      listFacilities({ includeInactive: false }),
      listPricingRules(),
      getSettings(),
    ]);

    return NextResponse.json({
      facilities,
      pricingRules: pricingRules.filter((r) => r.is_active),
      clubInfo: {
        club_name: settings.club_name,
        tagline: settings.tagline,
        whatsapp_number: settings.whatsapp_number,
        contact_phone: settings.contact_phone,
        address: settings.address,
        opening_hour: settings.opening_hour,
        closing_hour: settings.closing_hour,
        currency_symbol: settings.currency_symbol,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load catalog" },
      { status: 500 }
    );
  }
}
