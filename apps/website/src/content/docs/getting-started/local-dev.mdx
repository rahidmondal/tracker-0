---
title: Local Development
description: How to install and run all Tracker-0 apps locally for development.
---

import { Tabs, TabItem, Aside } from '@astrojs/starlight/components';

## Prerequisites

Before you begin, ensure you have the following installed:

| Tool | Version |
|------|---------|
| [Node.js](https://nodejs.org/) | v20+ |
| [pnpm](https://pnpm.io/) | v10+ |
| [MongoDB](https://www.mongodb.com/) | Any running instance (local or Atlas) |

## Installation

Clone the repository and install all workspace dependencies from the monorepo root:

```bash
git clone https://github.com/rahidmondal/tracker-0.git
cd tracker-0
pnpm install
```

## Environment Variables

<Aside type="caution">
  Never commit `.env` files. They are already included in `.gitignore`.
</Aside>

### API (`apps/api/.env`)

Create this file before starting the API server:

```env
MONGODB_URI=mongodb://localhost:27017/tracker0
JWT_SECRET=your-super-secret-key-change-this
PORT=3001
```

### Extension (`apps/extension/.env`) — optional

This overrides the default API URL for development:

```env
PLASMO_PUBLIC_API_URL=http://localhost:3001
```

## Running the Apps

<Tabs>
  <TabItem label="All at once">
    Run all apps in parallel from the monorepo root:
    ```bash
    pnpm dev
    ```
    | App | URL |
    |-----|-----|
    | API | `http://localhost:3001` |
    | Dashboard | `http://localhost:5173` |
    | Extension | Load unpacked from `apps/extension/build/chrome-mv3-dev` |
  </TabItem>
  <TabItem label="Individually">
    Run each app independently:
    ```bash
    # API
    pnpm --filter @tracker-0/api dev

    # Dashboard
    pnpm --filter @tracker-0/dashboard dev

    # Extension dev build
    pnpm --filter @tracker-0/extension dev
    ```
  </TabItem>
</Tabs>

## Building for Production

```bash
pnpm --filter @tracker-0/api build
pnpm --filter @tracker-0/dashboard build
pnpm --filter @tracker-0/extension build
```

## Linting & Formatting

```bash
pnpm format          # Auto-fix formatting with Prettier
pnpm format:check    # CI-friendly format check
pnpm lint            # Run lint across all apps
```
