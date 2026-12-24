import { NextResponse } from "next/server";
import { clearLocalAdminCookie } from "@/lib/auth/admin-session";
import {
  createSupabaseServerAuthClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerAuthClient();
    await supabase.auth.signOut();
  }
  await clearLocalAdminCookie();
  return NextResponse.json({ ok: true });
}
