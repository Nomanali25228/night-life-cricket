import React from "react";
import Link from "next/link";
import { PartyPopper, Sparkles, Utensils } from "lucide-react";
import { ActiveFacilitiesGrid } from "@/components/ActiveFacilitiesGrid";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { formatCurrency } from "@/lib/brand";
import { getSettings, listFacilities } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Facilities & Services",
};

export default async function FacilitiesPage() {
  const [facilities, settings] = await Promise.all([
    listFacilities({ includeInactive: false }),
    getSettings(),
  ]);

  const currency = settings.currency_symbol || "Rs.";
  const active = facilities.filter((f) => !f.is_coming_soon);
  const comingSoon = facilities.filter((f) => f.is_coming_soon);

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />

      <main className="mx-auto max-w-7xl w-full px-4 py-12 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-3 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Night Life Sports Club Complex
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Facilities & Services
          </h1>
          <p className="text-sm sm:text-base text-white/75">
            Book any of our 3 floodlit Cricket Pitches (Rs. 4,000/hr) or 2
            panoramic Padel Courts (Rs. 5,000/hr) online, enjoy our on-site
            restaurant, host birthdays & private events, and explore upcoming
            club attractions.
          </p>
        </div>

        {/* Active Bookable Sports Facilities */}
        <ActiveFacilitiesGrid
          facilities={active}
          currency={currency}
          ctaStyle="gold"
          maxSpecs={5}
        />

        {/* Restaurant & Birthday / Event Hosting */}
        <section className="rounded-3xl border border-[#E0C040]/35 bg-gradient-to-r from-[#0E2020] via-[#132924] to-[#0E2020] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[220px] bg-[#081818]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/photos/Birthdays & Group Celebrations.jpeg"
              alt="Night Life Sports Club Restaurant and Events"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#005820]/60 border border-[#E0C040]/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#E8CF68]">
                <Utensils className="w-3.5 h-3.5 text-[#E0C040]" />
                Restaurant & Private Events
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                On-Site Restaurant, Birthdays & Custom Event Hosting
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Enjoy freshly prepared food, snacks, and beverages right at our
                club restaurant. Planning a birthday celebration, team
                get-together, or private tournament event? Contact our
                administration team to reserve space, decor, and catering
                tailored to your group.
              </p>
            </div>
            <div>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-6 py-3.5 text-sm font-extrabold text-[#081818]"
              >
                <PartyPopper className="w-4 h-4" />
                Contact Us to Arrange Event
              </Link>
            </div>
          </div>
        </section>

        {/* Coming Soon Facilities */}
        {comingSoon.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#E0C040]">
              <Sparkles className="w-4 h-4" />
              Coming Soon Facilities ({comingSoon.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {comingSoon.map((fac) => (
                <div
                  key={fac.id}
                  className="rounded-2xl border border-[#E0C040]/30 bg-[#0E2020] overflow-hidden flex flex-col"
                >
                  <div className="relative h-44 bg-[#081818]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fac.image_url || "/images/coming-soon-court.svg"}
                      alt={fac.name}
                      className="w-full h-full object-cover object-[center_22%]"
                    />
                    <span className="absolute top-3 right-3 rounded-full bg-[#E0C040] px-2.5 py-0.5 text-[10px] font-extrabold text-[#081818] uppercase shadow">
                      Coming Soon
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold uppercase text-[#E8CF68]">
                        {fac.sport_type}
                      </span>
                      <h3 className="text-lg font-extrabold text-white">
                        {fac.name}
                      </h3>
                      <p className="text-xs text-white/75 leading-relaxed">
                        {fac.description}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-white/10 text-xs font-extrabold text-[#E0C040]">
                      {fac.coming_soon_price_label ||
                        (fac.base_hourly_rate > 0
                          ? `${formatCurrency(fac.base_hourly_rate, currency)} / hour`
                          : "Pricing Coming Soon")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
