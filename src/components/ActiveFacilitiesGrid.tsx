import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { formatCurrency, getCourtThemeBadge } from "@/lib/brand";
import type { Facility } from "@/types/domain";

interface ActiveFacilitiesGridProps {
  facilities: Facility[];
  currency: string;
  ctaStyle?: "green" | "gold";
  maxSpecs?: number;
}

function FacilityCard({
  facility,
  currency,
  ctaStyle = "green",
  maxSpecs = 4,
}: {
  facility: Facility;
  currency: string;
  ctaStyle?: "green" | "gold";
  maxSpecs?: number;
}) {
  const courtBadge = getCourtThemeBadge(facility);

  return (
    <div
      className={`group rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] overflow-hidden flex flex-col transition-all ${
        courtBadge ? courtBadge.cardHoverClass : "hover:border-[#E0C040]/60"
      }`}
    >
      <div data-protected-media className="relative h-52 sm:h-56 bg-[#081818] overflow-hidden select-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={facility.image_url || "/images/cricket-turf.svg"}
          alt={facility.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#005820] border border-[#E0C040]/50 px-3 py-1 text-xs font-bold text-white shadow-sm">
            {facility.sport_type}
          </span>
          {courtBadge && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${courtBadge.badgeClass}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${courtBadge.dotClass}`}
              />
              {courtBadge.label}
            </span>
          )}
          {!facility.is_booking_enabled && (
            <span className="rounded-full bg-[#303858] px-3 py-1 text-xs font-bold text-[#E8CF68]">
              Booking Paused
            </span>
          )}
        </div>
        <div className="absolute bottom-3 right-3 rounded-xl bg-[#081818]/90 border border-[#E0C040]/50 px-3.5 py-1.5 text-sm font-extrabold text-[#E0C040]">
          {formatCurrency(facility.base_hourly_rate, currency)} / hr
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              {facility.name}
            </h3>
            {courtBadge && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${courtBadge.badgeClass}`}
              >
                {courtBadge.label}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
            {facility.description}
          </p>
          <ul className="space-y-1.5 pt-1">
            {(facility.specs || []).slice(0, maxSpecs).map((spec) => (
              <li
                key={spec}
                className="flex items-center gap-2 text-xs text-white/85"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#E0C040]" />
                <span>{spec}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2">
          {facility.is_booking_enabled ? (
            <Link
              href={`/booking?facility=${facility.id}`}
              className={
                ctaStyle === "gold"
                  ? "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-5 py-3 text-xs sm:text-sm font-extrabold text-[#081818] transition-colors"
                  : "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040]/40 px-4 py-3 text-xs sm:text-sm font-bold text-white transition-colors"
              }
            >
              Book {facility.sport_type} Slot
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <div className="w-full text-center rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-white/60">
              Currently Unavailable
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Renders non-Padel facilities (3 Cricket Pitches) in a 3-column grid
 * and Padel Courts strictly side-by-side (Orange on left, Blue on right).
 */
export function ActiveFacilitiesGrid({
  facilities,
  currency,
  ctaStyle = "green",
  maxSpecs = 4,
}: ActiveFacilitiesGridProps) {
  const nonPadel = facilities.filter(
    (f) => f.sport_type.toLowerCase() !== "padel"
  );
  const padel = facilities
    .filter((f) => f.sport_type.toLowerCase() === "padel")
    .sort((a, b) => {
      const aOrange =
        `${a.name} ${a.slug}`.toLowerCase().includes("orange") ||
        a.slug === "padel-1";
      const bOrange =
        `${b.name} ${b.slug}`.toLowerCase().includes("orange") ||
        b.slug === "padel-1";
      if (aOrange && !bOrange) return -1;
      if (!aOrange && bOrange) return 1;
      return a.sort_order - b.sort_order;
    });

  return (
    <div className="space-y-6">
      {nonPadel.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {nonPadel.map((fac) => (
            <FacilityCard
              key={fac.id}
              facility={fac}
              currency={currency}
              ctaStyle={ctaStyle}
              maxSpecs={maxSpecs}
            />
          ))}
        </div>
      )}

      {padel.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {padel.map((fac) => (
            <FacilityCard
              key={fac.id}
              facility={fac}
              currency={currency}
              ctaStyle={ctaStyle}
              maxSpecs={maxSpecs}
            />
          ))}
        </div>
      )}
    </div>
  );
}
