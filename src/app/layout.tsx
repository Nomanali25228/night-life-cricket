import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Outfit } from "next/font/google";
import { ImageProtection } from "@/components/ImageProtection";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Night Life Sports Club | Cricket Arena, Padel Courts, Restaurant & Events",
    template: "%s | Night Life Sports Club",
  },
  description:
    "Book 3 floodlit Cricket Pitches (Rs. 4,000/hr) and 2 Padel Courts (Rs. 5,000/hr) online at Night Life Sports Club. Featuring an on-site restaurant, birthday & event hosting, and upcoming Gym, Horse Riding, ATV Bikes & Swimming Pool.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#081818",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body
        className="min-h-full flex flex-col bg-[#081818] text-white selection:bg-[#E0C040] selection:text-[#081818]"
        style={{ fontFamily: "var(--font-outfit), system-ui, sans-serif" }}
      >
        <ImageProtection />
        {children}
      </body>
    </html>
  );
}
