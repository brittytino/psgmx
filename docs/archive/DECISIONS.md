# PSGMX design decisions

Short records of the choices that shape the system. [architecture.md](architecture.md) describes what exists; this file explains why, and what each choice costs. Every record points at the code, so you can check it.

## System at a glance

```mermaid
flowchart LR
    student([Student / alumni]) --> mobile["Flutter app<br/>(daily practice, streaks)"]
    faculty([Faculty / HOD]) --> web["Next.js web app<br/>(dashboards, mock exams, knowledge)"]
    student --> web
    mobile -- "anon key + RLS" --> sb
    web -- "anon key + RLS" --> sb
    subgraph sb [Supabase]
        pg[("PostgreSQL + pgvector<br/>RLS on every table")]
        auth[Auth: OTP / invite]
        fn["Edge Functions (Deno)<br/>readiness, graduation, knowledge-ingest ..."]
    end
    pg -- "triggers" --> fn
    fn -- "service role" --> pg
```

## ADR-1: One database, two clients, and the database enforces access

**Context.** A Flutter app (daily practice) and a Next.js app (exams, analytics, faculty tools) serve the same people and the same data.

**Decision.** One Supabase Postgres project. Both clients use the public anon key and talk to it directly. Row Level Security on every table is the authorization layer; there is no hand-written API in between. Edge Functions use the service role only where a write must cross user boundaries.

**Why.** One source of truth, no API to keep in sync with two clients, and a rule such as "a student sees only their own batch" is written once in SQL and applies to every client, including future ones.

**Consequences.**
- Correctness depends on the policies. `supabase/migrations/05_rls_policies.sql` holds them (52 `CREATE POLICY` statements) and `supabase/tests/` holds SQL hardening checks. Any new table needs its policy in the same change.
- Server-only logic such as exam scoring is done in `SECURITY DEFINER` functions (`submit_exam_server_side`, `get_mock_exam_question_with_answer`) so answers never reach the client early.

Code: `supabase/migrations/05_rls_policies.sql`, `06_grants_security.sql`, `03_functions_and_rpcs.sql`.

## ADR-2: Edge Functions authenticate the caller before using the service role

**Decision.** `compute-readiness-score` accepts either the service-role token (database triggers) or a user token, and for a user token it only allows computing that user's own score (403 otherwise). The `user_id` is validated as a UUID before use.

**Why.** The function runs with service-role privileges, so it must not trust a `user_id` in the request body.

Code: `supabase/functions/compute-readiness-score/index.ts`.

## ADR-3: Batch cohorts have a lifecycle, driven by data not code

**Context.** The department always has a junior and a senior intake, and every June the oldest graduates and a new one starts. Lineage (alumni matched to juniors) depends on that rotation.

**Decision.** `batches.status` is `active_junior`, `active_senior` or `graduated`. A yearly scheduled function (`batch-graduation`) performs the transition, and `batch-lifecycle-check` verifies state. Batch-scoped data is filtered by the user's `batch_id`.

**Why.** Rolling a cohort forward is a data change, so no release is needed each June.

Code: `supabase/functions/batch-graduation`, `batch-lifecycle-check`; narrative in [batch-lifecycle.md](batch-lifecycle.md).

## ADR-4: A derived readiness score, recomputed on change

**Decision.** A student's readiness (0 to 100) is computed from four inputs (daily practice, LeetCode standing within the batch, mock exams, session attendance) and stored in `readiness_scores`, with history for trend charts. A trigger path calls the `compute-readiness-score` function when an input changes, and the apps read the stored value.

**Why.** Reading a stored number is cheap and consistent across both clients, and recomputing on change keeps it fresh without polling.

**Consequences.** The weights are documented in [readiness-score.md](readiness-score.md). See the gap below: the SQL function that implements them is not in this repository.

## ADR-5: Knowledge Brain: approved experiences become searchable

**Decision.** Interview experiences go through faculty approval. On approval, `knowledge-ingest` creates an article, chunks the text and stores embeddings in pgvector, exposed through the `knowledge_semantic_search` function.

**Why.** Peer experience is the most useful placement material, and approval keeps unreviewed content out of the search index.

Code: `supabase/functions/knowledge-ingest`, `generate-embedding`, `03_functions_and_rpcs.sql`.

## Known gaps

- **The readiness SQL is not in the repo.** `compute-readiness-score` calls an RPC named `compute_readiness_score`, but no migration under `supabase/migrations/` defines it (only 18 migrations are present, while the README mentions up to 54). The formula in `readiness-score.md` therefore cannot be checked against code here. Export the live function into a migration so a fresh project can be rebuilt from the repo.
- **The README structure lists a `data/historical/` folder** that does not exist in the repository. Rosters were removed from tracking, which is correct for student data; the README should say so.
- **No automated tests run in CI for the database policies.** The SQL checks in `supabase/tests/` are manual.
- The web app is described as both Next.js 15 and 16 in different places in the README.
