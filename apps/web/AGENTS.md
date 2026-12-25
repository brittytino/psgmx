# Working on the web app

Read [CONTRIBUTING.md](../../CONTRIBUTING.md) for the rules and
[docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) for how the parts fit together.
In short:

- `roles.isPlacementRep` is superadmin, `roles.isCoordinator` is admin. Use `lib/access.ts`.
- Names, colours, labels, features and texts come from settings (`useSettings()`,
  `getSettings()`). Never write a college's name or a role's name into code.
- People may read only their own row in `users`. For others' names use `rpc('get_people')`.
- A route that uses `supabaseAdmin` must check the caller itself.
- Reuse `components/admin/ui.tsx` and the colour tokens (`brand`, `text-muted`, ...).
- Before finishing: `npm run typecheck && npm run lint && npm test`.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
