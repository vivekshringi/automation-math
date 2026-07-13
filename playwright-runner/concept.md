## Prompt for AI Agent
You are tasked with building a complete full-stack web application called "Playwright Runner" that provides a UI for executing Playwright test scripts via npm commands and streaming live console output.

## Project Overview
The application consists of:

Backend: Express.js server that interfaces with a Playwright TypeScript project

Frontend: Single-page React (or vanilla JS) application for controlling test execution

Backend Specifications
Setup Assumptions
Assume the backend runs in an environment where the following already exists in the current working directory:

All playwright setup is available in eregio-e2e folder 

Standard Playwright TypeScript setup with playwright.config.ts

package.json containing npm scripts (e.g., "ui:test", "e2e:test", "lint")

node_modules folder with all dependencies pre-installed

Required Endpoints
Method	Endpoint	Description
GET	/api/scripts	Read package.json and return all script names and commands (excluding lifecycle scripts like preinstall, postinstall)
POST	/api/run	Accept { script: string } body, execute the npm script, and return a unique processId. Stream real-time stdout/stderr via Server-Sent Events (SSE) or WebSocket.
POST	/api/stop	Accept { processId: string } body, terminate the running process (send SIGTERM, then SIGKILL if needed).
GET	/api/status/:processId	Return current status of a process (running, completed, failed, terminated) and its exit code if finished.
GET	/api/processes	Return list of all active and recently finished processes with their IDs, script names, start times, and statuses.
Streaming Implementation
Use Server-Sent Events (SSE) on endpoint /api/output/:processId to stream live console output.

Each process should have its own SSE stream.

Capture both stdout and stderr from the spawned child process and send them to the client with timestamps and type (stdout / stderr).

Ensure proper cleanup of child processes and streams when the client disconnects or process terminates.

Process Management
Spawn processes using child_process.spawn with npm run <script>.

Set cwd to the Playwright project root.

Maintain an in-memory map of active processes: Map<processId, { childProcess, script, startTime, status, outputBuffer }>.

For concurrent executions, each run gets a unique ID (e.g., Date.now() + random).

Implement a timeout: if a process runs longer than 30 minutes, auto-terminate it.

On server shutdown, terminate all active child processes gracefully.

Error Handling
Return appropriate HTTP status codes (400 if script not found, 500 if execution fails, etc.)

If a script execution fails to start, send error details in response.

Handle cases where npm or playwright is not installed.

Frontend Specifications
Tech Stack
React (recommended) or plain HTML/CSS/JS with Fetch API and EventSource.

CSS: Minimal, clean, responsive design (Tailwind or custom CSS).

Page Layout
Header: Title "Playwright Runner" prominently displayed.

Scripts Panel: Grid or flex container showing each npm script as a button. Each button should be colored distinctly (e.g., primary color). Disabled while that script is already running.

Active Processes Panel (optional but recommended): Show currently running processes with their script name, start time, and a "Stop" button for each.

Console Output Panel:

Dark-themed or monospace font area.

Shows live streaming output from the currently selected process (or all processes, with filtering).

Display lines with timestamp, type (stdout/stderr), and the actual output.

Include a "Clear Console" button.

Auto-scroll to bottom when new output arrives.

Global Stop Button: Stop the currently focused/selected process (or all running processes if no selection).

User Interaction Flow
On page load, fetch /api/scripts and render buttons.

When user clicks a script button:

Disable that button.

Show a "Running..." indicator.

POST to /api/run with the script name.

Receive processId.

Open an SSE connection to /api/output/${processId}.

Append output lines to the console panel, prepending timestamps.

When process ends, re-enable the button and show final status.

When user clicks "Stop" for a process:

POST to /api/stop with processId.

Show a "Terminating..." message.

Update UI when process confirms termination.

If the page is refreshed or reopened by the same user (single-user assumption), the frontend should fetch /api/processes to restore the list of running processes and re-subscribe to their output streams.

Real-time Updates
Use EventSource for SSE.

Handle reconnection logic if the stream disconnects unexpectedly.

For browsers that don't support SSE, provide a fallback polling mechanism (optional).

Single-User But Shared View Requirement
"This is a single user application so if another user is viewing the same URL, he can see all ongoing process."

Implementation:

No authentication or user separation.

Any client connecting to the same server instance sees the same set of processes (global process registry).

When a process is started by any client, all connected clients should see it appear in the "Active Processes" panel and receive its console output streams.

Use WebSocket broadcasting or a shared state with SSE for each client. Simpler approach: maintain process list on server; each client polls /api/processes every 2 seconds OR uses WebSocket for real-time updates.

Recommended: Use WebSocket (Socket.io) for bidirectional communication and easy broadcasting. Alternatively, keep using SSE + periodic status polling.

Setup Instructions (to be included in the final output)
Provide a clear README.md with:

Backend Setup:

Install dependencies: npm install express cors

Run server: node server.js or npm run server

Environment variables (if any): PORT=3001

Frontend Setup:

If using React: npx create-react-app client, then build and serve via Express static.

Or serve a single index.html from Express.

Instructions for development mode and production build.

Running the Full App:

Ensure Playwright project exists in the server's working directory.

Start backend, then open http://localhost:3000.

Deliverables
Provide the following files in a structured format:

text
playwright-runner/
├── server.js           (Express backend)
├── package.json        (backend dependencies only)
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js          (vanilla JS frontend) OR a React app in /client
├── README.md           (setup + usage instructions)
└── (assume the Playwright project is at the same level or in a subfolder)
Code Quality Requirements
Use ES6+ syntax.

Add inline comments for complex logic (process management, streaming).

Implement proper cleanup on server shutdown (SIGINT, SIGTERM).

Validate incoming API requests (e.g., ensure script exists before spawning).

Keep the frontend responsive and handle edge cases (network errors, process death).

Example API Interaction
GET /api/scripts → Response:

json
{
  "scripts": {
    "e2e:test": "playwright test",
    "ui:test": "playwright test --ui",
    "lint": "eslint ."
  }
}
POST /api/run (body: { "script": "e2e:test" }) → Response:

json
{
  "processId": "1634567890123",
  "message": "Process started"
}
SSE /api/output/1634567890123 → Events:

text
data: {"type":"stdout","timestamp":"...","message":"Running 5 tests..."}
data: {"type":"stderr","timestamp":"...","message":"Error: ..."}
data: {"type":"status","status":"completed","exitCode":0}
Final Note
Build the application as if it will be deployed on a server where the Playwright project is already initialized. Assume the backend has permission to spawn processes and read/write files in that directory. Prioritize real-time experience and robustness over advanced features.