#!/usr/bin/env bash
# Runs the platform on this server. Needs Docker with the Compose plugin.
set -euo pipefail
cd "$(dirname "$0")"

usage() {
    cat <<'TEXT'
Usage: ./placement.sh COMMAND

  setup [ADDRESS]          Create .env with new secrets and start everything.
                           ADDRESS is what people will open, for example
                           https://placement.college.edu or http://192.168.1.20
  start | stop | status    Start, stop or list the services
  logs [SERVICE]           Follow the logs
  update                   Back up, fetch the newest version and restart
  backup [DIRECTORY]       Save the database, files and settings (default: backups)
  restore FILE             Replace everything with a backup
  superadmin EMAIL [NAME]  Make someone placement representative
  login-code EMAIL         Print a sign-in code, for when email does not work
  job NAME                 Run a scheduled job now
  code-runner              Start the server that runs CodeBox programs
TEXT
}

fail() { echo "Error: $*" >&2; exit 1; }
random() { openssl rand -hex "$1"; }
base64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

# Works for values without quotes, which is all this script writes.
setting() { sed -n "s/^$1=//p" .env | tail -1 | sed "s/^'\(.*\)'$/\1/"; }
save_setting() {
    local rest
    rest=$(grep -v "^$1=" .env || true)
    printf '%s\n%s=%s\n' "$rest" "$1" "$2" > .env
}

token() { # token ROLE SECRET: a key for the database services, valid 10 years
    local now head body
    now=$(date +%s)
    head=$(printf '{"alg":"HS256","typ":"JWT"}' | base64url)
    body=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$now" "$((now + 315360000))" | base64url)
    printf '%s.%s.%s' "$head" "$body" "$(printf '%s.%s' "$head" "$body" | openssl dgst -sha256 -hmac "$2" -binary | base64url)"
}

need_env() { [ -f .env ] || fail "There is no .env yet. Run ./placement.sh setup"; }
need_docker() {
    docker compose version >/dev/null 2>&1 || fail "Docker with the Compose plugin is required: https://docs.docker.com/engine/install/"
    docker info >/dev/null 2>&1 || fail "Docker is not running, or you may not use it. Try with sudo."
}
CONFIG_HASH=$(cat deploy/Caddyfile deploy/realtime.sh | openssl dgst -sha256 | tail -c 13)
export CONFIG_HASH
running() { [ -n "$(docker compose ps -q --status running "$1" 2>/dev/null)" ]; }
sql() { docker compose exec -T db psql -h localhost -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }

start() {
    docker compose build --pull=false web
    docker compose up -d --wait --remove-orphans gateway web scheduler realtime ||
        fail "Something did not start. See ./placement.sh status and ./placement.sh logs"
}

