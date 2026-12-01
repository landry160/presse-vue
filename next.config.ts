import type { NextConfig } from "next";
import { readFileSync } from "node:fs";

// Version des moteurs lourds : leurs fichiers sont servis sous /ocr/<version>/ et /pdf/<version>/,
// pour qu'une mise à jour ne serve jamais un vieux fichier gardé en cache (voir scripts/copier-moteurs.mjs).
const ver = (pkg: string) => JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, "utf8")).version as string;

// Sur GitHub Pages, le site est servi sous /<nom-du-depot>/ : le workflow passe NEXT_PUBLIC_BASE_PATH.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export", // site 100 % statique dans out/
  env: { NEXT_PUBLIC_OCR_VER: ver("tesseract.js"), NEXT_PUBLIC_PDF_VER: ver("pdfjs-dist") },
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
