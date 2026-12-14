import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  turbopack: { root: __dirname },
  // The browser calls /api/..., and Next.js passes it to the FastAPI backend.
  rewrites: async () => [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:8000"}/:path*` }],
  headers: async () => [
    // Hand control: the worker that sees the camera pictures may only connect to our own site.
    { source: "/hand/worker.mjs", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'" }] },
    // Large files whose content never changes under the same name.
    ...["/hand/:version(v\\d.*)/:path*", "/hand/hand_landmarker.task"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] })),
  ],
};
export default config;
