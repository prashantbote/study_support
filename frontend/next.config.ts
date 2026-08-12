import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Expose backend URL to the browser bundle.
  // Set NEXT_PUBLIC_API_URL in Vercel's Environment Variables dashboard.
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
  },
};

export default nextConfig;
