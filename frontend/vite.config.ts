import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// relative base so the static build can be hosted from any sub-path (e.g. GitHub Pages)
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:8000" } },
  // testTimeout raised from the 5 s default: the opening tests render the whole app and time out on a loaded machine (they pass alone)
  test: { environment: "jsdom", globals: true, setupFiles: ["./tests/setup.ts"], testTimeout: 20000 },
});
