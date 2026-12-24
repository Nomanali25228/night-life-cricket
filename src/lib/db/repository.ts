import crypto from "crypto";
import { getTodayDateISO } from "@/lib/brand";
import {
  readLocalDb,
  readLocalStorageFile,
  withLocalLock,
  writeLocalDb,
  writeLocalStorageFile,
} from "@/lib/db/local-store";
import {
  getMongoDb,
  isMongoConfigured,
  isMongoDuplicateError,
  readMongoStoredFile,
  writeMongoStoredFile,
} from "@/lib/db/mongodb";
import {
  buildAdminBookingEmail,
  buildCustomerBookingEmail,
  sendEmailSafe,
} from "@/lib/email";
import { generateInvoicePdfBuffer } from "@/lib/pdf/invoice-pdf";
import { calculateBookingPrice, resolveHourRate } from "@/lib/pricing";
import {
  createSupabaseServiceClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import type {
  AdminSettings,
  BookingActivityLog,
  BookingRecord,
  BookingStatus,
  BookingWithDetails,
  ContactInquiry,
  Customer,
  DashboardMetrics,
  Facility,
  InquiryStatus,
  InvoiceRecord,
  InvoiceStatus,
  InvoiceType,
  NotificationRecord,
  PaymentMethodConfig,
  PaymentRecord,
  PaymentScreenshotRecord,
  PricingRule,
  RecordedPaymentMethod,
} from "@/types/domain";

function generateBookingCode(dateStr: string): string {
  const compact = dateStr.replace(/-/g, "");
  const rand = crypto.randomInt(1000, 9999);
  return `NLSC-${compact}-${rand}`;
}

function generateInvoiceNumber(): string {
  const compact = getTodayDateISO().replace(/-/g, "");
  const rand = crypto.randomInt(1000, 9999);
  return `INV-${compact}-${rand}`;
}

function getSlotDateAndHour(baseDate: string, rawHour: number) {
  const dayOffset = Math.floor(rawHour / 24);
  const hour = ((rawHour % 24) + 24) % 24;
  if (dayOffset === 0) {
    return { slotDate: baseDate, slotHour: hour };
  }
  const [y, m, d] = baseDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dayOffset));
  return { slotDate: dt.toISOString().slice(0, 10), slotHour: hour };
}

export async function getSettings(): Promise<AdminSettings> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const doc = await db
      .collection<AdminSettings>("admin_settings")
      .findOne({ id: 1 }, { projection: { _id: 0 } });
    if (doc) return doc;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("admin_settings")
      .select("*")
      .eq("id", 1)
      .single();
    if (!error && data) return data as AdminSettings;
  }
  const db = await readLocalDb();
  return db.admin_settings;
}

export async function updateSettings(
  patch: Partial<Omit<AdminSettings, "id" | "updated_at">>
): Promise<AdminSettings> {
  const updatedAt = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const updated = await db
      .collection<AdminSettings>("admin_settings")
      .findOneAndUpdate(
        { id: 1 },
        { $set: { ...patch, updated_at: updatedAt } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    if (!updated) throw new Error("Failed to update admin settings");
    return updated;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("admin_settings")
      .update({ ...patch, updated_at: updatedAt })
      .eq("id", 1)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as AdminSettings;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.admin_settings = {
      ...db.admin_settings,
      ...patch,
      updated_at: updatedAt,
    };
    await writeLocalDb(db);
    return db.admin_settings;
  });
}

export async function listFacilities(options?: {
  includeInactive?: boolean;
}): Promise<Facility[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const query = options?.includeInactive ? {} : { is_active: true };
    return db
      .collection<Facility>("facilities")
      .find(query, { projection: { _id: 0 } })
      .sort({ sort_order: 1, created_at: 1 })
      .toArray();
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    let query = supabase
      .from("facilities")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (!options?.includeInactive) {
      query = query.eq("is_active", true);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []) as Facility[];
  }
  const db = await readLocalDb();
  return db.facilities
    .filter((f) => options?.includeInactive || f.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export async function createFacility(
  input: Omit<Facility, "id" | "created_at" | "updated_at">
): Promise<Facility> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const created: Facility = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await db.collection<Facility>("facilities").insertOne({ ...created });
    return created;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("facilities")
      .insert({ ...input, created_at: now, updated_at: now })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Facility;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const created: Facility = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    db.facilities.push(created);
    await writeLocalDb(db);
    return created;
  });
}

export async function updateFacility(
  id: string,
  patch: Partial<Omit<Facility, "id" | "created_at" | "updated_at">>
): Promise<Facility> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const updated = await db
      .collection<Facility>("facilities")
      .findOneAndUpdate(
        { id },
        { $set: { ...patch, updated_at: now } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    if (!updated) throw new Error("Facility not found");
    return updated;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("facilities")
      .update({ ...patch, updated_at: now })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Facility;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const idx = db.facilities.findIndex((f) => f.id === id);
    if (idx === -1) throw new Error("Facility not found");
    db.facilities[idx] = { ...db.facilities[idx], ...patch, updated_at: now };
    await writeLocalDb(db);
    return db.facilities[idx];
  });
}

export async function listPricingRules(
  facilityId?: string
): Promise<PricingRule[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const query = facilityId ? { facility_id: facilityId } : {};
    return db
      .collection<PricingRule>("pricing")
      .find(query, { projection: { _id: 0 } })
      .sort({ priority: -1 })
      .toArray();
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    let q = supabase
      .from("pricing")
      .select("*")
      .order("priority", { ascending: false });
    if (facilityId) q = q.eq("facility_id", facilityId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data || []) as PricingRule[];
  }
  const db = await readLocalDb();
  return db.pricing
    .filter((r) => !facilityId || r.facility_id === facilityId)
    .sort((a, b) => b.priority - a.priority);
}

export async function createPricingRule(
  input: Omit<PricingRule, "id" | "created_at" | "updated_at">
): Promise<PricingRule> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const rule: PricingRule = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await db.collection<PricingRule>("pricing").insertOne({ ...rule });
    return rule;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("pricing")
      .insert({ ...input, created_at: now, updated_at: now })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as PricingRule;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const rule: PricingRule = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    db.pricing.push(rule);
    await writeLocalDb(db);
    return rule;
  });
}

export async function updatePricingRule(
  id: string,
  patch: Partial<Omit<PricingRule, "id" | "created_at" | "updated_at">>
): Promise<PricingRule> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const updated = await db
      .collection<PricingRule>("pricing")
      .findOneAndUpdate(
        { id },
        { $set: { ...patch, updated_at: now } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    if (!updated) throw new Error("Pricing rule not found");
    return updated;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("pricing")
      .update({ ...patch, updated_at: now })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as PricingRule;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const idx = db.pricing.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error("Pricing rule not found");
    db.pricing[idx] = { ...db.pricing[idx], ...patch, updated_at: now };
    await writeLocalDb(db);
    return db.pricing[idx];
  });
}

export async function deletePricingRule(id: string): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection("pricing").deleteOne({ id });
    return;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { error } = await supabase.from("pricing").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await withLocalLock(async () => {
    const db = await readLocalDb();
    db.pricing = db.pricing.filter((r) => r.id !== id);
    await writeLocalDb(db);
  });
}

export interface SlotAvailabilityItem {
  hour: number;
  available: boolean;
  isBlocked: boolean;
  rate: number;
  ruleName: string;
}

export async function getSlotAvailability(
  facilityId: string,
  dateStr: string
): Promise<{
  facility: Facility;
  settings: AdminSettings;
  slots: SlotAvailabilityItem[];
}> {
  const [facilities, rules, settings] = await Promise.all([
    listFacilities({ includeInactive: false }),
    listPricingRules(facilityId),
    getSettings(),
  ]);

  const facility = facilities.find((f) => f.id === facilityId);
  if (!facility) {
    throw new Error("Facility not found");
  }

  const occupiedHours = new Map<number, { isBlocked: boolean }>();

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const rows = await db
      .collection("time_slots")
      .find(
        { facility_id: facilityId, slot_date: dateStr },
        { projection: { _id: 0, start_hour: 1, is_blocked: 1 } }
      )
      .toArray();
    for (const row of rows) {
      occupiedHours.set(Number(row.start_hour), {
        isBlocked: Boolean(row.is_blocked),
      });
    }
  } else if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("time_slots")
      .select("start_hour, is_blocked")
      .eq("facility_id", facilityId)
      .eq("slot_date", dateStr);
    if (error) throw new Error(error.message);
    for (const row of data || []) {
      occupiedHours.set(row.start_hour, { isBlocked: Boolean(row.is_blocked) });
    }
  } else {
    const db = await readLocalDb();
    for (const row of db.time_slots) {
      if (row.facility_id === facilityId && row.slot_date === dateStr) {
        occupiedHours.set(row.start_hour, { isBlocked: row.is_blocked });
      }
    }
  }

  const start = Math.max(0, Math.min(23, settings.opening_hour));
  const end = Math.max(start + 1, Math.min(24, settings.closing_hour));
  const slots: SlotAvailabilityItem[] = [];

  for (let hour = start; hour < end; hour++) {
    const occ = occupiedHours.get(hour);
    const { rate, ruleName } = resolveHourRate(facility, rules, dateStr, hour);
    slots.push({
      hour,
      available: !occ && facility.is_booking_enabled && !facility.is_coming_soon,
      isBlocked: Boolean(occ?.isBlocked),
      rate,
      ruleName,
    });
  }

  return { facility, settings, slots };
}

