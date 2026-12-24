import crypto from "crypto";
import { cookies } from "next/headers";
import {
  createSupabaseServerAuthClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

const LOCAL_COOKIE_NAME = "nlsc_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface AdminIdentity {
  email: string;
  mode: "supabase" | "local";
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "night-life-sports-club-local-dev-secret-key"
  );
}

export function getLocalAdminCredentials() {
  return {
    email:
      process.env.LOCAL_ADMIN_EMAIL?.trim().toLowerCase() ||
      "admin@nightlifesportsclub.com",
    password: process.env.LOCAL_ADMIN_PASSWORD || "Admin@NightLife2026",
  };
}

function signToken(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
}

export function createLocalSessionToken(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${email.toLowerCase()}|${exp}`;
  const sig = signToken(payload);
  return Buffer.from(`${payload}|${sig}`, "utf8").toString("base64url");
}

export function verifyLocalSessionToken(token: string): AdminIdentity | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [email, expStr, sig] = decoded.split("|");
    if (!email || !expStr || !sig) return null;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    const expected = signToken(`${email}|${expStr}`);
    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    return { email, mode: "local" };
  } catch {
    return null;
  }
}

export function isEmailAllowedAdmin(email: string | undefined | null): boolean {
  if (!email) return false;
  const allowlist = process.env.ADMIN_EMAILS?.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!allowlist || allowlist.length === 0) return true;
  return allowlist.includes(email.toLowerCase());
}

export async function getVerifiedAdmin(): Promise<AdminIdentity | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerAuthClient();
      const { data, error } = await supabase.auth.getUser();
      if (!error && data.user?.email && isEmailAllowedAdmin(data.user.email)) {
        return { email: data.user.email, mode: "supabase" };
      }
      return null;
    } catch {
      return null;
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyLocalSessionToken(token);
}

export async function setLocalAdminCookie(email: string) {
  const cookieStore = await cookies();
  const token = createLocalSessionToken(email);
  cookieStore.set(LOCAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearLocalAdminCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_COOKIE_NAME);
}
