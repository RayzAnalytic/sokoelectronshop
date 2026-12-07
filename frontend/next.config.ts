import type { NextConfig } from "next";

const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
let apiPattern: { protocol: "http" | "https"; hostname: string; port?: string } | null = null;

try {
  const parsed = new URL(apiUrl);
  apiPattern = {
    protocol: parsed.protocol.replace(":", "") as "http" | "https",
    hostname: parsed.hostname,
    ...(parsed.port ? { port: parsed.port } : {}),
  };
} catch {
  apiPattern = null;
}

const nextConfig: NextConfig = {
  trailingSlash: true,
  devIndicators: false,
  allowedDevOrigins: ["172.16.102.232"],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
    remotePatterns: [
      ...(apiPattern ? [{ ...apiPattern, pathname: "/media/**" }] : []),
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/media/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000", pathname: "/media/**" },
    ],
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "react-icons",
      "recharts",
      "framer-motion",
      "@maptiler/sdk",
      "qrcode.react",
    ],
  },
};

export default nextConfig;
