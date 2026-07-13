const state = {
  scripts: {},
  processes: [],
  outputByProcess: new Map(),
  eventSources: new Map(),
  selectedProcessId: null,
  theme: "white",
  authenticated: false,
  username: null
};

const elements = {
  appMain: document.getElementById("appMain"),
  authGate: document.getElementById("authGate"),
  loginForm: document.getElementById("loginForm"),
  usernameInput: document.getElementById("usernameInput"),
  passwordInput: document.getElementById("passwordInput"),
  loginError: document.getElementById("loginError"),
  loginBtn: document.getElementById("loginBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  authUserLabel: document.getElementById("authUserLabel"),
  scriptsGrid: document.getElementById("scriptsGrid"),
  processList: document.getElementById("processList"),
  processMeta: document.getElementById("processMeta"),
  consoleOutput: document.getElementById("consoleOutput"),
  consoleFilter: document.getElementById("consoleFilter"),
  clearConsoleBtn: document.getElementById("clearConsoleBtn"),
  globalStopBtn: document.getElementById("globalStopBtn"),
  viewReportBtn: document.getElementById("viewReportBtn"),
  viewConfigBtn: document.getElementById("viewConfigBtn"),
  themeSelect: document.getElementById("themeSelect"),
  refreshBtn: document.getElementById("refreshBtn"),
  resetBtn: document.getElementById("resetBtn"),
  verticalResizeHandle: document.getElementById("verticalResizeHandle"),
  leftResizeHandle: document.getElementById("leftResizeHandle"),
  rightResizeHandle: document.getElementById("rightResizeHandle"),
  configMeta: document.getElementById("configMeta"),
  configOutput: document.getElementById("configOutput"),
  toast: document.getElementById("toast")
};

const availableThemes = new Set(["white", "dark"]);
const layoutStorageKey = "playwright-runner-layout-sizes";
let pollIntervalHandle = null;
let appBootstrapped = false;

function normalizeTheme(themeName) {
  if (themeName === "bright") {
    return "white";
  }
  return themeName;
}

function applyTheme(themeName) {
  const normalizedTheme = normalizeTheme(themeName);
  const theme = availableThemes.has(normalizedTheme) ? normalizedTheme : "white";
  state.theme = theme;
  document.body.dataset.theme = theme;

  if (elements.themeSelect) {
    elements.themeSelect.value = theme;
  }

  try {
    window.localStorage.setItem("playwright-runner-theme", theme);
  } catch {
    // Ignore storage restrictions.
  }
}

function loadSavedTheme() {
  try {
    const savedTheme = window.localStorage.getItem("playwright-runner-theme");
    applyTheme(savedTheme || "white");
  } catch {
    applyTheme("white");
  }
}

function clamp(value, min, max) {
  if (max < min) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

function initResizableLayout() {
  const container = document.querySelector(".container");
  const workspace = document.querySelector(".workspace-layout");
  const scriptsPanel = document.querySelector(".scripts-panel");
  const consolePanel = document.querySelector(".console-panel");
  const configPanel = document.querySelector(".config-panel");

  if (!container || !workspace || !scriptsPanel || !consolePanel || !configPanel) {
    return;
  }

  const minSizes = {
    processesHeight: 180,
    workspaceHeight: 220,
    scriptsWidth: 220,
    consoleWidth: 360,
    configWidth: 220
  };

  const internalColumnsSpacing = 44; // Two 6px handles + four 8px grid gaps.
  const htmlStyle = document.documentElement.style;

  function readSavedSizes() {
    try {
      const raw = window.localStorage.getItem(layoutStorageKey);
      if (!raw) {
        return {};
      }

      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveSizes() {
    const sizes = {
      processesHeight: parseFloat(htmlStyle.getPropertyValue("--processes-height")) || undefined,
      scriptsWidth: parseFloat(htmlStyle.getPropertyValue("--scripts-width")) || undefined,
      configWidth: parseFloat(htmlStyle.getPropertyValue("--config-width")) || undefined
    };

    try {
      window.localStorage.setItem(layoutStorageKey, JSON.stringify(sizes));
    } catch {
      // Ignore storage restrictions.
    }
  }

  function applyPxVar(property, value) {
    htmlStyle.setProperty(property, `${Math.round(value)}px`);
  }

  const savedSizes = readSavedSizes();
  if (Number.isFinite(savedSizes.processesHeight)) {
    applyPxVar("--processes-height", savedSizes.processesHeight);
  }
  if (Number.isFinite(savedSizes.scriptsWidth)) {
    applyPxVar("--scripts-width", savedSizes.scriptsWidth);
  }
  if (Number.isFinite(savedSizes.configWidth)) {
    applyPxVar("--config-width", savedSizes.configWidth);
  }

  function startDrag(handle, onMove) {
    if (!handle) {
      return;
    }

    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) {
        return;
      }

      event.preventDefault();
      handle.classList.add("is-dragging");
      document.body.classList.add("is-resizing");
      handle.setPointerCapture(event.pointerId);

      const move = (moveEvent) => {
        onMove(moveEvent);
      };

      const end = () => {
        handle.classList.remove("is-dragging");
        document.body.classList.remove("is-resizing");
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        saveSizes();
      };

      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    });
  }

  startDrag(elements.verticalResizeHandle, (event) => {
    const containerRect = container.getBoundingClientRect();
    const desiredTopHeight = event.clientY - containerRect.top;
    const maxTopHeight = containerRect.height - minSizes.workspaceHeight;
    const nextHeight = clamp(desiredTopHeight, minSizes.processesHeight, maxTopHeight);
    applyPxVar("--processes-height", nextHeight);
  });

  startDrag(elements.leftResizeHandle, (event) => {
    const workspaceRect = workspace.getBoundingClientRect();
    const desiredScriptsWidth = event.clientX - workspaceRect.left;
    const currentConfigWidth = configPanel.getBoundingClientRect().width;
    const maxScriptsWidth =
      workspaceRect.width - currentConfigWidth - minSizes.consoleWidth - internalColumnsSpacing;
    const nextWidth = clamp(desiredScriptsWidth, minSizes.scriptsWidth, maxScriptsWidth);
    applyPxVar("--scripts-width", nextWidth);
  });

  startDrag(elements.rightResizeHandle, (event) => {
    const workspaceRect = workspace.getBoundingClientRect();
    const desiredConfigWidth = workspaceRect.right - event.clientX;
    const currentScriptsWidth = scriptsPanel.getBoundingClientRect().width;
    const maxConfigWidth =
      workspaceRect.width - currentScriptsWidth - minSizes.consoleWidth - internalColumnsSpacing;
    const nextWidth = clamp(desiredConfigWidth, minSizes.configWidth, maxConfigWidth);
    applyPxVar("--config-width", nextWidth);
  });
}

function toast(message) {
  elements.toast.textContent = message;
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => {
    elements.toast.textContent = "";
  }, 2600);
}

