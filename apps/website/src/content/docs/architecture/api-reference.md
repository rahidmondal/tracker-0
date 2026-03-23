---
title: API Reference
description: REST API endpoints, authentication methods, request formats, and response shapes for Tracker-0.
---

import { Aside, Tabs, TabItem } from '@astrojs/starlight/components';

The Tracker-0 API is an **Express 5** server running on **Node.js** with **MongoDB** as the datastore. It is the single source of truth — both the Chrome Extension and the Dashboard communicate exclusively through it.

## Authentication

The API supports two independent authentication mechanisms:

### 1. JWT (Dashboard Users)

Issued on login. All protected dashboard routes require a valid JWT.

```http
Authorization: Bearer <your-jwt-token>
```

JWTs are short-lived and should not be stored for programmatic access.

### 2. API Keys (Extension / Headless)

Generated from **Dashboard → Settings → API Keys**. Carried in a custom header:

```http
X-API-Key: <your-api-key>
```

<Aside type="important">
  API Keys carry **explicit scopes** (`bugs:write`, `bugs:read`, `projects:read`). An API Key never inherits its owner's full JWT permissions — each scope must be granted explicitly at creation time.
</Aside>

---

## Endpoints

### Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/auth/register` | — | Create a new user account |
| `POST` | `/api/auth/login` | — | Log in and receive a JWT |
| `POST` | `/api/auth/change-password` | JWT | Change the authenticated user's password |

### Bugs

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/bugs` | JWT | List all bugs visible to the authenticated user |
| `GET` | `/api/bugs/:id` | JWT | Get a single bug by its MongoDB `_id` |
| `POST` | `/api/bugs` | API Key (`bugs:write`) | Submit a new bug report (multipart/form-data) |
| `PATCH` | `/api/bugs/:id` | JWT | Update title, description, status, or assignees |
| `DELETE` | `/api/bugs/:id` | JWT | Delete a bug (requires editor or owner role) |
| `GET` | `/api/bugs/:id/screenshot` | JWT | Stream the screenshot from GridFS |
| `GET` | `/api/bugs/:id/recording` | JWT | Stream the video recording from GridFS |

### Projects

| Method | Path | Auth | Required Role |
|--------|------|------|--------------|
| `GET` | `/api/projects` | JWT or API Key (`projects:read`) | any member |
| `POST` | `/api/projects` | JWT | — (creates + auto-assigns owner) |
| `PATCH` | `/api/projects/:id/domains` | JWT | owner |
| `POST` | `/api/projects/:id/members` | JWT | owner |
| `DELETE` | `/api/projects/:id/members/:userId` | JWT | owner |
| `DELETE` | `/api/projects/:id` | JWT | owner (only if no pending bugs) |

### API Keys

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/api-keys` | JWT | List all your API keys (metadata only — secret never returned again) |
| `POST` | `/api/api-keys` | JWT | Generate a new API key with selected scopes |
| `DELETE` | `/api/api-keys/:id` | JWT | Revoke an API key immediately |

### GitHub Integration

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/github/token` | JWT | Securely link a GitHub Personal Access Token |
| `DELETE` | `/api/github/token` | JWT | Unlink your GitHub account |
| `GET` | `/api/github/repos` | JWT | Fetch available repositories for the linked account |
| `POST` | `/api/github/issues` | JWT | Create a new GitHub issue from a specific bug ID |

---

## Bug Submission — Request Format

`POST /api/bugs` accepts **`multipart/form-data`** — one JSON field + up to two binary files:

| Field | Type | Required | Description |
|-------|------|:--------:|-------------|
| `bug` | string (JSON) | ✅ | Stringified `Bug` object |
| `screenshot` | file (PNG) | ❌ | Tab screenshot |
| `recording` | file (WebM) | ❌ | Tab video recording |

**Request flow:**

```
1. Validate X-API-Key → check scopes → resolve user
2. Parse multipart body
   ├─ Extract `bug` JSON field
   ├─ Stream `screenshot` buffer → GridFS (.attachments bucket)
   └─ Stream `recording` buffer → GridFS (.attachments bucket)
3. Resolve projectId
   ├─ Provided → validate key owner is a member → use it
   └─ Omitted  → apply Silent Domain Routing (see System Overview)
4. Atomically increment counter → generate bugId (e.g. TRK-42)
5. Insert Bug document into MongoDB
6. Respond 201 { bugId, _id }
```

**Example bug JSON body:**

```json
{
  "title": "Checkout button unresponsive on mobile",
  "description": "Tapping the checkout button does nothing after adding items to cart.",
  "location": {
    "origin": "https://shop.example.com",
    "pathname": "/cart",
    "search": "?ref=home",
    "href": "https://shop.example.com/cart?ref=home"
  },
  "context": {
    "consoleLogs": [
      { "level": "error", "message": "Uncaught TypeError: Cannot read properties of undefined", "timestamp": "2026-03-01T10:01:00Z" }
    ],
    "networkLogs": [
      { "method": "POST", "url": "/api/checkout", "status": 500, "duration": 312, "timestamp": "2026-03-01T10:01:01Z" }
    ],
    "userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) ...",
    "screenSize": { "width": 390, "height": 844 }
  },
  "reproductionSteps": [
    "Clicked add to cart on the Product Detail page",
    "Navigated to /cart",
    "Tapped the Checkout button"
  ]
}
```

---

## Shared TypeScript Types

All types are defined in `@tracker-0/shared` and consumed by the API, Dashboard, and Extension:

```typescript
// The core Bug shape
interface Bug<T = any> {
  _id: T;
  bugId: string;          // Human-readable, e.g. "TRK-42"
  projectId: T | null;    // null = General Inbox
  title: string;
  description: string;
  location: BugLocation;
  context: BugContext;    // consoleLogs, networkLogs, userAgent, screenSize
  reproductionSteps: string[];
  assignees?: T[];
  attachments: {
    screenshotId?: T;     // GridFS ObjectId reference
    recordingId?: T;      // GridFS ObjectId reference
  };
  reporterId: T;
  reporterName?: string;
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  createdAt: string;
}

// Validated with Zod on both client and server
const userRegistrationSchema = z.object({
  email: z.email(),
  password: z.string().min(10).regex(/* complexity rule */),
  name: z.string().min(2),
});
```
