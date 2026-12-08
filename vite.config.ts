import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    // three.js alone is about 700 kB minified
    chunkSizeWarningLimit: 1200,
  },
});
