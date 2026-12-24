import React from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getSettings } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Terms & Conditions",
};

export default async function TermsPage() {
  const settings = await getSettings();

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />
      <main className="mx-auto max-w-4xl w-full px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-2 border-b border-[#E0C040]/20 pb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Arena Booking Rules
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Terms & Conditions
          </h1>
          <p className="text-xs text-white/60">
            Effective Date: December 2026 • {settings.club_name}
          </p>
        </div>

        <div className="space-y-6 text-sm text-white/80 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              1. Slot Reservation & Advance Verification
            </h2>
            <p>
              Submitting an online booking reserves your requested slot and
              generates a unique Booking ID. Following invoice delivery via
              WhatsApp, customers must pay the specified advance amount and send
              a payment receipt screenshot (SS) on WhatsApp. Final confirmation
              is granted after manual verification by {settings.club_name}{" "}
              administration.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              2. Remaining Venue Balance
            </h2>
            <p>
              The remaining balance shown on your invoice must be settled at the
              venue before or upon arrival via Cash, JazzCash, Easypaisa, or
              Bank Transfer. An updated final paid receipt is issued once the
              balance reaches zero.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              3. Locked Quoted Rates
            </h2>
            <p>
              Your booking preserves the exact hourly rate and total amount
              quoted at the time of booking creation. Future hourly rate changes
              do not alter existing confirmed or pending bookings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              4. Arena Conduct & Punctuality
            </h2>
            <p>
              Players are requested to arrive 10 minutes before their scheduled
              time slot and wear turf-friendly footwear (no metal spikes).
              Administration reserves the right to cancel unverified or unpaid
              bookings and reopen those time slots.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
