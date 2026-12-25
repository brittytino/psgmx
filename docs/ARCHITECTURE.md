# Architecture

```mermaid
flowchart LR
    browser([The app<br/>on phones and laptops]) --> gateway
    subgraph server [One server, Docker Compose]
        gateway[Caddy<br/>HTTPS] --> web[Website and API<br/>Next.js]
        gateway --> services[PostgREST · Auth<br/>Storage · Realtime]
        web --> services
        services --> db[(Postgres)]
        scheduler[Scheduler] --> web
    end
    web -.optional.-> outside[SMTP · AI model · Piston · eCampus]
    web -.notifications.-> browser
```

## The database decides who may do what

The app talks to Postgres directly through PostgREST, with the signed-in
person's token. Row level security on every table is therefore the real access
control; hidden buttons and page redirects are only convenience. All policies are in
`supabase/migrations/…_security.sql`, and `supabase/tests` checks them for each role.

The web server also has a service key that bypasses these rules. It uses it only
where a person's own rights are not enough (sign-in, roster changes, grading), and
each of those routes checks the caller itself.

## Where things are

| Concern | Place |
| --- | --- |
| Roles and pages | `apps/web/lib/access.ts`, `apps/web/proxy.ts` |
| Settings: names, colours, features, scoring | Table `org_settings`; defaults in SQL `default_org_settings()` and `apps/web/lib/settings` |
| Keys of outside services | Table `org_secrets`, encrypted with `APP_ENCRYPTION_KEY`; `apps/web/lib/integrations` |
| Sign-in | `apps/web/app/api/auth`, `apps/web/lib/auth` |
| Running student code | `apps/web/lib/code-runner.ts`, always on a Piston server |
| Notifications | `apps/web/lib/push.ts`, `public/sw.js`, tables `notifications` and `push_subscriptions` |
| Look and wording | `apps/web/DESIGN.md`, `components/kit.tsx`, `app/globals.css` |
| Recurring jobs | `apps/web/app/api/cron`, started by `deploy/scheduler.mjs` |

## Signing in

1. Someone enters an address. The web server looks for it on the roster and gives the
   same answer whether it is there or not.
2. If it is, the auth service issues a six-digit code, valid for ten minutes, and the
   web server emails it.
3. The web server checks the code, limits attempts and sets the session cookie. On the
   first sign-in the database creates the profile from the roster, including the role.

The gateway closes the auth service's own sign-in addresses to the outside, so these
limits cannot be avoided.

## Decisions

- **One server, no cloud account.** A department must be able to run this alone. The
  same database files also work on Supabase Cloud.
- **One app for phones and laptops.** It is a website that installs on the home screen
  and sends notifications. A college would otherwise have to build, sign and publish
  its own Android and iPhone apps, and students had to learn two of everything.
- **Settings in the database, not in code.** One build serves every college, and the
  representative needs no developer.
- **A missing service is said openly.** Without an AI model or code runner, that
  feature says so. It never invents an answer or a score.
