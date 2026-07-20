import { createReadStream, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";

const rootDir = process.cwd();
const runtimeDir = join(rootDir, ".runtime");
const logDir = join(runtimeDir, "logs");
const modeFile = join(runtimeDir, "mode");

const services = {
  frontend: {
    portEnv: "FRONTEND_PORT",
    defaultPort: "2390",
    command: "corepack",
    args: ["pnpm", "run", "dev:frontend"],
    pidFile: join(runtimeDir, "frontend.pid"),
    logFile: join(logDir, "frontend.dev.log"),
  },
};

const serviceNames = Object.keys(services);

function ensureRuntime() {
  mkdirSync(logDir, { recursive: true });
}

function parseEnv() {
  const envPath = join(rootDir, ".env");

  if (!existsSync(envPath)) {
    return {};
  }

  return Object.fromEntries(
    readFileSync(envPath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"))
      .map((line) => {
        const separatorIndex = line.indexOf("=");

        if (separatorIndex < 0) {
          return [line, ""];
        }

        return [
          line.slice(0, separatorIndex).trim(),
          line.slice(separatorIndex + 1).trim().replace(/^["']|["']$/g, ""),
        ];
      }),
  );
}

function parseSelection(args) {
  const selected = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--" || arg === "--follow") {
      continue;
    }

    if (arg === "--service" || arg === "--services") {
      const value = args[index + 1] ?? "";
      selected.push(...value.split(",").filter(Boolean));
      index += 1;
      continue;
    }

    if (arg.startsWith("--service=") || arg.startsWith("--services=")) {
      selected.push(...arg.split("=")[1].split(",").filter(Boolean));
      continue;
    }

    selected.push(...arg.split(",").filter(Boolean));
  }

  if (selected.length === 0) {
    return serviceNames;
  }

  const unknown = selected.filter((name) => services[name] === undefined);

  if (unknown.length > 0) {
    throw new Error(`Unknown service: ${unknown.join(", ")}`);
  }

  return [...new Set(selected)];
}

function getService(name) {
  const service = services[name];

  if (service === undefined) {
    throw new Error(`Unknown service: ${name}`);
  }

  return service;
}

function getPort(service, env) {
  return env[service.portEnv] ?? service.defaultPort;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: options.stdio ?? "pipe",
  });

  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `${command} failed`);
  }

  return result.stdout ?? "";
}

function pidsOnPort(port) {
  const result = spawnSync("lsof", ["-ti", `tcp:${port}`], {
    encoding: "utf8",
  });

  if (result.status !== 0 && result.stdout.trim().length === 0) {
    return [];
  }

  return result.stdout
    .split(/\s+/)
    .filter(Boolean)
    .map((pidText) => Number.parseInt(pidText, 10))
    .filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);
}

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function terminatePid(pid) {
  if (!isRunning(pid)) {
    return;
  }

  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return;
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    if (!isRunning(pid)) {
      return;
    }
    sleep(100);
  }

  try {
    process.kill(pid, "SIGKILL");
  } catch {
    return;
  }
}

function stopPidFile(pidFile) {
  if (!existsSync(pidFile)) {
    return;
  }

  const pid = Number.parseInt(readFileSync(pidFile, "utf8"), 10);

  if (Number.isInteger(pid) && pid > 0) {
    terminatePid(pid);
  }

  rmSync(pidFile, { force: true });
}

function stopPorts(selectedServices, env) {
  for (const name of selectedServices) {
    const service = getService(name);
    const port = getPort(service, env);
    const pids = pidsOnPort(port);

    for (const pid of pids) {
      terminatePid(pid);
    }
  }
}

function assertPortsFree(selectedServices, env) {
  const occupied = selectedServices.flatMap((name) => {
    const service = getService(name);
    const port = getPort(service, env);
    const pids = pidsOnPort(port);

    return pids.map((pid) => `${name}:${port} pid=${pid}`);
  });

  if (occupied.length > 0) {
    throw new Error(`Ports are still occupied: ${occupied.join(", ")}`);
  }
}

