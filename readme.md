# Tracker-0

## What Is It?

Tracker-0 lets you capture bugs directly from any webpage using a Chrome extension, then triage, assign, and close them in a collaborative dashboard. Projects use role-based access control so you can control exactly who can see and edit what.

```
┌──────────────────────┐      ┌───────────────────────┐
│   Chrome Extension   │ ───▶ │      REST API          │
│  (Capture & Submit)  │      │  (Express 5 / Mongo)   │
└──────────────────────┘      └──────────┬────────────┘
                                         │
                              ┌──────────▼────────────┐
                              │   Web Dashboard        │
                              │  (React 19 / Vite 6)  │
                              └───────────────────────┘
```

---

## Applications

| App           | Description                                                      | Tech                        |
| ------------- | ---------------------------------------------------------------- | --------------------------- |
| **API**       | REST backend — auth, bugs, projects, API key management          | Express 5, MongoDB, Node.js |
| **Dashboard** | Web UI — view bugs, manage projects and members                  | React 19, Vite 6, Tailwind  |
| **Extension** | Chrome extension — capture screenshots, recordings, console logs | Plasmo, MV3                 |

---

## Features

- 🔍 **Bug Capture** — screenshot, video recording, console log capture, and reproduction steps from any webpage
- 🗂 **Project RBAC** — per-project roles (owner / editor / viewer) with numeric role hierarchy
- 🌐 **Domain Routing** — automatically route bugs to the right project based on the origin URL
- 🔑 **API Keys** — scoped API keys ( `bugs:write`, `projects:read`) for headless/extension access
- 🌗 **Dark Mode** — full dark/light theme toggle
- 📱 **Mobile-First Dashboard** — responsive sidebar with overlay

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [pnpm](https://pnpm.io/) v10+
- A running [MongoDB](https://www.mongodb.com/) instance

### Installation

```bash
git clone https://github.com/rahidmondal/tracker-0.git
cd tracker-0
pnpm install
```

### Environment Variables

Create `apps/api/.env`:

```env
MONGODB_URI=mongodb://localhost:27017/tracker0
JWT_SECRET=your-secret-here
PORT=3001
```

Create `apps/extension/.env` (optional — overrides default):

```env
PLASMO_PUBLIC_API_URL=http://localhost:3001
```

### Running in Development

```bash
# Option A — run all apps at once (parallel)
pnpm dev

# Option B — run all apps build/lint at once
pnpm build
pnpm lint

# Option B — run each app individually
pnpm --filter @tracker-0/api dev          # API → http://localhost:3001
pnpm --filter @tracker-0/dashboard dev    # Dashboard → http://localhost:5173
pnpm --filter @tracker-0/extension dev    # Extension dev build (load unpacked from apps/extension/build/chrome-mv3-dev)
```

### Loading the Extension

1. Run `pnpm --filter @tracker-0/extension dev`
2. In Chrome, open `chrome://extensions` → enable **Developer mode**
3. Click **Load unpacked** → select `apps/extension/build/chrome-mv3-dev`
4. Pin the Tracker-0 extension and open the side panel on any tab

### Building for Production

```bash
pnpm --filter @tracker-0/api build
pnpm --filter @tracker-0/dashboard build
pnpm --filter @tracker-0/extension build
```

---

## Project Structure

```
tracker-0/
├── apps/
│   ├── api/              # Express REST API
│   ├── dashboard/        # React + Vite SPA
│   └── extension/        # Plasmo Chrome MV3 extension
├── packages/
│   ├── config-eslint/    # Shared ESLint presets (base / node / react)
│   ├── config-typescript/# Shared tsconfig base
│   └── shared/           # Shared TypeScript types
├── architecture.md       # Detailed architecture & data-flow docs
├── package.json          # Root workspace scripts
└── pnpm-workspace.yaml
```

---

## Linting & Formatting

```bash
pnpm format          # Auto-fix formatting with Prettier
pnpm format:check    # CI-friendly format check

pnpm lint            # Run lint across all apps
pnpm --filter @tracker-0/api lint
pnpm --filter @tracker-0/dashboard lint
```

---

## Architecture

See [`architecture.md`](architecture.md) for:

- Full system diagram
- RBAC data hierarchy (`User → Membership → Project → Bug`)
- Role numeric hierarchy table
- API key scope table
- Silent Routing Mermaid flowchart

---

## AI Coding Agents

The `.github/agents/` directory contains specialized prompt files used by AI coding assistants when working in this repo:

| Agent                  | Purpose                                       |
| ---------------------- | --------------------------------------------- |
| `feature-builder.md`   | Implements new features across the full stack |
| `bug-fixer.md`         | Targeted, minimal bug fixes                   |
| `code-reviewer.md`     | PR review for correctness and style           |
| `test-writer.md`       | Behaviour-driven test authoring               |
| `security-reviewer.md` | Vulnerability identification                  |
| `documentation.md`     | Docs authoring and maintenance                |
