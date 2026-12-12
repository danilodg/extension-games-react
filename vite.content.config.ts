import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Script injetado nas páginas das lojas: um arquivo só, formato IIFE.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: "src/content/content.tsx",
      formats: ["iife"],
      name: "PromoJogos",
      fileName: () => "content.js",
    },
  },
});
