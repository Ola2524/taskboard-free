import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const envApiUrl = (globalThis as { process?: { env?: Record<string, string> } })
  .process?.env?.VITE_API_URL;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: envApiUrl ?? "http://localhost:4000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
