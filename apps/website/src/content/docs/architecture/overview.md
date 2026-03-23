---
title: System Overview
description: Understand how Tracker-0's extension, API, dashboard, and database work together as a complete system.
---

import { Aside } from '@astrojs/starlight/components';

Tracker-0 is a **three-layer system**: a browser extension captures data on any webpage, an API server persists it, and a dashboard lets your team triage it. All communication is plain HTTP/JSON — no WebSocket complexity, no shared state between services.

## How Data Flows

```
                         YOUR BROWSER
  ┌──────────────────────────────────────────────────────────┐
  │                                                          │
  │  ┌────────────────────┐    ┌──────────────────────────┐  │
  │  │  Chrome Extension  │    │  Dashboard (React SPA)   │  │
  │  │                    │    │                          │  │
  │  │  • Captures bugs   │    │  • View & triage bugs    │  │
  │  │  • Screenshots     │    │  • Manage projects       │  │
  │  │  • Video recording │    │  • Assign & close        │  │
  │  │  • Console logs    │    │  • Manage team members   │  │
  │  └────────┬───────────┘    └───────────┬──────────────┘  │
  │           │  X-API-Key                 │  JWT             │
  └───────────┼────────────────────────────┼─────────────────┘
              │          HTTPS / JSON      │
              └─────────────┬─────────────┘
                            │
              ┌─────────────▼──────────────┐
              │        REST API            │
              │     Express 5 / Node       │
              │                           │
              │  Auth · RBAC · Routing    │
              │  Bug ingestion · GridFS   │
              └─────────────┬─────────────┘
                            │
              ┌─────────────▼──────────────┐
              │          MongoDB           │
              │                           │
              │  users · bugs · projects  │
              │  memberships · api_keys   │
              │  GridFS (screenshots,     │
              │          recordings)      │
              └────────────────────────────┘
```

## Technology Stack

| Layer | Package | Technology |
|-------|---------|-----------|
| Extension | `apps/extension` | Plasmo 0.90 · React 18 · Chrome MV3 |
| API | `apps/api` | Express 5 · Node.js (ESM) · MongoDB driver v7 |
| Dashboard | `apps/dashboard` | React 19 · Vite 6 · Tailwind CSS 4 |
| Database | — | MongoDB 7 + GridFS for binary media |
| Monorepo | — | pnpm workspaces |

## Monorepo Layout

All apps share common tooling and types through the `packages/` layer:

```
tracker-0/
├── apps/
│   ├── api/          Express 5 REST API
│   ├── dashboard/    React 19 SPA
│   ├── extension/    Plasmo Chrome MV3 extension
│   └── website/      This Astro site
└── packages/
    ├── shared/            TypeScript types & Zod schemas (shared by ALL apps)
    ├── config-eslint/     Shared ESLint presets (base / node / react)
    └── config-typescript/ Shared tsconfig base
```

**Dependency graph:**

```
@tracker-0/api        ──┐
@tracker-0/dashboard  ──┼──▶  @tracker-0/shared
@tracker-0/extension  ──┘
       │
       └──▶  @tracker-0/config-eslint
       └──▶  @tracker-0/config-typescript
```

## Access Control Model

Tracker-0 uses **project-scoped RBAC**. Every entity flows through a strict hierarchy:

```
User
 └── Membership  ←── role: owner | editor | viewer
      └── Project
           ├── authorizedDomains[]  ←── used for silent routing
           ├── Bug[]
           └── ApiKey[]
```

A `Membership` document joins a `User` to a `Project` with a specific role. Roles are compared numerically, making permission checks simple and auditable:

| Role | Value | What can they do? |
|------|:-----:|-------------------|
| `owner` | 30 | Full CRUD: project settings, members, domains, all bugs |
| `editor` | 20 | Create, update, and delete bugs; cannot change project settings |
| `viewer` | 10 | Read-only access to bugs within the project |

### API Key Scopes

API Keys are issued per-user and carry an explicit set of scopes. The API enforces scopes independently of JWT roles — a key never inherits its owner's full permissions.

| Scope | Grants |
|-------|--------|
| `bugs:write` | Create, update, and delete bugs |
| `bugs:read` | Read bug list and individual bug details |
| `projects:read` | List projects the key owner belongs to |

<Aside type="tip">
  The Chrome Extension requires at minimum `bugs:write` to submit reports. Add `projects:read` to enable the project dropdown in the extension UI — without it, the extension silently falls back to **Auto-detect (Domain Match)** mode.
</Aside>

## GitHub Integration

Tracker-0 supports securely linking a GitHub Personal Access Token (PAT) stored inside the database per user. This allows developers to interactively push a bug from the Dashboard straight to their connected repositories as a GitHub issue. 

The API strips bulky binary tracking data and transforms the captured environment, steps, and logs into clean Markdown, inserting a direct backlink to the Tracker-0 dashboard so tracking remains centralized.


## Silent Domain Routing

When a bug is submitted from the Extension **without** an explicit `projectId`, the API automatically resolves the destination project using origin-based matching. This means developers on your team never need to configure anything — bugs land in the right bucket automatically.

```
Extension submits bug via X-API-Key
            │
            ▼
     Was projectId provided?
    ┌────────┴────────┐
   YES               NO
    │                 │
    ▼                 ▼
Route to the     Extract origin
specified        from bug.location
project*         (e.g. https://app.acme.com)
    │                 │
    │                 ▼
    │      Does origin match an
    │      authorizedDomain in any
    │      of the user's projects?
    │         ┌────────┴────────┐
    │       MATCH           NO MATCH
    │         │                 │
    │         ▼                 ▼
    │     Assign to       Assign to
    │     matched         General Inbox
    │     project         (projectId = null)
    │         │                 │
    └────┬────┘         ┌───────┘
         ▼              ▼
       Bug saved to MongoDB
```

*The key owner must be a member of the target project.

## Design Decisions

| Decision | Rationale |
|----------|-----------|
| pnpm workspaces | Strict dependency resolution, fast installs, native workspace protocol |
| Express 5 | Modern async error propagation, latest stable release |
| MongoDB native driver | Lightweight — no ORM overhead, direct access to aggregation pipelines |
| GridFS for media | Handles files exceeding the 16 MB BSON document limit natively |
| Vite 6 | Near-instant HMR, fast production builds, first-class React support |
| Plasmo | Abstracts Chrome MV3 boilerplate; supports React + HMR out of the box |
| Shared config packages | Single source of truth for ESLint and TypeScript rules across all apps |
| `strict: true` TypeScript | `noImplicitAny` + `noUnusedLocals` catch bugs at compile time |
| Headless modal system | Replaces browser-native `alert`/`confirm` with accessible, styled components |
| Project-first navigation | Surfaces RBAC management as a first-class feature, not an afterthought |
