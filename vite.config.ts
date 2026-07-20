import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const DEFAULT_PORT = 2390;
const DEFAULT_ALLOWED_HOSTS = "rosarium.kimgh06.com";

function parsePort(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isNaN(parsed) ? DEFAULT_PORT : parsed;
}

function parseAllowedHosts(value: string | undefined): string[] {
  return (value ?? DEFAULT_ALLOWED_HOSTS)
    .split(",")
    .map((host) => host.trim())
    .filter((host) => host.length > 0);
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = parsePort(env.FRONTEND_PORT);
  const allowedHosts = parseAllowedHosts(env.FRONTEND_ALLOWED_HOSTS);

  return {
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port,
      allowedHosts,
    },
    preview: {
      host: "0.0.0.0",
      port,
      allowedHosts,
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
    },
  };
});
