import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3099";

async function req(urlPath, opts = {}) {
  const res = await fetch(`${BASE}${urlPath}`, {
    redirect: "manual",
    ...opts,
  });
  return res;
}

async function main() {
  console.log("Running Night Life Sports Club E2E Verification against", BASE);

  // 1. Public pages render with 200 & Admin redirects when unauthenticated
  const publicPages = [
    "/",
    "/about",
    "/facilities",
    "/pricing",
    "/booking",
    "/contact",
    "/privacy-policy",
    "/terms",
    "/admin/login",
  ];
  for (const p of publicPages) {
    const r = await req(p);
    assert.equal(r.status, 200, `Expected 200 for ${p}, got ${r.status}`);
  }
  const unauthAdmin = await req("/admin");
  assert.ok(
    unauthAdmin.status === 307 || unauthAdmin.status === 302,
    `Expected redirect for unauth /admin, got ${unauthAdmin.status}`
  );

  // 2. Protected admin APIs reject unauthenticated requests
  const unauthApi = await req("/api/admin/bookings");
  assert.equal(unauthApi.status, 401, "Expected 401 on unauth /api/admin/bookings");

  // 3. Admin Login
  const loginRes = await req("/api/admin/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.LOCAL_ADMIN_EMAIL || "admin@nightlifesportsclub.com",
      password: process.env.LOCAL_ADMIN_PASSWORD || "Admin@NightLife2026",
    }),
  });
  assert.equal(loginRes.status, 200, "Admin login should succeed");
  const rawCookie = loginRes.headers.get("set-cookie");
  assert.ok(rawCookie, "Session cookie must be set");
  const cookie = rawCookie.split(";")[0];
  const authHeaders = { Cookie: cookie };

  // 4. Add Payment Method (Bank)
  const pmRes = await req("/api/admin/payment-methods", {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "bank",
      label: "Club Official Bank",
      bank_name: "Test Verification Bank",
      account_title: "Night Life Sports Club",
      account_number: "0001-123456789",
      iban: "PK00TEST0001123456789",
      is_enabled: true,
    }),
  });
  assert.equal(pmRes.status, 201, "Payment method creation should succeed");
  const { paymentMethod } = await pmRes.json();

  // 5. Catalog & Live Slot Availability
  const catRes = await req("/api/public/catalog");
  assert.equal(catRes.status, 200);
  const { facilities } = await catRes.json();
  const mainArena = facilities.find(
    (f) => f.slug === "left-side-cricket-pitch"
  );
  assert.ok(mainArena, "Main Floodlit Cricket Arena must exist");
  const originalRate = mainArena.base_hourly_rate;

  const testDate = "2026-12-20";
  const availRes = await req(
    `/api/public/availability?facilityId=${mainArena.id}&date=${testDate}`
  );
  assert.equal(availRes.status, 200);
  const availData = await availRes.json();
  assert.ok(availData.slots.length > 0, "Slots should be returned");

  // 6. Customer Books Slot Without Account
  const bookRes = await req("/api/public/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Ahsan Raza",
      whatsappNumber: "03001112233",
      email: "nightlifesports.booking@gmail.com",
      facilityId: mainArena.id,
      bookingDate: testDate,
      startHour: 18,
      durationHours: 2,
      notes: "Night tape-ball match",
    }),
  });
  assert.equal(bookRes.status, 201, "Customer booking should succeed");
  const { booking } = await bookRes.json();
  assert.ok(booking.booking_code.startsWith("NLSC-"), "Unique Booking ID generated");
  assert.equal(booking.total_amount, originalRate * 2);

  // Verify booked slots now show available: false when returning later
  const postAvailRes = await req(
    `/api/public/availability?facilityId=${mainArena.id}&date=${testDate}`
  );
  const postAvailData = await postAvailRes.json();
  assert.equal(postAvailData.slots.find((s) => s.hour === 18).available, false, "Hour 18 must be unavailable after booking");
  assert.equal(postAvailData.slots.find((s) => s.hour === 19).available, false, "Hour 19 must be unavailable after booking");

  // Verify both customer and admin email notifications were dispatched
  const dashRes = await req("/api/admin/dashboard", { headers: authHeaders });
  assert.equal(dashRes.status, 200);
  const dashData = await dashRes.json();
  const bookingNotifs = dashData.notifications.filter(
    (n) => n.booking_id === booking.id && n.channel === "email"
  );
  assert.equal(bookingNotifs.length, 2, "Must record customer + admin email notifications");
  assert.ok(bookingNotifs.every((n) => n.status === "sent"), "Both customer and admin Gmail notifications must send cleanly");

  // 7. Double Booking Prevention (overlapping slot 19:00)
  const dupRes = await req("/api/public/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Second Player",
      whatsappNumber: "03009998877",
      facilityId: mainArena.id,
      bookingDate: testDate,
      startHour: 19,
      durationHours: 1,
    }),
  });
  assert.equal(dupRes.status, 409, "Overlapping booking must be rejected with 409");

  // 8. Change Hourly Rate -> Existing Booking Preserves Quoted Price
  const ratePatch = await req(`/api/admin/facilities/${mainArena.id}`, {
    method: "PATCH",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ base_hourly_rate: originalRate + 1500 }),
  });
  assert.equal(ratePatch.status, 200);

  const fetchBookingRes = await req(`/api/admin/bookings/${booking.id}`, {
    headers: authHeaders,
  });
  const { booking: preservedBooking } = await fetchBookingRes.json();
  assert.equal(
    preservedBooking.total_amount,
    originalRate * 2,
    "Existing booking total must NOT change when future hourly rate changes"
  );

  // Restore original rate
  await req(`/api/admin/facilities/${mainArena.id}`, {
    method: "PATCH",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ base_hourly_rate: originalRate }),
  });

  // 9. Invalid Advance Validation & Valid PDF Invoice Generation
  const badInvRes = await req(`/api/admin/bookings/${booking.id}/invoices`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ advanceRequired: 999999 }),
  });
  assert.equal(badInvRes.status, 400, "Advance > total must fail validation");

  const invRes = await req(`/api/admin/bookings/${booking.id}/invoices`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ advanceRequired: 2000, invoiceType: "advance_invoice" }),
  });
  assert.equal(invRes.status, 201, "Invoice creation + PDF generation should succeed");
  const { invoice } = await invRes.json();
  assert.equal(invoice.remaining_amount, originalRate * 2 - 2000);

  // Verify PDF binary
  const pdfRes = await req(`/api/admin/invoices/${invoice.id}/pdf`, {
    headers: authHeaders,
  });
  assert.equal(pdfRes.status, 200);
  const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
  assert.ok(pdfBytes.subarray(0, 5).toString("ascii") === "%PDF-", "Must return valid PDF binary");

  // 10. Mark invoice Shared -> Sent
  const shareStatusRes = await req(`/api/admin/invoices/${invoice.id}`, {
    method: "PATCH",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Sent" }),
  });
  assert.equal(shareStatusRes.status, 200);

  // 11. Upload Screenshot -> Not Auto-Verified
  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64"
  );
  const form = new FormData();
  form.append("file", new Blob([tinyPng], { type: "image/png" }), "receipt.png");
  form.append("claimedAmount", "2000");
  form.append("transactionReference", "TID-1001");

  const ssRes = await req(`/api/admin/bookings/${booking.id}/screenshots`, {
    method: "POST",
    headers: authHeaders,
    body: form,
  });
  assert.equal(ssRes.status, 201);
  const { screenshot, booking: afterSs } = await ssRes.json();
  assert.equal(afterSs.status, "Screenshot Received");
  assert.equal(afterSs.advance_paid, 0, "Uploading SS must NOT auto-verify payment");

  const ssImgRes = await req(`/api/admin/screenshots/${screenshot.id}`, {
    headers: authHeaders,
  });
  assert.equal(ssImgRes.status, 200);

  // 12. Admin Verifies Advance & Rejects Duplicate Verification
  const verifyRes = await req(`/api/admin/bookings/${booking.id}/verify-payment`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({
      screenshotId: screenshot.id,
      decision: "verify",
      amount: 2000,
      paymentMethod: "Bank Transfer",
      transactionReference: "TID-1001",
      confirmBooking: true,
    }),
  });
  assert.equal(verifyRes.status, 200);
  const { booking: verifiedBooking } = await verifyRes.json();
  assert.equal(verifiedBooking.advance_paid, 2000);
  assert.equal(verifiedBooking.remaining_amount, originalRate * 2 - 2000);
  assert.equal(verifiedBooking.status, "Confirmed");

  const dupVerifyRes = await req(`/api/admin/bookings/${booking.id}/verify-payment`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({
      screenshotId: screenshot.id,
      decision: "verify",
      amount: 2000,
      paymentMethod: "Bank Transfer",
    }),
  });
  assert.equal(dupVerifyRes.status, 400, "Duplicate screenshot verification must be prevented");

  // 13. Invalid Venue Payment (> remaining)
  const badVenueRes = await req(`/api/admin/bookings/${booking.id}/venue-payment`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: 99999, paymentMethod: "Cash" }),
  });
  assert.equal(badVenueRes.status, 400);

  // 14. Valid Venue Final Payment & Updated Final Receipt PDF
  const remainingDue = verifiedBooking.remaining_amount;
  const venueRes = await req(`/api/admin/bookings/${booking.id}/venue-payment`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: remainingDue,
      paymentMethod: "Cash",
      generateReceipt: true,
    }),
  });
  assert.equal(venueRes.status, 200);
  const venueData = await venueRes.json();
  assert.equal(venueData.booking.remaining_amount, 0);
  assert.equal(venueData.booking.status, "Completed");
  assert.equal(venueData.receipt.invoice_type, "final_receipt");

  const receiptPdfRes = await req(`/api/admin/invoices/${venueData.receipt.id}/pdf`, {
    headers: authHeaders,
  });
  assert.equal(receiptPdfRes.status, 200);
  const receiptBytes = Buffer.from(await receiptPdfRes.arrayBuffer());
  assert.ok(receiptBytes.subarray(0, 5).toString("ascii") === "%PDF-");

  // 15. Cancelled Booking Frees Slots
  const cancelTestDate = "2026-12-21";
  const b2Res = await req("/api/public/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Cancel Test",
      whatsappNumber: "03112223344",
      facilityId: mainArena.id,
      bookingDate: cancelTestDate,
      startHour: 20,
      durationHours: 1,
    }),
  });
  assert.equal(b2Res.status, 201);
  const { booking: b2 } = await b2Res.json();

  const cancelRes = await req(`/api/admin/bookings/${b2.id}`, {
    method: "PATCH",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Cancelled", cancelledReason: "Rain" }),
  });
  assert.equal(cancelRes.status, 200);

  const availAfterCancel = await req(
    `/api/public/availability?facilityId=${mainArena.id}&date=${cancelTestDate}`
  );
  const availAfterData = await availAfterCancel.json();
  const slot20 = availAfterData.slots.find((s) => s.hour === 20);
  assert.equal(slot20.available, true, "Slot 20:00 must reopen after cancellation");

  // Cleanup test payment method & local test state so workspace starts clean
  await req(`/api/admin/payment-methods/${paymentMethod.id}`, {
    method: "DELETE",
    headers: authHeaders,
  });
  const localDataPath = path.join(process.cwd(), ".local-data");
  await fs.rm(localDataPath, { recursive: true, force: true });

  console.log("ALL 15 E2E VERIFICATION ASSERTIONS PASSED!");
}

main().catch((err) => {
  console.error("E2E Verification Failed:", err);
  process.exit(1);
});