function stopAutoRefresh() {
  if (pollIntervalHandle) {
    window.clearInterval(pollIntervalHandle);
    pollIntervalHandle = null;
  }
}

function startAutoRefresh() {
  stopAutoRefresh();
  pollIntervalHandle = window.setInterval(async () => {
    try {
      await loadProcesses();
    } catch (error) {
      if (error?.status === 401) {
        handleUnauthorized("Session expired. Please sign in again.");
      }
    }
  }, 2000);
}

function setAuthenticatedUi(username) {
  state.authenticated = Boolean(username);
  state.username = username || null;

  const showApp = state.authenticated;

  if (elements.appMain) {
    elements.appMain.classList.toggle("hidden", !showApp);
    elements.appMain.setAttribute("aria-hidden", showApp ? "false" : "true");
  }

  if (elements.authGate) {
    elements.authGate.classList.toggle("hidden", showApp);
    elements.authGate.setAttribute("aria-hidden", showApp ? "true" : "false");
  }

  if (elements.authUserLabel) {
    elements.authUserLabel.hidden = !showApp;
    elements.authUserLabel.textContent = showApp ? `Signed in as ${username}` : "";
  }

  if (!showApp) {
    clearLocalProcessState();
    if (elements.passwordInput) {
      elements.passwordInput.value = "";
    }
    if (elements.loginError) {
      elements.loginError.textContent = "";
    }
    stopAutoRefresh();
  }
}

