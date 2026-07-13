const cors = require("cors");
const crypto = require("crypto");
const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const { spawn } = require("child_process");

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const PROCESS_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_BUFFER_EVENTS = 4000;
const MAX_PROCESSES_TRACKED = 200;
const AUTH_COOKIE_NAME = "playwright_runner_auth";
const AUTH_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const AUTH_USERNAME = process.env.RUNNER_AUTH_USER || "admin";
const AUTH_PASSWORD = process.env.RUNNER_AUTH_PASSWORD || "admin123!";

const PLAYWRIGHT_PROJECT_DIR = process.env.PLAYWRIGHT_PROJECT_DIR
  ? path.resolve(process.env.PLAYWRIGHT_PROJECT_DIR)
  : path.resolve(__dirname, "../eregio-e2e");

const PLAYWRIGHT_PACKAGE_JSON = path.join(PLAYWRIGHT_PROJECT_DIR, "package.json");
const PLAYWRIGHT_CONFIG = path.join(PLAYWRIGHT_PROJECT_DIR, "playwright.config.ts");
const PLAYWRIGHT_REPORT_DIR = path.join(PLAYWRIGHT_PROJECT_DIR, "playwright-report");
const PLAYWRIGHT_REPORT_INDEX = path.join(PLAYWRIGHT_REPORT_DIR, "index.html");

const lifecycleBaseNames = new Set([
  "prepare",
  "prepublish",
  "prepublishOnly",
  "prepack",
  "postpack",
  "publish",
  "postpublish",
  "preinstall",
  "install",
  "postinstall",
  "preuninstall",
  "uninstall",
  "postuninstall",
  "preversion",
  "version",
  "postversion",
  "pretest",
  "test",
  "posttest",
  "prestop",
  "stop",
  "poststop",
  "prestart",
  "start",
  "poststart",
  "prerestart",
  "restart",
  "postrestart",
  "preshrinkwrap",
  "shrinkwrap",
  "postshrinkwrap"
]);

/**
 * Map<processId, {
 *   processId: string,
 *   script: string,
 *   command: string,
 *   childProcess: ChildProcess | null,
 *   startTime: string,
 *   status: "running" | "completed" | "failed" | "terminated",
 *   exitCode: number | null,
 *   finishTime: string | null,
 *   outputBuffer: Array<{ type: string, timestamp: string, message: string }>,
 *   sseClients: Set<Response>,
 *   timeoutHandle: Timeout | null,
 *   stopReason: string | null
 * }>
 */
const processes = new Map();
const authSessions = new Map();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) {
    return {};
  }

  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separatorIndex = part.indexOf("=");
        if (separatorIndex < 0) {
          return [part, ""];
        }

        const key = part.slice(0, separatorIndex).trim();
        const value = part.slice(separatorIndex + 1).trim();
        return [key, decodeURIComponent(value)];
      })
  );
}

function buildAuthCookie(token, maxAgeMs = AUTH_SESSION_TTL_MS) {
  const secureAttribute = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const maxAgeSeconds = Math.floor(maxAgeMs / 1000);
  return `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secureAttribute}`;
}

