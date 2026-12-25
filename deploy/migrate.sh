#!/usr/bin/env bash
# Applies the migrations this database does not have yet, each in one
# transaction. Uses the same bookkeeping table as the Supabase CLI.
set -euo pipefail

sql() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

# Sign-ins to the college portal are stored encrypted with this key.
if [ -n "${ECAMPUS_ENCRYPTION_KEY:-}" ]; then
    sql -U supabase_admin -v key="$ECAMPUS_ENCRYPTION_KEY" <<<"ALTER DATABASE postgres SET app.ecampus_encryption_key = :'key';"
fi

sql -o /dev/null <<'SQL'
SET client_min_messages = warning;
CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (version text PRIMARY KEY, statements text[], name text);
SQL

known() { sql -At -v version="$1" <<<"SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = :'version';"; }
record="INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES (:'version', :'name');"

applied=0
for file in /migrations/*.sql; do
    base=$(basename "$file" .sql)
    version=${base%%_*}
    name=${base#*_}
    [ -z "$(known "$version")" ] || continue

    # A database from an earlier release already has the tables of the baseline.
    if [[ "$name" == baseline_schema && "$(sql -Atc "SELECT to_regclass('public.users') IS NOT NULL")" == t ]]; then
        echo "Keeping the existing tables, skipping $base"
        sql -v version="$version" -v name="$name" <<<"$record"
        continue
    fi

    echo "Applying $base"
    { echo 'SET client_min_messages = warning;'; cat "$file"; echo; echo "$record"; } |
        sql --single-transaction -o /dev/null -v version="$version" -v name="$name"
    applied=$((applied + 1))
done

sql -c "NOTIFY pgrst, 'reload schema'"
echo "Database is up to date ($applied migrations applied)"
