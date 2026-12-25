# Browser tests

They follow a new installation from the setup wizard to a student's first
sign-in, reading the sign-in codes from Mailpit. **They need an empty
installation and leave test accounts behind, so never run them on a real server.**

From the repository root, on a machine without an installation:

```bash
./placement.sh setup http://localhost:8080
printf 'SMTP_HOST=mailpit\nSMTP_PORT=1025\nEMAIL_FROM=placements@college.example\n' >> .env
docker compose --profile demo up -d --wait mailpit web

cd apps/web
SETUP_TOKEN=$(sed -n 's/^SETUP_TOKEN=//p' ../../.env) npm run test:e2e
```

Start again with `docker compose --profile demo down -v` and `rm .env`. That
deletes the installation.
