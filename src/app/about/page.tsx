import React from "react";
import Link from "next/link";
import { Award, CheckCircle2, Flame, ShieldCheck, Utensils } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getSettings } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About Us",
};

export default async function AboutPage() {
  const settings = await getSettings();

  return (
    <div className="min-h-screen flex flex-col bg-[#081818]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl w-full px-4 py-12 sm:px-6 lg:px-8 space-y-12">
        <div className="rounded-3xl border border-[#E0C040]/30 bg-[#0E2020] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#005820]/60 border border-[#E0C040]/40 px-3 py-1 text-xs font-bold text-[#E8CF68] uppercase tracking-wider">
              <Flame className="w-3.5 h-3.5" />
              Our Story & Club Vision
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
              Multi-Sport Night Destination & Hospitality Complex
            </h1>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed">
              {settings.club_name} brings together competitive night sports,
              quality dining, and private celebrations under one roof. Currently
              featuring <strong>3 floodlit Cricket Pitches</strong> (Rs.
              4,000/hr) and <strong>2 panoramic Padel Courts</strong> (Rs.
              5,000/hr), our complex is built for seamless evening and
              late-night play.
            </p>
            <p className="text-sm text-white/75 leading-relaxed">
              Beyond the turf, our <strong>on-site restaurant</strong> serves
              players and families, and our management team hosts custom{" "}
              <strong>birthday parties and private events</strong>. Soon, we are
              expanding with a World Class Gym, Horse Riding, ATV Bike Track,
              Swimming Pool, Corporate Events Management, Guest Rooms, and an
              executive Conference Room.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-col items-center justify-center gap-4 rounded-2xl border border-[#E0C040]/20 bg-[#081818] p-8 text-center">
            <BrandLogo size={132} />
            <div className="text-lg font-extrabold text-white">
              {settings.club_name}
            </div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#E0C040]">
              3 Cricket Pitches • 2 Padel Courts • Restaurant
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Award,
              title: "3 Cricket Pitches & 2 Padel Courts",
              desc: "Five independent floodlit playing arenas with cushioned synthetic turf and international-grade court surfaces.",
            },
            {
              icon: Utensils,
              title: "Restaurant, Birthdays & Events",
              desc: "Dine on-site after your match or contact our team to arrange birthday celebrations, group dinners, and custom events.",
            },
            {
              icon: ShieldCheck,
              title: "Verified Slot Booking",
              desc: "Zero double bookings. Every online reservation generates a unique Booking ID and official PDF invoice via WhatsApp.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-white/10 bg-[#0E2020] p-6 space-y-3"
              >
                <Icon className="w-7 h-7 text-[#E0C040]" />
                <h2 className="text-lg font-bold text-white">{card.title}</h2>
                <p className="text-sm text-white/75 leading-relaxed">
                  {card.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              src: "/images/photos/3 Night Cricket Pitches.jpeg",
              title: "Floodlit Cricket Arena",
              sub: "3 Night Cricket Pitches",
            },
            {
              src: "/images/photos/Padel 1 & Padel 2.jpeg",
              title: "Panoramic Padel Courts",
              sub: "Padel 1 & Padel 2",
            },
            {
              src: "/images/photos/Birthdays & Group Celebrations.jpeg",
              title: "Restaurant & Event Hosting",
              sub: "Birthdays & Group Celebrations",
            },
          ].map((photo) => (
            <div
              key={photo.title}
              className="relative h-52 rounded-2xl overflow-hidden border border-[#E0C040]/25 bg-[#0E2020]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.src}
                alt={photo.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#081818]/90 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-4">
                <div className="text-sm font-extrabold text-white">
                  {photo.title}
                </div>
                <div className="text-xs text-[#E0C040]">{photo.sub}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-white">
              Club Highlights & Upcoming Expansions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm text-white/80">
              {[
                "3 Floodlit Cricket Pitches (Rs. 4,000/hr)",
                "2 Panoramic Padel Courts (Rs. 5,000/hr)",
                "On-Site Restaurant & Birthday Event Hosting",
                "Coming Soon: Gym, Horse Riding, ATV Bikes, Pool & More",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E0C040] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <Link
            href="/booking"
            className="shrink-0 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-6 py-3.5 text-sm font-extrabold text-[#081818]"
          >
            Reserve a Slot
          </Link>
        </div>
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}
