# Copilot Instructions — Tracker-0

You are working in a **pnpm monorepo** that contains a bug/issue tracking system called Tracker-0.

## Repository Layout

```
apps/
  api/          → Express 5 REST API (Node.js, MongoDB)
  dashboard/    → React 19 SPA (Vite 6)
  extension/    → Chrome extension (Plasmo, React 18, Manifest V3)
packages/
  shared/       → Shared types & utilities (consumed by all apps)
  config-eslint/    → Shared ESLint presets (base, node, react)
  config-typescript/→ Shared tsconfig base
```

## Language & Runtime

- **TypeScript everywhere** — strict mode, ESM (`"type": "module"`).
- Target: `ESNext`. Module resolution: `Bundler`.
- Never use `any`. The ESLint config enforces `@typescript-eslint/no-explicit-any: error`.
- Unused variables/parameters are warnings (`noUnusedLocals`, `noUnusedParameters`).

## Code Style (Prettier)

- Print width: **120**
- **Single quotes**, no JSX single quotes.
- **Trailing commas**: all.
- **Semicolons**: always.
- **Arrow parens**: avoid when possible (`x => x`).
- **2-space indentation**, no tabs.
- End of line: **LF** (`\n`), never CRLF.
- Insert final newline.

## Conventions

### General

- Prefer `const` over `let`. Never use `var`.
- Use `===` and `!==` (ESLint enforces `eqeqeq`).
- Always use curly braces for control flow (`curly: error`).
- Use `console.info`, `console.warn`, or `console.error` — never bare `console.log`.
- Prefix intentionally unused parameters with `_` (e.g., `_req`).
- Organize imports: group by external → workspace packages → relative, auto-sorted.

### API (`apps/api`)

- Express 5 with async route handlers.
- Environment variables loaded via `dotenv` — access through `process.env`.
- MongoDB native driver (not Mongoose) — use the `mongodb` package directly.
- Place route handlers in `src/` with descriptive filenames.
- Return JSON responses with consistent shape: `{ status, data?, error? }`.

### Dashboard (`apps/dashboard`)

- React 19 with functional components only — no class components.
- No `React` import needed for JSX (`react-jsx` transform).
- Vite for dev server and builds.
- `prop-types` is disabled — use TypeScript interfaces for props.

### Extension (`apps/extension`)

- Built with Plasmo framework.
- `popup.tsx` is the popup entry point.
- React 18 (Plasmo compatibility).
- Path alias: `~*` maps to project root.

### Shared Package (`packages/shared`)

- Only export pure types, interfaces, constants, and side-effect-free utilities.
- Must be consumable by all three apps — no DOM or Node.js-specific APIs.

## Package Management

- **pnpm 10** with workspaces. Lock file: `pnpm-lock.yaml`.
- Internal dependencies use `workspace:*` protocol.
- Run app-specific scripts with `pnpm --filter <package-name> <script>`.
- Never install packages globally or use `npm` / `yarn`.

## Testing

- Prefer colocated test files: `foo.test.ts` next to `foo.ts`.
- Name test files with `.test.ts` or `.test.tsx` suffix.

## Git

- Do not commit `node_modules/`, `dist/`, `build/`, `.env`, or `*.tsbuildinfo`.
- Write clear, imperative commit messages (e.g., "Add issue creation endpoint").

## When Making Changes

1. Identify which `apps/` or `packages/` workspace the change belongs to.
2. If adding shared types, put them in `packages/shared`.
3. Run `pnpm --filter <package> lint` to verify no lint errors.
4. Run `pnpm format` before committing.
5. Keep changes scoped — one concern per PR.