export async function toggleSlotBlock(params: {
  facilityId: string;
  dateStr: string;
  hour: number;
  block: boolean;
  reason?: string;
}): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    if (params.block) {
      try {
        await db.collection("time_slots").insertOne({
          id: crypto.randomUUID(),
          facility_id: params.facilityId,
          booking_id: null,
          slot_date: params.dateStr,
          start_hour: params.hour,
          end_hour: params.hour + 1,
          is_blocked: true,
          block_reason: params.reason || "Blocked by admin",
          created_at: new Date().toISOString(),
        });
      } catch (err) {
        if (isMongoDuplicateError(err)) {
          throw new Error("Slot is already booked or blocked");
        }
        throw err;
      }
    } else {
      await db.collection("time_slots").deleteOne({
        facility_id: params.facilityId,
        slot_date: params.dateStr,
        start_hour: params.hour,
        is_blocked: true,
      });
    }
    return;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    if (params.block) {
      const { error } = await supabase.from("time_slots").insert({
        facility_id: params.facilityId,
        booking_id: null,
        slot_date: params.dateStr,
        start_hour: params.hour,
        end_hour: params.hour + 1,
        is_blocked: true,
        block_reason: params.reason || "Blocked by admin",
      });
      if (error) throw new Error("Slot is already booked or blocked");
    } else {
      const { error } = await supabase
        .from("time_slots")
        .delete()
        .eq("facility_id", params.facilityId)
        .eq("slot_date", params.dateStr)
        .eq("start_hour", params.hour)
        .eq("is_blocked", true);
      if (error) throw new Error(error.message);
    }
    return;
  }

  await withLocalLock(async () => {
    const db = await readLocalDb();
    const existingIdx = db.time_slots.findIndex(
      (s) =>
        s.facility_id === params.facilityId &&
        s.slot_date === params.dateStr &&
        s.start_hour === params.hour
    );

    if (params.block) {
      if (existingIdx !== -1) {
        throw new Error("Slot is already booked or blocked");
      }
      db.time_slots.push({
        id: crypto.randomUUID(),
        facility_id: params.facilityId,
        booking_id: null,
        slot_date: params.dateStr,
        start_hour: params.hour,
        end_hour: params.hour + 1,
        is_blocked: true,
        block_reason: params.reason || "Blocked by admin",
        created_at: new Date().toISOString(),
      });
    } else if (existingIdx !== -1 && db.time_slots[existingIdx].is_blocked) {
      db.time_slots.splice(existingIdx, 1);
    }
    await writeLocalDb(db);
  });
}

export async function createBooking(input: {
  fullName: string;
  whatsappNumber: string;
  email?: string;
  facilityId: string;
  bookingDate: string;
  startHour: number;
  durationHours: number;
  notes?: string;
}): Promise<BookingWithDetails> {
  const [facilities, rules, settings] = await Promise.all([
    listFacilities({ includeInactive: false }),
    listPricingRules(input.facilityId),
    getSettings(),
  ]);

  const facility = facilities.find((f) => f.id === input.facilityId);
  if (!facility) {
    throw new Error("Selected facility does not exist.");
  }
  if (!facility.is_active || facility.is_coming_soon || !facility.is_booking_enabled) {
    throw new Error("Booking is currently unavailable for the selected facility.");
  }
  if (input.durationHours < 1 || input.durationHours > 12) {
    throw new Error("Booking duration must be between 1 and 12 hours.");
  }
  if (input.startHour < 0 || input.startHour > 23) {
    throw new Error("Invalid start time slot.");
  }
  if (input.startHour + input.durationHours > settings.closing_hour) {
    throw new Error(
      `Selected duration exceeds arena closing hour (${settings.closing_hour}:00).`
    );
  }

  // Server-side authoritative pricing calculation (protects against client tampering)
  const priceResult = calculateBookingPrice(
    facility,
    rules,
    input.bookingDate,
    input.startHour,
    input.durationHours
  );

  const bookingCode = generateBookingCode(input.bookingDate);
  let bookingId = "";

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const now = new Date().toISOString();
    bookingId = crypto.randomUUID();

    const slotDocs = [];
    for (let offset = 0; offset < input.durationHours; offset++) {
      const { slotDate, slotHour } = getSlotDateAndHour(
        input.bookingDate,
        input.startHour + offset
      );
      slotDocs.push({
        id: crypto.randomUUID(),
        facility_id: facility.id,
        booking_id: bookingId,
        slot_date: slotDate,
        start_hour: slotHour,
        end_hour: slotHour + 1,
        is_blocked: false,
        block_reason: null,
        created_at: now,
      });
    }

    try {
      await db.collection("time_slots").insertMany(slotDocs, { ordered: true });
    } catch (err) {
      await db.collection("time_slots").deleteMany({ booking_id: bookingId });
      if (isMongoDuplicateError(err)) {
        throw new Error(
          "One or more selected time slots have already been booked. Please pick another slot."
        );
      }
      throw err;
    }

    try {
      const whatsappTrim = input.whatsappNumber.trim();
      const emailTrim = input.email?.trim() || null;
      const existingCustomer = await db
        .collection<Customer>("customers")
        .findOne({ whatsapp_number: whatsappTrim }, { projection: { _id: 0 } });

      let customerId: string;
      if (!existingCustomer) {
        customerId = crypto.randomUUID();
        const newCustomer: Customer = {
          id: customerId,
          full_name: input.fullName.trim(),
          whatsapp_number: whatsappTrim,
          email: emailTrim,
          created_at: now,
          updated_at: now,
        };
        await db.collection<Customer>("customers").insertOne(newCustomer);
      } else {
        customerId = existingCustomer.id;
        await db.collection<Customer>("customers").updateOne(
          { id: customerId },
          {
            $set: {
              full_name: input.fullName.trim(),
              ...(emailTrim ? { email: emailTrim } : {}),
              updated_at: now,
            },
          }
        );
      }

      const newBooking: BookingRecord = {
        id: bookingId,
        booking_code: bookingCode,
        customer_id: customerId,
        facility_id: facility.id,
        facility_name_snapshot: facility.name,
        booking_date: input.bookingDate,
        start_hour: input.startHour,
        duration_hours: input.durationHours,
        end_hour: input.startHour + input.durationHours,
        hourly_rate_snapshot: priceResult.effectiveHourlyRate,
        total_amount: priceResult.totalAmount,
        advance_required: 0,
        advance_paid: 0,
        venue_paid: 0,
        remaining_amount: priceResult.totalAmount,
        status: "New Booking",
        notes: input.notes?.trim() || null,
        cancelled_reason: null,
        created_at: now,
        updated_at: now,
      };
      await db.collection<BookingRecord>("bookings").insertOne({ ...newBooking });

      await Promise.all([
        db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
          id: crypto.randomUUID(),
          booking_id: bookingId,
          actor: "customer",
          action: "Booking Created",
          details: {
            booking_code: bookingCode,
            facility: facility.name,
            booking_date: input.bookingDate,
            start_hour: input.startHour,
            duration_hours: input.durationHours,
            total_amount: priceResult.totalAmount,
          },
          created_at: now,
        }),
        db.collection<NotificationRecord>("notifications").insertOne({
          id: crypto.randomUUID(),
          booking_id: bookingId,
          channel: "admin_alert",
          recipient: "admin",
          subject: `New Booking: ${bookingCode}`,
          message: `${input.fullName.trim()} booked ${facility.name} on ${input.bookingDate} for ${input.durationHours} hour(s).`,
          status: "recorded",
          error_message: null,
          created_at: now,
        }),
      ]);
    } catch (err) {
      await db.collection("time_slots").deleteMany({ booking_id: bookingId });
      throw err;
    }
  } else if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase.rpc("create_booking_atomic", {
      p_booking_code: bookingCode,
      p_full_name: input.fullName.trim(),
      p_whatsapp_number: input.whatsappNumber.trim(),
      p_email: input.email?.trim() || null,
      p_facility_id: facility.id,
      p_booking_date: input.bookingDate,
      p_start_hour: input.startHour,
      p_duration_hours: input.durationHours,
      p_hourly_rate: priceResult.effectiveHourlyRate,
      p_total_amount: priceResult.totalAmount,
      p_notes: input.notes?.trim() || null,
    });

    if (error) {
      if (error.message.includes("SLOT_CONFLICT")) {
        throw new Error(
          "One or more selected time slots have already been booked. Please pick another slot."
        );
      }
      throw new Error(error.message);
    }

    bookingId = (data as { booking_id: string }).booking_id;
  } else {
    bookingId = await withLocalLock(async () => {
      const db = await readLocalDb();
      const now = new Date().toISOString();

      // Verify atomic slot availability before mutating anything
      const slotsToInsert = [];
      for (let offset = 0; offset < input.durationHours; offset++) {
        const { slotDate, slotHour } = getSlotDateAndHour(
          input.bookingDate,
          input.startHour + offset
        );
        const conflict = db.time_slots.some(
          (s) =>
            s.facility_id === facility.id &&
            s.slot_date === slotDate &&
            s.start_hour === slotHour
        );
        if (conflict) {
          throw new Error(
            "One or more selected time slots have already been booked. Please pick another slot."
          );
        }
        slotsToInsert.push({ slotDate, slotHour });
      }

      let customer = db.customers.find(
        (c) => c.whatsapp_number === input.whatsappNumber.trim()
      );
      if (!customer) {
        customer = {
          id: crypto.randomUUID(),
          full_name: input.fullName.trim(),
          whatsapp_number: input.whatsappNumber.trim(),
          email: input.email?.trim() || null,
          created_at: now,
          updated_at: now,
        };
        db.customers.push(customer);
      } else {
        customer.full_name = input.fullName.trim();
        if (input.email?.trim()) customer.email = input.email.trim();
        customer.updated_at = now;
      }

      const newBooking: BookingRecord = {
        id: crypto.randomUUID(),
        booking_code: bookingCode,
        customer_id: customer.id,
        facility_id: facility.id,
        facility_name_snapshot: facility.name,
        booking_date: input.bookingDate,
        start_hour: input.startHour,
        duration_hours: input.durationHours,
        end_hour: input.startHour + input.durationHours,
        hourly_rate_snapshot: priceResult.effectiveHourlyRate,
        total_amount: priceResult.totalAmount,
        advance_required: 0,
        advance_paid: 0,
        venue_paid: 0,
        remaining_amount: priceResult.totalAmount,
        status: "New Booking",
        notes: input.notes?.trim() || null,
        cancelled_reason: null,
        created_at: now,
        updated_at: now,
      };
      db.bookings.push(newBooking);

      for (const slot of slotsToInsert) {
        db.time_slots.push({
          id: crypto.randomUUID(),
          facility_id: facility.id,
          booking_id: newBooking.id,
          slot_date: slot.slotDate,
          start_hour: slot.slotHour,
          end_hour: slot.slotHour + 1,
          is_blocked: false,
          block_reason: null,
          created_at: now,
        });
      }

      db.booking_activity_logs.push({
        id: crypto.randomUUID(),
        booking_id: newBooking.id,
        actor: "customer",
        action: "Booking Created",
        details: {
          booking_code: bookingCode,
          facility: facility.name,
          booking_date: input.bookingDate,
          start_hour: input.startHour,
          duration_hours: input.durationHours,
          total_amount: priceResult.totalAmount,
        },
        created_at: now,
      });

      db.notifications.push({
        id: crypto.randomUUID(),
        booking_id: newBooking.id,
        channel: "admin_alert",
        recipient: "admin",
        subject: `New Booking: ${bookingCode}`,
        message: `${input.fullName.trim()} booked ${facility.name} on ${input.bookingDate} for ${input.durationHours} hour(s).`,
        status: "recorded",
        error_message: null,
        created_at: now,
      });

      await writeLocalDb(db);
      return newBooking.id;
    });
  }

  const fullBooking = await getBookingById(bookingId);
  if (!fullBooking) throw new Error("Failed to load created booking");

  // Dispatch email notifications (non-blocking for booking creation)
  if (settings.email_notifications_enabled) {
    if (input.email?.trim()) {
      const customerMail = buildCustomerBookingEmail({
        clubName: settings.club_name,
        customerName: input.fullName.trim(),
        bookingCode,
        facilityName: facility.name,
        sportType: facility.sport_type,
        bookingDate: input.bookingDate,
        startHour: input.startHour,
        durationHours: input.durationHours,
        hourlyRate: priceResult.effectiveHourlyRate,
        totalAmount: priceResult.totalAmount,
        currencySymbol: settings.currency_symbol || "Rs.",
        openingHour: settings.opening_hour,
        closingHour: settings.closing_hour,
        whatsappNumber: settings.whatsapp_number,
        notes: input.notes?.trim() || null,
      });
      const res = await sendEmailSafe({
        to: input.email.trim(),
        subject: customerMail.subject,
        text: customerMail.text,
        html: customerMail.html,
      });
      await recordNotification({
        booking_id: bookingId,
        channel: "email",
        recipient: input.email.trim(),
        subject: `Booking Confirmation (${bookingCode})`,
        message: `Email confirmation for ${bookingCode}`,
        status: res.status,
        error_message: res.error || null,
      });
    }

    const adminEmail =
      process.env.ADMIN_NOTIFICATION_EMAIL ||
      settings.contact_email ||
      process.env.SMTP_USER ||
      process.env.GMAIL_USER;
    if (adminEmail) {
      const adminMail = buildAdminBookingEmail({
        clubName: settings.club_name,
        bookingCode,
        customerName: input.fullName.trim(),
        customerWhatsapp: input.whatsappNumber.trim(),
        customerEmail: input.email?.trim() || null,
        facilityName: facility.name,
        bookingDate: input.bookingDate,
        startHour: input.startHour,
        durationHours: input.durationHours,
        hourlyRate: priceResult.effectiveHourlyRate,
        totalAmount: priceResult.totalAmount,
        currencySymbol: settings.currency_symbol || "Rs.",
        notes: input.notes?.trim() || null,
      });
      const res = await sendEmailSafe({
        to: adminEmail,
        subject: adminMail.subject,
        text: adminMail.text,
        html: adminMail.html,
      });
      await recordNotification({
        booking_id: bookingId,
        channel: "email",
        recipient: adminEmail,
        subject: `Admin Alert (${bookingCode})`,
        message: `Admin email alert for ${bookingCode}`,
        status: res.status,
        error_message: res.error || null,
      });
    }
  }

  return fullBooking;
}

