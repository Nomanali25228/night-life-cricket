"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  formatBookingDate,
  formatCurrency,
  formatHourLabel,
  formatTimeRange,
  getCourtThemeBadge,
  getTodayDateISO,
} from "@/lib/brand";
import { calculateBookingPrice } from "@/lib/pricing";
import type { Facility, PricingRule } from "@/types/domain";

interface SlotItem {
  hour: number;
  available: boolean;
  isBlocked: boolean;
  rate: number;
  ruleName: string;
}

interface BookingClientProps {
  initialFacilities: Facility[];
  initialPricingRules: PricingRule[];
  currencySymbol: string;
  initialFacilityId?: string;
}

interface ConfirmedBookingSummary {
  id: string;
  booking_code: string;
  facility_name_snapshot: string;
  booking_date: string;
  start_hour: number;
  duration_hours: number;
  hourly_rate_snapshot: number;
  total_amount: number;
  status: string;
  customer: {
    full_name: string;
    whatsapp_number: string;
    email: string | null;
  };
}

export function BookingClient({
  initialFacilities,
  initialPricingRules,
  currencySymbol,
  initialFacilityId,
}: BookingClientProps) {
  const bookableFacilities = useMemo(
    () =>
      initialFacilities.filter(
        (f) => f.is_active && !f.is_coming_soon && f.is_booking_enabled
      ),
    [initialFacilities]
  );
  const comingSoonFacilities = useMemo(
    () => initialFacilities.filter((f) => f.is_active && f.is_coming_soon),
    [initialFacilities]
  );

  const defaultFacility =
    bookableFacilities.find((f) => f.id === initialFacilityId)?.id ||
    bookableFacilities[0]?.id ||
    "";

  const [facilityId, setFacilityId] = useState(defaultFacility);
  const [bookingDate, setBookingDate] = useState(getTodayDateISO());
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [slotError, setSlotError] = useState<string | null>(null);
  const currentKey = facilityId && bookingDate ? `${facilityId}|${bookingDate}` : "";
  const loadingSlots = Boolean(currentKey && loadedKey !== currentKey);

  const [selectedStartHour, setSelectedStartHour] = useState<number | null>(
    null
  );
  const [durationHours, setDurationHours] = useState<number>(1);

  const [fullName, setFullName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBookingSummary | null>(
    null
  );

  const selectedFacility = useMemo(
    () => bookableFacilities.find((f) => f.id === facilityId) || null,
    [bookableFacilities, facilityId]
  );

  const fetchAvailability = useCallback(async () => {
    if (!facilityId || !bookingDate) return;
    const key = `${facilityId}|${bookingDate}`;
    try {
      const res = await fetch(
        `/api/public/availability?facilityId=${encodeURIComponent(
          facilityId
        )}&date=${encodeURIComponent(bookingDate)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch slots");
      setSlotError(null);
      setSlots(data.slots || []);
      setSelectedStartHour((prev) => {
        if (prev === null) return null;
        const stillFree = (data.slots || []).find(
          (s: SlotItem) => s.hour === prev && s.available
        );
        return stillFree ? prev : null;
      });
    } catch (err) {
      setSlotError(
        err instanceof Error ? err.message : "Could not load slot availability"
      );
      setSlots([]);
    } finally {
      setLoadedKey(key);
    }
  }, [facilityId, bookingDate]);

  useEffect(() => {
    if (!facilityId || !bookingDate) return;
    let active = true;
    const key = `${facilityId}|${bookingDate}`;
    fetch(
      `/api/public/availability?facilityId=${encodeURIComponent(
        facilityId
      )}&date=${encodeURIComponent(bookingDate)}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch slots");
        return data;
      })
      .then((data) => {
        if (!active) return;
        setSlotError(null);
        setSlots(data.slots || []);
        setSelectedStartHour((prev) => {
          if (prev === null) return null;
          const stillFree = (data.slots || []).find(
            (s: SlotItem) => s.hour === prev && s.available
          );
          return stillFree ? prev : null;
        });
      })
      .catch((err) => {
        if (!active) return;
        setSlotError(
          err instanceof Error ? err.message : "Could not load slot availability"
        );
        setSlots([]);
      })
      .finally(() => {
        if (active) setLoadedKey(key);
      });
    return () => {
      active = false;
    };
  }, [facilityId, bookingDate]);

  // Auto-refresh live slots when user returns to the tab/page
  useEffect(() => {
    const onFocus = () => {
      fetchAvailability();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchAvailability();
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchAvailability]);

  // Compute maximum valid consecutive duration from the chosen start hour
  const maxConsecutiveDuration = useMemo(() => {
    if (selectedStartHour === null) return 1;
    let count = 0;
    for (let offset = 0; offset < 8; offset++) {
      const target = slots.find((s) => s.hour === selectedStartHour + offset);
      if (target && target.available) {
        count++;
      } else {
        break;
      }
    }
    return Math.max(1, count);
  }, [slots, selectedStartHour]);

  const effectiveDuration = Math.min(durationHours, maxConsecutiveDuration);

  const quote = useMemo(() => {
    if (!selectedFacility) {
      return { effectiveHourlyRate: 0, totalAmount: 0, hourlyBreakdown: [] };
    }
    const start =
      selectedStartHour !== null
        ? selectedStartHour
        : slots.find((s) => s.available)?.hour ?? 18;
    return calculateBookingPrice(
      selectedFacility,
      initialPricingRules,
      bookingDate,
      start,
      effectiveDuration
    );
  }, [
    selectedFacility,
    initialPricingRules,
    bookingDate,
    selectedStartHour,
    effectiveDuration,
    slots,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!facilityId || selectedStartHour === null) {
      setSubmitError("Please select an available start time slot.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          whatsappNumber,
          email,
          facilityId,
          bookingDate,
          startHour: selectedStartHour,
          durationHours: effectiveDuration,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        await fetchAvailability();
        throw new Error(data.error || "Could not complete booking");
      }
      setConfirmed(data.booking);
      await fetchAvailability();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit booking"
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border-2 border-[#E0C040] bg-[#0E2020] p-6 sm:p-10 space-y-6 shadow-2xl">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-[#005820] border-2 border-[#E0C040] flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 text-[#E0C040]" />
          </div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
            Booking Request Submitted
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            Your Slot Is Reserved!
          </h2>
          <p className="text-sm text-white/75 max-w-md">
            Thank you, <strong>{confirmed.customer.full_name}</strong>. Our
            administration has received your booking and will send your official
            PDF invoice & advance payment details to your WhatsApp number (
            <strong>{confirmed.customer.whatsapp_number}</strong>).
          </p>
        </div>

        <div className="rounded-2xl border border-[#E0C040]/40 bg-[#081818] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <span className="text-xs uppercase tracking-wider text-white/60">
              Unique Booking ID
            </span>
            <span className="font-mono text-lg font-extrabold text-[#E0C040]">
              {confirmed.booking_code}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-white/55">Facility</div>
              <div className="font-bold text-white">
                {confirmed.facility_name_snapshot}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/55">Date</div>
              <div className="font-bold text-white">
                {formatBookingDate(confirmed.booking_date)}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/55">Time Slot</div>
              <div className="font-bold text-white">
                {formatTimeRange(
                  confirmed.start_hour,
                  confirmed.duration_hours
                )}{" "}
                ({confirmed.duration_hours} hr)
              </div>
            </div>
            <div>
              <div className="text-xs text-white/55">Hourly Rate</div>
              <div className="font-bold text-white">
                {formatCurrency(confirmed.hourly_rate_snapshot, currencySymbol)}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="text-sm font-bold text-white/80">
              Total Quoted Amount
            </span>
            <span className="text-2xl font-extrabold text-[#E0C040]">
              {formatCurrency(confirmed.total_amount, currencySymbol)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#005820] bg-[#005820]/25 p-4 text-xs text-white/85 leading-relaxed">
          <strong>Next Step:</strong> Please wait for your official PDF invoice on
          WhatsApp. After paying the required advance, send a screenshot (SS) of
          your payment receipt on WhatsApp for confirmation.
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E0C040]/40 bg-[#081818] hover:bg-[#142A2A] px-5 py-3 text-sm font-bold text-white"
          >
            <Printer className="w-4 h-4 text-[#E0C040]" />
            Print Confirmation
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmed(null);
              setSelectedStartHour(null);
              setNotes("");
            }}
            className="flex-1 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-5 py-3 text-sm font-extrabold text-[#081818]"
          >
            Book Another Slot
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Form & Slot Selection */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 space-y-6 rounded-3xl border border-[#E0C040]/25 bg-[#0E2020] p-5 sm:p-8"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Instant Cricket & Padel Slot Booking
            </h2>
            <p className="text-xs sm:text-sm text-white/70">
              No account or login needed — select your slot and confirm.
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#005820]/60 border border-[#E0C040]/40 px-3 py-1 text-xs font-bold text-[#E8CF68]">
            <UserCheck className="w-3.5 h-3.5" />
            Guest Friendly
          </span>
        </div>

        {submitError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-400/50 bg-red-950/60 px-4 py-3 text-sm text-red-200">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-300 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Step 1: Facility & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="booking-facility"
              className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5"
            >
              Select Facility *
            </label>
            <select
              id="booking-facility"
              value={facilityId}
              onChange={(e) => {
                setFacilityId(e.target.value);
                setSelectedStartHour(null);
              }}
              required
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm font-semibold text-white focus:border-[#E0C040] focus:outline-none"
            >
              {bookableFacilities.length === 0 && (
                <option value="">No active facilities available</option>
              )}
              {bookableFacilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({formatCurrency(f.base_hourly_rate, currencySymbol)}
                  /hr)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="booking-date"
              className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5"
            >
              Booking Date *
            </label>
            <div className="relative">
              <input
                id="booking-date"
                type="date"
                required
                min={getTodayDateISO()}
                value={bookingDate}
                onChange={(e) => {
                  setBookingDate(e.target.value);
                  setSelectedStartHour(null);
                }}
                className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm font-semibold text-white focus:border-[#E0C040] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Step 2: Live Slot Grid */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[#E8CF68] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Available Time Slots *
            </label>
            <div className="flex items-center gap-3 text-[11px] text-white/70">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#005820] border border-[#E0C040]" />
                Available
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#E0C040]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2A1C1C] border border-red-400/30" />
                Unavailable
              </span>
              <button
                type="button"
                onClick={fetchAvailability}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#081818] px-2 py-1 text-[10px] font-bold text-[#E8CF68] hover:border-[#E0C040]"
              >
                <RefreshCw className="w-3 h-3" />
                Refresh
              </button>
            </div>
          </div>

          {slotError && (
            <div className="rounded-xl border border-red-400/40 bg-red-950/50 p-3 text-xs text-red-200">
              {slotError}
            </div>
          )}

          {loadingSlots ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#081818] py-8 text-sm text-white/70">
              <Loader2 className="w-4 h-4 animate-spin text-[#E0C040]" />
              Checking live slot availability...
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {slots.map((slot) => {
                const isSelectedStart = selectedStartHour === slot.hour;
                const isWithinSelectedRange =
                  selectedStartHour !== null &&
                  slot.hour >= selectedStartHour &&
                  slot.hour < selectedStartHour + effectiveDuration;

                return (
                  <button
                    key={slot.hour}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => {
                      setSelectedStartHour(slot.hour);
                      setDurationHours(1);
                    }}
                    className={`rounded-xl border px-3 py-3 text-left transition-all ${
                      !slot.available
                        ? "border-red-500/20 bg-[#1B1212] text-white/35 cursor-not-allowed line-through"
                        : isSelectedStart || isWithinSelectedRange
                        ? "border-[#E0C040] bg-[#E0C040] text-[#081818] shadow-md"
                        : "border-[#0C7A36]/60 bg-[#081818] hover:border-[#E0C040] hover:bg-[#005820]/35 text-white"
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-extrabold">
                      {formatHourLabel(slot.hour)}
                    </div>
                    <div
                      className={`text-[11px] font-semibold mt-0.5 ${
                        !slot.available
                          ? "text-red-300/60 no-underline"
                          : isSelectedStart || isWithinSelectedRange
                          ? "text-[#081818]/85"
                          : "text-[#E8CF68]"
                      }`}
                    >
                      {slot.available
                        ? formatCurrency(slot.rate, currencySymbol)
                        : slot.isBlocked
                        ? "Blocked"
                        : "Booked"}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Step 3: Duration */}
        <div>
          <label
            htmlFor="booking-duration"
            className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5"
          >
            Booking Duration (Hours) *
          </label>
          <select
            id="booking-duration"
            value={effectiveDuration}
            onChange={(e) => setDurationHours(Number(e.target.value))}
            disabled={selectedStartHour === null}
            className="w-full sm:w-64 rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50 focus:border-[#E0C040] focus:outline-none"
          >
            {Array.from(
              { length: Math.min(6, maxConsecutiveDuration) },
              (_, i) => i + 1
            ).map((hrs) => (
              <option key={hrs} value={hrs}>
                {hrs} {hrs === 1 ? "Hour" : "Hours"}
                {selectedStartHour !== null
                  ? ` (${formatTimeRange(selectedStartHour, hrs)})`
                  : ""}
              </option>
            ))}
          </select>
          {selectedStartHour !== null && (
            <p className="text-xs text-white/60 mt-1.5">
              Up to {maxConsecutiveDuration} consecutive hour(s) available from{" "}
              {formatHourLabel(selectedStartHour)}.
            </p>
          )}
        </div>

        {/* Step 4: Customer Info */}
        <div className="pt-2 border-t border-white/10 space-y-4">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#E0C040]">
            Your Contact Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="customer-name"
                className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5"
              >
                Full Name *
              </label>
              <input
                id="customer-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Hamza Tariq"
                className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="customer-whatsapp"
                className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5"
              >
                WhatsApp / Mobile Number *
              </label>
              <input
                id="customer-whatsapp"
                type="tel"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="e.g. 0300-1234567"
                className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="customer-email"
                className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5"
              >
                Email (Optional)
              </label>
              <input
                id="customer-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="For email copy of confirmation"
                className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="customer-notes"
                className="block text-xs font-bold uppercase tracking-wider text-white/80 mb-1.5"
              >
                Additional Notes (Optional)
              </label>
              <input
                id="customer-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tape-ball / hard-ball / tournament match..."
                className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || selectedStartHour === null || !facilityId}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] disabled:opacity-50 px-6 py-4 text-base font-extrabold text-[#081818] shadow-xl transition-all"
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Locking Slot & Generating Booking ID...
            </>
          ) : (
            <>
              <Calendar className="w-5 h-5" />
              Confirm Booking Request
            </>
          )}
        </button>
      </form>

      {/* Right: Live Price Summary & Coming Soon */}
      <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
        <div className="rounded-3xl border border-[#E0C040]/35 bg-[#0E2020] overflow-hidden">
          {selectedFacility && (
            <div className="relative h-36 bg-[#081818]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedFacility.image_url || "/images/photos/hero-arena.jpg"}
                alt={selectedFacility.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E2020] via-transparent to-transparent" />
            </div>
          )}
          <div className="p-6 space-y-5">
            <div className="border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-[#E0C040]">
                  Live Booking Summary
                </span>
                {selectedFacility && (() => {
                  const badge = getCourtThemeBadge(selectedFacility);
                  return badge ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${badge.badgeClass}`}
                    >
                      {badge.label}
                    </span>
                  ) : null;
                })()}
              </div>
              <h3 className="text-lg font-extrabold text-white mt-0.5">
                {selectedFacility?.name || "Select Facility"}
              </h3>
            </div>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-white/65">Booking Date</span>
              <span className="font-bold text-white">
                {formatBookingDate(bookingDate)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-white/65">Time Window</span>
              <span className="font-bold text-white">
                {selectedStartHour !== null
                  ? formatTimeRange(selectedStartHour, effectiveDuration)
                  : "Pick a slot"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-white/65">Duration</span>
              <span className="font-bold text-white">
                {effectiveDuration} {effectiveDuration === 1 ? "Hour" : "Hours"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-white/65">Hourly Rate</span>
              <span className="font-bold text-[#E8CF68]">
                {formatCurrency(quote.effectiveHourlyRate, currencySymbol)} / hr
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#005820]/45 border border-[#E0C040]/45 p-4 flex items-center justify-between">
            <span className="text-sm font-bold text-white">Total Amount</span>
            <span className="text-2xl font-extrabold text-[#E0C040]">
              {formatCurrency(quote.totalAmount, currencySymbol)}
            </span>
          </div>

          <div className="text-xs text-white/70 leading-relaxed space-y-1.5">
            <p>
              • No online payment gateway — pay advance manually after receiving
              your WhatsApp PDF invoice.
            </p>
            <p>
              • Remaining balance is collected at the Night Life Sports Club
              venue.
            </p>
          </div>
          </div>
        </div>

        {comingSoonFacilities.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#0E2020] p-5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E0C040]">
              <Sparkles className="w-3.5 h-3.5" />
              Coming Soon Facilities
            </div>
            {comingSoonFacilities.map((fac) => (
              <div
                key={fac.id}
                className="rounded-xl border border-white/10 bg-[#081818] p-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-[#0E2020]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fac.image_url || "/images/coming-soon-court.svg"}
                      alt={fac.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {fac.name}
                    </div>
                    <div className="text-[11px] text-[#E8CF68] truncate">
                      {fac.coming_soon_price_label ||
                        (fac.base_hourly_rate > 0
                          ? `${formatCurrency(fac.base_hourly_rate, currencySymbol)} / hr`
                          : "Pricing Coming Soon")}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-[#E0C040] px-2 py-0.5 text-[10px] font-extrabold text-[#081818] uppercase">
                  Soon
                </span>
              </div>
            ))}
            <Link
              href="/facilities"
              className="block text-center text-xs font-bold text-[#E0C040] hover:underline"
            >
              View facility details →
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
