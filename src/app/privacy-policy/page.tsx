import React from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getSettings } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Privacy Policy",
};

export default async function PrivacyPolicyPage() {
  const settings = await getSettings();

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />
      <main className="mx-auto max-w-4xl w-full px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-2 border-b border-[#E0C040]/20 pb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Legal & Data Protection
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Privacy Policy
          </h1>
          <p className="text-xs text-white/60">
            Effective Date: December 2026 • {settings.club_name}
          </p>
        </div>

        <div className="space-y-6 text-sm text-white/80 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              1. Information We Collect
            </h2>
            <p>
              When you book a Cricket Arena slot without creating an account, we
              collect only the information necessary to manage your reservation:
              your full name, WhatsApp / mobile number, optional email address,
              selected facility, booking date and time, and any notes you share.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              2. How We Use Your Information
            </h2>
            <p>
              Your details are used strictly to lock your arena time slot,
              generate your official PDF booking invoice, communicate advance
              payment verification over WhatsApp (and optional email
              confirmation), and maintain venue payment receipts.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              3. Payment Screenshots & Verification Records
            </h2>
            <p>
              Advance payment screenshots sent via WhatsApp are stored securely
              in private administrative storage accessible exclusively to
              authorized {settings.club_name} administrators for payment
              reconciliation and audit history.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#E8CF68]">
              4. Data Security & Access Restriction
            </h2>
            <p>
              Public website users only see aggregate slot availability
              (available vs. unavailable hours) and never have access to other
              customers’ personal contact details, invoices, or administrative
              records.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