export async function recordNotification(
  input: Omit<NotificationRecord, "id" | "created_at">
): Promise<NotificationRecord> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const rec: NotificationRecord = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
    };
    await db.collection<NotificationRecord>("notifications").insertOne({ ...rec });
    return rec;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("notifications")
      .insert({ ...input, created_at: now })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as NotificationRecord;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const rec: NotificationRecord = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
    };
    db.notifications.push(rec);
    await writeLocalDb(db);
    return rec;
  });
}

export async function listNotifications(limit = 50): Promise<NotificationRecord[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    return db
      .collection<NotificationRecord>("notifications")
      .find({}, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data || []) as NotificationRecord[];
  }
  const db = await readLocalDb();
  return [...db.notifications]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function getBookingById(
  id: string
): Promise<BookingWithDetails | null> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const booking = await db
      .collection<BookingRecord>("bookings")
      .findOne({ id }, { projection: { _id: 0 } });
    if (!booking) return null;

    const [customer, facility, invoices, payments, screenshots, activity_logs] =
      await Promise.all([
        db
          .collection<Customer>("customers")
          .findOne({ id: booking.customer_id }, { projection: { _id: 0 } }),
        db
          .collection<Facility>("facilities")
          .findOne({ id: booking.facility_id }, { projection: { _id: 0 } }),
        db
          .collection<InvoiceRecord>("invoices")
          .find({ booking_id: id }, { projection: { _id: 0 } })
          .sort({ version: -1 })
          .toArray(),
        db
          .collection<PaymentRecord>("payments")
          .find({ booking_id: id }, { projection: { _id: 0 } })
          .sort({ created_at: -1 })
          .toArray(),
        db
          .collection<PaymentScreenshotRecord>("payment_screenshots")
          .find({ booking_id: id }, { projection: { _id: 0 } })
          .sort({ created_at: -1 })
          .toArray(),
        db
          .collection<BookingActivityLog>("booking_activity_logs")
          .find({ booking_id: id }, { projection: { _id: 0 } })
          .sort({ created_at: -1 })
          .toArray(),
      ]);

    return {
      ...booking,
      customer: customer!,
      facility: facility || undefined,
      invoices,
      payments,
      screenshots,
      activity_logs,
    };
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data: booking, error } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !booking) return null;

    const [custRes, facRes, invRes, payRes, ssRes, logRes] = await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("id", booking.customer_id)
        .single(),
      supabase
        .from("facilities")
        .select("*")
        .eq("id", booking.facility_id)
        .single(),
      supabase
        .from("invoices")
        .select("*")
        .eq("booking_id", id)
        .order("version", { ascending: false }),
      supabase
        .from("payments")
        .select("*")
        .eq("booking_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("payment_screenshots")
        .select("*")
        .eq("booking_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("booking_activity_logs")
        .select("*")
        .eq("booking_id", id)
        .order("created_at", { ascending: false }),
    ]);

    return {
      ...(booking as BookingRecord),
      customer: custRes.data as Customer,
      facility: (facRes.data as Facility) || undefined,
      invoices: (invRes.data || []) as InvoiceRecord[],
      payments: (payRes.data || []) as PaymentRecord[],
      screenshots: (ssRes.data || []) as PaymentScreenshotRecord[],
      activity_logs: (logRes.data || []) as BookingActivityLog[],
    };
  }

  const db = await readLocalDb();
  const booking = db.bookings.find((b) => b.id === id);
  if (!booking) return null;
  const customer = db.customers.find((c) => c.id === booking.customer_id)!;
  const facility = db.facilities.find((f) => f.id === booking.facility_id);
  return {
    ...booking,
    customer,
    facility,
    invoices: db.invoices
      .filter((i) => i.booking_id === id)
      .sort((a, b) => b.version - a.version),
    payments: db.payments
      .filter((p) => p.booking_id === id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    screenshots: db.payment_screenshots
      .filter((s) => s.booking_id === id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    activity_logs: db.booking_activity_logs
      .filter((l) => l.booking_id === id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function listBookings(filters?: {
  view?: "all" | "today" | "upcoming";
  search?: string;
  date?: string;
  facilityId?: string;
  status?: string;
}): Promise<BookingWithDetails[]> {
  const today = getTodayDateISO();
  let all: BookingWithDetails[] = [];

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const [bRows, cRows, iRows, pRows, sRows, lRows] = await Promise.all([
      db
        .collection<BookingRecord>("bookings")
        .find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 })
        .toArray(),
      db.collection<Customer>("customers").find({}, { projection: { _id: 0 } }).toArray(),
      db
        .collection<InvoiceRecord>("invoices")
        .find({}, { projection: { _id: 0 } })
        .sort({ version: -1 })
        .toArray(),
      db
        .collection<PaymentRecord>("payments")
        .find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 })
        .toArray(),
      db
        .collection<PaymentScreenshotRecord>("payment_screenshots")
        .find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 })
        .toArray(),
      db
        .collection<BookingActivityLog>("booking_activity_logs")
        .find({}, { projection: { _id: 0 } })
        .sort({ created_at: -1 })
        .toArray(),
    ]);

    const customerMap = new Map(cRows.map((c) => [c.id, c]));
    all = bRows.map((b) => ({
      ...b,
      customer: customerMap.get(b.customer_id)!,
      invoices: iRows.filter((i) => i.booking_id === b.id),
      payments: pRows.filter((p) => p.booking_id === b.id),
      screenshots: sRows.filter((s) => s.booking_id === b.id),
      activity_logs: lRows.filter((l) => l.booking_id === b.id),
    }));
  } else if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const [bRes, cRes, iRes, pRes, sRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("customers").select("*"),
      supabase
        .from("invoices")
        .select("*")
        .order("version", { ascending: false }),
      supabase
        .from("payments")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("payment_screenshots")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (bRes.error) throw new Error(bRes.error.message);
    const customerMap = new Map(
      (cRes.data || []).map((c: Customer) => [c.id, c])
    );

    all = (bRes.data || []).map((b: BookingRecord) => ({
      ...b,
      customer: customerMap.get(b.customer_id)!,
      invoices: ((iRes.data || []) as InvoiceRecord[]).filter(
        (i) => i.booking_id === b.id
      ),
      payments: ((pRes.data || []) as PaymentRecord[]).filter(
        (p) => p.booking_id === b.id
      ),
      screenshots: ((sRes.data || []) as PaymentScreenshotRecord[]).filter(
        (s) => s.booking_id === b.id
      ),
      activity_logs: [],
    }));
  } else {
    const db = await readLocalDb();
    const customerMap = new Map(db.customers.map((c) => [c.id, c]));
    all = [...db.bookings]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((b) => ({
        ...b,
        customer: customerMap.get(b.customer_id)!,
        invoices: db.invoices
          .filter((i) => i.booking_id === b.id)
          .sort((a, c) => c.version - a.version),
        payments: db.payments
          .filter((p) => p.booking_id === b.id)
          .sort((a, c) => c.created_at.localeCompare(a.created_at)),
        screenshots: db.payment_screenshots
          .filter((s) => s.booking_id === b.id)
          .sort((a, c) => c.created_at.localeCompare(a.created_at)),
        activity_logs: db.booking_activity_logs
          .filter((l) => l.booking_id === b.id)
          .sort((a, c) => c.created_at.localeCompare(a.created_at)),
      }));
  }

  return all.filter((b) => {
    if (filters?.view === "today" && b.booking_date !== today) return false;
    if (
      filters?.view === "upcoming" &&
      (b.booking_date < today || b.status === "Cancelled" || b.status === "Completed")
    ) {
      return false;
    }
    if (filters?.date && b.booking_date !== filters.date) return false;
    if (filters?.facilityId && b.facility_id !== filters.facilityId) return false;
    if (filters?.status && filters.status !== "ALL" && b.status !== filters.status) {
      return false;
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      const matchCode = b.booking_code.toLowerCase().includes(q);
      const matchName = b.customer?.full_name.toLowerCase().includes(q);
      const matchPhone = b.customer?.whatsapp_number.toLowerCase().includes(q);
      if (!matchCode && !matchName && !matchPhone) return false;
    }
    return true;
  });
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const bookings = await listBookings();
  const today = getTodayDateISO();

  const nonCancelled = bookings.filter((b) => b.status !== "Cancelled");

  return {
    totalBookings: bookings.length,
    todayBookings: nonCancelled.filter((b) => b.booking_date === today).length,
    upcomingBookings: nonCancelled.filter(
      (b) => b.booking_date >= today && b.status !== "Completed"
    ).length,
    pendingInvoices: nonCancelled.filter((b) => b.status === "New Booking").length,
    advancePaymentsAwaiting: nonCancelled
      .filter((b) =>
        ["Invoice Created", "Invoice Sent", "Advance Awaiting", "Screenshot Received"].includes(
          b.status
        )
      )
      .reduce((acc, b) => acc + Math.max(0, b.advance_required - b.advance_paid), 0),
    advancePaymentsReceived: nonCancelled.reduce(
      (acc, b) => acc + Number(b.advance_paid || 0),
      0
    ),
    remainingPayments: nonCancelled.reduce(
      (acc, b) => acc + Number(b.remaining_amount || 0),
      0
    ),
    totalRevenue: nonCancelled.reduce(
      (acc, b) => acc + Number(b.advance_paid || 0) + Number(b.venue_paid || 0),
      0
    ),
  };
}

