# Contributing

Thank you for helping. Small fixes can go straight to a pull request; for larger
changes, please open an issue first.

## Run it for development

You need Node.js 22, Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
supabase start                                  # database, with all migrations
cp apps/web/.env.example apps/web/.env.local    # fill in the keys it printed
cd apps/web && npm install && npm run dev
```

Set `SETUP_TOKEN` to anything, `APP_ENCRYPTION_KEY` to 32 characters or more and
`EMAIL_TRANSPORT=console` to see sign-in codes in the terminal. Then open
<http://localhost:3000/setup>.

For the other parts see [`apps/landing`](apps/landing/README.md),
[`supabase`](supabase/README.md) and [`services/ecampus`](services/ecampus/README.md).

## Check your change

```bash
cd apps/web && npm run typecheck && npm run lint && npm test && npm run build
supabase/scripts/test-migrations.sh      # after changing the database
```

`apps/web/tests/e2e` has browser tests that follow a new installation. They need an
empty one; its README explains how.

## Rules

- **It must work well on a phone.** Most students only have that. Follow
  [DESIGN.md](apps/web/DESIGN.md) and look at your page 390 pixels wide.
- **No personal data and no college names**, also not in tests and screenshots. Use
  `example.com`, `college.example` and invented names.
- **Nothing hard-coded that a college may want to change.** Add a setting with a neutral
  default: in `default_org_settings()` (new migration), `lib/settings/schema.ts` and
  `lib/settings/form.ts`. Tests check that the three agree.
- **Access rules belong in the database.** A new table needs policies and a check in
  `supabase/tests`. A route that uses `supabaseAdmin` must check the caller itself.
- Never edit a released migration. Servers have already applied it.
- Outside services stay optional. Say when one is missing; do not make up results.

By contributing you agree that your work is published under the [MIT licence](LICENSE).