function clearAuthCookie() {
  return `${AUTH_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function getSessionFromRequest(req) {
  const cookies = parseCookies(req);
  const token = cookies[AUTH_COOKIE_NAME];
  if (!token) {
    return null;
  }

  const session = authSessions.get(token);
  if (!session) {
    return null;
  }

  if (session.expiresAt < Date.now()) {
    authSessions.delete(token);
    return null;
  }

  session.expiresAt = Date.now() + AUTH_SESSION_TTL_MS;
  return {
    token,
    username: session.username
  };
}

function issueSession(username) {
  const token = crypto.randomBytes(24).toString("hex");
  authSessions.set(token, {
    username,
    expiresAt: Date.now() + AUTH_SESSION_TTL_MS
  });
  return token;
}

function requireAuth(req, res, next) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized. Please sign in." });
  }

  req.auth = session;
  res.setHeader("Set-Cookie", buildAuthCookie(session.token));
  return next();
}

app.post("/api/auth/login", (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  const usernameBuffer = Buffer.from(username);
  const expectedUsernameBuffer = Buffer.from(AUTH_USERNAME);
  const passwordBuffer = Buffer.from(password);
  const expectedPasswordBuffer = Buffer.from(AUTH_PASSWORD);

  const usernameMatches =
    usernameBuffer.length === expectedUsernameBuffer.length &&
    crypto.timingSafeEqual(usernameBuffer, expectedUsernameBuffer);
  const passwordMatches =
    passwordBuffer.length === expectedPasswordBuffer.length &&
    crypto.timingSafeEqual(passwordBuffer, expectedPasswordBuffer);

  if (!usernameMatches || !passwordMatches) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  const token = issueSession(AUTH_USERNAME);
  res.setHeader("Set-Cookie", buildAuthCookie(token));
  return res.json({ authenticated: true, username: AUTH_USERNAME });
});

app.get("/api/auth/status", (req, res) => {
  const session = getSessionFromRequest(req);
  if (!session) {
    return res.json({ authenticated: false });
  }

  res.setHeader("Set-Cookie", buildAuthCookie(session.token));
  return res.json({ authenticated: true, username: session.username });
});

app.post("/api/auth/logout", (req, res) => {
  const session = getSessionFromRequest(req);
  if (session) {
    authSessions.delete(session.token);
  }

  res.setHeader("Set-Cookie", clearAuthCookie());
  return res.json({ message: "Logged out" });
});

app.use("/api", (req, res, next) => {
  if (req.path.startsWith("/auth/")) {
    return next();
  }

  return requireAuth(req, res, next);
});

app.use("/playwright-report", requireAuth, express.static(PLAYWRIGHT_REPORT_DIR));

function isLifecycleScript(scriptName) {
  if (lifecycleBaseNames.has(scriptName)) {
    return true;
  }

  const preOrPostMatch = scriptName.match(/^(pre|post)(.+)$/);
  if (!preOrPostMatch) {
    return false;
  }

  return lifecycleBaseNames.has(preOrPostMatch[2]);
}

async function validatePlaywrightProject() {
  try {
    await fs.access(PLAYWRIGHT_PROJECT_DIR);
  } catch {
    const error = new Error(`Playwright project directory not found: ${PLAYWRIGHT_PROJECT_DIR}`);
    error.status = 500;
    throw error;
  }

  try {
    await fs.access(PLAYWRIGHT_PACKAGE_JSON);
  } catch {
    const error = new Error(`package.json not found in Playwright project: ${PLAYWRIGHT_PACKAGE_JSON}`);
    error.status = 500;
    throw error;
  }

  try {
    await fs.access(PLAYWRIGHT_CONFIG);
  } catch {
    const error = new Error("playwright.config.ts not found in Playwright project root");
    error.status = 500;
    throw error;
  }
}

async function readAvailableScripts() {
  await validatePlaywrightProject();

  const packageRaw = await fs.readFile(PLAYWRIGHT_PACKAGE_JSON, "utf8");
  const packageJson = JSON.parse(packageRaw);
  const scripts = packageJson.scripts || {};

  return Object.fromEntries(
    Object.entries(scripts).filter(([name]) => !isLifecycleScript(name))
  );
}

function newProcessId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function trimOldProcesses() {
  if (processes.size <= MAX_PROCESSES_TRACKED) {
    return;
  }

  const completed = [...processes.values()]
    .filter((p) => p.status !== "running")
    .sort((a, b) => new Date(a.finishTime || a.startTime) - new Date(b.finishTime || b.startTime));

  while (processes.size > MAX_PROCESSES_TRACKED && completed.length > 0) {
    const old = completed.shift();
    if (old) {
      processes.delete(old.processId);
    }
  }
}

function sendSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function pushOutput(processRecord, event) {
  processRecord.outputBuffer.push(event);
  if (processRecord.outputBuffer.length > MAX_BUFFER_EVENTS) {
    processRecord.outputBuffer.shift();
  }

  for (const client of processRecord.sseClients) {
    sendSse(client, event);
  }
}

function closeSseClients(processRecord) {
  for (const client of processRecord.sseClients) {
    const statusEvent = {
      type: "status",
      timestamp: new Date().toISOString(),
      status: processRecord.status,
      exitCode: processRecord.exitCode,
      reason: processRecord.stopReason
    };
    sendSse(client, statusEvent);
    client.end();
  }
  processRecord.sseClients.clear();
}

function finalizeProcess(processRecord, exitCode, signal) {
  if (processRecord.status !== "running") {
    return;
  }

  if (processRecord.timeoutHandle) {
    clearTimeout(processRecord.timeoutHandle);
    processRecord.timeoutHandle = null;
  }

  processRecord.exitCode = typeof exitCode === "number" ? exitCode : null;
  processRecord.finishTime = new Date().toISOString();

  if (
    processRecord.stopReason === "terminated" ||
    processRecord.stopReason === "timeout" ||
    processRecord.stopReason === "reset"
  ) {
    processRecord.status = "terminated";
  } else if (exitCode === 0) {
    processRecord.status = "completed";
  } else {
    processRecord.status = "failed";
  }

  const summary = {
    type: "status",
    timestamp: new Date().toISOString(),
    status: processRecord.status,
    exitCode: processRecord.exitCode,
    signal,
    reason: processRecord.stopReason
  };
  processRecord.outputBuffer.push(summary);

  closeSseClients(processRecord);
  trimOldProcesses();
}

function terminateChildProcessTree(childProcess, force = false) {
  if (!childProcess || typeof childProcess.pid !== "number") {
    return;
  }

  const pid = childProcess.pid;

  if (process.platform === "win32") {
    const args = ["/PID", String(pid), "/T"];
    if (force) {
      args.push("/F");
    }

    try {
      const killer = spawn("taskkill", args, {
        stdio: ["ignore", "ignore", "ignore"],
        windowsHide: true
      });

      killer.on("error", () => {
        // Ignore when process already exited or taskkill is unavailable.
      });
    } catch {
      // Ignore when process already exited.
    }
    return;
  }

  try {
    process.kill(-pid, force ? "SIGKILL" : "SIGTERM");
  } catch {
    try {
      childProcess.kill(force ? "SIGKILL" : "SIGTERM");
    } catch {
      // Ignore race where process exits between checks.
    }
  }
}

function terminateProcess(processId, reason = "terminated") {
  const processRecord = processes.get(processId);
  if (!processRecord) {
    return { ok: false, message: "Process not found" };
  }

  if (processRecord.status !== "running" || !processRecord.childProcess) {
    return { ok: false, message: `Process is already ${processRecord.status}` };
  }

  processRecord.stopReason = reason;
  terminateChildProcessTree(processRecord.childProcess, false);

  setTimeout(() => {
    const current = processes.get(processId);
    if (!current || current.status !== "running" || !current.childProcess) {
      return;
    }

    current.stopReason = reason;
    terminateChildProcessTree(current.childProcess, true);
  }, 5000);

  return { ok: true };
}

function processSummary(processRecord) {
  return {
    processId: processRecord.processId,
    script: processRecord.script,
    command: processRecord.command,
    startTime: processRecord.startTime,
    finishTime: processRecord.finishTime,
    status: processRecord.status,
    exitCode: processRecord.exitCode,
    reason: processRecord.stopReason
  };
}

app.get("/api/scripts", async (req, res) => {
  try {
    const scripts = await readAvailableScripts();
    return res.json({ scripts });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});

app.post("/api/run", async (req, res) => {
  const script = req.body?.script;
  if (!script || typeof script !== "string") {
    return res.status(400).json({ error: "Body must include a valid script name" });
  }

  let scripts;
  try {
    scripts = await readAvailableScripts();
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message });
  }

  if (!scripts[script]) {
    return res.status(400).json({ error: `Script not found: ${script}` });
  }

  const processId = newProcessId();
  const command = `npm run ${script}`;
  const isWindows = process.platform === "win32";

  const processRecord = {
    processId,
    script,
    command,
    childProcess: null,
    startTime: new Date().toISOString(),
    status: "running",
    exitCode: null,
    finishTime: null,
    outputBuffer: [],
    sseClients: new Set(),
    timeoutHandle: null,
    stopReason: null
  };

  processes.set(processId, processRecord);

  let child;
  try {
    child = spawn("npm", ["run", script], {
      cwd: PLAYWRIGHT_PROJECT_DIR,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      shell: isWindows,
      detached: !isWindows,
      windowsHide: true
    });
  } catch (error) {
    processes.delete(processId);
    return res.status(500).json({
      error: "Failed to start script",
      details: error.message
    });
  }

  processRecord.childProcess = child;

  processRecord.timeoutHandle = setTimeout(() => {
    const result = terminateProcess(processId, "timeout");
    if (!result.ok) {
      return;
    }

    pushOutput(processRecord, {
      type: "stderr",
      timestamp: new Date().toISOString(),
      message: `Process exceeded ${PROCESS_TIMEOUT_MS / 60000} minutes and was terminated.`
    });
  }, PROCESS_TIMEOUT_MS);

  child.stdout.on("data", (chunk) => {
    pushOutput(processRecord, {
      type: "stdout",
      timestamp: new Date().toISOString(),
      message: chunk.toString()
    });
  });

  child.stderr.on("data", (chunk) => {
    pushOutput(processRecord, {
      type: "stderr",
      timestamp: new Date().toISOString(),
      message: chunk.toString()
    });
  });

  child.on("error", (error) => {
    processRecord.stopReason = processRecord.stopReason || "spawn-error";
    pushOutput(processRecord, {
      type: "stderr",
      timestamp: new Date().toISOString(),
      message:
        error.code === "ENOENT"
          ? "npm command not found. Ensure Node.js/npm is installed and available in PATH."
          : `Failed to execute script: ${error.message}`
    });
    finalizeProcess(processRecord, null, null);
  });

  child.on("close", (code, signal) => {
    finalizeProcess(processRecord, code, signal);
  });

  return res.status(201).json({
    processId,
    message: "Process started"
  });
});

app.post("/api/stop", (req, res) => {
  const processId = req.body?.processId;
  if (!processId || typeof processId !== "string") {
    return res.status(400).json({ error: "Body must include a valid processId" });
  }

  const processRecord = processes.get(processId);
  if (!processRecord) {
    return res.status(404).json({ error: "Process not found" });
  }

  const result = terminateProcess(processId, "terminated");
  if (!result.ok) {
    return res.status(400).json({ error: result.message });
  }

  return res.json({ processId, message: "Termination requested" });
});

app.post("/api/reset", (req, res) => {
  let terminatedCount = 0;
  const processRecords = [...processes.values()];

  for (const processRecord of processRecords) {
    if (processRecord.timeoutHandle) {
      clearTimeout(processRecord.timeoutHandle);
      processRecord.timeoutHandle = null;
    }

    if (processRecord.status === "running" && processRecord.childProcess) {
      processRecord.stopReason = "reset";
      processRecord.status = "terminated";

      terminateChildProcessTree(processRecord.childProcess, false);
      terminatedCount += 1;

      const childRef = processRecord.childProcess;
      setTimeout(() => {
        if (childRef && childRef.exitCode === null && childRef.signalCode === null) {
          terminateChildProcessTree(childRef, true);
        }
      }, 5000);
    }

    closeSseClients(processRecord);
  }

  processes.clear();

  return res.json({
    message: "Reset complete. All tracked processes were cleared.",
    terminatedCount,
    clearedCount: processRecords.length
  });
});

app.get("/api/status/:processId", (req, res) => {
  const processRecord = processes.get(req.params.processId);
  if (!processRecord) {
    return res.status(404).json({ error: "Process not found" });
  }

  return res.json(processSummary(processRecord));
});

app.get("/api/processes", (req, res) => {
  const list = [...processes.values()]
    .map(processSummary)
    .sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

  return res.json({ processes: list });
});

app.get("/api/output/:processId", (req, res) => {
  const processRecord = processes.get(req.params.processId);
  if (!processRecord) {
    return res.status(404).json({ error: "Process not found" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  sendSse(res, {
    type: "meta",
    timestamp: new Date().toISOString(),
    processId: processRecord.processId,
    status: processRecord.status
  });

  for (const outputEvent of processRecord.outputBuffer) {
    sendSse(res, outputEvent);
  }

  if (processRecord.status !== "running") {
    sendSse(res, {
      type: "status",
      timestamp: new Date().toISOString(),
      status: processRecord.status,
      exitCode: processRecord.exitCode,
      reason: processRecord.stopReason
    });
    return res.end();
  }

  processRecord.sseClients.add(res);

  req.on("close", () => {
    processRecord.sseClients.delete(res);
  });

  return undefined;
});

app.get("/api/config", (req, res) => {
  return res.json({
    port: PORT,
    playwrightProjectDir: PLAYWRIGHT_PROJECT_DIR,
    processTimeoutMs: PROCESS_TIMEOUT_MS,
    reportUrl: "/playwright-report/index.html"
  });
});

app.get("/api/playwright-config", async (req, res) => {
  try {
    await validatePlaywrightProject();
    const content = await fs.readFile(PLAYWRIGHT_CONFIG, "utf8");
    return res.json({
      filePath: PLAYWRIGHT_CONFIG,
      content
    });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});

app.get("/api/report", async (req, res) => {
  try {
    await fs.access(PLAYWRIGHT_REPORT_INDEX);
    return res.json({
      available: true,
      reportUrl: "/playwright-report/index.html"
    });
  } catch {
    return res.status(404).json({
      available: false,
      error: `Playwright report not found at ${PLAYWRIGHT_REPORT_INDEX}`
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const server = app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Playwright Runner server started on http://localhost:${PORT}`);
  // eslint-disable-next-line no-console
  console.log(`Playwright project root: ${PLAYWRIGHT_PROJECT_DIR}`);
});

function shutdown(signal) {
  // eslint-disable-next-line no-console
  console.log(`Received ${signal}. Terminating active processes...`);

  for (const processRecord of processes.values()) {
    if (processRecord.status === "running") {
      terminateProcess(processRecord.processId, "terminated");
    }
  }

  server.close(() => {
    // eslint-disable-next-line no-console
    console.log("Server closed.");
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(1);
  }, 8000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
