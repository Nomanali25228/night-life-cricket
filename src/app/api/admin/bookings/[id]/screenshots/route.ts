import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/api-guard";
import { getBookingById, uploadPaymentScreenshot } from "@/lib/db/repository";

const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a screenshot image file." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: "Only PNG, JPG, JPEG, or WEBP screenshots are allowed." },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Screenshot file size must be under 10 MB." },
        { status: 400 }
      );
    }

    const claimedAmountRaw = formData.get("claimedAmount");
    const claimedAmount =
      claimedAmountRaw && String(claimedAmountRaw).trim() !== ""
        ? Number(claimedAmountRaw)
        : undefined;
    if (claimedAmount !== undefined && (!Number.isFinite(claimedAmount) || claimedAmount < 0)) {
      return NextResponse.json(
        { error: "Claimed amount must be a valid non-negative number." },
        { status: 400 }
      );
    }

    const transactionReference = formData.get("transactionReference")
      ? String(formData.get("transactionReference"))
      : undefined;
    const notes = formData.get("notes")
      ? String(formData.get("notes"))
      : undefined;

    const buffer = Buffer.from(await file.arrayBuffer());
    const screenshot = await uploadPaymentScreenshot({
      bookingId: id,
      buffer,
      fileName: file.name || "payment-screenshot.png",
      mimeType: file.type,
      claimedAmount,
      transactionReference,
      notes,
      actor: admin.email,
    });

    const booking = await getBookingById(id);
    return NextResponse.json({ screenshot, booking }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to upload screenshot",
      },
      { status: 400 }
    );
  }
}
