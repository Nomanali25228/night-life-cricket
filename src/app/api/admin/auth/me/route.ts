import { NextResponse } from "next/server";
import { getVerifiedAdmin } from "@/lib/auth/admin-session";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getVerifiedAdmin();
  return NextResponse.json({
    authenticated: Boolean(admin),
    email: admin?.email || null,
    mode: admin?.mode || (isSupabaseConfigured() ? "supabase" : "local"),
    supabaseConfigured: isSupabaseConfigured(),
  });
}
