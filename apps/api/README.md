# Tracker-0 API

The core backend service for Tracker-0, built using **Express 5 (Node.js)** and **MongoDB**. It handles ingestion of bug reports from the Tracker-0 capture extension, including complex multipart form parsing and binary attachment cloud storage.

## 🌟 Core Features

- **Multipart FormData Parsing**: Utilizes `multer` to handle incoming JSON payloads alongside binary files (screenshots and screen recordings) in a single request.
- **GridFS Attachment Storage**: Directly streams binary media (PNG, WebM) into MongoDB using `GridFSBucket`. This allows the database to easily handle files exceeding the standard 16MB BSON document limit natively.
- **Auto-Incrementing Bug IDs**: Leverages a robust `counters` collection and atomic `findOneAndUpdate` operations to generate human-readable, sequentially incremented identifiers (e.g., `TRK-1`, `TRK-2`).
- **Placeholder Authentication**: Features an API Key verification middleware that verifies incoming reports against a secure `.env` key, seamlessly bridging the extension to the backend logic.

## ⚙️ Architecture & Routes

### `POST /api/bugs`

The primary ingestion route used by the browser extension.

**Flow:**

1. Validates the `X-API-Key` header via the `apiKeyMiddleware`.
2. Parses the `bug` stringified JSON field to extract title, description, URL, console logs, and reproduction steps.
3. If a `screenshot` file buffer is provided, streams it dynamically to the `.attachments` GridFS bucket.
4. If a `recording` video file buffer is provided, streams it dynamically to GridFS.
5. Saves the constructed `Bug` object mapping directly to the `bugs` collection.
6. Returns a `201 Created` with the generated `bugId` and Database `_id`.

## 🚀 Getting Started

### Prerequisites

You need a valid MongoDB connection string. Add this to your `.env` file at `apps/api/.env`. A `.env.example` is provided.

```env
PORT=3001
MONGODB_URI=mongodb+srv://...
DB_NAME=tracker-0-db-1
PLACEHOLDER_API_KEY=tk0_dev_placeholder_key_12345
```

### Development

To start the server with hot-reloading utilizing `tsx`:

```bash
pnpm --filter @tracker-0/api dev
```

The server automatically initializes needed database indexes and counters on boot. By default, it will be reachable at `http://localhost:3001`.

### Production Build

Transpile and output the build to the `dist` directory:

```bash
pnpm --filter @tracker-0/api build
pnpm --filter @tracker-0/api start
```
