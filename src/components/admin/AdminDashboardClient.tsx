"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { BookingDetailModal } from "@/components/admin/BookingDetailModal";
import { FacilitiesPricingPanel } from "@/components/admin/FacilitiesPricingPanel";
import { InquiriesPanel } from "@/components/admin/InquiriesPanel";
import { PaymentMethodsPanel } from "@/components/admin/PaymentMethodsPanel";
import {
  INQUIRY_STATUS_CLASSES,
  STATUS_BADGE_CLASSES,
  formatBookingDate,
  formatCurrency,
  formatTimeRange,
} from "@/lib/brand";
import type {
  AdminSettings,
  BookingWithDetails,
  ContactInquiry,
  DashboardMetrics,
  Facility,
  PaymentMethodConfig,
  PricingRule,
} from "@/types/domain";
import { BOOKING_STATUSES } from "@/types/domain";

interface AdminDashboardClientProps {
  adminEmail: string;
  supabaseConfigured: boolean;
  mongoConfigured?: boolean;
  initialMetrics: DashboardMetrics;
  initialBookings: BookingWithDetails[];
  initialFacilities: Facility[];
  initialPricingRules: PricingRule[];
  initialPaymentMethods: PaymentMethodConfig[];
  initialSettings: AdminSettings;
  initialInquiries: ContactInquiry[];
}

type AdminSection =
  | "overview"
  | "bookings"
  | "inquiries"
  | "facilities"
  | "payments";

