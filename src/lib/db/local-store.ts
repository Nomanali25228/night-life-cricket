import fs from "fs/promises";
import os from "os";
import path from "path";
import type {
  AdminSettings,
  BookingActivityLog,
  BookingRecord,
  ContactInquiry,
  Customer,
  Facility,
  InvoiceRecord,
  NotificationRecord,
  PaymentMethodConfig,
  PaymentRecord,
  PaymentScreenshotRecord,
  PricingRule,
  TimeSlotRecord,
} from "@/types/domain";

export interface LocalDatabaseState {
  customers: Customer[];
  facilities: Facility[];
  pricing: PricingRule[];
  bookings: BookingRecord[];
  time_slots: TimeSlotRecord[];
  payment_methods: PaymentMethodConfig[];
  invoices: InvoiceRecord[];
  payment_screenshots: PaymentScreenshotRecord[];
  payments: PaymentRecord[];
  admin_settings: AdminSettings;
  booking_activity_logs: BookingActivityLog[];
  notifications: NotificationRecord[];
  contact_inquiries: ContactInquiry[];
}

const DATA_DIR =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join(os.tmpdir(), "nlsc-local-data")
    : path.join(process.cwd(), ".local-data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const STORAGE_DIR = path.join(DATA_DIR, "storage");

let mutexChain: Promise<void> = Promise.resolve();

export function withLocalLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = mutexChain.then(fn, fn);
  mutexChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createInitialState(): LocalDatabaseState {
  const ts = nowIso();
  return {
    customers: [],
    facilities: [
      {
        id: "fac-cricket-left",
        name: "Left Side Cricket Pitch",
        slug: "left-side-cricket-pitch",
        sport_type: "Cricket",
        description:
          "Full-size floodlit astro-turf cricket pitch engineered for high-intensity night matches, leagues, and group sessions. Includes 2 bats, 2 tapes, and 2 balls free with every slot booking.",
        image_url: "/images/photos/Left Side Cricket Pitch.jpeg",
        base_hourly_rate: 4000,
        is_active: true,
        is_booking_enabled: true,
        is_coming_soon: false,
        coming_soon_price_label: null,
        specs: [
          "2 Bats, 2 Tapes & 2 Balls Free",
          "Pro Shock-Absorbing Astro Turf",
          "Anti-Glare LED Stadium Floodlights",
          "30-ft High Safety Netting & Stumps",
        ],
        sort_order: 1,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-cricket-center",
        name: "Center Cricket Pitch",
        slug: "center-cricket-pitch",
        sport_type: "Cricket",
        description:
          "Full-size floodlit astro-turf cricket pitch engineered for high-intensity night matches, leagues, and group sessions. Includes 2 bats, 2 tapes, and 2 balls free with every slot booking.",
        image_url: "/images/photos/Center Cricket Pitch.jpeg",
        base_hourly_rate: 4000,
        is_active: true,
        is_booking_enabled: true,
        is_coming_soon: false,
        coming_soon_price_label: null,
        specs: [
          "2 Bats, 2 Tapes & 2 Balls Free",
          "Pro Shock-Absorbing Astro Turf",
          "Anti-Glare LED Stadium Floodlights",
          "30-ft High Safety Netting & Stumps",
        ],
        sort_order: 2,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-cricket-right",
        name: "Right Cricket Pitch",
        slug: "right-cricket-pitch",
        sport_type: "Cricket",
        description:
          "Full-size floodlit astro-turf cricket pitch engineered for high-intensity night matches, leagues, and group sessions. Includes 2 bats, 2 tapes, and 2 balls free with every slot booking.",
        image_url: "/images/photos/Right Cricket Pitch.jpeg",
        base_hourly_rate: 4000,
        is_active: true,
        is_booking_enabled: true,
        is_coming_soon: false,
        coming_soon_price_label: null,
        specs: [
          "2 Bats, 2 Tapes & 2 Balls Free",
          "Pro Shock-Absorbing Astro Turf",
          "Anti-Glare LED Stadium Floodlights",
          "30-ft High Safety Netting & Stumps",
        ],
        sort_order: 3,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-padel-1",
        name: "Padel Court 01 – Orange",
        slug: "padel-1",
        sport_type: "Padel",
        description:
          "International-standard panoramic glass padel court with cushioned synthetic turf and glare-free overhead LED floodlights.",
        image_url: "/images/photos/padel-1.jpg",
        base_hourly_rate: 5000,
        is_active: true,
        is_booking_enabled: true,
        is_coming_soon: false,
        coming_soon_price_label: null,
        specs: [
          "Panoramic Tempered Glass Walls",
          "Pro Padel Synthetic Turf",
          "Glare-Free Overhead LEDs",
          "Player Lounge & Restaurant Access",
        ],
        sort_order: 4,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-padel-2",
        name: "Padel Court 02 – Blue",
        slug: "padel-2",
        sport_type: "Padel",
        description:
          "International-standard panoramic glass padel court with cushioned synthetic turf and glare-free overhead LED floodlights.",
        image_url: "/images/photos/padel-2.jpg",
        base_hourly_rate: 5000,
        is_active: true,
        is_booking_enabled: true,
        is_coming_soon: false,
        coming_soon_price_label: null,
        specs: [
          "Panoramic Tempered Glass Walls",
          "Pro Padel Synthetic Turf",
          "Glare-Free Overhead LEDs",
          "Player Lounge & Restaurant Access",
        ],
        sort_order: 5,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-soon-gym",
        name: "World Class Gym",
        slug: "world-class-gym",
        sport_type: "Fitness",
        description:
          "Modern strength, conditioning, and athletic training studio equipped with commercial cardio and free-weight zones.",
        image_url: "/images/photos/gym.jpg",
        base_hourly_rate: 0,
        is_active: true,
        is_booking_enabled: false,
        is_coming_soon: true,
        coming_soon_price_label: "Pricing Coming Soon",
        specs: [
          "Commercial Strength & Cardio Gear",
          "Athlete Conditioning Zone",
          "Locker & Shower Suites",
        ],
        sort_order: 6,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-soon-horse-riding",
        name: "Horse Riding Club",
        slug: "horse-riding",
        sport_type: "Equestrian",
        description:
          "Dedicated equestrian riding arena and guided horse riding tracks for beginners and enthusiasts.",
        image_url: "/images/photos/horse-riding.jpg",
        base_hourly_rate: 0,
        is_active: true,
        is_booking_enabled: false,
        is_coming_soon: true,
        coming_soon_price_label: "Pricing Coming Soon",
        specs: [
          "Trained Riding Horses",
          "Safety Gear & Guided Tracks",
          "Floodlit Evening Sessions",
        ],
        sort_order: 7,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-soon-atv",
        name: "ATV Bike Adventure Track",
        slug: "atv-bike-track",
        sport_type: "Adventure",
        description:
          "Action-packed outdoor ATV quad bike trail built for adrenaline rides and group weekend thrills.",
        image_url: "/images/photos/atv-bike.jpg",
        base_hourly_rate: 0,
        is_active: true,
        is_booking_enabled: false,
        is_coming_soon: true,
        coming_soon_price_label: "Pricing Coming Soon",
        specs: [
          "All-Terrain Quad Bikes",
          "Protective Helmets & Briefing",
          "Dedicated Off-Road Circuit",
        ],
        sort_order: 8,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-soon-pool",
        name: "Swimming Pool",
        slug: "swimming-pool",
        sport_type: "Aquatics",
        description:
          "Temperature-balanced recreational and lap swimming pool with poolside lounge seating.",
        image_url: "/images/photos/swimming-pool.jpg",
        base_hourly_rate: 0,
        is_active: true,
        is_booking_enabled: false,
        is_coming_soon: true,
        coming_soon_price_label: "Pricing Coming Soon",
        specs: [
          "Filtered Lap & Leisure Pool",
          "Poolside Deck & Changing Rooms",
          "Lifeguard Supervised",
        ],
        sort_order: 9,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-soon-guest-room",
        name: "Guest Rooms",
        slug: "guest-rooms",
        sport_type: "Hospitality",
        description:
          "Comfortable on-site guest rooms for visiting teams, weekend staycations, and event guests.",
        image_url: "/images/photos/guest-rooms.jpg",
        base_hourly_rate: 0,
        is_active: true,
        is_booking_enabled: false,
        is_coming_soon: true,
        coming_soon_price_label: "Pricing Coming Soon",
        specs: [
          "Furnished Private Suites",
          "Club & Restaurant Access",
          "24/7 Security & Parking",
        ],
        sort_order: 11,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "fac-soon-conference",
        name: "Conference Room",
        slug: "conference-room",
        sport_type: "Business & Meetings",
        description:
          "Executive air-conditioned conference room for corporate offsites, team briefings, and private meetings.",
        image_url: "/images/photos/conference-room.jpg",
        base_hourly_rate: 0,
        is_active: true,
        is_booking_enabled: false,
        is_coming_soon: true,
        coming_soon_price_label: "Pricing Coming Soon",
        specs: [
          "AV Presentation Screen & Wi-Fi",
          "Executive Boardroom Seating",
          "On-Site Restaurant Catering",
        ],
        sort_order: 12,
        created_at: ts,
        updated_at: ts,
      },
    ],
    pricing: [],
    bookings: [],
    time_slots: [],
    // Zero fake bank/wallet details: admin adds & enables real ones in Payment Settings
    payment_methods: [],
    invoices: [],
    payment_screenshots: [],
    payments: [],
    admin_settings: {
      id: 1,
      club_name: "Night Life Sports Club",
      tagline:
        "3 Floodlit Cricket Pitches, 2 Padel Courts, On-Site Restaurant & Private Event Hosting",
      whatsapp_number: "",
      contact_phone: "",
      contact_email: "nightlifesports.booking@gmail.com",
      address: "Night Life Sports Club Sports Complex",
      opening_hour: 18,
      closing_hour: 24,
      default_advance_percentage: 25,
      currency_symbol: "Rs.",
      email_notifications_enabled: true,
      updated_at: ts,
    },
    booking_activity_logs: [],
    notifications: [],
    contact_inquiries: [],
  };
}

export async function readLocalDb(): Promise<LocalDatabaseState> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as LocalDatabaseState;
    if (!Array.isArray(parsed.contact_inquiries)) {
      parsed.contact_inquiries = [];
    }
    return parsed;
  } catch {
    const initial = createInitialState();
    await writeLocalDb(initial);
    return initial;
  }
}

export async function writeLocalDb(state: LocalDatabaseState): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(state, null, 2), "utf8");
  await fs.rename(tmpFile, DB_FILE);
}

export async function writeLocalStorageFile(
  bucket: string,
  relativePath: string,
  buffer: Buffer
): Promise<string> {
  const fullPath = path.join(STORAGE_DIR, bucket, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return `${bucket}/${relativePath}`;
}

export async function readLocalStorageFile(
  storagePath: string
): Promise<Buffer> {
  const safePath = storagePath.replace(/^\/+/, "");
  const fullPath = path.resolve(STORAGE_DIR, safePath);
  const root = path.resolve(STORAGE_DIR);
  if (!fullPath.startsWith(root)) {
    throw new Error("Invalid storage path");
  }
  return fs.readFile(fullPath);
}
