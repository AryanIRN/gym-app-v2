import type { NextConfig } from "next";

/**
 * Beveiligings-headers voor elke pagina en API-route.
 *
 * Content-Security-Policy: de app mag alleen praten met zichzelf en met
 * Supabase. Een kwaadaardig script (bv. via een gekaapte dependency) kan je
 * data dan niet naar een ander domein sturen, de app kan niet in een iframe
 * van een andere site geladen worden, en er laden geen scripts van buitenaf.
 * 'unsafe-inline' voor scripts is nodig voor de inline-scripts die Next.js zelf
 * in de pagina zet.
 */
const isDev = process.env.NODE_ENV === "development";

function supabaseOrigins(): string[] {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
    return [u.origin, `${u.protocol === "http:" ? "ws" : "wss"}://${u.host}`];
  } catch {
    return [];
  }
}

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigins().join(" ")}${isDev ? " ws:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // CSS (±12 kB gzip) direct in de HTML: geen extra verzoek dat het eerste
    // beeld tegenhoudt. Kan door de CSP ('unsafe-inline' voor styles).
    inlineCss: true,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // API-antwoorden bevatten persoonlijke data: nooit bewaren in een gedeelde cache
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
