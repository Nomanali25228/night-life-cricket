import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  FileText,
  Flame,
  PartyPopper,
  Shield,
  Sparkles,
  Trophy,
  Utensils,
  Zap,
} from "lucide-react";
import { ActiveFacilitiesGrid } from "@/components/ActiveFacilitiesGrid";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { formatCurrency, formatHourLabel } from "@/lib/brand";
import { getSettings, listFacilities } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [facilities, settings] = await Promise.all([
    listFacilities({ includeInactive: false }),
    getSettings(),
  ]);

  const activeFacilities = facilities.filter((f) => !f.is_coming_soon);
  const comingSoonFacilities = facilities.filter((f) => f.is_coming_soon);
  const currency = settings.currency_symbol || "Rs.";

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden arena-grid-bg border-b border-[#E0C040]/20">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E0C040]/40 bg-[#005820]/35 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#E8CF68]">
                <Flame className="w-3.5 h-3.5 text-[#E0C040]" />
                3 Cricket Pitches • 2 Padel Courts • Restaurant & Events
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                Play, Dine & Celebrate at{" "}
                <span className="text-[#E0C040]">Night Life Sports Club</span>
              </h1>

              <p className="text-base sm:text-lg text-white/80 max-w-xl leading-relaxed">
                Experience 3 floodlit Cricket Pitches (Rs. 4,000/hr — with 2
                bats, 2 tapes & 2 balls free) and Padel 1 & Padel 2 courts (Rs.
                5,000/hr), plus our on-site restaurant for birthdays and private
                events. Book your slot online in under 60 seconds — no account
                required.
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5 pt-1">
                <Link
                  href="/booking"
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-6 py-4 text-base font-extrabold text-[#081818] shadow-xl shadow-[#E0C040]/20 transition-all"
                >
                  <CalendarCheck className="w-5 h-5" />
                  Book Cricket or Padel Slot
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E0C040]/40 bg-[#0E2020] hover:bg-[#142A2A] px-6 py-4 text-base font-bold text-white transition-colors"
                >
                  <PartyPopper className="w-4 h-4 text-[#E0C040]" />
                  Plan Birthday / Event
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10">
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-[#E0C040]">
                    3 Pitches
                  </div>
                  <div className="text-xs text-white/65">
                    Cricket • Rs. 4,000/hr
                  </div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-[#E0C040]">
                    2 Courts
                  </div>
                  <div className="text-xs text-white/65">
                    Padel • Rs. 5,000/hr
                  </div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-[#E0C040]">
                    {formatHourLabel(settings.opening_hour)}
                  </div>
                  <div className="text-xs text-white/65">Daily Opening</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-3xl border border-[#E0C040]/35 bg-[#0E2020] p-3 shadow-2xl animate-gold-glow">
                <div data-protected-media className="relative overflow-hidden rounded-2xl aspect-[16/10] bg-[#081818] select-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/photos/club-overview.jpg"
                    alt="Night Life Sports Club 3 Cricket Pitches, 2 Padel Courts and Restaurant Complex"
                    className="w-full h-full object-cover brightness-[0.80] contrast-[1.08] saturate-[1.05]"
                  />
                  {/* Brand-matched Night Floodlight & Turf Shade Layers */}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#081818]/75 via-[#005820]/25 to-[#303858]/40 mix-blend-multiply" />
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_14%,rgba(224,192,64,0.22),transparent_55%)]" />
                  <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_65px_rgba(8,24,24,0.88)]" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081818] via-[#081818]/35 to-[#081818]/20" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <BrandLogo size={54} className="animate-float-slow" />
                      <div className="text-sm font-extrabold text-white">
                        Night Life Sports Club
                      </div>
                    </div>
                    <Link
                      href="/booking"
                      className="shrink-0 rounded-lg bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040]/50 px-3.5 py-2 text-xs font-bold text-white transition-colors"
                    >
                      Check Slots →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE FACILITIES (3 CRICKET PITCHES + 2 PADEL COURTS) */}
      <section className="mx-auto max-w-7xl w-full px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
              Live Online Booking
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              3 Cricket Pitches & 2 Padel Courts
            </h2>
          </div>
          <Link
            href="/facilities"
            className="text-sm font-bold text-[#E0C040] hover:underline inline-flex items-center gap-1"
          >
            View all facilities <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <ActiveFacilitiesGrid
          facilities={activeFacilities}
          currency={currency}
          ctaStyle="green"
          maxSpecs={3}
        />

        {/* ON-SITE RESTAURANT & BIRTHDAY / PRIVATE EVENTS SECTION */}
        <div className="mt-10 rounded-3xl border border-[#E0C040]/35 bg-gradient-to-r from-[#0E2020] via-[#132924] to-[#0E2020] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[220px] bg-[#081818]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/photos/Birthdays & Group Celebrations.jpeg"
              alt="Night Life Sports Club Restaurant and Event Hosting"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#081818]/40 via-transparent to-[#0E2020]/70" />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E0C040]/15 border border-[#E0C040]/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#E0C040]">
                <Utensils className="w-3.5 h-3.5" />
                On-Site Restaurant • Birthdays & Private Events
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                Celebrate Birthdays & Host Events at Our Restaurant
              </h3>
              <p className="text-sm text-white/80 leading-relaxed">
                Night Life Sports Club features a welcoming on-site restaurant
                and lounge. Whether you are planning a birthday party, team
                dinner, or private celebration alongside Cricket or Padel
                matches, contact our management team to arrange custom seating,
                food, and event packages.
              </p>
            </div>
            <div>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-6 py-3.5 text-sm font-extrabold text-[#081818] shadow-lg"
              >
                <PartyPopper className="w-4 h-4" />
                Contact Us for Events
              </Link>
            </div>
          </div>
        </div>

        {/* COMING SOON FACILITIES */}
        {comingSoonFacilities.length > 0 && (
          <div className="mt-10 rounded-2xl border border-[#E0C040]/30 bg-gradient-to-r from-[#0E2020] via-[#142A2A] to-[#303858]/40 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#E0C040]">
                <Sparkles className="w-4 h-4" />
                Coming Soon to Night Life Sports Club
              </div>
              <span className="text-xs text-white/65">
                Expanding into a complete lifestyle & sports destination
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {comingSoonFacilities.map((fac) => (
                <div
                  key={fac.id}
                  className="rounded-xl border border-[#E0C040]/25 bg-[#081818]/90 overflow-hidden flex flex-col"
                >
                  <div className="relative h-40 bg-[#0E2020]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fac.image_url || "/images/coming-soon-court.svg"}
                      alt={fac.name}
                      className="w-full h-full object-cover object-[center_22%]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#081818] via-transparent to-transparent" />
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-[#E0C040] px-2.5 py-0.5 text-[10px] font-extrabold text-[#081818] uppercase shadow">
                      Coming Soon
                    </span>
                    <span className="absolute bottom-2.5 left-3 text-[11px] font-bold uppercase tracking-wider text-[#E8CF68]">
                      {fac.sport_type}
                    </span>
                  </div>
                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <h3 className="text-base font-extrabold text-white">
                        {fac.name}
                      </h3>
                      <p className="text-xs text-white/70 leading-relaxed">
                        {fac.description}
                      </p>
                    </div>
                    <div className="text-xs font-extrabold text-[#E0C040] pt-2 border-t border-white/10">
                      {fac.coming_soon_price_label ||
                        (fac.base_hourly_rate > 0
                          ? `${formatCurrency(fac.base_hourly_rate, currency)} / hour`
                          : "Pricing Coming Soon")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* HOW MANUAL BOOKING & WHATSAPP VERIFICATION WORKS */}
      <section className="border-y border-[#E0C040]/15 bg-[#0B1B1B]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
              Simple & Transparent Process
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              How Your Slot Booking Works
            </h2>
            <p className="text-sm text-white/70 mt-2">
              Reserve your Cricket Pitch or Padel Court without creating an
              account, receive your official PDF invoice on WhatsApp, and pay
              the balance at the venue.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                icon: CalendarCheck,
                title: "Pick Pitch or Court",
                desc: "Choose from 3 Cricket Pitches (Rs. 4,000/hr) or 2 Padel Courts (Rs. 5,000/hr) with live slot status.",
              },
              {
                step: "02",
                icon: FileText,
                title: "Receive PDF Invoice",
                desc: "Our admin sends your official Night Life Sports Club PDF invoice & advance details directly on WhatsApp.",
              },
              {
                step: "03",
                icon: Shield,
                title: "Verify Advance SS",
                desc: "Send your advance transfer screenshot on WhatsApp. Admin verifies it and confirms your slot.",
              },
              {
                step: "04",
                icon: Trophy,
                title: "Play & Pay Balance",
                desc: "Arrive under the floodlights, enjoy our restaurant & turf, pay the remaining balance, and get your paid receipt.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-[#E0C040]/20 bg-[#0E2020] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#E0C040] bg-[#E0C040]/10 border border-[#E0C040]/30 px-2.5 py-1 rounded-md">
                      STEP {item.step}
                    </span>
                    <Icon className="w-5 h-5 text-[#E0C040]" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs text-white/70 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WHY NIGHT LIFE SPORTS CLUB */}
      <section className="mx-auto max-w-7xl w-full px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Zap,
              title: "Stadium-Grade LED Floodlights",
              desc: "High-lumen glare-free lighting across all 3 Cricket Pitches and 2 Padel Courts for crystal-clear night play.",
            },
            {
              icon: Clock,
              title: "Real-Time Slot Protection",
              desc: "Database-locked time slots prevent double bookings so your pitch or padel court is exclusively yours.",
            },
            {
              icon: Utensils,
              title: "Restaurant & Event Hospitality",
              desc: "Grab fresh food and refreshments on-site or contact us to arrange birthdays and private group events.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-white/10 bg-[#0E2020] p-6 space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#005820] border border-[#E0C040]/40 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#E0C040]" />
                </div>
                <h3 className="text-lg font-bold text-white">{feat.title}</h3>
                <p className="text-sm text-white/70 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* CTA Banner */}
        <div className="mt-12 rounded-3xl border border-[#E0C040]/40 bg-gradient-to-r from-[#005820] via-[#085828] to-[#0E2020] p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              Ready for Tonight’s Match?
            </h2>
            <p className="text-sm text-white/85 max-w-xl">
              Lock in one of our 3 Cricket Pitches (Rs. 4,000/hr) or 2 Padel
              Courts (Rs. 5,000/hr) right now — instant Booking ID generated.
            </p>
          </div>
          <Link
            href="/booking"
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-7 py-4 text-base font-extrabold text-[#081818] shadow-xl transition-all"
          >
            Book Your Slot
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      <SiteFooter settings={settings} />
    </div>
  );
}
