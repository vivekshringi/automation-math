# Playwright Runner

Playwright Runner is a full-stack app that lets you trigger npm Playwright scripts and watch live stdout/stderr output in a browser.

## Features

- Lists runnable npm scripts from the Playwright project (`/api/scripts`)
- Starts scripts with unique process IDs (`/api/run`)
- Streams process output via Server-Sent Events (`/api/output/:processId`)
- Stops running processes using SIGTERM then SIGKILL fallback (`/api/stop`)
- Resets backend process state and terminates running processes (`/api/reset`)
- Exposes status and process history (`/api/status/:processId`, `/api/processes`)
- Opens Playwright HTML report in browser (`/playwright-report/index.html`)
- Shows `playwright.config.ts` contents in UI (`/api/playwright-config`)
- Handles multiple concurrent runs with in-memory process registry
- Auto-terminates long-running tasks after 30 minutes
- Restores running processes on page refresh and re-subscribes to output streams
- Adds simple username/password login before exposing Playwright Runner APIs

## Project Structure

```text
playwright-runner/
├── server.js
├── package.json
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
└── README.md
```

## Backend Setup

1. Open terminal in `playwright-runner`
2. Install dependencies:

   ```bash
   npm install
   ```

3. (Optional) Configure environment variables:

   - `PORT` (default: `3001`)
   - `PLAYWRIGHT_PROJECT_DIR` (default: `../eregio-e2e` relative to `playwright-runner`)
   - `RUNNER_AUTH_USER` (default: `admin`)
   - `RUNNER_AUTH_PASSWORD` (default: `admin123!`)

4. Start server:

   ```bash
   npm run server
   ```

## Frontend Setup

The frontend is vanilla HTML/CSS/JS and is served by Express from `public/` automatically.

No separate frontend build step is required.

## Running the Full App

1. Ensure the Playwright project exists and is initialized (contains `playwright.config.ts`, `package.json`, dependencies installed)
2. Start backend from `playwright-runner`
3. Open:

   ```text
   http://localhost:3001
   ```

4. Sign in with configured credentials (defaults listed above).

## API Endpoints

Authentication:

- `POST /api/auth/login` with body `{ "username": "...", "password": "..." }`
- `GET /api/auth/status`
- `POST /api/auth/logout`

Protected runner endpoints (require authenticated session):

- `GET /api/scripts`
- `POST /api/run` with body `{ "script": "e2e:test" }`
- `POST /api/stop` with body `{ "processId": "<id>" }`
- `POST /api/reset`
- `GET /api/status/:processId`
- `GET /api/processes`
- `GET /api/output/:processId` (SSE)
- `GET /api/playwright-config`
- `GET /api/report`
- `GET /playwright-report/index.html` (static report)

## Notes

- Process list is global for all clients connected to the same server instance.
- Output includes `stdout`, `stderr`, and terminal `status` events with timestamps.
- On server shutdown (`SIGINT`, `SIGTERM`), all active child processes are terminated gracefully.
