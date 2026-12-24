import React from "react";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { getVerifiedAdmin } from "@/lib/auth/admin-session";
import {
  getDashboardMetrics,
  getSettings,
  listBookings,
  listContactInquiries,
  listFacilities,
  listPaymentMethods,
  listPricingRules,
} from "@/lib/db/repository";
import { isMongoConfigured } from "@/lib/db/mongodb";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Dashboard",
};

export default async function AdminDashboardPage() {
  const admin = await getVerifiedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  const [
    metrics,
    bookings,
    facilities,
    pricingRules,
    paymentMethods,
    settings,
    inquiries,
  ] = await Promise.all([
    getDashboardMetrics(),
    listBookings(),
    listFacilities({ includeInactive: true }),
    listPricingRules(),
    listPaymentMethods(false),
    getSettings(),
    listContactInquiries(200),
  ]);

  return (
    <AdminDashboardClient
      adminEmail={admin.email}
      supabaseConfigured={isSupabaseConfigured()}
      mongoConfigured={isMongoConfigured()}
      initialMetrics={metrics}
      initialBookings={bookings}
      initialFacilities={facilities}
      initialPricingRules={pricingRules}
      initialPaymentMethods={paymentMethods}
      initialSettings={settings}
      initialInquiries={inquiries}
    />
  );
}