export async function updateBookingDetails(
  bookingId: string,
  params: {
    status?: BookingStatus;
    notes?: string;
    cancelledReason?: string;
    bookingDate?: string;
    startHour?: number;
    durationHours?: number;
    actor: string;
  }
): Promise<BookingWithDetails> {
  const existing = await getBookingById(bookingId);
  if (!existing) throw new Error("Booking not found");

  // Cancellation path frees time slots atomically
  if (params.status === "Cancelled" && existing.status !== "Cancelled") {
    if (isMongoConfigured()) {
      const db = await getMongoDb();
      const now = new Date().toISOString();
      const reason = params.cancelledReason || "Cancelled by admin";
      await db.collection("bookings").updateOne(
        { id: bookingId },
        {
          $set: {
            status: "Cancelled",
            cancelled_reason: reason,
            updated_at: now,
          },
        }
      );
      await db.collection("time_slots").deleteMany({ booking_id: bookingId });
      await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
        id: crypto.randomUUID(),
        booking_id: bookingId,
        actor: params.actor,
        action: "Booking Cancelled",
        details: { reason },
        created_at: now,
      });
    } else if (isSupabaseConfigured()) {
      const supabase = createSupabaseServiceClient();
      const { error } = await supabase.rpc("cancel_booking_atomic", {
        p_booking_id: bookingId,
        p_reason: params.cancelledReason || "Cancelled by admin",
        p_actor: params.actor,
      });
      if (error) throw new Error(error.message);
    } else {
      await withLocalLock(async () => {
        const db = await readLocalDb();
        const b = db.bookings.find((x) => x.id === bookingId);
        if (!b) throw new Error("Booking not found");
        b.status = "Cancelled";
        b.cancelled_reason = params.cancelledReason || "Cancelled by admin";
        b.updated_at = new Date().toISOString();
        db.time_slots = db.time_slots.filter((s) => s.booking_id !== bookingId);
        db.booking_activity_logs.push({
          id: crypto.randomUUID(),
          booking_id: bookingId,
          actor: params.actor,
          action: "Booking Cancelled",
          details: { reason: b.cancelled_reason },
          created_at: b.updated_at,
        });
        await writeLocalDb(db);
      });
    }
    return (await getBookingById(bookingId))!;
  }

  const slotChanged =
    (params.bookingDate && params.bookingDate !== existing.booking_date) ||
    (params.startHour !== undefined && params.startHour !== existing.start_hour) ||
    (params.durationHours !== undefined &&
      params.durationHours !== existing.duration_hours);

  const reactivatingFromCancelled =
    existing.status === "Cancelled" &&
    Boolean(params.status && params.status !== "Cancelled");

  const needsSlotReservation =
    (slotChanged && existing.status !== "Cancelled") ||
    reactivatingFromCancelled;

  const newDate = params.bookingDate || existing.booking_date;
  const newStart =
    params.startHour !== undefined ? params.startHour : existing.start_hour;
  const newDuration =
    params.durationHours !== undefined
      ? params.durationHours
      : existing.duration_hours;

  const durationChanged = newDuration !== existing.duration_hours;
  const updatedTotal = durationChanged
    ? Math.round(existing.hourly_rate_snapshot * newDuration * 100) / 100
    : existing.total_amount;
  const updatedRemaining = Math.max(
    0,
    updatedTotal - existing.advance_paid - existing.venue_paid
  );

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const now = new Date().toISOString();

    if (needsSlotReservation) {
      const oldSlots = await db
        .collection("time_slots")
        .find({ booking_id: bookingId }, { projection: { _id: 0 } })
        .toArray();
      await db.collection("time_slots").deleteMany({ booking_id: bookingId });

      const newRows = [];
      for (let i = 0; i < newDuration; i++) {
        const { slotDate, slotHour } = getSlotDateAndHour(newDate, newStart + i);
        newRows.push({
          id: crypto.randomUUID(),
          facility_id: existing.facility_id,
          booking_id: bookingId,
          slot_date: slotDate,
          start_hour: slotHour,
          end_hour: slotHour + 1,
          is_blocked: false,
          block_reason: null,
          created_at: now,
        });
      }
      try {
        await db.collection("time_slots").insertMany(newRows, { ordered: true });
      } catch (err) {
        await db.collection("time_slots").deleteMany({ booking_id: bookingId });
        if (oldSlots.length > 0) {
          await db.collection("time_slots").insertMany(oldSlots);
        }
        if (isMongoDuplicateError(err)) {
          throw new Error("Target time slots are already occupied.");
        }
        throw err;
      }
    }

    const updatePayload: Record<string, unknown> = { updated_at: now };
    if (params.status) updatePayload.status = params.status;
    if (params.notes !== undefined) updatePayload.notes = params.notes;
    if (slotChanged || durationChanged) {
      updatePayload.booking_date = newDate;
      updatePayload.start_hour = newStart;
      updatePayload.duration_hours = newDuration;
      updatePayload.end_hour = newStart + newDuration;
      updatePayload.total_amount = updatedTotal;
      updatePayload.remaining_amount = updatedRemaining;
    }

    await db
      .collection("bookings")
      .updateOne({ id: bookingId }, { $set: updatePayload });
    await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
      id: crypto.randomUUID(),
      booking_id: bookingId,
      actor: params.actor,
      action: params.status ? `Status Updated: ${params.status}` : "Booking Edited",
      details: {
        status: params.status,
        booking_date: newDate,
        start_hour: newStart,
        duration_hours: newDuration,
      },
      created_at: now,
    });

    return (await getBookingById(bookingId))!;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    if (needsSlotReservation) {
      // Remove current slots, verify/insert new slots, rollback on conflict
      const oldSlotsRes = await supabase
        .from("time_slots")
        .select("*")
        .eq("booking_id", bookingId);
      await supabase.from("time_slots").delete().eq("booking_id", bookingId);

      const newRows = [];
      for (let i = 0; i < newDuration; i++) {
        const { slotDate, slotHour } = getSlotDateAndHour(newDate, newStart + i);
        newRows.push({
          facility_id: existing.facility_id,
          booking_id: bookingId,
          slot_date: slotDate,
          start_hour: slotHour,
          end_hour: slotHour + 1,
          is_blocked: false,
        });
      }
      const { error: insertErr } = await supabase
        .from("time_slots")
        .insert(newRows);
      if (insertErr) {
        if (oldSlotsRes.data?.length) {
          await supabase.from("time_slots").insert(oldSlotsRes.data);
        }
        throw new Error("Target time slots are already occupied.");
      }
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (params.status) updatePayload.status = params.status;
    if (params.notes !== undefined) updatePayload.notes = params.notes;
    if (slotChanged || durationChanged) {
      updatePayload.booking_date = newDate;
      updatePayload.start_hour = newStart;
      updatePayload.duration_hours = newDuration;
      updatePayload.end_hour = newStart + newDuration;
      updatePayload.total_amount = updatedTotal;
      updatePayload.remaining_amount = updatedRemaining;
    }

    const { error } = await supabase
      .from("bookings")
      .update(updatePayload)
      .eq("id", bookingId);
    if (error) throw new Error(error.message);

    await supabase.from("booking_activity_logs").insert({
      booking_id: bookingId,
      actor: params.actor,
      action: params.status ? `Status Updated: ${params.status}` : "Booking Edited",
      details: { ...params },
    });

    return (await getBookingById(bookingId))!;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const b = db.bookings.find((x) => x.id === bookingId);
    if (!b) throw new Error("Booking not found");
    const now = new Date().toISOString();

    if (needsSlotReservation) {
      const targetSlots = [];
      for (let i = 0; i < newDuration; i++) {
        const { slotDate, slotHour } = getSlotDateAndHour(newDate, newStart + i);
        const conflict = db.time_slots.some(
          (s) =>
            s.facility_id === b.facility_id &&
            s.slot_date === slotDate &&
            s.start_hour === slotHour &&
            s.booking_id !== bookingId
        );
        if (conflict) {
          throw new Error("Target time slots are already occupied.");
        }
        targetSlots.push({ slotDate, slotHour });
      }
      db.time_slots = db.time_slots.filter((s) => s.booking_id !== bookingId);
      for (const s of targetSlots) {
        db.time_slots.push({
          id: crypto.randomUUID(),
          facility_id: b.facility_id,
          booking_id: b.id,
          slot_date: s.slotDate,
          start_hour: s.slotHour,
          end_hour: s.slotHour + 1,
          is_blocked: false,
          block_reason: null,
          created_at: now,
        });
      }
    }

    if (slotChanged || durationChanged) {
      b.booking_date = newDate;
      b.start_hour = newStart;
      b.duration_hours = newDuration;
      b.end_hour = newStart + newDuration;
      b.total_amount = updatedTotal;
      b.remaining_amount = updatedRemaining;
    }

    if (params.status) b.status = params.status;
    if (params.notes !== undefined) b.notes = params.notes;
    b.updated_at = now;

    db.booking_activity_logs.push({
      id: crypto.randomUUID(),
      booking_id: bookingId,
      actor: params.actor,
      action: params.status ? `Status Updated: ${params.status}` : "Booking Edited",
      details: {
        status: params.status,
        booking_date: newDate,
        start_hour: newStart,
        duration_hours: newDuration,
      },
      created_at: now,
    });

    await writeLocalDb(db);
    return (await getBookingById(bookingId))!;
  });
}

