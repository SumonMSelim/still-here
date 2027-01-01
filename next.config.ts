import type { NextConfig } from "next";

const backendUrl = process.env.AMPLIFY_BACKEND_URL;

// connect-src makes the browser itself enforce the promise that files stay here: pages can only talk to this app and its backend.
const csp = [
  "default-src 'self'",
  `connect-src 'self' ${backendUrl ?? ""}`,
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // The backend URL and publishable key reach browser code inlined at build.
  // Both only grant anon or the signed-in user: row level security protects the data.
  env: {
    AMPLIFY_BACKEND_URL: backendUrl,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    PUBLIC_VERSION: process.env.PUBLIC_VERSION ?? "dev",
  },
  // The dev server needs eval and a web socket, so the headers are for real builds only.
  headers: async () =>
    process.env.NODE_ENV !== "production"
      ? []
      : [
          {
            source: "/:path*",
            headers: [
              { key: "Content-Security-Policy", value: csp },
              { key: "Strict-Transport-Security", value: "max-age=31536000" },
              { key: "X-Content-Type-Options", value: "nosniff" },
              { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            ],
          },
        ],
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
