# Security

## Report a problem

Please do **not** open a public issue. Use **Security > Report a vulnerability** on this
repository's GitHub page. Describe what an attacker could do and how to reproduce it,
without real people's data.

Only the newest version on the default branch gets fixes.

## If you run a server

- Keep `.env` and backups private; they contain every secret and everyone's data.
- Use HTTPS for anything beyond a trial.
- Update regularly with `./placement.sh update`, and keep Docker and the system updated.
- Open only ports 80 and 443. The database is not published.
- Keep the number of superadmins small, and look at the audit log now and then.
- The code runner container is privileged. Put it on its own machine if the server runs
  anything else that matters.
- If `.env` was exposed: create new keys, replace the college's mail and AI keys under
  Integrations, and sign everyone out by changing `JWT_SECRET` with its two tokens.
