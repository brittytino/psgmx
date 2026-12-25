# Database

Postgres with [Supabase](https://supabase.com/docs) services around it. The same
files work on a self-hosted server, on Supabase Cloud and locally.

| Path | What it is |
| --- | --- |
| `migrations/` | The database, applied in file name order |
| `tests/` | Role and access checks, run inside a transaction that is rolled back |
| `scripts/test-migrations.sh` | Applies all migrations to an empty database and runs the tests |
| `scripts/generate_codebox_seed.py` | Generates the CodeBox problems migration |
| `types/database.types.ts` | TypeScript types used by the web app |
| `functions/send-push/` | Optional edge function for phone notifications |
| `config.toml` | Settings for local development with the Supabase CLI |

## Migrations

| File | Contents |
| --- | --- |
| `…01_baseline_schema.sql` | Tables, constraints and indexes. For empty databases only |
| `…02_platform.sql` | Settings and secrets tables; brings databases from older releases up to date |
| `…03_functions.sql` | Functions, views and triggers |
| `…04_security.sql` | Every row level security policy and privilege. The file to read for "who can do what" |
| `…05_default_content.sql` | App configuration and communication prompts |
| `…06_question_bank.sql` | Daily Five questions |
| `…07_daily_content.sql` | A project idea and an aptitude + DSA exercise for every day of the year |
| `…08_codebox_bank.sql` | Coding problems with test cases |
| `…09_starter_articles.sql` | Knowledge base articles |

They contain no people, batches or institution. Those are entered in the setup
wizard and can be changed later under **Admin**.

### Apply them

- **Self-hosted server:** the stack applies new migrations on start. See the
  self-hosting guide in `docs/`.
- **Local development:** `supabase start`, then `supabase db reset` (this erases
  the local database).
- **Supabase Cloud, new project:** `supabase link --project-ref <ref>`, then
  `supabase db push`.
- **A database from an older release** (one that already has a `public.users`
  table): take a backup first. Do not run the baseline file. Mark it as applied,
  then apply the rest:

  ```bash
  supabase migration repair --status applied 20261225000001
  supabase db push
  ```

  If `db push` stops because the project lists migrations that no longer exist
  here, mark each of those with `supabase migration repair --status reverted <version>`.

Run the migrations as the `postgres` role. The functions must belong to the
owner of the tables.

### Add one

Never edit a migration that has been released; servers have already applied it.

1. Create `migrations/<UTC time as YYYYMMDDHHMMSS>_<name>.sql`, or use
   `supabase migration new <name>`.
2. For a new table, enable row level security and write policies and grants for
   it. Nothing is granted by default. The same holds for functions: grant
   `EXECUTE` to `authenticated` only if a client calls it.
3. For a new setting, add it to `default_org_settings()` with a neutral default.
4. Add checks to `tests/roles_and_access.sql` for what each role may and may not do.
5. Run `supabase/scripts/test-migrations.sh`.
6. If tables or function signatures changed, regenerate the types:
   `supabase gen types typescript --local > supabase/types/database.types.ts`.

## Tests

```bash
supabase/scripts/test-migrations.sh
```

This needs only Docker and takes under a minute once the images are downloaded.
It starts its own database and removes it afterwards; `--keep` leaves it running.

To test a database you already have, such as a restored backup after an upgrade:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/roles_and_access.sql
```

The script changes data inside one transaction and rolls it back. Use a copy, not
the live server: it takes locks while it runs.

## Edge functions

**You do not need any.** A self-hosted server does not run edge functions, and all
scheduled work is done by the web server under `/api/cron/*`.

`send-push` is for colleges that publish their own mobile app with Firebase. It
sends a phone notification for a priority announcement. Without it, people see
announcements inside the app. On Supabase Cloud:

```bash
supabase secrets set FCM_SERVICE_ACCOUNT_JSON="$(cat service-account.json)"
supabase functions deploy send-push
```

Projects that deployed earlier releases can delete the functions that are no
longer used, for example `supabase functions delete sync-leetcode`: `batch-graduation`,
`batch-lifecycle-check`, `compute-readiness-score`, `freshness-daemon`,
`generate-embedding`, `keepalive`, `knowledge-ingest`, `knowledge-review-reminder`
and `sync-leetcode`.