export function AdminDashboardClient({
  adminEmail,
  supabaseConfigured,
  mongoConfigured = false,
  initialMetrics,
  initialBookings,
  initialFacilities,
  initialPricingRules,
  initialPaymentMethods,
  initialSettings,
  initialInquiries,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [section, setSection] = useState<AdminSection>("overview");
  const [refreshing, setRefreshing] = useState(false);

  const [metrics, setMetrics] = useState(initialMetrics);
  const [bookings, setBookings] = useState(initialBookings);
  const [facilities, setFacilities] = useState(initialFacilities);
  const [pricingRules, setPricingRules] = useState(initialPricingRules);
  const [paymentMethods, setPaymentMethods] = useState(initialPaymentMethods);
  const [settings, setSettings] = useState(initialSettings);
  const [inquiries, setInquiries] = useState(initialInquiries);

  // Filters for bookings
  const [viewFilter, setViewFilter] = useState<"all" | "today" | "upcoming">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modal state
  const [selectedBooking, setSelectedBooking] =
    useState<BookingWithDetails | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<
    "invoice" | "screenshot" | "edit" | "history"
  >("invoice");

  const currency = settings.currency_symbol || "Rs.";

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [dashRes, bookRes, facRes, priceRes, pmRes, inqRes] =
        await Promise.all([
          fetch("/api/admin/dashboard", { cache: "no-store" }),
          fetch("/api/admin/bookings", { cache: "no-store" }),
          fetch("/api/admin/facilities", { cache: "no-store" }),
          fetch("/api/admin/pricing", { cache: "no-store" }),
          fetch("/api/admin/payment-methods", { cache: "no-store" }),
          fetch("/api/admin/inquiries", { cache: "no-store" }),
        ]);

      const [dash, book, fac, price, pm, inq] = await Promise.all([
        dashRes.json(),
        bookRes.json(),
        facRes.json(),
        priceRes.json(),
        pmRes.json(),
        inqRes.json(),
      ]);

      if (dashRes.ok) {
        setMetrics(dash.metrics);
        setSettings(dash.settings);
      }
      if (bookRes.ok) setBookings(book.bookings);
      if (facRes.ok) setFacilities(fac.facilities);
      if (priceRes.ok) setPricingRules(price.rules);
      if (pmRes.ok) setPaymentMethods(pm.paymentMethods);
      if (inqRes.ok) setInquiries(inq.inquiries);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Keep admin dashboard synchronized automatically on focus & every 25s
  useEffect(() => {
    const onFocus = () => {
      if (!selectedBooking) refreshAll();
    };
    window.addEventListener("focus", onFocus);
    const timer = setInterval(() => {
      if (!selectedBooking && document.visibilityState === "visible") {
        refreshAll();
      }
    }, 25000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, [refreshAll, selectedBooking]);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const [todayDate] = useState(() =>
    new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );

  const filteredBookings = useMemo(() => {
    const today = todayDate;

    return bookings.filter((b) => {
      if (viewFilter === "today" && b.booking_date !== today) return false;
      if (
        viewFilter === "upcoming" &&
        (b.booking_date < today ||
          b.status === "Cancelled" ||
          b.status === "Completed")
      ) {
        return false;
      }
      if (dateFilter && b.booking_date !== dateFilter) return false;
      if (facilityFilter && b.facility_id !== facilityFilter) return false;
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          b.booking_code.toLowerCase().includes(q) ||
          b.customer?.full_name.toLowerCase().includes(q) ||
          b.customer?.whatsapp_number.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    bookings,
    viewFilter,
    dateFilter,
    facilityFilter,
    statusFilter,
    searchQuery,
    todayDate,
  ]);

  function openBookingModal(
    b: BookingWithDetails,
    tab: "invoice" | "screenshot" | "edit" | "history" = "invoice"
  ) {
    setSelectedBooking(b);
    setModalInitialTab(tab);
  }

  function handleBookingUpdated(updated: BookingWithDetails) {
    setBookings((prev) =>
      prev.map((b) => (b.id === updated.id ? updated : b))
    );
    setSelectedBooking(updated);
    refreshAll();
  }

  const newInquiriesCount = useMemo(
    () => inquiries.filter((i) => i.status === "New").length,
    [inquiries]
  );

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "bookings", label: "Bookings", icon: CalendarDays },
    {
      id: "inquiries",
      label: "Inquiries",
      icon: MessageSquare,
      badge: newInquiriesCount,
    },
    { id: "facilities", label: "Facilities & Rates", icon: SlidersHorizontal },
    { id: "payments", label: "Payment Settings", icon: CreditCard },
  ];

  const kpiCards = [
    {
      label: "Total Bookings",
      value: String(metrics.totalBookings),
      accent: "text-white",
    },
    {
      label: "Today's Bookings",
      value: String(metrics.todayBookings),
      accent: "text-[#E0C040]",
    },
    {
      label: "Upcoming Bookings",
      value: String(metrics.upcomingBookings),
      accent: "text-[#E8CF68]",
    },
    {
      label: "Pending Invoices",
      value: String(metrics.pendingInvoices),
      accent: "text-[#E0C040]",
    },
    {
      label: "Advance Awaiting",
      value: formatCurrency(metrics.advancePaymentsAwaiting, currency),
      accent: "text-[#E8CF68]",
    },
    {
      label: "Advance Received",
      value: formatCurrency(metrics.advancePaymentsReceived, currency),
      accent: "text-[#A7F3C0]",
    },
    {
      label: "Remaining Payments",
      value: formatCurrency(metrics.remainingPayments, currency),
      accent: "text-[#E0C040]",
    },
    {
      label: "Total Revenue",
      value: formatCurrency(metrics.totalRevenue, currency),
      accent: "text-[#A7F3C0]",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#081818] text-white overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#E0C040]/20 bg-[#061313] p-4 shrink-0">
        <div className="flex items-center gap-3 pb-5 border-b border-white/10">
          <BrandLogo size={46} />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white truncate">
              Night Life Admin
            </div>
            <div className="text-[11px] font-semibold text-[#E0C040] truncate">
              {mongoConfigured
                ? "MongoDB Live"
                : supabaseConfigured
                  ? "Supabase Live"
                  : "Local Storage Mode"}
            </div>
          </div>
        </div>

        <nav className="flex-1 py-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-colors ${
                  active
                    ? "bg-[#005820] text-[#E8CF68] border border-[#E0C040]/45"
                    : "text-white/75 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-[#E0C040] px-2 py-0.5 text-[10px] font-extrabold text-[#081818]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-white/10 space-y-2 text-xs">
          <div className="text-white/55 truncate px-1">{adminEmail}</div>
          <Link
            href="/"
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2.5 font-semibold text-white/80 hover:text-[#E0C040]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Public Website
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-950/30 px-3 py-2.5 font-semibold text-red-200 hover:bg-red-950/60"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Mobile + Desktop Header */}
        <header className="sticky top-0 z-30 border-b border-[#E0C040]/20 bg-[#081818]/95 backdrop-blur-md px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden min-w-0">
              <BrandLogo size={38} />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  Admin Dashboard
                </div>
                <div className="text-[10px] font-bold text-[#E0C040] uppercase">
                  Night Life Sports Club
                </div>
              </div>
            </div>

            <div className="hidden lg:block">
              <h1 className="text-xl font-extrabold text-white">
                {navItems.find((n) => n.id === section)?.label}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshAll}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E0C040]/35 bg-[#0E2020] px-3 py-2 text-xs font-bold text-[#E8CF68] hover:bg-[#142A2A]"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <Link
                href="/booking"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E0C040] px-3 py-2 text-xs font-extrabold text-[#081818]"
              >
                + New Slot
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="lg:hidden rounded-xl border border-red-400/30 p-2 text-red-200"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Nav Pills */}
          <div className="flex lg:hidden gap-1.5 overflow-x-auto pt-3 pb-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                    active
                      ? "bg-[#E0C040] text-[#081818]"
                      : "bg-[#0E2020] text-white/80 border border-white/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                        active
                          ? "bg-[#081818] text-[#E0C040]"
                          : "bg-[#E0C040] text-[#081818]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* OVERVIEW SECTION */}
          {section === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {kpiCards.map((card) => (
                  <div
                    key={card.label}
                    className="rounded-2xl border border-[#E0C040]/20 bg-[#0E2020] p-4 space-y-1"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      {card.label}
                    </div>
                    <div
                      className={`text-xl sm:text-2xl font-extrabold ${card.accent}`}
                    >
                      {card.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Recent Bookings Requiring Action */}
                <div className="lg:col-span-8 rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-extrabold text-white">
                      Latest Bookings
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("bookings")}
                      className="text-xs font-bold text-[#E0C040] hover:underline"
                    >
                      Manage All ({bookings.length}) →
                    </button>
                  </div>

                  {bookings.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#081818] p-8 text-center text-sm text-white/65">
                      No bookings yet. New customer bookings appear here
                      immediately.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {bookings.slice(0, 6).map((b) => (
                        <div
                          key={b.id}
                          className="rounded-2xl border border-white/10 bg-[#081818] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-extrabold text-[#E0C040]">
                                {b.booking_code}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                  STATUS_BADGE_CLASSES[b.status]
                                }`}
                              >
                                {b.status}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-white">
                              {b.customer?.full_name} •{" "}
                              <span className="text-white/70 font-normal">
                                {b.customer?.whatsapp_number}
                              </span>
                            </div>
                            <div className="text-xs text-white/65">
                              {b.facility_name_snapshot} •{" "}
                              {formatBookingDate(b.booking_date)} •{" "}
                              {formatTimeRange(b.start_hour, b.duration_hours)}
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-col items-end gap-2">
                            <div className="text-sm font-extrabold text-[#E8CF68]">
                              {formatCurrency(b.total_amount, currency)}
                            </div>
                            <button
                              type="button"
                              onClick={() => openBookingModal(b, "invoice")}
                              className="rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-3.5 py-2 text-xs font-extrabold text-[#081818]"
                            >
                              CREATE / SEND INVOICE
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Payment Settings & Contact Inquiries Status */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                        <MessageSquare className="w-4 h-4 text-[#E0C040]" />
                        Contact Inquiries ({inquiries.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSection("inquiries")}
                        className="text-xs font-bold text-[#E0C040] hover:underline"
                      >
                        View All →
                      </button>
                    </div>
                    {inquiries.length === 0 ? (
                      <p className="text-xs text-white/65">
                        No contact inquiries yet. Messages from Contact Us appear
                        here.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {inquiries.slice(0, 4).map((inq) => (
                          <button
                            key={inq.id}
                            type="button"
                            onClick={() => setSection("inquiries")}
                            className="w-full text-left rounded-xl border border-white/10 bg-[#081818] hover:border-[#E0C040]/40 p-3 space-y-1 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {inq.full_name}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[9px] font-bold shrink-0 ${
                                  INQUIRY_STATUS_CLASSES[inq.status]
                                }`}
                              >
                                {inq.status}
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold text-[#E8CF68]">
                              {inq.phone} •{" "}
                              <span className="font-mono text-white/55">
                                {inq.inquiry_code}
                              </span>
                            </div>
                            <p className="text-xs text-white/70 line-clamp-2">
                              {inq.message}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#E0C040]" />
                        Payment Accounts
                      </h3>
                      <button
                        type="button"
                        onClick={() => setSection("payments")}
                        className="text-xs font-bold text-[#E0C040]"
                      >
                        Configure
                      </button>
                    </div>
                    <p className="text-xs text-white/75">
                      {paymentMethods.filter((m) => m.is_enabled).length}{" "}
                      enabled payment method(s) ready for invoices.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BOOKINGS MANAGEMENT SECTION */}
          {section === "bookings" && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: "all", label: "All Bookings" },
                      { id: "today", label: "Today's Bookings" },
                      { id: "upcoming", label: "Upcoming Bookings" },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setViewFilter(v.id)}
                      className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                        viewFilter === v.id
                          ? "bg-[#E0C040] text-[#081818]"
                          : "bg-[#081818] text-white/80 border border-white/10"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-white/40 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Booking ID, Name, Phone..."
                      className="w-full rounded-xl border border-white/15 bg-[#081818] pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-white/40"
                    />
                  </div>
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
                  />
                  <select
                    value={facilityFilter}
                    onChange={(e) => setFacilityFilter(e.target.value)}
                    className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
                  >
                    <option value="">All Facilities</option>
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
                  >
                    <option value="ALL">All Statuses</option>
                    {BOOKING_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredBookings.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#0E2020] p-10 text-center text-sm text-white/65">
                  No bookings match the selected filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredBookings.map((b) => {
                    const latestInv = b.invoices[0];
                    return (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-[#E0C040]/20 bg-[#0E2020] p-4 sm:p-5 space-y-4"
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-extrabold text-[#E0C040]">
                                {b.booking_code}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                  STATUS_BADGE_CLASSES[b.status]
                                }`}
                              >
                                {b.status}
                              </span>
                            </div>
                            <div className="text-base font-extrabold text-white">
                              {b.customer?.full_name} •{" "}
                              <span className="text-[#E8CF68] font-semibold">
                                {b.customer?.whatsapp_number}
                              </span>
                            </div>
                            <div className="text-xs text-white/75">
                              {b.facility_name_snapshot} •{" "}
                              {formatBookingDate(b.booking_date)} •{" "}
                              {formatTimeRange(b.start_hour, b.duration_hours)}{" "}
                              ({b.duration_hours} hr @{" "}
                              {formatCurrency(b.hourly_rate_snapshot, currency)})
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-[#081818] px-3.5 py-2.5 text-xs shrink-0">
                            <div>
                              <div className="text-white/55">Total</div>
                              <div className="font-extrabold text-white">
                                {formatCurrency(b.total_amount, currency)}
                              </div>
                            </div>
                            <div>
                              <div className="text-white/55">Paid</div>
                              <div className="font-extrabold text-[#A7F3C0]">
                                {formatCurrency(
                                  b.advance_paid + b.venue_paid,
                                  currency
                                )}
                              </div>
                            </div>
                            <div>
                              <div className="text-white/55">Remaining</div>
                              <div className="font-extrabold text-[#E0C040]">
                                {formatCurrency(b.remaining_amount, currency)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Large Touch-Friendly Action Buttons */}
                        <div className="flex flex-wrap gap-2 pt-1 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => openBookingModal(b, "invoice")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-4 py-2.5 text-xs font-extrabold text-[#081818]"
                          >
                            <FileText className="w-4 h-4" />
                            CREATE / SEND INVOICE
                          </button>

                          {latestInv && (
                            <a
                              href={`/api/admin/invoices/${latestInv.id}/pdf?download=1`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#081818] hover:bg-[#142A2A] px-3.5 py-2.5 text-xs font-bold text-white"
                            >
                              <Download className="w-3.5 h-3.5 text-[#E0C040]" />
                              Download PDF
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => openBookingModal(b, "screenshot")}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E0C040]/40 bg-[#081818] hover:bg-[#142A2A] px-3.5 py-2.5 text-xs font-bold text-[#E8CF68]"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            Verify SS ({b.screenshots.length})
                          </button>

                          <button
                            type="button"
                            onClick={() => openBookingModal(b, "edit")}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#081818] hover:bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white/85"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#E0C040]" />
                            Manage / Edit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* INQUIRIES SECTION */}
          {section === "inquiries" && (
            <InquiriesPanel
              inquiries={inquiries}
              clubName={settings.club_name}
              onRefresh={refreshAll}
            />
          )}

          {/* FACILITIES & PRICING SECTION */}
          {section === "facilities" && (
            <FacilitiesPricingPanel
              facilities={facilities}
              pricingRules={pricingRules}
              currencySymbol={currency}
              onRefresh={refreshAll}
            />
          )}

          {/* PAYMENT METHODS SECTION */}
          {section === "payments" && (
            <PaymentMethodsPanel
              methods={paymentMethods}
              onRefresh={refreshAll}
            />
          )}
        </main>
      </div>

      {/* Booking Detail / Invoice / WhatsApp / Verification Modal */}
      {selectedBooking && (
        <BookingDetailModal
          key={selectedBooking.id}
          booking={selectedBooking}
          paymentMethods={paymentMethods}
          currencySymbol={currency}
          defaultAdvancePct={settings.default_advance_percentage}
          initialTab={modalInitialTab}
          onClose={() => setSelectedBooking(null)}
          onUpdated={handleBookingUpdated}
        />
      )}
    </div>
  );
}
