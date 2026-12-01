import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** App installable : les chemins sont relatifs au manifeste, donc justes aussi sous /presse-vue/ (GitHub Pages). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Presse-Vue",
    short_name: "Presse-Vue",
    description: "Collez n'importe quoi, transformez-le, recopiez-le. Tout reste sur votre appareil.",
    lang: "fr-CA",
    start_url: "./",
    scope: "./",
    display: "standalone",
    background_color: "#FAF7F3",
    theme_color: "#FAF7F3",
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