function handleUnauthorized(message = "Authentication required") {
  for (const source of state.eventSources.values()) {
    source.close();
  }
  state.eventSources.clear();
  setAuthenticatedUi(null);

  if (elements.loginError) {
    elements.loginError.textContent = message;
  }

  if (elements.usernameInput) {
    elements.usernameInput.focus();
  }
}

async function getAuthStatus() {
  const data = await fetchJson("/api/auth/status");
  return {
    authenticated: Boolean(data.authenticated),
    username: data.username || null
  };
}

async function login(username, password) {
  return fetchJson("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
}

async function logout() {
  return fetchJson("/api/auth/logout", {
    method: "POST"
  });
}

function handleApiError(error, options = {}) {
  const { unauthorizedMessage = "Session expired. Please sign in again.", toastMessage } = options;
  if (error?.status === 401) {
    handleUnauthorized(unauthorizedMessage);
    return true;
  }

  if (toastMessage) {
    toast(toastMessage);
    return true;
  }

  return false;
}

function processIsRunning(processItem) {
  return processItem.status === "running";
}

function statusClass(status) {
  return `badge-${status}`;
}

function parseTime(iso) {
  if (!iso) {
    return "-";
  }
  return new Date(iso).toLocaleTimeString();
}

function isNearBottom(element) {
  return element.scrollHeight - element.scrollTop - element.clientHeight < 80;
}

function pushOutput(processId, event) {
  if (!state.outputByProcess.has(processId)) {
    state.outputByProcess.set(processId, []);
  }

  const entries = state.outputByProcess.get(processId);
  entries.push(event);

  if (entries.length > 6000) {
    entries.shift();
  }
}

function renderScripts() {
  const runningByScript = new Set(
    state.processes.filter(processIsRunning).map((proc) => proc.script)
  );

  const scripts = Object.entries(state.scripts);
  if (scripts.length === 0) {
    elements.scriptsGrid.innerHTML = '<p class="muted">No runnable scripts found.</p>';
    return;
  }

  elements.scriptsGrid.innerHTML = scripts
    .map(([name, command]) => {
      const running = runningByScript.has(name);
      const label = running ? `${name} (Running...)` : name;
      return `<button class="btn btn-script" data-script="${name}" title="${command}" ${
        running ? "disabled" : ""
      }>${label}</button>`;
    })
    .join("");

  for (const button of elements.scriptsGrid.querySelectorAll("button[data-script]")) {
    button.addEventListener("click", async () => {
      const script = button.dataset.script;
      if (!script) return;
      await runScript(script);
    });
  }
}

function renderProcessList() {
  if (state.processes.length === 0) {
    elements.processMeta.textContent = "No processes yet";
    elements.processList.innerHTML = '<p class="muted">Run a script to see process history.</p>';
    return;
  }

  const runningCount = state.processes.filter(processIsRunning).length;
  elements.processMeta.textContent = `${runningCount} running, ${state.processes.length} tracked`;

  elements.processList.innerHTML = state.processes
    .map((proc) => {
      const active = proc.processId === state.selectedProcessId ? "active" : "";
      const stopDisabled = processIsRunning(proc) ? "" : "disabled";
      return `
        <article class="process-item ${active}" data-process-id="${proc.processId}">
          <div class="process-main">
            <div>
              <span class="process-script">${proc.script}</span>
              <span class="badge ${statusClass(proc.status)}">${proc.status}</span>
            </div>
            <div class="process-meta">ID: ${proc.processId}</div>
            <div class="process-meta">Started: ${parseTime(proc.startTime)} | Exit: ${
        proc.exitCode === null ? "-" : proc.exitCode
      }</div>
          </div>
          <div class="actions-row">
            <button class="btn btn-subtle" data-select="${proc.processId}">View</button>
            <button class="btn btn-danger" data-stop="${proc.processId}" ${stopDisabled}>Stop</button>
          </div>
        </article>
      `;
    })
    .join("");

  for (const button of elements.processList.querySelectorAll("button[data-select]")) {
    button.addEventListener("click", () => {
      const processId = button.dataset.select;
      state.selectedProcessId = processId || null;
      renderConsoleFilter();
      renderConsole();
      renderProcessList();
    });
  }

  for (const button of elements.processList.querySelectorAll("button[data-stop]")) {
    button.addEventListener("click", async () => {
      const processId = button.dataset.stop;
      if (!processId) return;
      await stopProcess(processId);
    });
  }
}

function outputRowsForSelection() {
  const filterId = elements.consoleFilter.value;

  if (filterId === "ALL") {
    const merged = [];
    for (const [pid, entries] of state.outputByProcess.entries()) {
      for (const item of entries) {
        merged.push({ ...item, processId: pid });
      }
    }
    merged.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    return merged;
  }

  return (state.outputByProcess.get(filterId) || []).map((item) => ({
    ...item,
    processId: filterId
  }));
}

function formatLine(entry) {
  const ts = parseTime(entry.timestamp);
  const type = entry.type || "stdout";
  const processPrefix = elements.consoleFilter.value === "ALL" ? `(${entry.processId}) ` : "";

  if (type === "status") {
    return `[${ts}] ${processPrefix}[STATUS] ${entry.status} (exit=${
      entry.exitCode === null || entry.exitCode === undefined ? "-" : entry.exitCode
    })${entry.reason ? ` reason=${entry.reason}` : ""}`;
  }

  const raw = (entry.message || "").replace(/\n+$/, "");
  return `[${ts}] ${processPrefix}[${type.toUpperCase()}] ${raw}`;
}

function renderConsole() {
  const autoscroll = isNearBottom(elements.consoleOutput);
  const rows = outputRowsForSelection();

  elements.consoleOutput.innerHTML = rows
    .map((entry) => {
      const cls =
        entry.type === "stderr"
          ? "log-stderr"
          : entry.type === "status"
            ? "log-status"
            : "log-stdout";
      return `<span class="log-line ${cls}">${escapeHtml(formatLine(entry))}</span>`;
    })
    .join("\n");

  if (autoscroll) {
    elements.consoleOutput.scrollTop = elements.consoleOutput.scrollHeight;
  }
}

function renderConsoleFilter() {
  const previous = elements.consoleFilter.value;

  const options = [
    `<option value="ALL">All Processes</option>`,
    ...state.processes.map((proc) => {
      const selected = proc.processId === state.selectedProcessId ? "selected" : "";
      return `<option value="${proc.processId}" ${selected}>${proc.script} (${proc.processId})</option>`;
    })
  ];

  elements.consoleFilter.innerHTML = options.join("");

  if (state.selectedProcessId) {
    elements.consoleFilter.value = state.selectedProcessId;
  } else if (previous && [...elements.consoleFilter.options].some((opt) => opt.value === previous)) {
    elements.consoleFilter.value = previous;
  } else {
    elements.consoleFilter.value = "ALL";
  }
}

function cleanupClosedSources() {
  for (const [processId, eventSource] of state.eventSources.entries()) {
    const proc = state.processes.find((p) => p.processId === processId);
    if (!proc || proc.status !== "running") {
      eventSource.close();
      state.eventSources.delete(processId);
    }
  }
}

function subscribeToOutput(processId) {
  if (state.eventSources.has(processId)) {
    return;
  }

  const eventSource = new EventSource(`/api/output/${processId}`);

  eventSource.onmessage = (evt) => {
    try {
      const payload = JSON.parse(evt.data);
      pushOutput(processId, payload);

      if (payload.type === "status") {
        const target = state.processes.find((proc) => proc.processId === processId);
        if (target) {
          target.status = payload.status || target.status;
          target.exitCode = payload.exitCode ?? target.exitCode;
        }
        eventSource.close();
        state.eventSources.delete(processId);
      }

      renderProcessList();
      renderConsole();
      renderScripts();
    } catch (error) {
      console.error("Failed to parse SSE payload", error);
    }
  };

  eventSource.onerror = () => {
    eventSource.close();
    state.eventSources.delete(processId);

    const proc = state.processes.find((p) => p.processId === processId);
    if (proc && proc.status === "running") {
      window.setTimeout(() => subscribeToOutput(processId), 1500);
    }
  };

  state.eventSources.set(processId, eventSource);
}

async function fetchJson(url, options) {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin"
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

async function loadScripts() {
  const data = await fetchJson("/api/scripts");
  state.scripts = data.scripts || {};
  renderScripts();
}

async function loadProcesses() {
  const data = await fetchJson("/api/processes");
  state.processes = data.processes || [];

  if (
    state.selectedProcessId &&
    !state.processes.some((proc) => proc.processId === state.selectedProcessId)
  ) {
    state.selectedProcessId = null;
  }

  for (const processItem of state.processes) {
    if (processIsRunning(processItem)) {
      subscribeToOutput(processItem.processId);
    }
  }

  cleanupClosedSources();
  renderProcessList();
  renderConsoleFilter();
  renderConsole();
  renderScripts();
}

async function loadPlaywrightConfig() {
  elements.configMeta.textContent = "Loading...";

  try {
    const data = await fetchJson("/api/playwright-config");
    elements.configOutput.textContent = data.content || "";
    elements.configMeta.textContent = data.filePath || "Loaded";
  } catch (error) {
    if (handleApiError(error)) {
      return;
    }
    elements.configOutput.textContent = "";
    elements.configMeta.textContent = "Failed to load config";
    toast(error.message);
  }
}

async function openPlaywrightReport() {
  try {
    const data = await fetchJson("/api/report");
    if (!data.available || !data.reportUrl) {
      toast("Playwright report is not available");
      return;
    }

    window.open(data.reportUrl, "_blank", "noopener,noreferrer");
  } catch (error) {
    if (handleApiError(error)) {
      return;
    }
    toast(error.message);
  }
}

async function runScript(script) {
  try {
    const data = await fetchJson("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ script })
    });

    state.selectedProcessId = data.processId;
    toast(`Started ${script}`);

    await loadProcesses();
    subscribeToOutput(data.processId);
  } catch (error) {
    if (handleApiError(error)) {
      return;
    }
    toast(error.message);
  }
}

async function stopProcess(processId) {
  try {
    await fetchJson("/api/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ processId })
    });
    toast(`Termination requested for ${processId}`);
    await loadProcesses();
  } catch (error) {
    if (handleApiError(error)) {
      return;
    }
    toast(error.message);
  }
}