export async function listPaymentMethods(
  onlyEnabled = false
): Promise<PaymentMethodConfig[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const q = onlyEnabled ? { is_enabled: true } : {};
    return db
      .collection<PaymentMethodConfig>("payment_methods")
      .find(q, { projection: { _id: 0 } })
      .sort({ sort_order: 1, created_at: 1 })
      .toArray();
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    let q = supabase
      .from("payment_methods")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (onlyEnabled) q = q.eq("is_enabled", true);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data || []) as PaymentMethodConfig[];
  }
  const db = await readLocalDb();
  return db.payment_methods
    .filter((m) => !onlyEnabled || m.is_enabled)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export async function createPaymentMethod(
  input: Omit<PaymentMethodConfig, "id" | "created_at" | "updated_at">
): Promise<PaymentMethodConfig> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const method: PaymentMethodConfig = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    await db.collection<PaymentMethodConfig>("payment_methods").insertOne({ ...method });
    return method;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("payment_methods")
      .insert({ ...input, created_at: now, updated_at: now })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as PaymentMethodConfig;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const method: PaymentMethodConfig = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    db.payment_methods.push(method);
    await writeLocalDb(db);
    return method;
  });
}

export async function updatePaymentMethod(
  id: string,
  patch: Partial<Omit<PaymentMethodConfig, "id" | "created_at" | "updated_at">>
): Promise<PaymentMethodConfig> {
  const now = new Date().toISOString();
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const updated = await db
      .collection<PaymentMethodConfig>("payment_methods")
      .findOneAndUpdate(
        { id },
        { $set: { ...patch, updated_at: now } },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    if (!updated) throw new Error("Payment method not found");
    return updated;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("payment_methods")
      .update({ ...patch, updated_at: now })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as PaymentMethodConfig;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const idx = db.payment_methods.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error("Payment method not found");
    db.payment_methods[idx] = {
      ...db.payment_methods[idx],
      ...patch,
      updated_at: now,
    };
    await writeLocalDb(db);
    return db.payment_methods[idx];
  });
}

export async function deletePaymentMethod(id: string): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection("payment_methods").deleteOne({ id });
    return;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { error } = await supabase
      .from("payment_methods")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await withLocalLock(async () => {
    const db = await readLocalDb();
    db.payment_methods = db.payment_methods.filter((m) => m.id !== id);
    await writeLocalDb(db);
  });
}

