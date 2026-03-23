---
title: Browser Extension Architecture
description: How the Tracker-0 Chrome extension captures bugs — subsystems, message passing, MV3 constraints, and data flow.
---

import { Aside } from '@astrojs/starlight/components';

The Tracker-0 Capture Extension is built with **Plasmo 0.90** and **Chrome Manifest V3**. It uses a three-subsystem design where each piece has a single responsibility, communicating only via Chrome's message-passing APIs.

<Aside type="note">
  The extension runs entirely in the user's browser. No data is stored locally beyond the user's configured API key and URL. Everything is submitted directly to your self-hosted API server.
</Aside>

## Three-Subsystem Architecture

```
  ┌───────────────────────────────────────────────────────────┐
  │                      User's Browser                       │
  │                                                           │
  │  ┌──────────────────────────────────────────────────────┐ │
  │  │                   Side Panel (UI)                    │ │
  │  │                  sidepanel.tsx                       │ │
  │  │                                                      │ │
  │  │   ┌─────────────┐  ┌─────────────┐  ┌────────────┐  │ │
  │  │   │  ⚙ Settings │  │ 🎥 Capture │  │ 📋 Review  │  │ │
  │  │   │  API Key    │  │  Dashboard  │  │   & Submit │  │ │
  │  │   └─────────────┘  └──────┬──────┘  └─────┬──────┘  │ │
  │  └────────────────────────── │ ──────────── │ ─────────┘ │
  │                    messages  │              │ FormData    │
  │                              ▼              ▼             │
  │  ┌──────────────────────┐  ┌────────────────────────┐    │
  │  │   background.ts      │  │      content.ts         │   │
  │  │   (Service Worker)   │  │   (Content Script)      │   │
  │  │                      │  │                         │   │
  │  │  • Side panel setup  │  │  • Step recorder        │   │
  │  │  • Tab capture relay │  │  • Console interceptor  │   │
  │  │  • Screenshot relay  │  │  • Metadata extractor   │   │
  │  └──────────────────────┘  └──────────┬──────────────┘   │
  │                                        │ DOM events        │
  └────────────────────────────────────────┼───────────────────┘
                                           ▼
                                      Webpage DOM
```

---

## Subsystem 1 — `background.ts` (Service Worker)

The background service worker is the **orchestrator**. It never renders UI; it exists to coordinate capabilities that only the extension background context can access.

| Responsibility | Implementation |
|----------------|---------------|
| **Side panel registration** | `chrome.sidePanel.setPanelBehavior` — opens the side panel on icon click |
| **Tab media bridging** | `chrome.tabCapture.getMediaStreamId()` → sends stream ID to side panel |
| **Screenshot relay** | `chrome.tabs.captureVisibleTab()` → returns DataURL to side panel |
| **Project prefetch** | Fetches `/api/projects` on startup using the stored API key; caches silently |

**Why the stream delegation?** MV3 service workers are ephemeral — they terminate when idle and **cannot hold media streams**. The side panel runs persistently in a UI thread, so `MediaRecorder` lives there instead:

```
background.ts                     sidepanel.tsx
     │                                  │
     │  getMediaStreamId(tabId)          │
     │──────────────────────────────────▶│
     │                                  │
     │  { streamId }                    │
     │◀──────────────────────────────── │
     │                                  │
     │           navigator.mediaDevices │
     │           .getUserMedia({ ...    │
     │           streamId })            │
     │──────────────────────────────────▶│
     │                               MediaRecorder
     │                               starts recording
```

---

## Subsystem 2 — `content.ts` (Content Script)

Injected into every visited page (`host_permissions: ["https://*/*"]`). It is deliberately lightweight — no UI, no heavyweight dependencies.

### Step Recorder

Attaches debounced listeners to `click`, `change`, and `input` events at the document level:

- Generates human-readable descriptions: _"Clicked button 'Submit'"_, _"Changed select to 'Monthly'"_
- Ignores the extension's own side panel elements via `data-plasmo-*` attribute filtering
- Deduplicates rapid repeated events (e.g. typing)

### Console Interceptor

Wraps the native `console.log`, `console.warn`, and `console.error` methods in a safe closure:

```javascript
// Preserves original behaviour
const _orig = console.log;
console.log = (...args) => {
  capturedLogs.push({ level: 'log', message: args.join(' '), timestamp: new Date().toISOString() });
  _orig.apply(console, args);
};
```

Stores the **last 20 entries** in memory (LIFO). Does not persist across page navigations.

### Metadata Extractor

On demand (when the side panel requests data), returns:
- Full `window.location` breakdown (`origin`, `pathname`, `search`, `href`)
- `window.screen.width` / `height`
- `navigator.userAgent`

---

## Subsystem 3 — `sidepanel.tsx` (Side Panel UI)

The central React 18 application. Three views navigated sequentially:

```
┌─ Settings ─────────────────────────────────────────────────┐
│  Enter API Key + API URL                                   │
│  Persisted via @plasmohq/storage (chrome.storage.local)    │
└────────────────────────────────────────────────────────────┘
           ↓ (save & navigate)
┌─ Capture Dashboard ────────────────────────────────────────┐
│  📸 Screenshot  →  background.ts (captureVisibleTab)       │
│  🎥 Record      →  background.ts (getMediaStreamId)        │
│                    → MediaRecorder in sidepanel            │
│  🛑 Stop        →  MediaRecorder.stop() → Blob             │
└────────────────────────────────────────────────────────────┘
           ↓ (review)
┌─ Review & Submit ──────────────────────────────────────────┐
│  Title, description, reproduction steps (editable)         │
│  Preview screenshot / recording                            │
│  Select project (or leave for auto-routing)                │
│  Build FormData → POST /api/bugs                           │
└────────────────────────────────────────────────────────────┘
```

### Submission Flow

```
1. Convert screenshot DataURL → Blob (PNG)
2. Collect steps from content.ts via chrome.tabs.sendMessage
3. Build FormData:
   ├─ bug: JSON.stringify({ title, description, location, context, reproductionSteps, projectId? })
   ├─ screenshot: Blob (PNG)
   └─ recording: Blob (WebM)   [if recorded]
4. fetch(`${apiUrl}/api/bugs`, { method: 'POST', headers: { 'X-API-Key': key }, body: formData })
5. Display success / error toast
```

---

## Key Files

| File | Purpose |
|------|---------|
| `sidepanel.tsx` | Side panel UI and state management |
| `sidepanel.css` | Styling — earth-tone aesthetic, spring animations, pulsing REC badge |
| `background.ts` | Service worker coordinator |
| `content.ts` | Lightweight page observer and interceptor |
| `assets/icon.png` | Extension icon (128×128) |
| `build/chrome-mv3-dev/` | Development build — load unpacked from here |
| `build/chrome-mv3-prod/` | Production build — pack for Chrome Web Store or distribution |

---

## MV3 Constraints & Mitigations

| MV3 Constraint | How We Handle It |
|---------------|-----------------|
| Service workers terminate when idle | All persistent state (API key, settings) lives in `chrome.storage.local`, not memory |
| No media streams in service workers | Tab stream ID is relayed to the side panel UI thread which runs persistently |
| Content scripts run in isolated worlds | Data is retrieved via `chrome.tabs.sendMessage` / `chrome.runtime.sendMessage` only |
| No `XMLHttpRequest` in service workers | All API calls use `fetch` in `sidepanel.tsx`, never in the background |
| User gesture required for tab capture | `getMediaStreamId` is called directly from a button click in the side panel |
