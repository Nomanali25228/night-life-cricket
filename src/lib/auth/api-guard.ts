import { NextResponse } from "next/server";
import { getVerifiedAdmin, type AdminIdentity } from "@/lib/auth/admin-session";

export async function requireAdmin(): Promise<
  { admin: AdminIdentity; errorResponse?: never } | { admin?: never; errorResponse: NextResponse }
> {
  const admin = await getVerifiedAdmin();
  if (!admin) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized. Please sign in as an administrator." },
        { status: 401 }
      ),
    };
  }
  return { admin };
}
