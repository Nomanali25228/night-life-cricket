"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/facilities", label: "Facilities" },
  { href: "/pricing", label: "Pricing" },
  { href: "/booking", label: "Book Slot" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E0C040]/20 bg-[#081818]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 group"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo
            size={46}
            className="transition-transform duration-300 group-hover:scale-105"
          />
          <div className="leading-tight">
            <div className="text-base sm:text-lg font-extrabold tracking-wide text-white">
              NIGHT LIFE
            </div>
            <div className="text-[11px] sm:text-xs font-bold tracking-[0.18em] text-[#E0C040] uppercase">
              Sports Club
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#005820] text-[#E8CF68] border border-[#E0C040]/40"
                    : "text-white/85 hover:text-[#E0C040] hover:bg-white/5"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <Link
            href="/booking"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] text-[#081818] text-sm font-extrabold shadow-lg shadow-[#E0C040]/15 transition-all"
          >
            <CalendarCheck className="w-4 h-4" />
            Book Arena
          </Link>
        </div>

        {/* Mobile Toggle */}
        <div className="flex lg:hidden items-center gap-2">
          <Link
            href="/booking"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#E0C040] text-[#081818] text-xs font-extrabold"
          >
            Book Now
          </Link>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="p-2 rounded-lg border border-[#E0C040]/30 bg-[#0E2020] text-white hover:text-[#E0C040]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E0C040]/20 bg-[#0C1D1D] px-4 py-4 space-y-1.5">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#005820] text-[#E8CF68] border border-[#E0C040]/40"
                    : "text-white/90 hover:bg-white/5"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
