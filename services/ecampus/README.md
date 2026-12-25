# eCampus sync (optional)

Copies a student's attendance and weekly timetable from the college's eCampus
portal into the platform. The platform works without it; leave the **eCampus**
feature switched off if your college has no compatible portal.

The web server is the only client. It calls `POST /api/ecampus/sync?rollno=…`
with the shared secret when a student refreshes their attendance.

## Will it work with our portal?

The service understands one family of portals: an ASP.NET student portal with
fields named `rollno` and `password`, an `Attendance/StudentPercentage` page and,
optionally, a classic Web Forms portal with `AttWfStudTimtab.aspx`. If yours looks
different, write your own `fetch_academic_snapshot` in `scraper.py` that returns
the same data. Ask your college before automating sign-ins to its portal.

## Settings

| Variable | Required | Meaning |
| --- | --- | --- |
| `SUPABASE_URL` | yes | Address of the platform's Supabase gateway |
| `SUPABASE_SERVICE_KEY` | yes | Service role key |
| `API_SECRET` | yes | Shared with the web server (`ECAMPUS_API_SECRET` there), 16 characters or more |
| `ECAMPUS_BASE_URL` | yes | For example `https://ecampus.example.edu` |
| `ECAMPUS_ATTENDANCE_PORTAL_PATH` | yes | Path of the student portal, for example `students` |
| `ECAMPUS_TIMETABLE_PORTAL_PATH` | no | Path of the classic portal. Without it, only attendance is copied |
| `ECAMPUS_ATTENDANCE_PAGE` | no | Default `Attendance/StudentPercentage` |
| `ECAMPUS_TIMETABLE_PAGE` | no | Default `AttWfStudTimtab.aspx` |
| `REG_NO_PATTERN` | no | Regular expression the whole register number must match |
| `REQUIRED_ATTENDANCE_PERCENT` | no | Used for "classes you can miss". Default 75 |
| `ECAMPUS_ALLOW_HTTP` | no | `true` allows a portal without https. Passwords then travel unencrypted |
| `ECAMPUS_DOB_PASSWORD_FALLBACK` | no | `true` tries the date of birth (`05mar03`) for students who saved no password. Off by default: it signs in to accounts whose owners never asked for it |

The service lists every missing or invalid setting and stops if it cannot start.

Students save their own portal password in the app. The database stores it
encrypted with `app.ecampus_encryption_key`, which must be set on the database:

```sql
ALTER DATABASE postgres SET app.ecampus_encryption_key = '<long random value>';
```

This service reads it through `get_ecampus_password`, which only the service role
may call. Passwords, portal cookies and register numbers are never logged.

## Run it

```bash
docker build -t ecampus-sync services/ecampus
docker run --rm -p 127.0.0.1:8000:8000 --env-file ecampus.env ecampus-sync
curl http://127.0.0.1:8000/health
```

Then set `ECAMPUS_API_URL` and `ECAMPUS_API_SECRET` on the web server. Keep the
port private: only the web server needs to reach it.

## Tests

The tests use a small stand-in for the portal and the database on localhost.

```bash
pip install -r requirements-dev.txt
python -m pytest
```
