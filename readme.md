# Tracker-0

A simple, modern issue and bug tracking system built as a monorepo with a REST API, web dashboard, and browser extension.

## Overview

Tracker-0 helps teams capture, organize, and manage issues and bugs. It consists of three applications that work together:

| App           | Description                                          | Tech                          |
| ------------- | ---------------------------------------------------- | ----------------------------- |
| **API**       | REST backend for data persistence and business logic | Express 5, MongoDB, Node.js   |
| **Dashboard** | Web UI for viewing and managing issues               | React 19, Vite 6              |
| **Extension** | Chrome extension for capturing bugs from any webpage | Plasmo, React 18, Manifest V3 |

## Tech Stack

- **Language** — TypeScript (strict mode) across the entire codebase
- **Package Manager** — pnpm 10 with workspaces
- **Linting** — ESLint with shared configs (strict type-checked rules) + Prettier
- **Build** — Vite (dashboard), tsx (API dev), Plasmo (extension)

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v20+
- [pnpm](https://pnpm.io/) v10+
- A running [MongoDB](https://www.mongodb.com/) instance (for the API)

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd tracker-0

# Install all dependencies
pnpm install
```

### Running in Development

```bash
# Start the API server (default: http://localhost:3001)
pnpm --filter @tracker-0/api dev

# Start the Dashboard (default: http://localhost:5173)
pnpm --filter @tracker-0/dashboard dev

# Start the Browser Extension in dev mode
pnpm --filter @tracker-0/extension dev
```

### Building for Production

```bash
# Build the API
pnpm --filter @tracker-0/api build

# Build the Dashboard
pnpm --filter @tracker-0/dashboard build

# Build the Extension
pnpm --filter @tracker-0/extension build
```

### Linting & Formatting

```bash
# Check formatting
pnpm format:check

# Auto-fix formatting
pnpm format

# Lint a specific app
pnpm --filter @tracker-0/api lint
```

## Project Structure

```
tracker-0/
├── .github/
│   ├── copilot-instructions.md   # Repo-wide Copilot coding instructions
│   └── agents/                   # Specialized AI coding agent prompts
│       ├── bug-fixer.md
│       ├── code-reviewer.md
│       ├── documentation.md
│       ├── feature-builder.md
│       ├── security-reviewer.md
│       └── test-writer.md
├── apps/
│   ├── api/              # Express REST API
│   ├── dashboard/        # React + Vite web dashboard
│   └── extension/        # Plasmo browser extension
├── packages/
│   ├── config-eslint/    # Shared ESLint configurations
│   ├── config-typescript/# Shared TypeScript base config
│   └── shared/           # Shared types and utilities
├── package.json          # Root workspace config
└── pnpm-workspace.yaml   # pnpm workspace definition
```

See [architecture.md](architecture.md) for a detailed breakdown of how the system is structured.