function stopDev(selectedServices, env) {
  ensureRuntime();

  for (const name of selectedServices) {
    stopPidFile(getService(name).pidFile);
  }

  stopPorts(selectedServices, env);
  assertPortsFree(selectedServices, env);
}

function startDev(selectedServices, env) {
  ensureRuntime();
  spawnSync("docker", ["compose", "down"], { cwd: rootDir, stdio: "inherit" });
  stopDev(selectedServices, env);

  for (const name of selectedServices) {
    const service = getService(name);
    const logFd = openSync(service.logFile, "a");
    const port = getPort(service, env);
    const child = spawn(service.command, service.args, {
      cwd: rootDir,
      detached: true,
      env: {
        ...process.env,
        ...env,
        [service.portEnv]: port,
      },
      stdio: ["ignore", logFd, logFd],
    });

    writeFileSync(service.pidFile, `${child.pid}`);
    child.unref();
  }

  writeFileSync(modeFile, "dev");
  console.log(`Started dev services: ${selectedServices.join(", ")}`);
}

function hasRunningDev(selectedServices) {
  return selectedServices.some((name) => {
    const pidFile = getService(name).pidFile;

    if (!existsSync(pidFile)) {
      return false;
    }

    const pid = Number.parseInt(readFileSync(pidFile, "utf8"), 10);
    return Number.isInteger(pid) && isRunning(pid);
  });
}

function hasRunningCompose() {
  try {
    return run("docker", ["compose", "ps", "--status", "running", "--services"])
      .trim()
      .length > 0;
  } catch {
    return false;
  }
}

function showDevLogs(selectedServices, follow) {
  ensureRuntime();
  const logFiles = selectedServices.map((name) => getService(name).logFile);

  if (follow) {
    spawn("tail", ["-f", ...logFiles], { stdio: "inherit" });
    return;
  }

  for (const logFile of logFiles) {
    if (existsSync(logFile)) {
      createReadStream(logFile).pipe(process.stdout);
    }
  }
}

function showComposeLogs(selectedServices, follow) {
  const args = ["compose", "logs"];

  if (follow) {
    args.push("-f");
  }

  args.push(...selectedServices);
  const child = spawn("docker", args, { cwd: rootDir, stdio: "inherit" });
  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

function logs(selectedServices, follow) {
  const mode = existsSync(modeFile) ? readFileSync(modeFile, "utf8").trim() : "";

  if (mode === "dev" && hasRunningDev(selectedServices)) {
    showDevLogs(selectedServices, follow);
    return;
  }

  if (hasRunningCompose()) {
    showComposeLogs(selectedServices, follow);
    return;
  }

  showDevLogs(selectedServices, follow);
}

function stopAll(selectedServices, env) {
  ensureRuntime();
  for (const name of selectedServices) {
    stopPidFile(getService(name).pidFile);
  }
  spawnSync("docker", ["compose", "down"], { cwd: rootDir, stdio: "inherit" });
  stopPorts(selectedServices, env);
  assertPortsFree(selectedServices, env);
  writeFileSync(modeFile, "stopped");
  console.log("Stopped dev processes and compose containers.");
}

function main() {
  const [command = "", ...args] = process.argv.slice(2);
  const selectedServices = parseSelection(args);
  const env = parseEnv();
  const follow = args.includes("--follow");

  if (command === "dev") {
    startDev(selectedServices, env);
    return;
  }

  if (command === "prepare-up") {
    ensureRuntime();
    stopDev(selectedServices, env);
    writeFileSync(modeFile, "docker");
    return;
  }

  if (command === "logs") {
    logs(selectedServices, follow);
    return;
  }

  if (command === "stop") {
    stopAll(selectedServices, env);
    return;
  }

  throw new Error("Expected command: dev, prepare-up, logs, or stop");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
