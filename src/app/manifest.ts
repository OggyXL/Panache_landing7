import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WearWise",
    short_name: "WearWise",
    description: "Your wardrobe, planned. Get more outfits from the clothes you already own.",
    start_url: "/today",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#651129",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
