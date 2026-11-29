import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dataset upload goes through a server action; the default limit is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
