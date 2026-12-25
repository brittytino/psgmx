# Self-hosting

Everything runs with Docker on one Linux server: a machine in the department, a
virtual machine from the IT department, or a rented server.

## Before you start

- 4 GB of memory and 20 GB of disk for a few hundred students. The first start
  builds the website, which needs internet access and a few minutes.
- [Docker Engine with the Compose plugin](https://docs.docker.com/engine/install/),
  `git` and `openssl`.
- An address for the platform. A name with HTTPS is best: phones only allow the
  microphone (speaking practice), notifications and installation over HTTPS.
- A mail account that may send through SMTP. Sign-in codes are sent by email, so
  nobody can sign in without it. Ask IT for one, or use any SMTP provider.

## Install

```bash
git clone https://github.com/brittytino/psgmx-placement-platform.git
cd psgmx-placement-platform
./placement.sh setup https://placement.college.edu
```

This creates `.env` with new secrets, builds and starts everything, and prints the
setup link and token. **Keep a copy of `.env` somewhere safe.**

### Which address?

| Situation | Address | Also needed |
| --- | --- | --- |
| Public name | `https://placement.college.edu` | DNS points here, ports 80 and 443 open. The certificate is automatic |
| Campus name with IT's certificate | `https://placement.college.local` | Files in `deploy/certs/`, and `TLS_OPTIONS=tls /certs/cert.pem /certs/key.pem` |
| Campus name, no certificate | same | `TLS_OPTIONS=tls internal`. Browsers show a warning |
| Only an IP address | `http://192.168.1.20` | Nothing. Traffic is not encrypted, so use it for trials |
| Behind another web server | the public address | `SITE_ADDRESS=:8080`, `HTTP_PORT=8080` and `TRUSTED_PROXIES` |

Add these lines to `.env`, then run `./placement.sh start`. Port 8000 is taken.
All optional settings are listed in [`.env.example`](../.env.example).

## Commands

| | |
| --- | --- |
| `./placement.sh start`, `stop`, `status` | |
| `./placement.sh logs web` | Follow the log of one service |
| `./placement.sh update` | Back up, get the newest version, restart |
| `./placement.sh backup [DIRECTORY]` | Save the database, files and settings |
| `./placement.sh restore FILE` | Replace everything with a backup |
| `./placement.sh superadmin EMAIL "NAME"` | Make someone placement representative |
| `./placement.sh login-code EMAIL` | Print a sign-in code when email is broken |
| `./placement.sh code-runner` | Start the server that runs CodeBox programs |

## Backups

```bash
./placement.sh backup /mnt/backup
```

The platform keeps running meanwhile. Make it nightly with `crontab -e`:

```cron
30 1 * * * cd /srv/placement && ./placement.sh backup /mnt/backup >> backup.log 2>&1
```

Copy the files to another machine and delete old ones yourself. A backup contains
everyone's data **and the server's secrets**: treat it like a password.

To move to a new server, install Docker there, clone the repository, run
`./placement.sh restore FILE`, and change `APP_URL` in `.env` if the address changes.
Restore with the same version of the platform, then update.

## Optional services

Connect these under **Admin > Integrations**. The rest works without them.

- **AI assistant.** Any server with an OpenAI-compatible API. To keep everything in
  the college, run [Ollama](https://ollama.com) on this server, let it listen on the
  Docker network (`OLLAMA_HOST=0.0.0.0`, with the port closed in the firewall) and
  enter `http://host.docker.internal:11434/v1`.
- **Code runner.** `./placement.sh code-runner` starts [Piston](https://github.com/engineer-man/piston)
  and installs Python, Java, C, C++, JavaScript, Go, Rust and SQL. Its container is
  privileged, which it needs to isolate programs from each other. On a server with
  other important services, run it on a separate machine and enter its address.
- **College portal.** See [services/ecampus](../services/ecampus/README.md).

## When something is wrong

| Problem | What to do |
| --- | --- |
| Nobody receives codes | **Admin > Integrations > Send me a test email** shows the mail server's answer. To get in: `./placement.sh login-code you@college.edu` |
| A student gets no code | Their address is not on the roster. The page says the same to everyone, on purpose |
| The last superadmin left | `./placement.sh superadmin new@college.edu "Name"` |
| A service does not start | `./placement.sh status`, then `./placement.sh logs SERVICE` |
| Browser warns about the certificate | The name must point to this server and ports 80 and 443 must be reachable. See `./placement.sh logs gateway` |
| "no space left" | `docker system prune` removes old images. It does not touch your data |
| No notifications on a phone | It needs HTTPS and notifications switched on in **Settings**. The server must be able to reach the internet, because Google, Apple and Mozilla deliver them |

Never run `docker compose down -v`: it deletes the database.

## Hosting it elsewhere

The parts also run on hosted services: the database on Supabase Cloud (see
[supabase/README.md](../supabase/README.md)) and `apps/web` on any Node.js host, with
the variables in [`apps/web/.env.example`](../apps/web/.env.example). Something must
then call the scheduled jobs; `.github/workflows/scheduled-jobs.yml` can.

The [landing page](../apps/landing/README.md) is a separate static site, for example
for Vercel. Colleges do not need it: their own server has its own front page.
