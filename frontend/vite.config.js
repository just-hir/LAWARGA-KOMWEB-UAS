import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        lapor: resolve(import.meta.dirname, "lapor.html"),
        laporan: resolve(import.meta.dirname, "laporan.html"),
      },
    },
  },
});