export async function createInvoiceAndPdf(
  bookingId: string,
  params: {
    advanceRequired?: number;
    invoiceType?: InvoiceType;
    actor: string;
  }
): Promise<InvoiceRecord> {
  const booking = await getBookingById(bookingId);
  if (!booking) throw new Error("Booking not found");
  if (booking.status === "Cancelled") {
    throw new Error("Cannot generate an invoice for a cancelled booking.");
  }

  const invoiceType: InvoiceType = params.invoiceType || "advance_invoice";
  const advanceRequired =
    invoiceType === "final_receipt"
      ? booking.advance_required
      : Number(params.advanceRequired ?? booking.advance_required);

  if (!Number.isFinite(advanceRequired) || advanceRequired < 0) {
    throw new Error("Advance payment required cannot be negative.");
  }
  if (advanceRequired > booking.total_amount) {
    throw new Error("Advance payment required cannot exceed total booking amount.");
  }

  const [enabledMethods, settings] = await Promise.all([
    listPaymentMethods(true),
    getSettings(),
  ]);

  const nextVersion =
    booking.invoices.length > 0
      ? Math.max(...booking.invoices.map((i) => i.version)) + 1
      : 1;
  const invoiceNumber = generateInvoiceNumber();
  const now = new Date().toISOString();

  const remainingForDocument =
    invoiceType === "final_receipt"
      ? Math.max(0, booking.total_amount - booking.advance_paid - booking.venue_paid)
      : Math.max(0, booking.total_amount - advanceRequired);

  const invoiceDraft: InvoiceRecord = {
    id: crypto.randomUUID(),
    booking_id: booking.id,
    invoice_number: invoiceNumber,
    version: nextVersion,
    invoice_type: invoiceType,
    total_amount: booking.total_amount,
    advance_required: advanceRequired,
    advance_paid: booking.advance_paid,
    venue_paid: booking.venue_paid,
    remaining_amount: remainingForDocument,
    payment_methods_snapshot: enabledMethods,
    pdf_storage_path: null,
    pdf_filename: `${booking.booking_code}-${invoiceNumber}-v${nextVersion}.pdf`,
    status: "Generated",
    shared_at: null,
    sent_at: null,
    created_at: now,
  };

  // Generate actual PDF buffer first — if PDF generation fails, abort cleanly
  const pdfBuffer = await generateInvoicePdfBuffer({
    booking,
    invoice: invoiceDraft,
    paymentMethods: enabledMethods,
    settings,
  });

  const relativePath = `${booking.booking_code}/${invoiceDraft.pdf_filename}`;

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const storagePath = await writeMongoStoredFile(
      "invoices",
      relativePath,
      pdfBuffer,
      "application/pdf"
    );
    invoiceDraft.pdf_storage_path = storagePath;
    invoiceDraft.status = "Ready to Share";

    await db.collection<InvoiceRecord>("invoices").insertOne({ ...invoiceDraft });

    if (invoiceType === "advance_invoice") {
      const updatedRemaining = Math.max(
        0,
        booking.total_amount - booking.advance_paid - booking.venue_paid
      );
      const nextStatus: BookingStatus =
        booking.status === "New Booking" ? "Invoice Created" : booking.status;

      await db.collection("bookings").updateOne(
        { id: bookingId },
        {
          $set: {
            advance_required: advanceRequired,
            remaining_amount: updatedRemaining,
            status: nextStatus,
            updated_at: now,
          },
        }
      );
    }

    await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
      id: crypto.randomUUID(),
      booking_id: bookingId,
      actor: params.actor,
      action:
        invoiceType === "final_receipt"
          ? `Final Payment Receipt Generated (${invoiceNumber})`
          : `Invoice Generated (${invoiceNumber} v${nextVersion})`,
      details: {
        invoice_number: invoiceNumber,
        advance_required: advanceRequired,
        remaining_amount: remainingForDocument,
      },
      created_at: now,
    });

    return invoiceDraft;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { error: uploadErr } = await supabase.storage
      .from("invoices")
      .upload(relativePath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: true,
      });
    if (uploadErr) {
      throw new Error(`Failed to save PDF in Supabase Storage: ${uploadErr.message}`);
    }

    invoiceDraft.pdf_storage_path = `invoices/${relativePath}`;
    invoiceDraft.status = "Ready to Share";

    const { data, error } = await supabase
      .from("invoices")
      .insert(invoiceDraft)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (invoiceType === "advance_invoice") {
      const updatedRemaining = Math.max(
        0,
        booking.total_amount - booking.advance_paid - booking.venue_paid
      );
      const nextStatus: BookingStatus =
        booking.status === "New Booking" ? "Invoice Created" : booking.status;

      await supabase
        .from("bookings")
        .update({
          advance_required: advanceRequired,
          remaining_amount: updatedRemaining,
          status: nextStatus,
          updated_at: now,
        })
        .eq("id", bookingId);
    }

    await supabase.from("booking_activity_logs").insert({
      booking_id: bookingId,
      actor: params.actor,
      action:
        invoiceType === "final_receipt"
          ? `Final Payment Receipt Generated (${invoiceNumber})`
          : `Invoice Generated (${invoiceNumber} v${nextVersion})`,
      details: {
        invoice_number: invoiceNumber,
        advance_required: advanceRequired,
        remaining_amount: remainingForDocument,
      },
    });

    return data as InvoiceRecord;
  }

  return withLocalLock(async () => {
    const storagePath = await writeLocalStorageFile(
      "invoices",
      relativePath,
      pdfBuffer
    );
    invoiceDraft.pdf_storage_path = storagePath;
    invoiceDraft.status = "Ready to Share";

    const db = await readLocalDb();
    db.invoices.push(invoiceDraft);

    const b = db.bookings.find((x) => x.id === bookingId);
    if (b && invoiceType === "advance_invoice") {
      b.advance_required = advanceRequired;
      b.remaining_amount = Math.max(
        0,
        b.total_amount - b.advance_paid - b.venue_paid
      );
      if (b.status === "New Booking") {
        b.status = "Invoice Created";
      }
      b.updated_at = now;
    }

    db.booking_activity_logs.push({
      id: crypto.randomUUID(),
      booking_id: bookingId,
      actor: params.actor,
      action:
        invoiceType === "final_receipt"
          ? `Final Payment Receipt Generated (${invoiceNumber})`
          : `Invoice Generated (${invoiceNumber} v${nextVersion})`,
      details: {
        invoice_number: invoiceNumber,
        advance_required: advanceRequired,
        remaining_amount: remainingForDocument,
      },
      created_at: now,
    });

    await writeLocalDb(db);
    return invoiceDraft;
  });
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatus,
  actor: string
): Promise<InvoiceRecord> {
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const patch: Record<string, unknown> = { status };
    if (status === "Shared") patch.shared_at = now;
    if (status === "Sent") patch.sent_at = now;

    const inv = await db
      .collection<InvoiceRecord>("invoices")
      .findOneAndUpdate(
        { id: invoiceId },
        { $set: patch },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    if (!inv) throw new Error("Invoice not found");

    if (
      inv.invoice_type === "advance_invoice" &&
      (status === "Shared" || status === "Sent")
    ) {
      const booking = await db
        .collection<BookingRecord>("bookings")
        .findOne({ id: inv.booking_id }, { projection: { _id: 0, status: 1 } });
      if (
        booking &&
        ["New Booking", "Invoice Created", "Invoice Sent"].includes(booking.status)
      ) {
        const nextBookingStatus: BookingStatus =
          status === "Sent" ? "Advance Awaiting" : "Invoice Sent";
        await db.collection("bookings").updateOne(
          { id: inv.booking_id },
          { $set: { status: nextBookingStatus, updated_at: now } }
        );
      }
    }

    await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
      id: crypto.randomUUID(),
      booking_id: inv.booking_id,
      actor,
      action: `Invoice Status: ${status}`,
      details: { invoice_number: inv.invoice_number },
      created_at: now,
    });

    return inv;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data: inv, error: fetchErr } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .single();
    if (fetchErr || !inv) throw new Error("Invoice not found");

    const patch: Record<string, unknown> = { status };
    if (status === "Shared") patch.shared_at = now;
    if (status === "Sent") patch.sent_at = now;

    const { data, error } = await supabase
      .from("invoices")
      .update(patch)
      .eq("id", invoiceId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (inv.invoice_type === "advance_invoice" && (status === "Shared" || status === "Sent")) {
      const { data: booking } = await supabase
        .from("bookings")
        .select("status")
        .eq("id", inv.booking_id)
        .single();
      if (
        booking &&
        ["New Booking", "Invoice Created", "Invoice Sent"].includes(booking.status)
      ) {
        const nextBookingStatus: BookingStatus =
          status === "Sent" ? "Advance Awaiting" : "Invoice Sent";
        await supabase
          .from("bookings")
          .update({ status: nextBookingStatus, updated_at: now })
          .eq("id", inv.booking_id);
      }
    }

    await supabase.from("booking_activity_logs").insert({
      booking_id: inv.booking_id,
      actor,
      action: `Invoice Status: ${status}`,
      details: { invoice_number: inv.invoice_number },
    });

    return data as InvoiceRecord;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const inv = db.invoices.find((i) => i.id === invoiceId);
    if (!inv) throw new Error("Invoice not found");
    inv.status = status;
    if (status === "Shared") inv.shared_at = now;
    if (status === "Sent") inv.sent_at = now;

    const b = db.bookings.find((x) => x.id === inv.booking_id);
    if (
      b &&
      inv.invoice_type === "advance_invoice" &&
      (status === "Shared" || status === "Sent") &&
      ["New Booking", "Invoice Created", "Invoice Sent"].includes(b.status)
    ) {
      b.status = status === "Sent" ? "Advance Awaiting" : "Invoice Sent";
      b.updated_at = now;
    }

    db.booking_activity_logs.push({
      id: crypto.randomUUID(),
      booking_id: inv.booking_id,
      actor,
      action: `Invoice Status: ${status}`,
      details: { invoice_number: inv.invoice_number },
      created_at: now,
    });

    await writeLocalDb(db);
    return inv;
  });
}

export async function getInvoicePdfData(invoiceId: string): Promise<{
  invoice: InvoiceRecord;
  buffer: Buffer;
}> {
  let invoice: InvoiceRecord | undefined;
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const doc = await db
      .collection<InvoiceRecord>("invoices")
      .findOne({ id: invoiceId }, { projection: { _id: 0 } });
    if (!doc || !doc.pdf_storage_path) throw new Error("Invoice PDF not found");
    const buffer = await readMongoStoredFile(doc.pdf_storage_path);
    return { invoice: doc, buffer };
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .single();
    if (error || !data) throw new Error("Invoice not found");
    invoice = data as InvoiceRecord;
    if (!invoice.pdf_storage_path) throw new Error("PDF path missing");
    const objectPath = invoice.pdf_storage_path.replace(/^invoices\//, "");
    const { data: blob, error: dlErr } = await supabase.storage
      .from("invoices")
      .download(objectPath);
    if (dlErr || !blob) throw new Error("Failed to download PDF from storage");
    const ab = await blob.arrayBuffer();
    return { invoice, buffer: Buffer.from(ab) };
  }

  const db = await readLocalDb();
  invoice = db.invoices.find((i) => i.id === invoiceId);
  if (!invoice || !invoice.pdf_storage_path) {
    throw new Error("Invoice PDF not found");
  }
  const buffer = await readLocalStorageFile(invoice.pdf_storage_path);
  return { invoice, buffer };
}

export async function uploadPaymentScreenshot(params: {
  bookingId: string;
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  claimedAmount?: number;
  transactionReference?: string;
  notes?: string;
  actor: string;
}): Promise<PaymentScreenshotRecord> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) throw new Error("Booking not found");

  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const relPath = `${booking.booking_code}/${Date.now()}-${safeName}`;
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const storagePath = await writeMongoStoredFile(
      "payment-screenshots",
      relPath,
      params.buffer,
      params.mimeType
    );

    const rec: PaymentScreenshotRecord = {
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      storage_path: storagePath,
      file_name: safeName,
      mime_type: params.mimeType,
      uploaded_by: params.actor,
      claimed_amount: params.claimedAmount ?? null,
      transaction_reference: params.transactionReference?.trim() || null,
      verification_status: "pending",
      verified_at: null,
      notes: params.notes?.trim() || null,
      created_at: now,
    };

    await db
      .collection<PaymentScreenshotRecord>("payment_screenshots")
      .insertOne({ ...rec });

    if (
      ["New Booking", "Invoice Created", "Invoice Sent", "Advance Awaiting"].includes(
        booking.status
      )
    ) {
      await db.collection("bookings").updateOne(
        { id: params.bookingId },
        { $set: { status: "Screenshot Received", updated_at: now } }
      );
    }

    await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      actor: params.actor,
      action: "Payment Screenshot Uploaded (Pending Verification)",
      details: { file_name: safeName, claimed_amount: params.claimedAmount },
      created_at: now,
    });

    return rec;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { error: upErr } = await supabase.storage
      .from("payment-screenshots")
      .upload(relPath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });
    if (upErr) throw new Error(`Screenshot upload failed: ${upErr.message}`);

    const rec: PaymentScreenshotRecord = {
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      storage_path: `payment-screenshots/${relPath}`,
      file_name: safeName,
      mime_type: params.mimeType,
      uploaded_by: params.actor,
      claimed_amount: params.claimedAmount ?? null,
      transaction_reference: params.transactionReference?.trim() || null,
      verification_status: "pending",
      verified_at: null,
      notes: params.notes?.trim() || null,
      created_at: now,
    };

    const { data, error } = await supabase
      .from("payment_screenshots")
      .insert(rec)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    // IMPORTANT: Uploading screenshot never marks payment as verified; only transitions to Screenshot Received
    if (
      ["New Booking", "Invoice Created", "Invoice Sent", "Advance Awaiting"].includes(
        booking.status
      )
    ) {
      await supabase
        .from("bookings")
        .update({ status: "Screenshot Received", updated_at: now })
        .eq("id", params.bookingId);
    }

    await supabase.from("booking_activity_logs").insert({
      booking_id: params.bookingId,
      actor: params.actor,
      action: "Payment Screenshot Uploaded (Pending Verification)",
      details: { file_name: safeName, claimed_amount: params.claimedAmount },
    });

    return data as PaymentScreenshotRecord;
  }

  return withLocalLock(async () => {
    const storagePath = await writeLocalStorageFile(
      "payment-screenshots",
      relPath,
      params.buffer
    );
    const db = await readLocalDb();
    const rec: PaymentScreenshotRecord = {
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      storage_path: storagePath,
      file_name: safeName,
      mime_type: params.mimeType,
      uploaded_by: params.actor,
      claimed_amount: params.claimedAmount ?? null,
      transaction_reference: params.transactionReference?.trim() || null,
      verification_status: "pending",
      verified_at: null,
      notes: params.notes?.trim() || null,
      created_at: now,
    };
    db.payment_screenshots.push(rec);

    const b = db.bookings.find((x) => x.id === params.bookingId);
    if (
      b &&
      ["New Booking", "Invoice Created", "Invoice Sent", "Advance Awaiting"].includes(
        b.status
      )
    ) {
      b.status = "Screenshot Received";
      b.updated_at = now;
    }

    db.booking_activity_logs.push({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      actor: params.actor,
      action: "Payment Screenshot Uploaded (Pending Verification)",
      details: { file_name: safeName, claimed_amount: params.claimedAmount },
      created_at: now,
    });

    await writeLocalDb(db);
    return rec;
  });
}

