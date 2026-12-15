import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EventQR Validator",
    short_name: "EventQR",
    description: "Scan guests in at the door",
    start_url: "/validate",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1e0a3c",
    theme_color: "#f05537",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
