import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getLocalAdminCredentials,
  isEmailAllowedAdmin,
  setLocalAdminCookie,
} from "@/lib/auth/admin-session";
import {
  createSupabaseServerAuthClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerAuthClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Invalid admin credentials" },
          { status: 401 }
        );
      }

      if (!isEmailAllowedAdmin(data.user.email)) {
        await supabase.auth.signOut();
        return NextResponse.json(
          { error: "This account is not authorized for admin access." },
          { status: 403 }
        );
      }

      return NextResponse.json({
        authenticated: true,
        email: data.user.email,
        mode: "supabase",
      });
    }

    const creds = getLocalAdminCredentials();
    if (email !== creds.email || password !== creds.password) {
      return NextResponse.json(
        { error: "Invalid administrator email or password." },
        { status: 401 }
      );
    }

    await setLocalAdminCookie(email);
    return NextResponse.json({
      authenticated: true,
      email,
      mode: "local",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign in failed" },
      { status: 500 }
    );
  }
}
