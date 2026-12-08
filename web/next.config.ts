import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  turbopack: { root: __dirname },
  // The browser calls /api/..., and Next.js passes it to the FastAPI backend.
  rewrites: async () => [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:8000"}/:path*` }],
};
export default config;
