-- ============================================================================
-- Night Life Sports Club - Initial Seed Data
-- Active Facilities: 3 Cricket Pitches (Rs. 4,000/hr) + 2 Padel Courts (Rs. 5,000/hr)
-- Coming Soon: World Class Gym, Horse Riding, ATV Bike, Swimming Pool,
--              Corporate Events Management, Guest Room, Conference Room
-- Note: Zero fake bank/JazzCash/Easypaisa details are seeded.
-- ============================================================================

INSERT INTO public.admin_settings (
  id,
  club_name,
  tagline,
  whatsapp_number,
  contact_phone,
  contact_email,
  address,
  opening_hour,
  closing_hour,
  default_advance_percentage,
  currency_symbol,
  email_notifications_enabled
)
VALUES (
  1,
  'Night Life Sports Club',
  '3 Floodlit Cricket Pitches, 2 Padel Courts, Restaurant & Private Event Hosting',
  '',
  '',
  'nightlifesports.booking@gmail.com',
  'Night Life Sports Club Sports Complex',
  18,
  24,
  25,
  'Rs.',
  TRUE
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.facilities (
  name,
  slug,
  sport_type,
  description,
  image_url,
  base_hourly_rate,
  is_active,
  is_booking_enabled,
  is_coming_soon,
  coming_soon_price_label,
  specs,
  sort_order
)
VALUES
(
  'Left Side Cricket Pitch',
  'left-side-cricket-pitch',
  'Cricket',
  'Full-size floodlit astro-turf cricket pitch engineered for high-intensity night matches, leagues, and group sessions. Includes 2 bats, 2 tapes, and 2 balls free with every slot booking.',
  '/images/photos/Left Side Cricket Pitch.jpeg',
  4000,
  TRUE,
  TRUE,
  FALSE,
  NULL,
  '["2 Bats, 2 Tapes & 2 Balls Free", "Pro Shock-Absorbing Astro Turf", "Anti-Glare LED Stadium Floodlights", "30-ft High Safety Netting & Stumps"]'::jsonb,
  1
),
(
  'Center Cricket Pitch',
  'center-cricket-pitch',
  'Cricket',
  'Full-size floodlit astro-turf cricket pitch engineered for high-intensity night matches, leagues, and group sessions. Includes 2 bats, 2 tapes, and 2 balls free with every slot booking.',
  '/images/photos/Center Cricket Pitch.jpeg',
  4000,
  TRUE,
  TRUE,
  FALSE,
  NULL,
  '["2 Bats, 2 Tapes & 2 Balls Free", "Pro Shock-Absorbing Astro Turf", "Anti-Glare LED Stadium Floodlights", "30-ft High Safety Netting & Stumps"]'::jsonb,
  2
),
(
  'Right Cricket Pitch',
  'right-cricket-pitch',
  'Cricket',
  'Full-size floodlit astro-turf cricket pitch engineered for high-intensity night matches, leagues, and group sessions. Includes 2 bats, 2 tapes, and 2 balls free with every slot booking.',
  '/images/photos/Right Cricket Pitch.jpeg',
  4000,
  TRUE,
  TRUE,
  FALSE,
  NULL,
  '["2 Bats, 2 Tapes & 2 Balls Free", "Pro Shock-Absorbing Astro Turf", "Anti-Glare LED Stadium Floodlights", "30-ft High Safety Netting & Stumps"]'::jsonb,
  3
),
(
  'Padel Court 01 – Orange',
  'padel-1',
  'Padel',
  'International-standard panoramic glass padel court with cushioned synthetic turf and glare-free overhead LED floodlights.',
  '/images/photos/padel-1.jpg',
  5000,
  TRUE,
  TRUE,
  FALSE,
  NULL,
  '["Panoramic Tempered Glass Walls", "Pro Padel Synthetic Turf", "Glare-Free Overhead LEDs", "Player Lounge & Restaurant Access"]'::jsonb,
  4
),
(
  'Padel Court 02 – Blue',
  'padel-2',
  'Padel',
  'International-standard panoramic glass padel court with cushioned synthetic turf and glare-free overhead LED floodlights.',
  '/images/photos/padel-2.jpg',
  5000,
  TRUE,
  TRUE,
  FALSE,
  NULL,
  '["Panoramic Tempered Glass Walls", "Pro Padel Synthetic Turf", "Glare-Free Overhead LEDs", "Player Lounge & Restaurant Access"]'::jsonb,
  5
),
(
  'World Class Gym',
  'world-class-gym',
  'Fitness',
  'Modern strength, conditioning, and athletic training studio equipped with commercial cardio and free-weight zones.',
  '/images/photos/gym.jpg',
  0,
  TRUE,
  FALSE,
  TRUE,
  'Pricing Coming Soon',
  '["Commercial Strength & Cardio Gear", "Athlete Conditioning Zone", "Locker & Shower Suites"]'::jsonb,
  6
),
(
  'Horse Riding Club',
  'horse-riding',
  'Equestrian',
  'Dedicated equestrian riding arena and guided horse riding tracks for beginners and enthusiasts.',
  '/images/photos/horse-riding.jpg',
  0,
  TRUE,
  FALSE,
  TRUE,
  'Pricing Coming Soon',
  '["Trained Riding Horses", "Safety Gear & Guided Tracks", "Floodlit Evening Sessions"]'::jsonb,
  7
),
(
  'ATV Bike Adventure Track',
  'atv-bike-track',
  'Adventure',
  'Action-packed outdoor ATV quad bike trail built for adrenaline rides and group weekend thrills.',
  '/images/photos/atv-bike.jpg',
  0,
  TRUE,
  FALSE,
  TRUE,
  'Pricing Coming Soon',
  '["All-Terrain Quad Bikes", "Protective Helmets & Briefing", "Dedicated Off-Road Circuit"]'::jsonb,
  8
),
(
  'Swimming Pool',
  'swimming-pool',
  'Aquatics',
  'Temperature-balanced recreational and lap swimming pool with poolside lounge seating.',
  '/images/photos/swimming-pool.jpg',
  0,
  TRUE,
  FALSE,
  TRUE,
  'Pricing Coming Soon',
  '["Filtered Lap & Leisure Pool", "Poolside Deck & Changing Rooms", "Lifeguard Supervised"]'::jsonb,
  9
),

(
  'Guest Rooms',
  'guest-rooms',
  'Hospitality',
  'Comfortable on-site guest rooms for visiting teams, weekend staycations, and event guests.',
  '/images/photos/guest-rooms.jpg',
  0,
  TRUE,
  FALSE,
  TRUE,
  'Pricing Coming Soon',
  '["Furnished Private Suites", "Club & Restaurant Access", "24/7 Security & Parking"]'::jsonb,
  11
),
(
  'Conference Room',
  'conference-room',
  'Business & Meetings',
  'Executive air-conditioned conference room for corporate offsites, team briefings, and private meetings.',
  '/images/photos/conference-room.jpg',
  0,
  TRUE,
  FALSE,
  TRUE,
  'Pricing Coming Soon',
  '["AV Presentation Screen & Wi-Fi", "Executive Boardroom Seating", "On-Site Restaurant Catering"]'::jsonb,
  12
)
ON CONFLICT (slug) DO NOTHING;
