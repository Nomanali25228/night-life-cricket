import React from "react";
import { BookingClient } from "@/components/BookingClient";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getSettings,
  listFacilities,
  listPricingRules,
} from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Book Cricket or Padel Slot",
};

export default async function BookingPage(props: {
  searchParams: Promise<{ facility?: string }>;
}) {
  const searchParams = await props.searchParams;
  const [facilities, pricingRules, settings] = await Promise.all([
    listFacilities({ includeInactive: false }),
    listPricingRules(),
    getSettings(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />

      <main className="mx-auto max-w-7xl w-full px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Online Slot Reservation
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Book Your Cricket or Padel Slot
          </h1>
          <p className="text-sm text-white/75">
            Real-time slot availability across 3 Cricket Pitches (Rs. 4,000/hr)
            and 2 Padel Courts (Rs. 5,000/hr) with automatic double-booking
            prevention.
          </p>
        </div>

        <BookingClient
          initialFacilities={facilities}
          initialPricingRules={pricingRules.filter((r) => r.is_active)}
          currencySymbol={settings.currency_symbol || "Rs."}
          initialFacilityId={searchParams.facility}
        />
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