setup() {
    [ ! -f .env ] || fail ".env exists already. Edit it and run ./placement.sh start"
    command -v openssl >/dev/null || fail "openssl is required"
    need_docker
    if [ -n "$(docker volume ls -q --filter name='^placement_db-data$')" ]; then
        fail "This server already holds a database, and new secrets would lock you out of it. Put the old .env back."
    fi

    local address=${1:-}
    if [ -z "$address" ]; then
        echo "Which address will people open? Use a name that points to this server,"
        echo "for example https://placement.college.edu, or http://192.168.1.20 on a campus network."
        read -rp "Address: " address
    fi
    address=${address%/}
    [[ "$address" =~ ^(https?)://([A-Za-z0-9.-]+)(:([0-9]+))?$ ]] || fail "The address must look like https://placement.college.edu"
    local scheme=${BASH_REMATCH[1]} port=${BASH_REMATCH[4]:-}
    [ "$port" != 8000 ] || fail "Port 8000 is used internally. Choose another one."

    local zone jwt
    zone=${TIMEZONE:-$(timedatectl show -p Timezone --value 2>/dev/null || cat /etc/timezone 2>/dev/null || echo UTC)}
    jwt=$(random 32)

    (umask 077; cat > .env <<TEXT
# Settings of this server. Keep this file private and keep a copy: without it,
# saved passwords and backups cannot be read. Meaning: docs/SELF_HOSTING.md

APP_URL=$address
TIMEZONE=$zone

# Generated. Changing any of these later locks the services out of the database.
POSTGRES_PASSWORD=$(random 24)
JWT_SECRET=$jwt
ANON_KEY=$(token anon "$jwt")
SERVICE_ROLE_KEY=$(token service_role "$jwt")
APP_ENCRYPTION_KEY=$(random 32)
ECAMPUS_ENCRYPTION_KEY=$(random 32)
REALTIME_ENCRYPTION_KEY=$(random 8)
REALTIME_SECRET_KEY_BASE=$(random 32)

# Generated. These may be changed.
SETUP_TOKEN=$(random 12)
CRON_SECRET=$(random 24)
TEXT
    )
    if [ -n "$port" ]; then
        if [ "$scheme" = http ]; then save_setting HTTP_PORT "$port"; else save_setting HTTPS_PORT "$port"; fi
    fi
    echo "Created .env. Building and starting, which takes a few minutes the first time."
    start
    cat <<TEXT

Ready. Open this page to create the placement representative's account:

  $address/setup

  Setup token: $(setting SETUP_TOKEN)

TEXT
}

backup() {
    need_env
    running db || fail "The database is not running. Run ./placement.sh start"
    local directory=${1:-backups} file work
    mkdir -p "$directory"
    file="$(cd "$directory" && pwd)/placement-$(date +%Y%m%d-%H%M%S).tar"
    work=$(mktemp -d "$directory/.partial-XXXXXX")
    # shellcheck disable=SC2064
    trap "rm -rf '$work'" EXIT
    chmod 700 "$work"
    echo "Saving the database"
    docker compose exec -T db sh -c 'PGPASSWORD=$POSTGRES_PASSWORD pg_basebackup -h 127.0.0.1 -U supabase_admin -D - -Ft -X fetch -z -c fast' > "$work/database.tar.gz"
    echo "Saving uploaded files"
    docker compose exec -T storage tar -C /var/lib/storage -czf - . > "$work/files.tar.gz"
    cp .env "$work/env"
    gzip -t "$work/database.tar.gz" "$work/files.tar.gz"
    (umask 077; tar -C "$work" -cf "$file" database.tar.gz files.tar.gz env)
    rm -rf "$work"
    trap - EXIT
    echo "Saved $file ($(du -h "$file" | cut -f1)). It contains personal data and all secrets."
}

restore() {
    local file=${1:-}
    [ -f "$file" ] || fail "Usage: ./placement.sh restore FILE"
    need_docker
    file=$(realpath "$file")
    [ "$(tar -tf "$file" | sort | tr '\n' ' ')" = "database.tar.gz env files.tar.gz " ] || fail "$file is not a backup of this platform"
    if [ "${2:-}" != --yes ]; then
        echo "This replaces the database, the uploaded files and .env on this server."
        read -rp "Type 'replace' to continue: " answer
        [ "$answer" = replace ] || fail "Nothing was changed"
    fi
    if [ -f .env ]; then
        docker compose --profile '*' down
        cp -p .env ".env.before-restore-$(date +%Y%m%d-%H%M%S)"
    fi
    (umask 077; tar -xOf "$file" env > .env)
    docker compose create db storage >/dev/null
    echo "Restoring the database"
    tar -xOf "$file" database.tar.gz | docker compose run --rm -T --no-deps --entrypoint bash db -c \
        'cd /var/lib/postgresql/data && find . -mindepth 1 -delete && tar -xzf - && chown -R postgres:postgres . && chmod 700 .'
    echo "Restoring uploaded files"
    tar -xOf "$file" files.tar.gz | docker compose run --rm -T --no-deps --entrypoint sh storage -c \
        'cd /var/lib/storage && find . -mindepth 1 -delete && tar -xzf -'
    start
    echo "Restored. The address is $(setting APP_URL); change APP_URL in .env if this server has another one."
}

update() {
    need_env
    [ -z "$(git status --porcelain --untracked-files=no)" ] || fail "You have changed files here. Commit or undo the changes first (git status)."
    backup
    git pull --ff-only
    # Continue with the new version of this script.
    exec ./placement.sh start
}

superadmin() {
    [ -n "${1:-}" ] || fail "Usage: ./placement.sh superadmin EMAIL [NAME]"
    sql -o /dev/null -v email="$1" -v name="${2:-}" <<<"SELECT public.grant_superadmin_by_email(:'email', NULLIF(:'name', ''));"
    echo "$1 is now placement representative and can sign in at $(setting APP_URL)/login"
}

code_runner() {
    docker compose --profile code-runner up -d piston
    echo "Installing languages. This downloads about 2 GB."
    docker compose exec -T web node - <<'JS'
const api = 'http://piston:2000/api/v2/packages'
const wanted = ['python', 'java', 'gcc', 'node', 'go', 'rust', 'sqlite3']
let available
for (let attempt = 0; !available && attempt < 30; attempt++) {
  available = await fetch(api).then((r) => r.json()).catch(() => new Promise((r) => setTimeout(r, 1000)))
}
if (!available) throw new Error('The code runner did not start. See ./placement.sh logs piston')
const newest = (a, b) => b.language_version.localeCompare(a.language_version, 'en', { numeric: true })
for (const language of wanted) {
  const choice = available.filter((p) => p.language === language).sort(newest)[0]
  if (!choice) { console.log(`${language}: not offered`); continue }
  if (choice.installed) { console.log(`${language} ${choice.language_version}: installed`); continue }
  const answer = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language, version: choice.language_version }) })
  console.log(`${language} ${choice.language_version}: ${answer.ok ? 'installed' : `failed, ${await answer.text()}`}`)
}
JS
    save_setting PISTON_API_URL http://piston:2000/api/v2/execute
    docker compose up -d --wait web
    echo "CodeBox can now run programs. Test it under Admin > Integrations."
}

command=${1:-help}
[ $# -eq 0 ] || shift
case "$command" in
    setup) setup "$@" ;;
    start) need_env; need_docker; start; echo "Running at $(setting APP_URL)" ;;
    stop) need_env; docker compose --profile '*' stop ;;
    status) need_env; docker compose --profile '*' ps -a ;;
    logs) need_env; docker compose --profile '*' logs -f --tail 100 "$@" ;;
    update) update ;;
    backup) backup "$@" ;;
    restore) restore "$@" ;;
    superadmin) need_env; superadmin "$@" ;;
    login-code) need_env; docker compose exec -T web node login-code.mjs "$@" ;;
    job) need_env; docker compose exec -T scheduler node scheduler.mjs "$@" ;;
    code-runner) need_env; code_runner ;;
    help | -h | --help) usage ;;
    *) usage >&2; exit 2 ;;
esac
