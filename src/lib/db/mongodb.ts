import { Binary, MongoClient, type Db, type Document } from "mongodb";
import { createInitialState } from "@/lib/db/local-store";

declare global {
  var __nlscMongoClientPromise: Promise<MongoClient> | undefined;
  var __nlscMongoInitPromise: Promise<void> | undefined;
}

export function getMongoUri(): string {
  return (process.env.MONGODB_URI || "").trim();
}

export function isMongoConfigured(): boolean {
  const uri = getMongoUri();
  if (!uri) return false;
  if (uri.includes("USERNAME:PASSWORD")) return false;
  return uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://");
}

function getMongoDbName(): string {
  const explicit = (process.env.MONGODB_DB_NAME || "").trim();
  if (explicit) return explicit;
  try {
    const uri = getMongoUri();
    const afterHost = uri.split(".net/")[1] || uri.split(":27017/")[1] || "";
    const dbPart = afterHost.split("?")[0]?.trim();
    if (dbPart) return dbPart;
  } catch {
    // Fallback to default database name
  }
  return "night_life_club";
}

async function getClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }
  if (!globalThis.__nlscMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
    globalThis.__nlscMongoClientPromise = client.connect().catch((err) => {
      globalThis.__nlscMongoClientPromise = undefined;
      throw err;
    });
  }
  return globalThis.__nlscMongoClientPromise;
}

async function initializeMongo(db: Db): Promise<void> {
  // Ensure unique constraints & fast query indexes
  await Promise.all([
    db.collection("facilities").createIndex({ id: 1 }, { unique: true }),
    db.collection("facilities").createIndex({ slug: 1 }, { unique: true }),
    db.collection("facilities").createIndex({ sort_order: 1 }),
    db.collection("pricing").createIndex({ id: 1 }, { unique: true }),
    db.collection("pricing").createIndex({ facility_id: 1, priority: -1 }),
    db.collection("customers").createIndex({ id: 1 }, { unique: true }),
    db.collection("customers").createIndex({ whatsapp_number: 1 }),
    db.collection("bookings").createIndex({ id: 1 }, { unique: true }),
    db.collection("bookings").createIndex({ booking_code: 1 }, { unique: true }),
    db.collection("bookings").createIndex({ created_at: -1 }),
    // Database-level double-booking guard
    db
      .collection("time_slots")
      .createIndex(
        { facility_id: 1, slot_date: 1, start_hour: 1 },
        { unique: true }
      ),
    db.collection("time_slots").createIndex({ booking_id: 1 }),
    db.collection("payment_methods").createIndex({ id: 1 }, { unique: true }),
    db.collection("invoices").createIndex({ id: 1 }, { unique: true }),
    db
      .collection("invoices")
      .createIndex({ booking_id: 1, version: -1 }),
    db.collection("payments").createIndex({ id: 1 }, { unique: true }),
    db.collection("payments").createIndex({ booking_id: 1, created_at: -1 }),
    db.collection("payment_screenshots").createIndex({ id: 1 }, { unique: true }),
    db
      .collection("payment_screenshots")
      .createIndex({ booking_id: 1, created_at: -1 }),
    db.collection("booking_activity_logs").createIndex({ id: 1 }, { unique: true }),
    db
      .collection("booking_activity_logs")
      .createIndex({ booking_id: 1, created_at: -1 }),
    db.collection("notifications").createIndex({ id: 1 }, { unique: true }),
    db.collection("notifications").createIndex({ created_at: -1 }),
    db.collection("contact_inquiries").createIndex({ id: 1 }, { unique: true }),
    db
      .collection("contact_inquiries")
      .createIndex({ inquiry_code: 1 }, { unique: true }),
    db.collection("contact_inquiries").createIndex({ created_at: -1 }),
    db
      .collection("stored_files")
      .createIndex({ storage_path: 1 }, { unique: true }),
    db.collection("admin_settings").createIndex({ id: 1 }, { unique: true }),
  ]);

  // Seed default club settings and facilities once on an empty database
  const seed = createInitialState();

  const existingSettings = await db
    .collection("admin_settings")
    .findOne({ id: 1 });
  if (!existingSettings) {
    await db
      .collection("admin_settings")
      .updateOne(
        { id: 1 },
        { $setOnInsert: seed.admin_settings },
        { upsert: true }
      );
  }

  const facilityCount = await db.collection("facilities").countDocuments();
  if (facilityCount === 0 && seed.facilities.length > 0) {
    await db
      .collection("facilities")
      .insertMany(seed.facilities.map((f) => ({ ...f })));
  }
}

export async function getMongoDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(getMongoDbName());
  if (!globalThis.__nlscMongoInitPromise) {
    globalThis.__nlscMongoInitPromise = initializeMongo(db).catch((err) => {
      globalThis.__nlscMongoInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__nlscMongoInitPromise;
  return db;
}

export function stripMongoId<T extends Document>(doc: T | null): Omit<T, "_id"> | null {
  if (!doc) return null;
  const copy = { ...doc } as Record<string, unknown>;
  delete copy._id;
  return copy as Omit<T, "_id">;
}

export async function writeMongoStoredFile(
  bucket: string,
  relativePath: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  const db = await getMongoDb();
  const storagePath = `${bucket}/${relativePath}`;
  await db.collection("stored_files").updateOne(
    { storage_path: storagePath },
    {
      $set: {
        storage_path: storagePath,
        bucket,
        content_type: contentType,
        data: new Binary(buffer),
        updated_at: new Date().toISOString(),
      },
    },
    { upsert: true }
  );
  return storagePath;
}

export async function readMongoStoredFile(
  storagePath: string
): Promise<Buffer> {
  const db = await getMongoDb();
  const doc = await db
    .collection("stored_files")
    .findOne({ storage_path: storagePath });
  if (!doc || !doc.data) {
    throw new Error("Stored file not found in MongoDB");
  }
  const raw = doc.data as Binary | Buffer;
  if (Buffer.isBuffer(raw)) return raw;
  return Buffer.from(raw.buffer);
}

export function isMongoDuplicateError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  );
}
