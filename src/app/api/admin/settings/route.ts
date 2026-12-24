import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { getSettings, updateSettings } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  club_name: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  whatsapp_number: z.string().trim().max(40).optional(),
  contact_phone: z.string().trim().max(40).optional(),
  contact_email: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
  opening_hour: z.coerce.number().int().min(0).max(23).optional(),
  closing_hour: z.coerce.number().int().min(1).max(24).optional(),
  default_advance_percentage: z.coerce.number().min(0).max(100).optional(),
  currency_symbol: z.string().trim().min(1).max(10).optional(),
  email_notifications_enabled: z.boolean().optional(),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const settings = await getSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings update" },
        { status: 400 }
      );
    }

    const settings = await updateSettings(parsed.data);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings" },
      { status: 400 }
    );
  }
}