async function stopFocusedOrAll() {
  const running = state.processes.filter(processIsRunning);

  if (running.length === 0) {
    toast("No running process to stop");
    return;
  }

  if (state.selectedProcessId) {
    const selected = running.find((proc) => proc.processId === state.selectedProcessId);
    if (selected) {
      await stopProcess(selected.processId);
      return;
    }
  }

  await Promise.all(running.map((proc) => stopProcess(proc.processId)));
}

function clearLocalProcessState() {
  for (const eventSource of state.eventSources.values()) {
    eventSource.close();
  }

  state.eventSources.clear();
  state.processes = [];
  state.outputByProcess.clear();
  state.selectedProcessId = null;

  renderProcessList();
  renderConsoleFilter();
  renderConsole();
  renderScripts();
}

async function resetAllProcesses() {
  try {
    await fetchJson("/api/reset", { method: "POST" });
    clearLocalProcessState();
    await refreshAll({ silent: true });
    toast("Reset complete. All processes terminated and screen refreshed.");
  } catch (error) {
    if (handleApiError(error)) {
      return;
    }
    toast(error.message);
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

elements.clearConsoleBtn.addEventListener("click", () => {
  if (state.selectedProcessId && state.outputByProcess.has(state.selectedProcessId)) {
    state.outputByProcess.set(state.selectedProcessId, []);
  } else {
    state.outputByProcess.clear();
  }
  renderConsole();
});

elements.consoleFilter.addEventListener("change", () => {
  const selected = elements.consoleFilter.value;
  state.selectedProcessId = selected === "ALL" ? null : selected;
  renderProcessList();
  renderConsole();
});

elements.globalStopBtn.addEventListener("click", async () => {
  await stopFocusedOrAll();
});

elements.refreshBtn.addEventListener("click", async () => {
  await refreshAll();
});

elements.resetBtn.addEventListener("click", async () => {
  await resetAllProcesses();
});

elements.viewConfigBtn.addEventListener("click", async () => {
  await loadPlaywrightConfig();
});

elements.viewReportBtn.addEventListener("click", async () => {
  await openPlaywrightReport();
});

elements.logoutBtn.addEventListener("click", async () => {
  try {
    await logout();
    handleUnauthorized("You have been signed out.");
  } catch (error) {
    if (handleApiError(error)) {
      return;
    }
    toast(error.message);
  }
});

elements.themeSelect.addEventListener("change", () => {
  applyTheme(elements.themeSelect.value);
  toast(`Theme changed to ${elements.themeSelect.options[elements.themeSelect.selectedIndex].text}`);
});

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = elements.usernameInput.value.trim();
  const password = elements.passwordInput.value;

  if (!username || !password) {
    elements.loginError.textContent = "Please enter username and password.";
    return;
  }

  elements.loginBtn.disabled = true;
  elements.loginError.textContent = "";

  try {
    const data = await login(username, password);
    setAuthenticatedUi(data.username || username);
    await bootstrapAuthenticatedApp();
    toast("Signed in successfully.");
  } catch (error) {
    elements.loginError.textContent = error.message || "Invalid username or password.";
  } finally {
    elements.loginBtn.disabled = false;
  }
});

