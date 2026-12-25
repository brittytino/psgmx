#!/usr/bin/env bash
# Applies every migration to an empty database and runs supabase/tests/*.sql.
# Needs only Docker. Everything it starts is removed at the end.
#
#   supabase/scripts/test-migrations.sh          run and clean up
#   supabase/scripts/test-migrations.sh --keep   leave the database running
set -euo pipefail

cd "$(dirname "$0")/.."

POSTGRES_IMAGE=${POSTGRES_IMAGE:-supabase/postgres:15.8.1.085}
AUTH_IMAGE=${AUTH_IMAGE:-supabase/gotrue:v2.186.0}
STORAGE_IMAGE=${STORAGE_IMAGE:-supabase/storage-api:v1.48.26}

KEEP=false
[ "${1:-}" = "--keep" ] && KEEP=true

NAME="migration-test-$$"
PASSWORD=postgres
JWT_SECRET=only-for-this-throwaway-test-database

cleanup() {
    status=$?
    if $KEEP && [ "$status" -eq 0 ]; then
        docker rm -f "$NAME-auth" "$NAME-storage" >/dev/null 2>&1 || true
        echo "Database left running. Open it with:"
        echo "  docker exec -it -e PGPASSWORD=$PASSWORD $NAME psql -h localhost -U postgres"
        echo "Remove it with:"
        echo "  docker rm -fv $NAME && docker network rm $NAME"
    else
        docker rm -fv "$NAME" "$NAME-auth" "$NAME-storage" >/dev/null 2>&1 || true
        docker network rm "$NAME" >/dev/null 2>&1 || true
    fi
}
trap cleanup EXIT

sql() { # sql USER [psql options], SQL on stdin or with -c
    local user=$1; shift
    docker exec -i -e PGPASSWORD=$PASSWORD "$NAME" \
        psql -h localhost -U "$user" -d postgres -v ON_ERROR_STOP=1 --quiet -X "$@"
}

wait_for() { # wait_for DESCRIPTION COMMAND...
    local what=$1; shift
    for _ in $(seq 1 120); do
        if "$@" >/dev/null 2>&1; then return 0; fi
        sleep 0.5
    done
    echo "Timed out waiting for $what" >&2
    return 1
}

schemas_ready() {
    [ "$(sql supabase_admin -At -c "
        SELECT count(*) FROM information_schema.columns
        WHERE (table_schema, table_name, column_name) IN (('auth', 'one_time_tokens', 'id'), ('storage', 'buckets', 'public'))")" = 2 ]
}

echo "Starting an empty database"
docker network create "$NAME" >/dev/null
docker run -d --name "$NAME" --network "$NAME" -e POSTGRES_PASSWORD=$PASSWORD "$POSTGRES_IMAGE" >/dev/null
# The image restarts Postgres once while initialising; TCP is only up after that.
wait_for "Postgres" sql postgres -c 'SELECT 1'
sql supabase_admin -c "ALTER ROLE supabase_auth_admin PASSWORD '$PASSWORD'; ALTER ROLE supabase_storage_admin PASSWORD '$PASSWORD';"

# The auth and storage services create the schemas our migrations refer to.
docker run -d --name "$NAME-auth" --network "$NAME" \
    -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://localhost \
    -e GOTRUE_SITE_URL=http://localhost -e GOTRUE_JWT_SECRET=$JWT_SECRET -e GOTRUE_DB_DRIVER=postgres \
    -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$PASSWORD@$NAME:5432/postgres" \
    "$AUTH_IMAGE" >/dev/null
docker run -d --name "$NAME-storage" --network "$NAME" \
    -e DATABASE_URL="postgres://supabase_storage_admin:$PASSWORD@$NAME:5432/postgres" \
    -e AUTH_JWT_SECRET=$JWT_SECRET -e ANON_KEY=unused -e SERVICE_KEY=unused -e POSTGREST_URL=http://unused \
    -e STORAGE_BACKEND=file -e FILE_STORAGE_BACKEND_PATH=/var/lib/storage -e FILE_SIZE_LIMIT=52428800 \
    -e TENANT_ID=test -e REGION=test -e GLOBAL_S3_BUCKET=test \
    "$STORAGE_IMAGE" >/dev/null
wait_for "the auth and storage schemas" schemas_ready || {
    docker logs --tail 15 "$NAME-auth" >&2
    docker logs --tail 15 "$NAME-storage" >&2
    exit 1
}
sleep 2 # let the last storage migrations finish

for file in migrations/*.sql; do
    echo "Applying $(basename "$file")"
    sql postgres --single-transaction -o /dev/null < "$file" 2>&1 | grep -vE '^(NOTICE|DETAIL):|^drop cascades' || [ "${PIPESTATUS[0]}" -eq 0 ]
done

for file in tests/*.sql; do
    echo "Running $(basename "$file")"
    output=$(sql postgres -o /dev/null < "$file" 2>&1) || { echo "$output" | grep -v ' ok - ' ; exit 1; }
    echo "  $(grep -c ' ok - ' <<<"$output" || true) checks passed"
done
echo "All migrations and database tests passed"