export async function getScreenshotFileData(screenshotId: string): Promise<{
  screenshot: PaymentScreenshotRecord;
  buffer: Buffer;
}> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const ss = await db
      .collection<PaymentScreenshotRecord>("payment_screenshots")
      .findOne({ id: screenshotId }, { projection: { _id: 0 } });
    if (!ss) throw new Error("Screenshot not found");
    const buffer = await readMongoStoredFile(ss.storage_path);
    return { screenshot: ss, buffer };
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("payment_screenshots")
      .select("*")
      .eq("id", screenshotId)
      .single();
    if (error || !data) throw new Error("Screenshot not found");
    const ss = data as PaymentScreenshotRecord;
    const objPath = ss.storage_path.replace(/^payment-screenshots\//, "");
    const { data: blob, error: dlErr } = await supabase.storage
      .from("payment-screenshots")
      .download(objPath);
    if (dlErr || !blob) throw new Error("Failed to download screenshot");
    return { screenshot: ss, buffer: Buffer.from(await blob.arrayBuffer()) };
  }

  const db = await readLocalDb();
  const ss = db.payment_screenshots.find((s) => s.id === screenshotId);
  if (!ss) throw new Error("Screenshot not found");
  const buffer = await readLocalStorageFile(ss.storage_path);
  return { screenshot: ss, buffer };
}

export async function verifyAdvancePayment(params: {
  bookingId: string;
  screenshotId?: string;
  decision: "verify" | "reject";
  amount?: number;
  paymentMethod?: RecordedPaymentMethod;
  transactionReference?: string;
  confirmBooking?: boolean;
  notes?: string;
  actor: string;
}): Promise<BookingWithDetails> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) throw new Error("Booking not found");
  if (booking.status === "Cancelled") {
    throw new Error("Cannot verify payment for a cancelled booking.");
  }

  const now = new Date().toISOString();

  if (params.decision === "reject") {
    if (!params.screenshotId) throw new Error("Screenshot ID is required to reject");
    if (isMongoConfigured()) {
      const db = await getMongoDb();
      await db.collection("payment_screenshots").updateOne(
        { id: params.screenshotId },
        {
          $set: {
            verification_status: "rejected",
            verified_at: now,
            notes: params.notes || "Rejected by admin",
          },
        }
      );
      await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
        id: crypto.randomUUID(),
        booking_id: params.bookingId,
        actor: params.actor,
        action: "Payment Screenshot Rejected",
        details: { screenshot_id: params.screenshotId, notes: params.notes },
        created_at: now,
      });
    } else if (isSupabaseConfigured()) {
      const supabase = createSupabaseServiceClient();
      await supabase
        .from("payment_screenshots")
        .update({
          verification_status: "rejected",
          verified_at: now,
          notes: params.notes || "Rejected by admin",
        })
        .eq("id", params.screenshotId);
      await supabase.from("booking_activity_logs").insert({
        booking_id: params.bookingId,
        actor: params.actor,
        action: "Payment Screenshot Rejected",
        details: { screenshot_id: params.screenshotId, notes: params.notes },
      });
    } else {
      await withLocalLock(async () => {
        const db = await readLocalDb();
        const ss = db.payment_screenshots.find((s) => s.id === params.screenshotId);
        if (!ss) throw new Error("Screenshot not found");
        ss.verification_status = "rejected";
        ss.verified_at = now;
        ss.notes = params.notes || "Rejected by admin";
        db.booking_activity_logs.push({
          id: crypto.randomUUID(),
          booking_id: params.bookingId,
          actor: params.actor,
          action: "Payment Screenshot Rejected",
          details: { screenshot_id: params.screenshotId, notes: params.notes },
          created_at: now,
        });
        await writeLocalDb(db);
      });
    }
    return (await getBookingById(params.bookingId))!;
  }

  const amount = Number(params.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }
  if (amount > booking.remaining_amount) {
    throw new Error(
      `Payment amount cannot exceed outstanding balance (${booking.remaining_amount}).`
    );
  }

  // Prevent duplicate verification of the same screenshot
  if (params.screenshotId) {
    const ss = booking.screenshots.find((s) => s.id === params.screenshotId);
    if (!ss) throw new Error("Screenshot not found");
    if (ss.verification_status === "verified") {
      throw new Error("This payment screenshot has already been verified.");
    }
  }

  const newAdvancePaid = booking.advance_paid + amount;
  const newRemaining = Math.max(
    0,
    booking.total_amount - newAdvancePaid - booking.venue_paid
  );
  const nextStatus: BookingStatus = params.confirmBooking
    ? "Confirmed"
    : "Advance Received";

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    if (params.screenshotId) {
      const ssUpdated = await db
        .collection<PaymentScreenshotRecord>("payment_screenshots")
        .findOneAndUpdate(
          {
            id: params.screenshotId,
            verification_status: { $ne: "verified" },
          },
          {
            $set: {
              verification_status: "verified",
              verified_at: now,
              claimed_amount: amount,
              transaction_reference: params.transactionReference?.trim() || null,
              notes: params.notes?.trim() || null,
            },
          },
          { returnDocument: "after", projection: { _id: 0 } }
        );
      if (!ssUpdated) {
        throw new Error("This payment screenshot has already been verified.");
      }
    }

    await db.collection<PaymentRecord>("payments").insertOne({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      payment_stage: "advance",
      amount,
      payment_method: params.paymentMethod || "Bank Transfer",
      transaction_reference: params.transactionReference?.trim() || null,
      screenshot_id: params.screenshotId || null,
      verified_by: params.actor,
      verified_at: now,
      notes: params.notes?.trim() || null,
      created_at: now,
    });

    await db.collection("bookings").updateOne(
      { id: params.bookingId },
      {
        $set: {
          advance_paid: newAdvancePaid,
          remaining_amount: newRemaining,
          status: nextStatus,
          updated_at: now,
        },
      }
    );

    await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      actor: params.actor,
      action: `Advance Payment Verified (${amount})`,
      details: {
        amount,
        payment_method: params.paymentMethod || "Bank Transfer",
        transaction_reference: params.transactionReference,
        new_status: nextStatus,
      },
      created_at: now,
    });

    return (await getBookingById(params.bookingId))!;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();

    if (params.screenshotId) {
      await supabase
        .from("payment_screenshots")
        .update({
          verification_status: "verified",
          verified_at: now,
          claimed_amount: amount,
          transaction_reference: params.transactionReference?.trim() || null,
          notes: params.notes?.trim() || null,
        })
        .eq("id", params.screenshotId);
    }

    const { error: payErr } = await supabase.from("payments").insert({
      booking_id: params.bookingId,
      payment_stage: "advance",
      amount,
      payment_method: params.paymentMethod || "Bank Transfer",
      transaction_reference: params.transactionReference?.trim() || null,
      screenshot_id: params.screenshotId || null,
      verified_by: params.actor,
      verified_at: now,
      notes: params.notes?.trim() || null,
    });
    if (payErr) throw new Error(payErr.message);

    const { error: updErr } = await supabase
      .from("bookings")
      .update({
        advance_paid: newAdvancePaid,
        remaining_amount: newRemaining,
        status: nextStatus,
        updated_at: now,
      })
      .eq("id", params.bookingId);
    if (updErr) throw new Error(updErr.message);

    await supabase.from("booking_activity_logs").insert({
      booking_id: params.bookingId,
      actor: params.actor,
      action: `Advance Payment Verified (${amount})`,
      details: {
        amount,
        payment_method: params.paymentMethod || "Bank Transfer",
        transaction_reference: params.transactionReference,
        new_status: nextStatus,
      },
    });

    return (await getBookingById(params.bookingId))!;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const b = db.bookings.find((x) => x.id === params.bookingId);
    if (!b) throw new Error("Booking not found");

    if (params.screenshotId) {
      const ss = db.payment_screenshots.find((s) => s.id === params.screenshotId);
      if (ss) {
        if (ss.verification_status === "verified") {
          throw new Error("This payment screenshot has already been verified.");
        }
        ss.verification_status = "verified";
        ss.verified_at = now;
        ss.claimed_amount = amount;
        ss.transaction_reference = params.transactionReference?.trim() || null;
      }
    }

    db.payments.push({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      payment_stage: "advance",
      amount,
      payment_method: params.paymentMethod || "Bank Transfer",
      transaction_reference: params.transactionReference?.trim() || null,
      screenshot_id: params.screenshotId || null,
      verified_by: params.actor,
      verified_at: now,
      notes: params.notes?.trim() || null,
      created_at: now,
    });

    b.advance_paid = newAdvancePaid;
    b.remaining_amount = newRemaining;
    b.status = nextStatus;
    b.updated_at = now;

    db.booking_activity_logs.push({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      actor: params.actor,
      action: `Advance Payment Verified (${amount})`,
      details: {
        amount,
        payment_method: params.paymentMethod || "Bank Transfer",
        transaction_reference: params.transactionReference,
        new_status: nextStatus,
      },
      created_at: now,
    });

    await writeLocalDb(db);
    return (await getBookingById(params.bookingId))!;
  });
}

