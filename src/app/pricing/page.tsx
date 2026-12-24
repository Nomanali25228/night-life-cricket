import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Info, PartyPopper, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { formatCurrency, formatHourLabel, getCourtThemeBadge } from "@/lib/brand";
import {
  getSettings,
  listFacilities,
  listPricingRules,
} from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pricing & Hourly Rates",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function PricingPage() {
  const [facilities, rules, settings] = await Promise.all([
    listFacilities({ includeInactive: false }),
    listPricingRules(),
    getSettings(),
  ]);

  const currency = settings.currency_symbol || "Rs.";
  const activeRules = rules.filter((r) => r.is_active);
  const activeFacilities = facilities.filter((f) => !f.is_coming_soon);
  const comingSoonFacilities = facilities.filter((f) => f.is_coming_soon);

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl w-full px-4 py-12 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-3 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Transparent Hourly Rates
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Cricket & Padel Hourly Pricing
          </h1>
          <p className="text-sm sm:text-base text-white/75">
            Cricket Pitches are {formatCurrency(4000, currency)}/hour and Padel
            Courts are {formatCurrency(5000, currency)}/hour (or per active
            admin rules below). Once booked, your quoted price is locked in.
          </p>
        </div>

        {/* Active Facility Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeFacilities.map((fac) => {
            const facRules = activeRules.filter((r) => r.facility_id === fac.id);
            const courtBadge = getCourtThemeBadge(fac);
            return (
              <div
                key={fac.id}
                className="rounded-2xl border border-[#E0C040]/30 bg-[#0E2020] p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#E0C040]">
                          {fac.sport_type}
                        </span>
                        {courtBadge && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${courtBadge.badgeClass}`}
                          >
                            {courtBadge.label}
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl font-extrabold text-white mt-0.5">
                        {fac.name}
                      </h2>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xl font-extrabold text-[#E0C040]">
                        {formatCurrency(fac.base_hourly_rate, currency)}
                      </div>
                      <div className="text-[11px] text-white/60">per hour</div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-white/75">
                    {fac.description}
                  </p>

                  {facRules.length > 0 && (
                    <div className="rounded-xl border border-[#E0C040]/20 bg-[#081818] p-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E8CF68]">
                        <Clock className="w-3.5 h-3.5" />
                        Special Time / Day Rates
                      </div>
                      <div className="space-y-1.5">
                        {facRules.map((rule) => (
                          <div
                            key={rule.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-white/5 pb-1.5 last:border-none last:pb-0"
                          >
                            <div>
                              <div className="font-bold text-white">
                                {rule.rule_name}
                              </div>
                              <div className="text-[11px] text-white/60">
                                {rule.day_of_week && rule.day_of_week.length > 0
                                  ? rule.day_of_week
                                      .map((d) => DAY_NAMES[d])
                                      .join(", ")
                                  : "All Days"}
                                {rule.start_hour !== null &&
                                rule.end_hour !== null
                                  ? ` • ${formatHourLabel(rule.start_hour)} – ${formatHourLabel(rule.end_hour)}`
                                  : ""}
                              </div>
                            </div>
                            <span className="font-extrabold text-[#E0C040]">
                              {formatCurrency(rule.hourly_rate, currency)}/hr
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {fac.is_booking_enabled ? (
                  <Link
                    href={`/booking?facility=${fac.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-4 py-3 text-xs sm:text-sm font-extrabold text-[#081818] transition-colors"
                  >
                    Book Now
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-center text-xs font-semibold text-white/60">
                    Online Booking Paused
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Birthdays, Restaurant & Private Events Inquiry Box */}
        <div className="rounded-2xl border border-[#E0C040]/35 bg-[#0E2020] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[#E0C040]">
              Restaurant • Birthdays • Group Celebrations
            </div>
            <h2 className="text-lg font-extrabold text-white">
              Custom Birthday & Event Packages
            </h2>
            <p className="text-xs sm:text-sm text-white/75">
              Pricing for birthday parties, restaurant bookings, and custom
              events depends on guest count and menu selection. Contact us to
              arrange your event.
            </p>
          </div>
          <Link
            href="/contact"
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040]/50 px-5 py-3 text-xs sm:text-sm font-bold text-white"
          >
            <PartyPopper className="w-4 h-4 text-[#E0C040]" />
            Contact for Event Quote
          </Link>
        </div>

        {/* Coming Soon Pricing */}
        {comingSoonFacilities.length > 0 && (
          <div className="rounded-2xl border border-[#E0C040]/35 bg-[#0E2020] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#E0C040]">
              <Sparkles className="w-4 h-4" />
              Coming Soon Facilities
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {comingSoonFacilities.map((fac) => (
                <div
                  key={fac.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#081818] p-4"
                >
                  <div>
                    <div className="inline-block rounded bg-[#E0C040] px-2 py-0.5 text-[10px] font-extrabold text-[#081818] uppercase mb-1">
                      Coming Soon
                    </div>
                    <h3 className="text-sm font-bold text-white">{fac.name}</h3>
                    <p className="text-[11px] text-white/60">
                      {fac.sport_type}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-[#E8CF68]">
                      {fac.coming_soon_price_label ||
                        (fac.base_hourly_rate > 0
                          ? `${formatCurrency(fac.base_hourly_rate, currency)} / hr`
                          : "TBA")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-[#005820] bg-[#005820]/25 p-5 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#E0C040] shrink-0 mt-0.5" />
          <div className="text-sm text-white/85 leading-relaxed">
            <strong>Manual Payment Policy:</strong> No online credit card or
            payment gateway is required at booking. After you submit your slot,
            administration issues your PDF invoice with advance payment details
            on WhatsApp. The remaining balance is paid at the venue upon
            arrival.
          </div>
        </div>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
