import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  devIndicators: false,
  allowedDevOrigins: [
    "172.16.102.232",
  ],
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    //optimizePackageImports: [
     // "lucide-react",
     // "react-icons",
     // "recharts",
     // "framer-motion",
     // "@maptiler/sdk",
     // "qrcode.react",
    //],
  },
};

export default nextConfig;

