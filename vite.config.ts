import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Popup + service worker. O script da página é gerado à parte
// (vite.content.config.ts), porque content script não pode ser módulo ES.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        popup: "popup.html",
        background: "src/background/background.ts",
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "[name].js",
        assetFileNames: "[name].[ext]",
      },
    },
    outDir: "dist",
    emptyOutDir: true,
  },
  plugins: [react()],
});