async function refreshAll(options = {}) {
  const { silent = false } = options;
  const errors = [];

  try {
    await loadScripts();
  } catch (error) {
    if (error?.status === 401) {
      handleUnauthorized("Session expired. Please sign in again.");
      return;
    }
    errors.push(`Scripts: ${error.message}`);
  }

  try {
    await loadProcesses();
  } catch (error) {
    if (error?.status === 401) {
      handleUnauthorized("Session expired. Please sign in again.");
      return;
    }
    errors.push(`Processes: ${error.message}`);
  }

  if (errors.length > 0) {
    toast(errors.join(" | "));
    return;
  }

  if (!silent) {
    toast("Refreshed");
  }
}

async function bootstrapAuthenticatedApp() {
  if (!appBootstrapped) {
    initResizableLayout();
    appBootstrapped = true;
  }

  await refreshAll({ silent: true });
  startAutoRefresh();
}

async function init() {
  loadSavedTheme();

  try {
    const authState = await getAuthStatus();
    if (authState.authenticated && authState.username) {
      setAuthenticatedUi(authState.username);
      await bootstrapAuthenticatedApp();
      return;
    }
  } catch (error) {
    if (error?.status !== 401) {
      if (elements.loginError) {
        elements.loginError.textContent = `Unable to verify authentication: ${error.message}`;
      }
    }
  }

  setAuthenticatedUi(null);
  if (elements.usernameInput) {
    elements.usernameInput.focus();
  }
}

init();
