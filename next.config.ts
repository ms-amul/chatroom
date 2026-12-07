import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  turbopack: {
    root: process.cwd(),
  },
  outputFileTracingIncludes: {
    '/api/pfps': ['./public/pfp/**/*'],
  },
};

export default nextConfig;
