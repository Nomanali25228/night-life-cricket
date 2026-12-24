import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import {
  deleteContactInquiry,
  updateContactInquiry,
} from "@/lib/db/repository";
import { INQUIRY_STATUSES } from "@/types/domain";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z.enum(INQUIRY_STATUSES as [string, ...string[]]).optional(),
  admin_notes: z.string().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry update" },
        { status: 400 }
      );
    }

    const inquiry = await updateContactInquiry(id, {
      status: parsed.data.status as (typeof INQUIRY_STATUSES)[number] | undefined,
      admin_notes: parsed.data.admin_notes,
    });

    return NextResponse.json({ inquiry });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update inquiry" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await deleteContactInquiry(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete inquiry" },
      { status: 500 }
    );
  }
}
