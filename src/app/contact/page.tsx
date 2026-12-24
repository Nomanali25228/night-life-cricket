import React from "react";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { formatHourLabel } from "@/lib/brand";
import { getSettings } from "@/lib/db/repository";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact Us",
};

export default async function ContactPage() {
  const settings = await getSettings();
  const waNum = normalizeWhatsAppNumber(settings.whatsapp_number || "");

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl w-full px-4 py-12 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-3 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Get in Touch
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Contact {settings.club_name}
          </h1>
          <p className="text-sm sm:text-base text-white/75">
            Want to book our restaurant for a birthday party, host a private
            event, arrange a corporate tournament, or check slot details? Reach
            out directly or send us an inquiry below.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#E0C040] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold uppercase text-[#E8CF68]">
                    Arena Location
                  </div>
                  <div className="text-sm text-white/85 mt-0.5">
                    {settings.address || "Night Life Sports Club Cricket Arena"}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#E0C040] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold uppercase text-[#E8CF68]">
                    Arena Hours
                  </div>
                  <div className="text-sm text-white/85 mt-0.5">
                    {formatHourLabel(settings.opening_hour)} –{" "}
                    {formatHourLabel(settings.closing_hour)} Daily
                  </div>
                </div>
              </div>

              {settings.whatsapp_number && (
                <div className="flex items-start gap-3">
                  <MessageCircle className="w-5 h-5 text-[#E0C040] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold uppercase text-[#E8CF68]">
                      Official WhatsApp
                    </div>
                    <div className="text-sm text-white/85 mt-0.5">
                      {settings.whatsapp_number}
                    </div>
                    {waNum && (
                      <a
                        href={`https://wa.me/${waNum}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 mt-2 rounded-lg bg-[#005820] border border-[#E0C040]/40 px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0C7A36]"
                      >
                        Chat on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              )}

              {settings.contact_phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#E0C040] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold uppercase text-[#E8CF68]">
                      Phone
                    </div>
                    <div className="text-sm text-white/85 mt-0.5">
                      {settings.contact_phone}
                    </div>
                  </div>
                </div>
              )}

              {settings.contact_email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#E0C040] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold uppercase text-[#E8CF68]">
                      Email
                    </div>
                    <div className="text-sm text-white/85 mt-0.5">
                      {settings.contact_email}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">
              Send Us a Message
            </h2>
            <ContactForm />
          </div>
        </div>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
