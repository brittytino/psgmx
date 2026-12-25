# Admin guide

For placement representatives and coordinators. Everything here is done in the
browser, under **Admin**.

## The first week

The command centre shows this list until it is done:

1. **Settings > Branding, Institution:** name, logo, colour, department.
2. **Settings > Members and register numbers:** what your register numbers look like
   and, if they follow a pattern, the college email address. With the template
   `{reg_no}@college.edu`, a student on the roster can use the college address
   without anyone typing it in.
3. **Members > Import:** a CSV file with the batch. Only people on the roster can
   sign in. There are no passwords; everyone gets a code by email.
4. **Admins:** appoint coordinators.
5. **Settings > Companies and offers:** your rules for offers, before the first company.
6. **Squads**, the first **daily task**, the first **session**, an **announcement**.

## Roles

| | Placement Representative | Coordinator |
| --- | --- | --- |
| In short | Superadmin | Admin |
| Settings, integrations, admins, batches, audit log | yes | no |
| Companies, marks, members, squads, sessions, attendance, tasks, questions, announcements, reports | yes | what the representative allows |
| Batches | all | their own, or all if allowed |

- **Admins** sets what coordinators may do. Changes apply at once.
- Both roles come on top of a person's normal account, and more than one person can
  hold each of them. Students, staff and graduates can be appointed.
- There is always at least one superadmin: the last one cannot step down without
  handing over.
- The Head of Department can also appoint and remove both roles, so the platform is
  never left without a superadmin. You can switch this off.
- Every administrative change is recorded in the **audit log**.

## Handing over

**Admins > Hand over** passes the role to someone else. You can stay on as
coordinator. Do it before you graduate. If it was forgotten, the Head of Department
or the person who runs the server can appoint someone.

## Batches

Create each batch with its first and graduation year. It then moves on by itself, on
the first day of the month in **Settings > Members and register numbers > academic
year**:

*Not started* → *Junior year* → *Final year* → *Graduated*

When a batch graduates its students become alumni. They keep their account and
sign in as before. Ask them for a personal address first: college addresses often stop
working. Nothing is deleted.

## Companies

**Companies > Add company** holds one visit: roles, pay, the deadline, who can apply
and the rounds. A draft is visible to the team only. **Publish** tells the students of
the batch.

- **Who can apply.** Fill in only what matters, such as CGPA 7 and no open backlogs.
  Students see at once whether they fit and, if not, exactly why.
- **Applicants.** Choose people and move them: next round, selected, not selected.
  They hear about it at once. Going back a round is silent, for mistakes.
  *Could still apply* lists who fits and has not applied. **Export for Excel** gives
  the list on screen, ready for the company.
- **Rounds.** Add time and place when you know them; students still in the running are
  told about changes and reminded the evening before.
- **Finish** closes a visit and keeps its results.

Students enter their own marks. Compare them with the mark sheets under **Companies >
Marks**. If a student changes them later, they go back to *To check*.

**Settings > Companies and offers** holds your rules:

| Setting | What it does |
| --- | --- |
| After someone has an offer | They may still apply anywhere, only where the pay is clearly better, or not any more |
| Only checked marks count | Nobody applies before you have checked their marks |
| Show results to students | Students see how many are placed and the highest and median pay, never names |

Faculty and the Head of Department see and manage companies of every batch. Mock
interviews, and the feedback in them, are private to the two students.

## The preparation score

A number from 0 to 100, updated after every activity. The weights are yours to
change under **Settings > Preparation score**.

| Part | Default weight | What counts |
| --- | --- | --- |
| Session attendance | 30 | Share of sessions attended |
| Daily streak | 20 | Days in a row with the Daily Five; 30 days is full marks |
| Daily tasks | 20 | Share completed in the last 30 days |
| Accuracy | 15 | Correct answers in the Daily Five |
| LeetCode | 15 | Position within the batch by solved problems |

Attendance is left out while there were no sessions, and LeetCode while that feature
is off; the other weights then count for more. Students see their own score. Admins
see how the batch is spread; individual scores are for the student and faculty.

## Features and texts

**Settings > Features** hides what you do not use, for everyone. Role names, front
page, birthday messages, privacy policy and terms are on the same page. The privacy
text is generated from your settings until you write your own. Have your college
check it: the college is responsible for the data on its server.

## On phones

There is one app for phones and laptops. Students open your address and choose
**Install**; the page `/install` shows the steps for Android and iPhone. Installation
needs an HTTPS address.

Everyone switches notifications on for themselves, under **Settings** in their own
portal. They then hear about announcements, tasks and replies, and students who have
not done their Daily Five get a reminder in the evening. iPhones allow notifications
only after the app is on the home screen.

Your logo, colour and name appear on the home screen too. **Settings > Branding** can
also hide the orange mascot.

## When someone leaves

**Members > Remove** ends their access at once. Choose whether their data is
deleted too.

## Requests for help

Requests that students send to the department in the app are private: only they, the
faculty and the Head of Department can read them, not representatives or coordinators.
