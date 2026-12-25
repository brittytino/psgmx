# Placement Platform

An open-source platform that helps a college department prepare its students for
placements. It is run by the students and staff themselves, on their own server, and
is one app for phones and laptops.

<p align="center">
  <img src="docs/images/admin.png" alt="The admin console on a laptop" width="74%">
  <img src="docs/images/student.png" alt="The student page on a phone" width="21%">
</p>

**For students:** every company visit with a clear answer to “can I apply?”, the
rounds and the result; a resume that prints cleanly on one page; mock interviews with
classmates; five questions a day, where mistakes come back until they are known;
coding problems with real test cases, mock exams and communication practice; a
knowledge base written by seniors, squads, mentors and a preparation score.

**For the placement team:** company visits from the first draft to the offers, with
applicants, checked marks and an export for Excel; the roster, attendance, daily
tasks, announcements, question bank, exams and reports of every batch in one console.

**On every phone:** students open the address and add it to their home screen. It then
has its own icon and sends reminders. There is no app store and no second app.

**Yours to change:** name, logo, colours, role names, features, scoring, texts and
connected services are all edited in the browser. No code and no restart.

## Who does what

| Role | Access |
| --- | --- |
| **Placement Representative** | Superadmin. Changes everything and appoints others |
| **Coordinator** | Admin. Runs the daily work, with the permissions the representative allows |
| **Head of Department, Faculty** | Student progress, assessments, knowledge review |
| **Student, Alumni** | Their own portal |

Any student or staff member can be made representative or coordinator, and the
representative can hand the role over. The names of the roles can be changed too.

## Install it on your server

You need a Linux machine with 4 GB of memory, 20 GB of disk and
[Docker](https://docs.docker.com/engine/install/).

```bash
git clone https://github.com/brittytino/psgmx-placement-platform.git
cd psgmx-placement-platform
./placement.sh setup https://placement.college.edu
```

Use `http://` and the server's address, for example `http://192.168.1.20`, to try it
on a campus network. The script prints a link and a setup token. Open the link,
enter your college and your own details, and you are the first superadmin.

Nothing leaves your server unless you connect an outside service, such as a mail
server or an AI model.

- [Self-hosting](docs/SELF_HOSTING.md): email, HTTPS, backups, updates, problems
- [Admin guide](docs/ADMIN_GUIDE.md): the first week, roles, batches, scoring, handover

## What is in this repository

| Path | What it is |
| --- | --- |
| [`apps/web`](apps/web) | The app: all portals and the admin console (Next.js) |
| [`apps/landing`](apps/landing) | The public page about the project, to host separately |
| [`supabase`](supabase) | The database: tables, access rules, starter content (Postgres) |
| [`services/ecampus`](services/ecampus) | Optional attendance sync with a college portal (Python) |
| `compose.yaml`, `deploy`, `placement.sh` | The self-hosted server |

[Architecture](docs/ARCHITECTURE.md) explains how they fit together.

## Contributing

Bug reports, ideas and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).
Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE), © 2026 [brittytino](https://github.com/brittytino), who was a placement
representative and built this for friends. You may use, change and share it freely if
you keep the licence text. [Included work of others](docs/THIRD_PARTY.md) has its own
licences.
