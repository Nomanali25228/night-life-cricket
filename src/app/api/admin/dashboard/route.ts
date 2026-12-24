import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/api-guard";
import {
  getDashboardMetrics,
  getSettings,
  listNotifications,
} from "@/lib/db/repository";
import { isMongoConfigured } from "@/lib/db/mongodb";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const [metrics, notifications, settings] = await Promise.all([
      getDashboardMetrics(),
      listNotifications(40),
      getSettings(),
    ]);

    return NextResponse.json(
      {
        metrics,
        notifications,
        settings,
        supabaseConfigured: isSupabaseConfigured(),
        mongoConfigured: isMongoConfigured(),
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard" },
      { status: 500 }
    );
  }
}
