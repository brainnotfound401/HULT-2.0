import path from "path";
import { fileURLToPath } from "url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const root = path.dirname(fileURLToPath(import.meta.url));
const NGROK_HOSTS = [".ngrok-free.app", ".ngrok-free.dev", ".ngrok.app", ".ngrok.dev", ".ngrok.io"];

// "--mode single" makes one HTML file for quick previews.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode.startsWith("single") ? [viteSingleFile()] : [])],
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
    },
  },
  // Let ngrok addresses reach the dev and preview servers (Vite blocks unknown hosts by default).
  server: { allowedHosts: NGROK_HOSTS },
  preview: { allowedHosts: NGROK_HOSTS },
  build: {
    rollupOptions: {
      input: path.resolve(root, "index.html"),
    },
  },
}));
