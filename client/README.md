# Client Workspace (`client`)

React + Vite + TypeScript + Tailwind CSS frontend for the LLM Cost Optimizer.

## Scripts

Run from the repository root (or inside `client/`):

- `npm run dev --workspace=client` — start the Vite development server
- `npm run build --workspace=client` — type-check and build production assets to `client/dist/`
- `npm run typecheck --workspace=client` — run TypeScript checks (`tsc -b --pretty false`)
- `npm test --workspace=client` — run Vitest component tests

In production, Express (`server/src/app.ts`) serves the built `client/dist/` bundle directly and will inject report-specific Open Graph metadata on `/r/:id` routes.
