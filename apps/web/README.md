# Website

All portals, the admin console and the server API, built with Next.js.

```bash
cp .env.example .env.local    # needs a Supabase project, see ../../CONTRIBUTING.md
npm install
npm run dev
```

| Command | |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm test` | Checks |
| `npm run build`, `npm start` | Production |
| `npm run test:e2e` | Browser tests, see [tests/e2e](tests/e2e/README.md) |

| Folder | |
| --- | --- |
| `app/admin`, `app/student`, `app/faculty`, `app/alumni` | One portal each |
| `app/api` | Work that needs the server's own rights or keys |
| `components/kit.tsx`, `DESIGN.md` | The parts every page is made of, and how to use them |
| `lib/settings`, `lib/integrations`, `lib/access.ts` | Settings, connected services, roles |
| `proxy.ts` | Runs before every page: session, role and feature checks |

Next.js optimises `NEXT_PUBLIC_` values into the build. This app reads its addresses
when it runs instead (`lib/env.ts`), so one Docker image works for every college.
