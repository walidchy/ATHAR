import type { NextConfig } from "next";

const api = (process.env.ATHAR_API_URL ?? "http://127.0.0.1:8010").replace(/\/$/, "");
const dev = process.env.NODE_ENV !== "production";

// The browser only ever talks to this origin. Requests to /api/v1 are passed to the API,
// so the session cookie is first-party and no cross-origin access has to be opened.
// The one exception is YouTube's player, in its own frame, once somebody has pressed play.
// 'wasm-unsafe-eval' lets the site run the engine that finds a hand in a picture, and nothing else that is compiled.
// The camera is for this site only, and the browser still asks. Both hold on every page and not only in the studios:
// a page reached by a link inside the site keeps the policy of the one it was opened with.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Addresses people may expect, each kept in one place only: the page that really holds the thing.
// Temporary on purpose: any of them may become a page of its own later.
const MOVED: [from: string, to: string][] = [
  ["/my-learning", "/dashboard"],
  ["/skills", "/dashboard#skills"],
  ["/achievements", "/dashboard#achievements"],
  ["/projects", "/dashboard#projects"],
  ["/bookmarks", "/dashboard#saved"],
  ["/notes", "/dashboard#notes"],
  ["/settings", "/profile"],
  ["/practice", "/workshops"],
  ["/learning-paths", "/paths"],
  ["/knowledge-map", "/crafts"],
  ["/learn", "/courses"],
  ["/learn/:course", "/courses/:course"],
  ["/mentor", "/tutor"],
];

const nextConfig: NextConfig = {
  // The container image asks for a server that carries only what it uses.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  // left to itself, `next dev` writes an AGENTS.md of its own in this folder, and puts it back when it is removed
  agentRules: false,
  experimental: { agentUpgrade: false },
  async redirects() {
    return MOVED.map(([source, destination]) => ({ source, destination, permanent: false }));
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/((?!api/).*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
