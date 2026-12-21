import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GadgetVault — Gadget & Warranty Tracker",
    short_name: "GadgetVault",
    description:
      "Offline-ready personal gadget info list, warranty tracker, and receipt vault.",
    start_url: `${basePath}/`,
    display: "standalone",
    background_color: "#090d16",
    theme_color: "#4f46e5",
    icons: [
      {
        src: `${basePath}/icon.svg`,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: `${basePath}/icon.svg`,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
