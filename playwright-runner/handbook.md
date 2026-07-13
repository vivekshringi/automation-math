# Playwright Runner Handbook

This handbook explains how to install, run, and use the Playwright Runner application day-to-day.

## 1. What This App Does

Playwright Runner provides a browser UI to:
- Discover runnable npm scripts from your Playwright project
- Start scripts and monitor them in real time
- View consolidated stdout and stderr logs
- Stop single runs or all running processes
- Reset all tracked process state
- Open the Playwright HTML report
- Load and view `playwright.config.ts`

## 2. Prerequisites

Before using the app, make sure you have:
- Node.js and npm installed
- A Playwright project available at:
  - default path: `../eregio-e2e` (relative to this app), or
  - custom path through `PLAYWRIGHT_PROJECT_DIR`
- The Playwright project must contain:
  - `package.json`
  - `playwright.config.ts`

## 3. Installation

From the Playwright Runner project root:

```bash
npm install
```

## 4. Configuration

Optional environment variables:
- `PORT`: Server port (default `3001`)
- `PLAYWRIGHT_PROJECT_DIR`: Absolute or relative path to your Playwright project

Example:

```bash
PORT=3002 PLAYWRIGHT_PROJECT_DIR=../eregio-e2e npm run start
```

## 5. Start The Application

Run either command:

```bash
npm run start
```

or

```bash
npm run server
```

Then open:

```text
http://localhost:3001
```

Use your selected `PORT` if different.

## 6. UI Guide

### 6.1 Top Controls (Processes Section)

- `View Report`: Opens Playwright report if available.
- `Load Config`: Loads and displays `playwright.config.ts`.
- `Refresh`: Reloads scripts and process list from backend.
- `Reset`: Terminates all running processes and clears tracked history/state.
- `Stop All`: Stops all running processes (or selected one if one is focused).
- `Theme`: Switch between bright and dark themes.

### 6.2 Scripts Panel

- Shows runnable npm scripts from target Playwright project.
- Click a script button to start it.
- If a script is currently running, its button is disabled and shown as running.

### 6.3 Processes Panel

Each process card shows:
- Script name
- Status badge (`running`, `completed`, `failed`, `terminated`)
- Process ID
- Start time and exit code

Actions on each process:
- `View`: Focuses that process in console and highlights the process card.
- `Stop`: Sends termination request for that process.

### 6.4 Console Output Panel

- Streamed logs are shown live via Server-Sent Events.
- Use filter dropdown:
  - `All Processes` for merged timeline
  - Specific process for focused output
- `Clear Console`:
  - If a process is selected, clears only that process logs in UI state.
  - If no process selected, clears all logs in UI state.

### 6.5 Playwright Config Panel

- Shows contents of `playwright.config.ts` after pressing `Load Config`.

## 7. Typical Workflows

### Run a Single Test Script

1. Open the app.
2. Click a script in `Scripts`.
3. Observe live output in `Console Output`.
4. Use `View Report` after completion.

### Stop a Running Execution

1. Find the process in `Processes`.
2. Click `Stop` on that process.
3. Status should move to `terminated`.

### Clean Reset Between Test Rounds

1. Click `Reset`.
2. App clears all tracked process cards and log streams.
3. Start fresh scripts from Scripts panel.

### Compare Multiple Runs

1. Start script A and script B.
2. Set console filter to `All Processes`.
3. View interleaved output with process IDs.

## 8. Process Lifecycle And Behavior

- Each run receives a unique `processId`.
- Output events are buffered per process.
- Running processes are automatically re-subscribed after page refresh.
- Server imposes a max process runtime of 30 minutes.
- On timeout, process is terminated and marked accordingly.
- On server shutdown (`SIGINT` or `SIGTERM`), running child processes are terminated.

## 9. API Reference (For Integration/Debugging)

- `GET /api/scripts`
- `POST /api/run` with body `{ "script": "<script-name>" }`
- `POST /api/stop` with body `{ "processId": "<id>" }`
- `POST /api/reset`
- `GET /api/status/:processId`
- `GET /api/processes`
- `GET /api/output/:processId` (SSE stream)
- `GET /api/playwright-config`
- `GET /api/report`
- `GET /api/config`
- `GET /playwright-report/index.html`

## 10. Troubleshooting

### Server does not start

Check:
- Dependencies installed with `npm install`
- Node/npm available in terminal path
- Port conflict on `3001`

Try:

```bash
PORT=3002 npm run start
```

### No scripts appear in Scripts panel

Likely causes:
- `PLAYWRIGHT_PROJECT_DIR` points to wrong directory
- Target project has no scripts in `package.json`
- Target project missing `playwright.config.ts`

### Report button fails

`View Report` requires generated report at:
- `<PLAYWRIGHT_PROJECT_DIR>/playwright-report/index.html`

Generate it by running a report-producing Playwright command first.

### Process stays running too long

- App auto-terminates after 30 minutes.
- You can also use `Stop` or `Stop All` manually.

### Logs disappeared after browser refresh

- Running process streams are restored.
- Cleared or old client-side log state may not persist forever.
- Use ongoing process entries for fresh streaming logs.

## 11. Operational Tips

- Prefer `Refresh` before starting a new run if scripts changed recently.
- Use `Reset` before a new test cycle to avoid stale process state.
- Keep `All Processes` selected in console when debugging concurrency.
- Use `Load Config` to confirm the app is reading the expected project.

## 12. Security And Scope Notes

- This app executes npm scripts from configured Playwright project.
- Only use trusted scripts in the target repository.
- Process state is in-memory for current server instance only.
