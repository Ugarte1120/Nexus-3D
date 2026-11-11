import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/cotizaciones/*": ["./public/brand/nexus-02-horizontal-dark.png"],
  },
  experimental: {
    // Product files go directly to private Storage; only avatar multipart
    // requests (2 MiB plus overhead) still pass through Server Actions.
    serverActions: { bodySizeLimit: "3mb" },
    proxyClientMaxBodySize: "3mb",
  },
  images: {
    remotePatterns: supabaseUrl
      ? [new URL(`${supabaseUrl}/storage/v1/object/public/product-images/**`)]
      : [],
  },
};

export default nextConfig;
