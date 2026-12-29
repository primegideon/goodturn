import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const backendOrigin = (() => {
  const raw = process.env.AMPLIFY_BACKEND_URL?.trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || (!isProd && parsed.protocol === "http:")
      ? parsed.origin
      : "";
  } catch {
    return "";
  }
})();

const connectSrcSources = backendOrigin
  ? `'self' https://challenges.cloudflare.com ${backendOrigin}${isProd ? "" : " http://localhost:* ws://localhost:* wss://localhost:*"}`
  : `'self' https://challenges.cloudflare.com https:${isProd ? "" : " http://localhost:* ws://localhost:* wss://localhost:*"}`;

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "frame-src 'self' https://challenges.cloudflare.com",
  `connect-src ${connectSrcSources}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  isProd
    ? "frame-ancestors 'self'"
    : "frame-ancestors 'self' https://*.run.app https://aistudio.google.com https://*.google.com",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin-allow-popups",
  },
  { key: "Content-Security-Policy", value: cspDirectives },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: {
    qualities: [75, 90],
  },
  allowedDevOrigins: [
    "ais-dev-7plcemaz2uoormd27ay6g6-815549287384.europe-west2.run.app",
    "ais-pre-7plcemaz2uoormd27ay6g6-815549287384.europe-west2.run.app",
    "*.run.app",
  ],
  cacheComponents: true,
  partialPrefetching: true,
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? "",
    AMPLIFY_BACKEND_PUBLISHABLE_KEY:
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "",
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