export async function recordVenueFinalPayment(params: {
  bookingId: string;
  amount: number;
  paymentMethod: RecordedPaymentMethod;
  transactionReference?: string;
  notes?: string;
  generateReceipt?: boolean;
  actor: string;
}): Promise<{ booking: BookingWithDetails; receipt?: InvoiceRecord }> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) throw new Error("Booking not found");
  if (booking.status === "Cancelled") {
    throw new Error("Cannot record payment on a cancelled booking.");
  }

  const amount = Number(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Venue payment amount must be greater than zero.");
  }
  if (amount > booking.remaining_amount) {
    throw new Error(
      `Venue payment cannot exceed remaining balance (${booking.remaining_amount}).`
    );
  }

  const now = new Date().toISOString();
  const newVenuePaid = booking.venue_paid + amount;
  const newRemaining = Math.max(
    0,
    booking.total_amount - booking.advance_paid - newVenuePaid
  );
  const nextStatus: BookingStatus =
    newRemaining === 0 ? "Completed" : booking.status;

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection<PaymentRecord>("payments").insertOne({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      payment_stage: newRemaining === 0 ? "venue_final" : "partial",
      amount,
      payment_method: params.paymentMethod,
      transaction_reference: params.transactionReference?.trim() || null,
      screenshot_id: null,
      verified_by: params.actor,
      verified_at: now,
      notes: params.notes?.trim() || null,
      created_at: now,
    });

    await db.collection("bookings").updateOne(
      { id: params.bookingId },
      {
        $set: {
          venue_paid: newVenuePaid,
          remaining_amount: newRemaining,
          status: nextStatus,
          updated_at: now,
        },
      }
    );

    await db.collection<BookingActivityLog>("booking_activity_logs").insertOne({
      id: crypto.randomUUID(),
      booking_id: params.bookingId,
      actor: params.actor,
      action: `Venue Payment Recorded (${amount})`,
      details: {
        amount,
        payment_method: params.paymentMethod,
        transaction_reference: params.transactionReference,
        remaining_amount: newRemaining,
      },
      created_at: now,
    });
  } else if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { error: payErr } = await supabase.from("payments").insert({
      booking_id: params.bookingId,
      payment_stage: newRemaining === 0 ? "venue_final" : "partial",
      amount,
      payment_method: params.paymentMethod,
      transaction_reference: params.transactionReference?.trim() || null,
      screenshot_id: null,
      verified_by: params.actor,
      verified_at: now,
      notes: params.notes?.trim() || null,
    });
    if (payErr) throw new Error(payErr.message);

    const { error: updErr } = await supabase
      .from("bookings")
      .update({
        venue_paid: newVenuePaid,
        remaining_amount: newRemaining,
        status: nextStatus,
        updated_at: now,
      })
      .eq("id", params.bookingId);
    if (updErr) throw new Error(updErr.message);

    await supabase.from("booking_activity_logs").insert({
      booking_id: params.bookingId,
      actor: params.actor,
      action: `Venue Payment Recorded (${amount})`,
      details: {
        amount,
        payment_method: params.paymentMethod,
        transaction_reference: params.transactionReference,
        remaining_amount: newRemaining,
      },
    });
  } else {
    await withLocalLock(async () => {
      const db = await readLocalDb();
      const b = db.bookings.find((x) => x.id === params.bookingId);
      if (!b) throw new Error("Booking not found");

      db.payments.push({
        id: crypto.randomUUID(),
        booking_id: params.bookingId,
        payment_stage: newRemaining === 0 ? "venue_final" : "partial",
        amount,
        payment_method: params.paymentMethod,
        transaction_reference: params.transactionReference?.trim() || null,
        screenshot_id: null,
        verified_by: params.actor,
        verified_at: now,
        notes: params.notes?.trim() || null,
        created_at: now,
      });

      b.venue_paid = newVenuePaid;
      b.remaining_amount = newRemaining;
      b.status = nextStatus;
      b.updated_at = now;

      db.booking_activity_logs.push({
        id: crypto.randomUUID(),
        booking_id: params.bookingId,
        actor: params.actor,
        action: `Venue Payment Recorded (${amount})`,
        details: {
          amount,
          payment_method: params.paymentMethod,
          transaction_reference: params.transactionReference,
          remaining_amount: newRemaining,
        },
        created_at: now,
      });

      await writeLocalDb(db);
    });
  }

  let receipt: InvoiceRecord | undefined;
  if (params.generateReceipt !== false) {
    receipt = await createInvoiceAndPdf(params.bookingId, {
      invoiceType: "final_receipt",
      actor: params.actor,
    });
  }

  const updatedBooking = (await getBookingById(params.bookingId))!;
  return { booking: updatedBooking, receipt };
}

function generateInquiryCode(): string {
  const compact = getTodayDateISO().replace(/-/g, "");
  const rand = crypto.randomInt(1000, 9999);
  return `INQ-${compact}-${rand}`;
}

export async function createContactInquiry(input: {
  fullName: string;
  phone: string;
  email?: string | null;
  message: string;
}): Promise<ContactInquiry> {
  const now = new Date().toISOString();
  const inquiryCode = generateInquiryCode();
  const cleanEmail = input.email?.trim() ? input.email.trim() : null;

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const inquiry: ContactInquiry = {
      id: crypto.randomUUID(),
      inquiry_code: inquiryCode,
      full_name: input.fullName.trim(),
      phone: input.phone.trim(),
      email: cleanEmail,
      message: input.message.trim(),
      status: "New",
      admin_notes: null,
      created_at: now,
      updated_at: now,
    };
    await db
      .collection<ContactInquiry>("contact_inquiries")
      .insertOne({ ...inquiry });
    return inquiry;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("contact_inquiries")
      .insert({
        inquiry_code: inquiryCode,
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
        email: cleanEmail,
        message: input.message.trim(),
        status: "New",
        admin_notes: null,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (!error && data) return data as ContactInquiry;
    // If table hasn't been migrated yet, fall back to local store rather than dropping the inquiry
    if (error && !["42P01", "PGRST205"].includes(error.code || "")) {
      throw new Error(error.message);
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const inquiry: ContactInquiry = {
      id: crypto.randomUUID(),
      inquiry_code: inquiryCode,
      full_name: input.fullName.trim(),
      phone: input.phone.trim(),
      email: cleanEmail,
      message: input.message.trim(),
      status: "New",
      admin_notes: null,
      created_at: now,
      updated_at: now,
    };
    db.contact_inquiries.push(inquiry);
    await writeLocalDb(db);
    return inquiry;
  });
}

export async function listContactInquiries(
  limit = 100
): Promise<ContactInquiry[]> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    return db
      .collection<ContactInquiry>("contact_inquiries")
      .find({}, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("contact_inquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (!error && data) return data as ContactInquiry[];
    if (error && !["42P01", "PGRST205"].includes(error.code || "")) {
      throw new Error(error.message);
    }
  }
  const db = await readLocalDb();
  return [...db.contact_inquiries]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function updateContactInquiry(
  id: string,
  patch: {
    status?: InquiryStatus;
    admin_notes?: string | null;
  }
): Promise<ContactInquiry> {
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const payload: Record<string, unknown> = { updated_at: now };
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.admin_notes !== undefined) {
      payload.admin_notes = patch.admin_notes?.trim() || null;
    }
    const updated = await db
      .collection<ContactInquiry>("contact_inquiries")
      .findOneAndUpdate(
        { id },
        { $set: payload },
        { returnDocument: "after", projection: { _id: 0 } }
      );
    if (!updated) throw new Error("Inquiry not found");
    return updated;
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const payload: Record<string, unknown> = { updated_at: now };
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.admin_notes !== undefined) {
      payload.admin_notes = patch.admin_notes?.trim() || null;
    }
    const { data, error } = await supabase
      .from("contact_inquiries")
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();
    if (!error && data) return data as ContactInquiry;
    if (error && !["42P01", "PGRST205"].includes(error.code || "")) {
      throw new Error(error.message);
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const idx = db.contact_inquiries.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error("Inquiry not found");
    const existing = db.contact_inquiries[idx];
    const updated: ContactInquiry = {
      ...existing,
      status: patch.status ?? existing.status,
      admin_notes:
        patch.admin_notes !== undefined
          ? patch.admin_notes?.trim() || null
          : existing.admin_notes,
      updated_at: now,
    };
    db.contact_inquiries[idx] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteContactInquiry(id: string): Promise<void> {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    await db.collection("contact_inquiries").deleteOne({ id });
    return;
  }
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    const { error } = await supabase
      .from("contact_inquiries")
      .delete()
      .eq("id", id);
    if (!error) return;
    if (!["42P01", "PGRST205"].includes(error.code || "")) {
      throw new Error(error.message);
    }
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.contact_inquiries = db.contact_inquiries.filter((i) => i.id !== id);
    await writeLocalDb(db);
  });
}
