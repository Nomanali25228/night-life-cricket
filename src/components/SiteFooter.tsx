import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import type { AdminSettings } from "@/types/domain";
import { formatHourLabel } from "@/lib/brand";

interface SiteFooterProps {
  settings?: Partial<AdminSettings>;
}

export function SiteFooter({ settings }: SiteFooterProps) {
  const clubName = settings?.club_name || "Night Life Sports Club";
  const openH = settings?.opening_hour ?? 18;
  const closeH = settings?.closing_hour ?? 24;

  return (
    <footer className="mt-auto border-t border-[#E0C040]/20 bg-[#061212] text-white/80">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogo size={54} />
              <div>
                <h3 className="text-lg font-extrabold text-white tracking-wide">
                  {clubName}
                </h3>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#E0C040]">
                  Cricket • Padel • Restaurant & Events
                </p>
              </div>
            </div>
            <p className="max-w-md text-sm text-white/70 leading-relaxed">
              {settings?.tagline ||
                "3 Floodlit Cricket Pitches, 2 Padel Courts, On-Site Restaurant, and Birthday & Private Event Hosting."}
            </p>
            <div className="text-xs text-[#E8CF68] font-medium">
              Operating Hours: {formatHourLabel(openH)} – {formatHourLabel(closeH)} Daily
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#E0C040] mb-3">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-[#E0C040] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#E0C040] transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/facilities" className="hover:text-[#E0C040] transition-colors">
                  Facilities & Services
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#E0C040] transition-colors">
                  Hourly Pricing
                </Link>
              </li>
              <li>
                <Link href="/booking" className="hover:text-[#E0C040] transition-colors">
                  Book Cricket Slot
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#E0C040] mb-3">
              Support & Legal
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/contact" className="hover:text-[#E0C040] transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#E0C040] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#E0C040] transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-[#E8CF68] hover:underline">
                  Admin Portal
                </Link>
              </li>
            </ul>
            {(settings?.whatsapp_number || settings?.contact_phone) && (
              <div className="mt-4 pt-3 border-t border-white/10 text-xs space-y-1 text-white/70">
                {settings.whatsapp_number && (
                  <div>WhatsApp: {settings.whatsapp_number}</div>
                )}
                {settings.contact_phone && (
                  <div>Phone: {settings.contact_phone}</div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <div>
            © {new Date().getFullYear()} {clubName}. All rights reserved.
          </div>
          {/* <div>Manual Advance Verification • No Account Required to Book</div> */}
        </div>
      </div>
    </footer>
  );
}
