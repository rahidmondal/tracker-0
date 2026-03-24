---
title: Chrome Extension Installation
description: How to install and configure the Tracker-0 Chrome extension for bug capture.
---

import { Steps, Aside, Tabs, TabItem } from '@astrojs/starlight/components';

The Tracker-0 Capture Extension is a Chrome MV3 extension built with Plasmo that provides a persistent **Side Panel** to capture bugs on any webpage — including screenshots, video recordings, console logs, and reproduction steps.

<Aside>
  The extension currently requires Chrome or any Chromium-based browser (Edge, Brave, Arc).
</Aside>

## Quick Setup

Before installing the extension, you need a running Tracker-0 API and a valid API Key generated from the dashboard.

<Tabs>
  <TabItem label="Development (Unpacked)">
    Use this method when developing locally or self-hosting.

    <Steps>
    1. **Build the extension** from the monorepo root:
       ```bash
       pnpm --filter @tracker-0/extension dev
       ```
       This generates the unpacked build at `apps/extension/build/chrome-mv3-dev`.

    2. **Open Chrome Extensions** by navigating to:
       ```
       chrome://extensions
       ```

    3. **Enable Developer Mode** by toggling the switch in the **top-right corner**.

    4. **Load the extension** by clicking **Load unpacked** and selecting:
       ```
       apps/extension/build/chrome-mv3-dev
       ```

    5. **Pin the extension** to your toolbar for easy access.

    6. **Open the side panel** by clicking the Tracker-0 icon on any webpage tab.
    </Steps>
  </TabItem>
  <TabItem label="Production (Packed)">
    Use this method for distributing or installing a stable build.

    <Steps>
    1. **Build the production bundle** from the monorepo root:
       ```bash
       pnpm --filter @tracker-0/extension build
       ```
       This generates the build at `apps/extension/build/chrome-mv3-prod`.

    2. **Open Chrome Extensions** by navigating to:
       ```
       chrome://extensions
       ```

    3. **Enable Developer Mode** by toggling the switch in the **top-right corner**.

    4. **Pack the extension** by clicking **Pack extension** and selecting the `chrome-mv3-prod` folder.
       Chrome will generate a `.crx` file.

    5. **Drag and drop** the `.crx` file onto the `chrome://extensions` page to install it.
    </Steps>
  </TabItem>
</Tabs>

## Configuring the Extension

Once installed, you need to connect the extension to your Tracker-0 API.

<Steps>
1. **Generate an API Key** in the Tracker-0 Dashboard:
   - Navigate to **Settings → API Keys**.
   - Click **New API Key** and give it a name (e.g., `My Extension`).
   - Select the required scopes:
     | Scope | Purpose |
     |-------|---------|
     | `bugs:write` | **Required** — allows submitting bug reports |
     | `projects:read` | **Recommended** — enables the project dropdown in the extension |
   - Copy the generated key immediately. It won't be shown again.

2. **Open the Tracker-0 Side Panel** in Chrome by clicking the extension icon.

3. **Go to Settings** (⚙️ gear icon) and paste your API Key.

4. **Set your API URL** if it differs from the default `http://localhost:3001`:
   ```
   https://your-tracker-api.example.com
   ```

5. **Save settings.** The extension will validate your key and load your projects.
</Steps>

## Using the Extension

Once configured, open the side panel on any webpage to:

- 📸 **Take a screenshot** of the current tab.
- 🎥 **Record a video** of your screen.
- 📋 **Review captured steps** — the extension automatically records click and input events.
- 📝 **Fill in bug details** — title, description, and reproduction steps.
- 🚀 **Submit the report** — it will be routed to the correct project automatically based on the domain, or you can select one manually.

## Project Routing

The extension uses **Silent Domain Routing** — if you don't select a project manually, the API automatically routes the bug to the correct project based on the page's origin URL and your project's **Authorized Domains** list.

If `projects:read` scope is absent from your API key, the project dropdown will be empty and auto-routing will always be used.
