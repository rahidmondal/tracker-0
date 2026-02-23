# Tracker-0 Capture Extension

A modern, full-featured browser extension built with **Plasmo (React 18 + TypeScript)** and **Chrome MV3 architecture** as part of the Tracker-0 monorepo.

This extension provides a persistent **Side Panel** to capture bug reports dynamically. It intelligently gathers page metadata, logs active console events, records user interaction steps, and allows for screenshot and video tab recording.

## 🏗 Architecture

The extension is cleanly separated into three core subsystems, driven by Chrome MV3 message passing:

```text
┌──────────────────────────────────────────────────────────┐
│                      Sidepanel                           │
│                                                          │
│  ┌───────────────┐        ┌───────────────────────────┐  │
│  │ sidepanel.tsx ├───────►│      background.ts        │  │
│  │               │        │  (Service Worker)         │  │
│  └──────┬────────┘        └────────────┬──────────────┘  │
│         │                              │                 │
│         │  (Message Passing)           │  (Chrome API)   │
│         ▼                              ▼                 │
│  ┌───────────────────────────┐    ┌─────────────────────┐│
│  │        content.ts         │    │ Tab/Display Capture ││
│  │ (Data Collector & Hooker) │    │ & Screenshot APIs   ││
│  └──────────────┬────────────┘    └─────────────────────┘│
└─────────────────┼────────────────────────────────────────┘
                  ▼
         ┌───────────────────┐
         │    Webpage DOM    │
         └───────────────────┘
```

### 1. `background.ts` (Service Worker)

Acts as the MV3 coordinator.

- **Side Panel Registration**: Sets `chrome.sidePanel.setPanelBehavior` to open the panel when clicking the extension icon.
- **Media Bridging**: Uses `chrome.tabCapture.getMediaStreamId()` to secure a stream ID, relaying it back to the side panel so the actual `MediaRecorder` can run in the UI thread (MV3 service workers cannot hold media streams).
- **Screenshot Relay**: Exposes `chrome.tabs.captureVisibleTab()` to the side panel.

### 2. `content.ts` (Data Collector)

A lightweight observer injected into all visited pages. Managed via messages from the side panel.

- **Step Recorder**: Attaches highly optimized, debounced listeners to `click`, `change`, and `input` events. It generates human-readable descriptions for UI interactions (e.g., _Clicked button "Submit"_) while ignoring the extension's own UI elements. Deduplicates rapid actions.
- **Console Interceptor**: Safely wraps `console.log`, `console.warn`, and `console.error` to store the last 20 entries in memory. Preserves the original console behavior intact.
- **Metadata Extractor**: Collects current URL parameters, screen dimensions, and the User-Agent.

### 3. `sidepanel.tsx` (Presentation & State Management)

The central React application UI with styling managed in `sidepanel.css`. Designed with an earth-tone aesthetic and premium micro-animations (e.g., slide-in steps, spring toggles, pulsing REC badge).

- Three core views: **Settings** (API Key configuration), **Dashboard** (Tools for recording and screenshots), and **Review Form** (Review and edit all collected data).
- Converts gathered `DataURL` screenshots to `Blob` and manages the active `MediaRecorder` for tab video captures.
- Constructs a rich `FormData` payload containing the JSON `Bug` structure and binary attachments.
- Submits reports directly to the `POST /api/bugs` Tracker-0 endpoint authenticated by `@plasmohq/storage` saved API Keys.

## 🚀 Getting Started

### Prerequisites

Ensure you are at the monorepo root and have run `pnpm install`.

### Development Build

1. Start the Plasmo dev server:
   ```bash
   pnpm --filter @tracker-0/extension dev
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right.
4. Click **Load unpacked** and select the `/apps/extension/build/chrome-mv3-dev` directory.
5. Setup the API key in the extension's side panel (Default local dev key: `tk0_dev_placeholder_key_12345`).

### Production Build

To generate an optimized bundle:

```bash
pnpm --filter @tracker-0/extension build
```

This will produce the finalized build under `/apps/extension/build/chrome-mv3-prod`, ready for web store packaging.
