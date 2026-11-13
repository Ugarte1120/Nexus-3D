import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/cotizaciones/*": ["./public/brand/nexus-02-horizontal-dark.png"],
  },
  experimental: {
    // Product files go directly to private Storage; avatars and public idea
    // references use bounded multipart requests (2 MiB plus overhead).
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
