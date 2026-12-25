-- Runs once, when the database is created.
\set pgpass `echo "$POSTGRES_PASSWORD"`
ALTER ROLE authenticator WITH PASSWORD :'pgpass';
ALTER ROLE supabase_auth_admin WITH PASSWORD :'pgpass';
ALTER ROLE supabase_storage_admin WITH PASSWORD :'pgpass';
CREATE SCHEMA IF NOT EXISTS _realtime AUTHORIZATION supabase_admin;
