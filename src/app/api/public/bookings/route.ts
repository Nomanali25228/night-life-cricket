import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createBooking } from "@/lib/db/repository";

const bookingSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  whatsappNumber: z
    .string()
    .trim()
    .min(8, "Valid WhatsApp / mobile number is required")
    .max(24),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal("")),
  facilityId: z.string().min(1, "Please select a facility"),
  bookingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid booking date is required"),
  startHour: z.coerce.number().int().min(0).max(23),
  durationHours: z.coerce.number().int().min(1).max(12),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid booking details provided",
        },
        { status: 400 }
      );
    }

    const booking = await createBooking({
      fullName: parsed.data.fullName,
      whatsappNumber: parsed.data.whatsappNumber,
      email: parsed.data.email || undefined,
      facilityId: parsed.data.facilityId,
      bookingDate: parsed.data.bookingDate,
      startHour: parsed.data.startHour,
      durationHours: parsed.data.durationHours,
      notes: parsed.data.notes || undefined,
    });

    // Return only the customer's own booking confirmation summary
    return NextResponse.json(
      {
        booking: {
          id: booking.id,
          booking_code: booking.booking_code,
          facility_name_snapshot: booking.facility_name_snapshot,
          booking_date: booking.booking_date,
          start_hour: booking.start_hour,
          duration_hours: booking.duration_hours,
          end_hour: booking.end_hour,
          hourly_rate_snapshot: booking.hourly_rate_snapshot,
          total_amount: booking.total_amount,
          status: booking.status,
          customer: {
            full_name: booking.customer.full_name,
            whatsapp_number: booking.customer.whatsapp_number,
            email: booking.customer.email,
          },
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to submit booking";
    const status = message.includes("already been booked") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
