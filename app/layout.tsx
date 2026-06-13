import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Saira_Condensed, Pixelify_Sans, Caveat } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Numeric / display font — all big numbers, the wordmark, set tags.
const sairaCondensed = Saira_Condensed({
  variable: "--font-saira",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

// Theme fonts: pixel (Arcade) en handgeschreven (Notebook).
const pixelifySans = Pixelify_Sans({
  variable: "--font-pixel",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const caveat = Caveat({
  variable: "--font-hand",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

// --- VIEWPORT CONFIG (Voor de echte App-ervaring) ---
export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false, // Voorkomt irritant inzoomen op iPhone bij inputs
};

// --- METADATA (Voor PWA & Homescreen) ---
export const metadata: Metadata = {
  title: "TITAN CORE",
  description: "Workout & Herstel Tracker",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TITAN CORE",
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl" className="dark">
      <head>
        {/* Extra meta tag voor iOS om de statusbar zwart te maken */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="apple-touch-icon" href="/logo.png" />
      </head>
      <body
        suppressHydrationWarning={true}
        className={`${geistSans.variable} ${geistMono.variable} ${sairaCondensed.variable} ${pixelifySans.variable} ${caveat.variable} antialiased selection:bg-blue-500/30`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}