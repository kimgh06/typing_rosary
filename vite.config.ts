import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

function parsePort(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "2390", 10);

  if (Number.isNaN(parsed)) {
    return 2390;
  }

  return parsed;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = parsePort(env.FRONTEND_PORT);

  return {
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port,
      allowedHosts: ["rosarium.kimgh06.com"],
    },
    preview: {
      host: "0.0.0.0",
      port,
      allowedHosts: ["rosarium.kimgh06.com"],
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
    },
  };
});
