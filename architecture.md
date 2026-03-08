# Architecture

This document describes the high-level architecture of Tracker-0.

## System Diagram

```
┌──────────────────────────────────────────────────────────┐
│                      User's Browser                      │
│                                                          │
│  ┌─────────────────────┐    ┌─────────────────────────┐  │
│  │   Chrome Extension  │    │      Dashboard (SPA)     │  │
│  │   (Plasmo / MV3)    │    │    React 19 + Vite 6     │  │
│  └────────┬────────────┘    └────────────┬────────────┘  │
│           │                              │               │
└───────────┼──────────────────────────────┼───────────────┘
            │          HTTP / JSON         │
            └──────────────┬───────────────┘
                           ▼
                ┌─────────────────────┐
                │     API Server      │
                │  Express 5 / Node   │
                └─────────┬───────────┘
                          │
                          ▼
                ┌─────────────────────┐
                │      MongoDB        │
                └─────────────────────┘
```

## Monorepo Layout

The project uses **pnpm workspaces** to manage a monorepo with two top-level directories:

```
tracker-0/
├── .github/        ← AI coding agent instructions
│   ├── copilot-instructions.md
│   └── agents/
├── apps/           ← Deployable applications
│   ├── api/
│   ├── dashboard/
│   └── extension/
└── packages/       ← Shared libraries & configs
    ├── config-eslint/
    ├── config-typescript/
    └── shared/
```

### Dependency Graph

```
@tracker-0/api ───────────┐
@tracker-0/dashboard ─────┼──► @tracker-0/shared
@tracker-0/extension ─────┘
        │
        └──► @tracker-0/config-eslint
        └──► @tracker-0/config-typescript
```

All three apps depend on `@tracker-0/shared` for common types/utilities and on the config packages for consistent linting and TypeScript settings.

---

## Applications

### API (`apps/api`)

| Aspect       | Detail                                         |
| ------------ | ---------------------------------------------- |
| Runtime      | Node.js with ESM (`"type": "module"`)          |
| Framework    | Express 5                                      |
| Database     | MongoDB (via the official `mongodb` driver v7) |
| Dev server   | `tsx` with `--watch` for hot-reload            |
| Build        | `tsc` → `dist/`                                |
| Config       | `.env` loaded by `dotenv`                      |
| Default port | `3001`                                         |

**Key files:**

- `src/index.ts` — Application entry point. Sets up Express with CORS and JSON body parsing, defines routes, and starts the HTTP server.

### Dashboard (`apps/dashboard`)

| Aspect          | Detail                             |
| --------------- | ---------------------------------- |
| Framework       | React 19                           |
| Bundler         | Vite 6 with `@vitejs/plugin-react` |
| Dev server port | `5173`                             |
| Build output    | Static files via `vite build`      |

**Key files:**

- `src/main.tsx` — React DOM entry point (StrictMode enabled).
- `src/App.tsx` — Root application component.
- `index.html` — SPA shell with `<div id="root">`.

### Extension (`apps/extension`)

| Aspect      | Detail                                  |
| ----------- | --------------------------------------- |
| Framework   | [Plasmo](https://docs.plasmo.com/) 0.90 |
| Manifest    | Chrome Manifest V3                      |
| React       | React 18                                |
| Permissions | `host_permissions: ["https://*/*"]`     |

**Key files:**

- `popup.tsx` — Extension popup UI rendered when the user clicks the extension icon.
- `assets/icon.png` — Extension icon.
- `build/chrome-mv3-dev/` — Development build output (auto-generated).

---

## Shared Packages

### `@tracker-0/shared` (`packages/shared`)

Shared types, interfaces, and utility functions consumed by all three apps via `workspace:*` dependency. Keeps domain models consistent across the stack.

### `@tracker-0/config-eslint` (`packages/config-eslint`)

Provides three ESLint preset configurations:

| Export    | Description                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| `./base`  | Core rules — strict type-checked + stylistic, Prettier integration, `no-console` warning, `eqeqeq` enforcement |
| `./node`  | Extends base with Node.js globals (`process`, `__dirname`)                                                     |
| `./react` | Extends base with React and React Hooks plugin rules                                                           |

### `@tracker-0/config-typescript` (`packages/config-typescript`)

Exports a single base `tsconfig.json` with opinionated defaults:

- `target: ESNext`, `module: ESNext`, `moduleResolution: Bundler`
- `strict: true`, `noImplicitAny`, `noUnusedLocals`, `noUnusedParameters`
- Composite project references enabled (`composite: true`)

Each app extends this base and adds app-specific overrides (e.g., JSX support, output directories).

---

## Development Workflow

```
pnpm install           # Install all workspace dependencies
pnpm format            # Format with Prettier
pnpm format:check      # CI-friendly format check

# Per-app commands
pnpm --filter @tracker-0/api dev          # API hot-reload
pnpm --filter @tracker-0/dashboard dev    # Dashboard HMR
pnpm --filter @tracker-0/extension dev    # Extension dev build

pnpm --filter @tracker-0/api lint         # Lint API
pnpm --filter @tracker-0/dashboard lint   # Lint Dashboard
pnpm --filter @tracker-0/extension lint   # Lint Extension
```

## Design Decisions

| Decision               | Rationale                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------- |
| pnpm workspaces        | Fast installs, strict dependency resolution, native workspace protocol                 |
| Express 5              | Modern async error handling, latest stable release                                     |
| MongoDB native driver  | Lightweight alternative to an ORM; direct access to aggregation pipelines              |
| Vite                   | Near-instant HMR, fast production builds, first-class React support                    |
| Plasmo                 | Abstracts extension boilerplate; supports React, HMR, and MV3 out of the box           |
| Shared config packages | Single source of truth for ESLint and TypeScript rules across all apps                 |
| Strict TypeScript      | `strict: true` + `noImplicitAny` + unused-variable warnings catch bugs at compile time |

---

## AI Coding Agents

The `.github/agents/` directory contains specialized prompt files that guide AI coding assistants (e.g., GitHub Copilot) when working on this repository. Each agent is scoped to a specific task:

| Agent                 | File                   | Purpose                                                      |
| --------------------- | ---------------------- | ------------------------------------------------------------ |
| **Code Reviewer**     | `code-reviewer.md`     | Reviews PRs for correctness, style, and convention adherence |
| **Feature Builder**   | `feature-builder.md`   | Implements new features across the full stack                |
| **Bug Fixer**         | `bug-fixer.md`         | Diagnoses and applies minimal, targeted bug fixes            |
| **Test Writer**       | `test-writer.md`       | Creates colocated, behavior-driven tests                     |
| **Security Reviewer** | `security-reviewer.md` | Identifies vulnerabilities and recommends hardening          |
| **Documentation**     | `documentation.md`     | Writes and maintains project documentation                   |

The root `.github/copilot-instructions.md` provides repo-wide context (project layout, conventions, tooling) that all agents inherit.
