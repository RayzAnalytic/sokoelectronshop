import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "RazeStore — Buy Phones, TVs, Laptops Online",
    short_name: "RazeStore",
    description:
      "Shop phones, TVs, laptops, and more. Fast delivery, secure payments, easy returns.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F4F6FA",
    theme_color: "#17213F",
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
