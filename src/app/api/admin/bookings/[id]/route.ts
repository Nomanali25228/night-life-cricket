import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { getBookingById, updateBookingDetails } from "@/lib/db/repository";
import { BOOKING_STATUSES } from "@/types/domain";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z.enum(BOOKING_STATUSES as [string, ...string[]]).optional(),
  notes: z.string().max(1000).optional(),
  cancelledReason: z.string().max(500).optional(),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startHour: z.coerce.number().int().min(0).max(23).optional(),
  durationHours: z.coerce.number().int().min(1).max(12).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const booking = await getBookingById(id);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  return NextResponse.json({ booking });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const updated = await updateBookingDetails(id, {
      status: parsed.data.status as (typeof BOOKING_STATUSES)[number] | undefined,
      notes: parsed.data.notes,
      cancelledReason: parsed.data.cancelledReason,
      bookingDate: parsed.data.bookingDate,
      startHour: parsed.data.startHour,
      durationHours: parsed.data.durationHours,
      actor: admin.email,
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update booking" },
      { status: 400 }
    );
  }
}
