-- Role and access tests. Runs against any migrated database, inside a
-- transaction that is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/roles_and_access.sql
BEGIN;
SET LOCAL app.allow_no_superadmin = 'on';
UPDATE public.users SET roles = roles || '{"isPlacementRep": false, "isCoordinator": false}'::jsonb;
DELETE FROM public.org_settings;
SET LOCAL app.allow_no_superadmin = 'off';

CREATE SCHEMA test;
GRANT USAGE ON SCHEMA test TO authenticated, anon, service_role;

CREATE FUNCTION test.login(p_name text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('request.jwt.claims',
        json_build_object('sub', md5('test-' || p_name)::uuid, 'role', 'authenticated')::text, true);
    PERFORM set_config('role', 'authenticated', true);
END $$;

CREATE FUNCTION test.uid(p_name text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('test-' || p_name)::uuid $$;

CREATE FUNCTION test.ok(p_condition boolean, p_label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF p_condition IS NOT TRUE THEN RAISE EXCEPTION 'FAILED: %', p_label; END IF;
    RAISE NOTICE 'ok - %', p_label;
END $$;

-- The statement must fail, or (for UPDATE and DELETE hidden by RLS) touch no rows.
CREATE FUNCTION test.denied(p_sql text, p_label text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
    BEGIN
        EXECUTE p_sql;
        GET DIAGNOSTICS n = ROW_COUNT;
    EXCEPTION WHEN insufficient_privilege OR check_violation OR raise_exception OR invalid_parameter_value THEN
        RAISE NOTICE 'ok - % (%)', p_label, SQLERRM;
        RETURN;
    END;
    IF n > 0 THEN RAISE EXCEPTION 'FAILED: % was allowed', p_label; END IF;
    RAISE NOTICE 'ok - % (no rows)', p_label;
END $$;

CREATE FUNCTION test.allowed(p_sql text, p_label text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
    EXECUTE p_sql;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN RAISE EXCEPTION 'FAILED: % touched no rows', p_label; END IF;
    RAISE NOTICE 'ok - %', p_label;
END $$;

-- ---------------------------------------------------------------------------
-- Fixtures: two batches, and people added to the roster who then sign in
-- ---------------------------------------------------------------------------
INSERT INTO public.batches (id, batch_code, start_year, end_year, status) VALUES
    (test.uid('A'), 'TESTA', 2090, 2092, 'active_senior'),
    (test.uid('B'), 'TESTB', 2091, 2093, 'active_junior');

INSERT INTO public.whitelist (email, name, reg_no, batch, batch_id, role_label, roles) VALUES
    ('rep@test.invalid',     'Rep One',     'TA001', '', test.uid('A'), 'Student', '{"isPlacementRep": true}'),
    ('coord@test.invalid',   'Coord One',   'TA002', '', test.uid('A'), 'Student', '{"isCoordinator": true}'),
    ('student@test.invalid', 'Student A',   'TA003', '', test.uid('A'), 'Student', '{}'),
    ('junior@test.invalid',  'Student B',   'TB003', '', test.uid('B'), 'Student', '{}'),
    ('faculty@test.invalid', 'Faculty One', NULL,    '', NULL,          'Faculty', '{}'),
    ('hod@test.invalid',     'Hod One',     NULL,    '', NULL,          'HOD',     '{}');
UPDATE public.whitelist SET personal_email = 'student.alt@test.invalid' WHERE email = 'student@test.invalid';

INSERT INTO auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
SELECT '00000000-0000-0000-0000-000000000000', test.uid(split_part(email, '@', 1)), 'authenticated', 'authenticated', email, now(), now(), now()
FROM (VALUES ('rep@test.invalid'), ('coord@test.invalid'), ('student@test.invalid'), ('junior@test.invalid'),
             ('faculty@test.invalid'), ('hod@test.invalid'), ('stranger@test.invalid'), ('student.alt@test.invalid')) v(email);

SELECT test.ok((SELECT count(*) = 6 FROM public.users WHERE email LIKE '%@test.invalid'), 'a profile is created for everyone on the roster and nobody else');
SELECT test.ok((SELECT role_label = 'Faculty' AND reg_no_is_placeholder FROM public.users WHERE email = 'faculty@test.invalid'), 'staff keep their role label and need no register number');
SELECT test.ok((SELECT user_id = test.uid('student') FROM public.user_auth_identities WHERE email = 'student.alt@test.invalid'), 'a second address signs in to the same profile');
SELECT test.ok((SELECT senior_user_id = test.uid('student') FROM public.lineage_map WHERE student_id = test.uid('junior')), 'a junior is paired with the senior who has the same roll suffix');
SELECT test.ok(public.superadmin_exists(), 'the placement representative is a superadmin');

UPDATE public.whitelist SET personal_email = 'student.new@test.invalid' WHERE email = 'student@test.invalid';
SELECT test.ok(NOT EXISTS (SELECT 1 FROM public.user_auth_identities WHERE email = 'student.alt@test.invalid')
           AND EXISTS (SELECT 1 FROM public.whitelist_email_aliases WHERE email = 'student.new@test.invalid'), 'a replaced address can no longer sign in');

INSERT INTO public.teams (id, batch_id, team_name, team_code) VALUES
    (test.uid('teamA'), test.uid('A'), 'Team A', 'T01'), (test.uid('teamB'), test.uid('B'), 'Team B', 'T01');
INSERT INTO public.daily_tasks (id, date, title, topic_type, batch_id) VALUES (test.uid('task'), CURRENT_DATE, 'Test task', 'leetcode', test.uid('A'));
INSERT INTO public.placement_sessions (id, topic, session_datetime, session_type, batch_id) VALUES (test.uid('sess'), 'Session', now(), 'Other', test.uid('A'));

-- ---------------------------------------------------------------------------
-- Companies, marks, resumes and practice (undone at the end of the section)
-- ---------------------------------------------------------------------------
SAVEPOINT placements;
INSERT INTO public.whitelist (email, name, reg_no, batch, batch_id, role_label, roles) VALUES
    ('friend@test.invalid', 'Student C', 'TA004', '', test.uid('A'), 'Student', '{}');
INSERT INTO auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
VALUES ('00000000-0000-0000-0000-000000000000', test.uid('friend'), 'authenticated', 'authenticated', 'friend@test.invalid', now(), now(), now());

SELECT test.login('coord');
SELECT test.allowed(format($$INSERT INTO public.companies (id, batch_id, name, status, apply_by, pay, min_grade, max_backlogs, rounds)
    VALUES (%L, %L, 'Acme', 'open', now() + interval '1 day', 6, 7, 0, '[{"name": "Aptitude", "at": "2099-01-05T04:30:00Z", "place": "Lab 1"}, {"name": "Interview"}]')$$, test.uid('acme'), test.uid('A')), 'a coordinator publishes a company');
SELECT test.allowed(format($$INSERT INTO public.companies (id, batch_id, name, status, pay) VALUES (%L, %L, 'Better', 'draft', 12)$$, test.uid('better'), test.uid('A')), 'or keeps one as a draft');
SELECT test.denied(format($$INSERT INTO public.companies (batch_id, name) VALUES (%L, 'Other batch')$$, test.uid('B')), 'a coordinator adding a company to another batch');
SELECT test.denied(format($$INSERT INTO public.companies (batch_id, name, apply_url) VALUES (%L, 'Bad link', 'javascript:alert(1)')$$, test.uid('A')), 'a dangerous link');
RESET ROLE;
SELECT test.ok((SELECT count(*) = 1 FROM public.notifications WHERE title = 'Acme is hiring' AND batch_id = test.uid('A')), 'the batch hears about it once');

SELECT test.login('student');
SELECT test.ok((SELECT array_agg(name) = ARRAY['Acme'] FROM public.companies), 'students see published companies only');
SELECT test.ok((SELECT cardinality(problems) = 2 FROM public.my_drive_checks()), 'and what is missing in their profile');
SELECT test.denied(format('SELECT public.apply_to_drive(%L)', test.uid('acme')), 'applying without marks');
SELECT test.allowed(format($$INSERT INTO public.placement_profiles (user_id, grade, backlogs, verified_at) VALUES (%L, 6.5, 0, now())$$, test.uid('student')), 'a student enters marks');
SELECT test.ok((SELECT verified_at IS NULL FROM public.placement_profiles), 'but cannot mark them as checked');
SELECT test.ok((SELECT problems = ARRAY['You need 7 in CGPA; you have 6.5'] FROM public.my_drive_checks()), 'the reason is given in plain words');
SELECT test.denied(format('SELECT public.apply_to_drive(%L)', test.uid('acme')), 'applying below the required grade');
SELECT test.allowed('UPDATE public.placement_profiles SET grade = 8.2', 'correcting the grade');
SELECT public.apply_to_drive(test.uid('acme'));
SELECT test.ok((SELECT status = 'applied' FROM public.drive_applications), 'an eligible student applies');
SELECT public.withdraw_from_drive(test.uid('acme'));
SELECT public.apply_to_drive(test.uid('acme'));
SELECT test.ok((SELECT status = 'applied' FROM public.drive_applications), 'can withdraw and apply again');
SELECT test.denied($$UPDATE public.drive_applications SET status = 'selected'$$, 'a student selecting themselves');
SELECT test.denied(format($$SELECT public.move_applicants(%L, ARRAY[%L]::uuid[], 'selected')$$, test.uid('acme'), test.uid('student')), 'or through the function');
SELECT test.denied(format('SELECT * FROM public.get_drive_applicants(%L)', test.uid('acme')), 'a student reading who applied');
SELECT test.ok((SELECT count(*) = 0 FROM public.drive_counts(test.uid('A'))), 'or counting them');
SELECT test.denied(format('SELECT public.check_marks(ARRAY[%L]::uuid[], true)', test.uid('student')), 'a student checking marks');
SELECT test.denied('SELECT public.send_placement_reminders()', 'a member sending reminders');
SELECT test.allowed(format($$INSERT INTO public.resumes (user_id, content) VALUES (%L, '{"summary": "x"}')$$, test.uid('student')), 'a student saves a resume');
RESET ROLE;

SELECT test.login('junior');
SELECT test.ok((SELECT count(*) = 0 FROM public.companies), 'another batch does not see the company');
SELECT test.denied(format('SELECT public.apply_to_drive(%L)', test.uid('acme')), 'applying from another batch');
SELECT test.ok((SELECT count(*) = 0 FROM public.get_classmates()), 'classmates come from the own batch only');
RESET ROLE;
SELECT test.login('friend');
SELECT test.ok((SELECT count(*) = 0 FROM public.placement_profiles) AND (SELECT count(*) = 0 FROM public.resumes) AND (SELECT count(*) = 0 FROM public.drive_applications), 'classmates cannot read marks, resumes or applications');
SELECT test.denied(format($$UPDATE public.resumes SET content = '{}' WHERE user_id = %L$$, test.uid('student')), 'or change them');
RESET ROLE;

SELECT test.login('coord');
SELECT test.ok((SELECT count(*) = 1 FROM public.get_drive_applicants(test.uid('acme')) WHERE status = 'applied' AND has_resume), 'the placement team sees applicants');
SELECT test.ok((SELECT applied = 1 FROM public.drive_counts(test.uid('A'))), 'and how many there are');
SELECT test.ok(public.check_marks(ARRAY[test.uid('student')], true) = 1, 'and checks their marks');
SELECT test.ok(public.move_applicants(test.uid('acme'), ARRAY[test.uid('student')], 'next') = 1, 'moves them to the first round');
SELECT test.allowed(format($$UPDATE public.companies SET rounds = jsonb_set(rounds, '{0,place}', '"Lab 2"') WHERE id = %L$$, test.uid('acme')), 'changes the room');
SELECT test.ok(public.move_applicants(test.uid('acme'), ARRAY[test.uid('student')], 'next') = 1 AND public.move_applicants(test.uid('acme'), ARRAY[test.uid('student')], 'next') = 0, 'there is no round after the last');
SELECT test.ok(public.move_applicants(test.uid('acme'), ARRAY[test.uid('student')], 'selected') = 1, 'and records an offer');
SELECT test.ok(public.placement_summary(test.uid('A')) @> '{"placed": 1, "offers": 1, "highest": 6}', 'the summary counts it');
SELECT test.allowed(format($$UPDATE public.companies SET status = 'open' WHERE id = %L$$, test.uid('better')), 'publishing the draft');
RESET ROLE;
SELECT test.ok((SELECT array_agg(title ORDER BY title) = ARRAY['Acme: new details for Aptitude', 'Acme: you are through to Aptitude', 'Acme: you are through to Interview', 'Congratulations! Acme selected you']
    FROM public.notifications WHERE target_user_id = test.uid('student')), 'the student hears about every step');
SELECT test.ok((SELECT message = '5 Jan, 10:00, Lab 1.' FROM public.notifications WHERE title LIKE '%through to Aptitude'), 'with the time and place here');

SELECT test.login('student');
SELECT test.allowed('UPDATE public.placement_profiles SET phone = ''1''', 'changing the phone number');
SELECT test.ok((SELECT verified_at IS NOT NULL FROM public.placement_profiles), 'keeps the marks checked');
SELECT test.allowed('UPDATE public.placement_profiles SET grade = 9.9', 'changing marks');
SELECT test.ok((SELECT verified_at IS NULL FROM public.placement_profiles), 'means they must be checked again');
SELECT test.ok((SELECT problems = '{}' FROM public.my_drive_checks() WHERE company_id = test.uid('better')), 'someone with an offer may apply elsewhere by default');
RESET ROLE;
INSERT INTO public.org_settings (key, value) VALUES ('placements', '{"after_offer": "better", "better_times": 2.5}');
SELECT test.login('student');
SELECT test.ok((SELECT problems = ARRAY['You already have an offer. You can apply where the pay is 15 LPA or more'] FROM public.my_drive_checks() WHERE company_id = test.uid('better')), 'or only for better pay');
RESET ROLE;
UPDATE public.org_settings SET value = '{"after_offer": "stop", "show_results": false}' WHERE key = 'placements';
SELECT test.login('student');
SELECT test.denied(format('SELECT public.apply_to_drive(%L)', test.uid('better')), 'or not at all');
SELECT test.ok(public.placement_summary(test.uid('A')) IS NULL, 'results can be kept from students');
RESET ROLE;
UPDATE public.companies SET status = 'open', apply_by = now() + interval '20 hours' WHERE id = test.uid('better');
SELECT set_config('request.jwt.claims', '{"role": "service_role"}', true);
SELECT test.ok(public.send_placement_reminders() >= 1, 'who can still apply is reminded in the evening');
SELECT test.ok(EXISTS (SELECT 1 FROM public.notifications WHERE target_user_id = test.uid('friend') AND title = 'Better closes soon')
    AND NOT EXISTS (SELECT 1 FROM public.notifications WHERE target_user_id = test.uid('student') AND title = 'Better closes soon'), 'but not who cannot');
UPDATE public.companies SET apply_by = now() - interval '1 minute' WHERE id = test.uid('better');
SELECT test.login('friend');
SELECT test.denied(format('SELECT public.apply_to_drive(%L)', test.uid('better')), 'applying after the deadline');

SELECT test.ok(public.ask_mock_interview(test.uid('student'), 'hr', now() + interval '1 day', 'Library') IS NOT NULL, 'asking a classmate for a mock interview');
SELECT test.denied(format($$SELECT public.ask_mock_interview(%L, 'hr', now() + interval '1 day', '')$$, test.uid('junior')), 'asking someone from another batch');
SELECT test.denied($$SELECT public.answer_mock_interview((SELECT id FROM public.mock_interviews), 'accepted')$$, 'accepting your own request');
RESET ROLE;
SELECT test.login('student');
SELECT public.answer_mock_interview((SELECT id FROM public.mock_interviews), 'accepted');
SELECT test.denied($$SELECT public.give_mock_feedback((SELECT id FROM public.mock_interviews), 3::smallint, 3::smallint, 3::smallint, 'ok', '')$$, 'feedback without words');
SELECT public.give_mock_feedback((SELECT id FROM public.mock_interviews), 3::smallint, 4::smallint, 2::smallint, 'Clear examples', 'Speak a little slower');
RESET ROLE;
SELECT test.login('friend');
SELECT test.ok((SELECT status = 'done' AND confident = 2 FROM public.mock_interviews), 'the classmate reads the feedback');
RESET ROLE;
SELECT test.login('rep');
SELECT test.ok((SELECT count(*) = 0 FROM public.mock_interviews), 'and nobody else, not even the representative');
RESET ROLE;

-- Practice: mistakes come back, new questions come from different topics.
SELECT test.login('friend');
SELECT test.ok((SELECT count(*) = 5 AND count(DISTINCT topic) >= 3 FROM public.get_daily_five_questions(test.uid('friend'))), 'the Daily Five mixes topics');
SELECT public.submit_daily_five_answers(test.uid('friend'), '{}');
SELECT test.ok((public.get_practice_overview() ->> 'mistakes')::int = 5, 'missed questions go on the list of mistakes');
SELECT test.ok((SELECT count(*) = 5 FROM public.start_adaptive_sprint(test.uid('friend'), 'mistakes', 5::smallint)), 'a sprint of only mistakes');
RESET ROLE;
SELECT set_config('test.answers', (SELECT jsonb_object_agg(q.id, q.correct_option)::text FROM public.sprint_attempts a JOIN public.question_bank q ON q.id = ANY (a.question_ids) WHERE a.user_id = test.uid('friend')), true);
SELECT test.login('friend');
SELECT test.ok((public.submit_adaptive_sprint(test.uid('friend'), (SELECT id FROM public.sprint_attempts), current_setting('test.answers')::jsonb) ->> 'resolved_revisit_count')::int = 5, 'answered correctly');
SELECT test.ok((public.get_practice_overview() ->> 'mistakes')::int = 0, 'takes them off the list for now');
SELECT test.ok(jsonb_array_length(public.get_sprint_review((SELECT id FROM public.sprint_attempts))) = 5, 'and the answers can be read afterwards');
SELECT test.ok((SELECT count(DISTINCT difficulty) >= 2 FROM public.start_adaptive_sprint(test.uid('friend'), NULL, 20::smallint)), 'a sprint has more than one level');
RESET ROLE;
UPDATE public.sprint_revisit_queue SET due_on = CURRENT_DATE WHERE user_id = test.uid('friend');
SELECT test.login('friend');
SELECT test.ok((public.get_practice_overview() ->> 'mistakes')::int = 5, 'they come back once more a few days later');
RESET ROLE;
ROLLBACK TO SAVEPOINT placements;

-- ---------------------------------------------------------------------------
-- Not signed in
-- ---------------------------------------------------------------------------
SELECT set_config('request.jwt.claims', '{"role": "anon"}', true);
SET LOCAL ROLE anon;
SELECT test.ok(public.get_public_settings() -> 'branding' ->> 'app_name' <> '', 'visitors can read the branding');
SELECT test.ok(NOT public.get_public_settings() ? 'roles', 'visitors cannot read the role configuration');
SELECT test.denied('SELECT * FROM public.users', 'visitors reading members');
SELECT test.denied('SELECT * FROM public.whitelist', 'visitors reading the roster');
SELECT test.denied(format('SELECT public.get_ecampus_password(%L)', test.uid('student')), 'visitors reading an eCampus password');
SELECT test.denied('SELECT public.rotate_batch_status()', 'visitors running maintenance');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"app_name": "x"}')$$, 'visitors changing settings');
SELECT test.denied('SELECT public.superadmin_exists()', 'visitors probing the setup state');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- Signed in, but not on the roster
-- ---------------------------------------------------------------------------
SELECT test.login('stranger');
SELECT test.ok((SELECT count(*) = 0 FROM public.get_my_profile()), 'someone who is not on the roster has no profile');
SELECT test.ok((SELECT count(*) = 0 FROM public.users), 'and sees no members');
SELECT test.ok((SELECT count(*) = 0 FROM public.get_people(ARRAY[test.uid('student')])), 'not even names');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- Student
-- ---------------------------------------------------------------------------
SELECT test.login('student');
SELECT test.ok((SELECT count(*) = 1 FROM public.users), 'a student sees only their own profile');
SELECT test.ok((SELECT name = 'Rep One' FROM public.get_people(ARRAY[test.uid('rep')])), 'but can look up names for bylines');
INSERT INTO public.collaboration_posts (post_type, title, description, visibility, posted_by) VALUES ('project', 'A small project', 'Looking for one more person.', 'department', test.uid('student'));
SELECT test.allowed($$UPDATE public.collaboration_posts SET is_active = false WHERE title = 'A small project'$$, 'a student closing their own post');
SELECT test.allowed(format($$UPDATE public.users SET name = 'Student Renamed', skills = '{sql}' WHERE id = %L$$, test.uid('student')), 'a student editing their own profile');
SELECT test.denied(format($$UPDATE public.users SET roles = '{"isPlacementRep": true}' WHERE id = %L$$, test.uid('student')), 'a student making themself superadmin');
SELECT test.denied(format($$UPDATE public.users SET role_label = 'HOD' WHERE id = %L$$, test.uid('student')), 'a student making themself HOD');
SELECT test.denied(format($$UPDATE public.users SET batch_id = %L WHERE id = %L$$, test.uid('B'), test.uid('student')), 'a student changing batch');
SELECT test.denied(format($$INSERT INTO public.user_permissions (user_id, permission_key) VALUES (%L, 'manage_members')$$, test.uid('student')), 'a student granting themself a permission');
SELECT test.denied(format($$SELECT public.set_admin_role(%L, 'superadmin', true)$$, test.uid('student')), 'a student appointing a superadmin');
SELECT test.denied(format($$SELECT public.transfer_superadmin(%L)$$, test.uid('student')), 'a student taking over the role');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"app_name": "x"}')$$, 'a student changing settings');
SELECT test.denied($$SELECT public.grant_superadmin_by_email('student@test.invalid')$$, 'a student calling the recovery function');
SELECT test.denied('SELECT correct_option FROM public.question_bank LIMIT 1', 'a student reading Daily Five answers');
SELECT test.denied('SELECT correct_option FROM public.mock_exam_questions LIMIT 1', 'a student reading exam answers');
SELECT test.denied('SELECT * FROM public.get_question_bank_full()', 'a student opening the full question bank');
SELECT test.denied(format('INSERT INTO public.readiness_scores (user_id, score) VALUES (%L, 100)', test.uid('student')), 'a student writing their own readiness score');
SELECT test.denied(format('SELECT public.compute_readiness_score(%L)', test.uid('junior')), 'a student computing someone else''s score');
SELECT test.denied(format('SELECT public.apply_streak_freeze(%L)', test.uid('junior')), 'a student spending someone else''s streak freeze');
SELECT test.denied(format('SELECT public.get_ecampus_password(%L)', test.uid('student')), 'a student reading a stored eCampus password');
SELECT test.denied($$INSERT INTO public.announcements (title, message) VALUES ('x', 'y')$$, 'a student publishing an announcement');
SELECT test.ok((SELECT count(*) = 1 FROM public.whitelist), 'a student sees only their own roster row');
SELECT test.denied('SELECT * FROM public.org_secrets', 'a student reading the server secrets');
SELECT test.denied(format($$INSERT INTO public.knowledge_brain_articles (title, content, author_id, approval_status) VALUES ('x', 'y', %L, 'approved')$$, test.uid('student')), 'a student approving their own article');
SELECT test.allowed(format($$INSERT INTO public.knowledge_brain_articles (title, content, author_id, approval_status) VALUES ('x', 'y', %L, 'pending')$$, test.uid('student')), 'a student submitting an article for review');
SELECT test.ok((SELECT count(*) = 1 FROM public.daily_tasks WHERE title = 'Test task'), 'a student sees the tasks of their batch');
SELECT test.ok(NOT (public.get_my_access() ->> 'is_admin')::boolean, 'a student is told they are not an admin');

-- Daily Five from start to finish
SELECT test.ok(jsonb_array_length(to_jsonb(ARRAY(SELECT q FROM public.get_daily_five_questions(test.uid('student')) q))) > 0, 'Daily Five hands out questions');
SELECT test.ok((SELECT count(*) = 0 FROM public.get_daily_five_results()), 'no answers before submitting');
SELECT test.ok(public.submit_daily_five_answers(test.uid('student'), '{}') ? 'accuracy_rate', 'answers can be submitted');
SELECT test.ok((public.submit_daily_five_answers(test.uid('student'), '{}') ->> 'already_completed')::boolean, 'a second submission is not counted again');
SELECT test.ok((SELECT current_streak = 1 FROM public.daily_five_streaks WHERE user_id = test.uid('student')), 'the streak counts the day once');
SELECT test.ok(jsonb_array_length(public.get_daily_five_completed_review() -> 'questions') = 5, 'the review opens after submitting');
SELECT test.ok(public.compute_readiness_score(test.uid('student')) BETWEEN 0 AND 100, 'a student can refresh their own readiness score');
SELECT test.allowed(format($$INSERT INTO public.task_completions (user_id, task_date, completed) VALUES (%L, CURRENT_DATE, true)$$, test.uid('student')), 'a student completing a task');
SELECT test.ok((SELECT lifetime_xp > 0 FROM public.user_experience WHERE user_id = test.uid('student')), 'activity earns experience');
SELECT public.update_leetcode_username_unified(test.uid('student'), 'student_lc');
SELECT test.denied(format($$SELECT public.update_leetcode_username_unified(%L, 'other')$$, test.uid('junior')), 'a student changing someone else''s LeetCode name');
RESET ROLE;
SELECT test.ok((SELECT score > 0 FROM public.current_readiness_scores WHERE user_id = test.uid('student')), 'a student with some activity does not score zero');

SELECT test.login('junior');
SELECT test.ok((SELECT count(*) = 0 FROM public.daily_tasks WHERE title = 'Test task'), 'other batches do not see the task');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- Coordinator (admin)
-- ---------------------------------------------------------------------------
SELECT test.login('coord');
SELECT test.ok((public.get_my_access() ->> 'is_admin')::boolean AND NOT (public.get_my_access() ->> 'is_superadmin')::boolean, 'a coordinator is an admin, not a superadmin');
SELECT test.ok((SELECT count(*) = 3 FROM public.users WHERE email LIKE '%@test.invalid' AND batch_id = test.uid('A')), 'an admin sees their batch');
SELECT test.ok((SELECT count(*) = 0 FROM public.users WHERE batch_id = test.uid('B')), 'an admin does not see other batches');
SELECT test.allowed(format($$INSERT INTO public.announcements (title, message, batch_id, created_by) VALUES ('Hi', 'All', %L, %L)$$, test.uid('A'), test.uid('coord')), 'an admin announcing to their batch');
SELECT test.denied(format($$INSERT INTO public.announcements (title, message, batch_id, created_by) VALUES ('Hi', 'All', %L, %L)$$, test.uid('B'), test.uid('coord')), 'an admin announcing to another batch');
SELECT test.denied(format($$INSERT INTO public.announcements (title, message, created_by) VALUES ('Hi', 'Everyone', %L)$$, test.uid('coord')), 'an admin of one batch announcing to everyone');
SELECT test.allowed(format($$INSERT INTO public.placement_attendance (session_id, user_id, status, marked_by) VALUES (%L, %L, 'present', %L)$$, test.uid('sess'), test.uid('student'), test.uid('coord')), 'an admin marking attendance');
SELECT test.allowed(format($$INSERT INTO public.whitelist (email, name, reg_no, batch, batch_id) VALUES ('new@test.invalid', 'New', 'TA050', '', %L)$$, test.uid('A')), 'an admin adding a student');
SELECT test.denied(format($$INSERT INTO public.whitelist (email, name, reg_no, batch, batch_id) VALUES ('new2@test.invalid', 'New', 'TB050', '', %L)$$, test.uid('B')), 'an admin adding a student to another batch');
SELECT test.denied(format($$INSERT INTO public.whitelist (email, name, reg_no, batch, batch_id, roles) VALUES ('evil@test.invalid', 'Evil', 'TA051', '', %L, '{"isPlacementRep": true}')$$, test.uid('A')), 'an admin adding a superadmin');
SELECT test.denied($$UPDATE public.whitelist SET personal_email = 'evil@test.invalid' WHERE email = 'rep@test.invalid'$$, 'an admin adding a sign-in address to the superadmin');
SELECT test.denied($$DELETE FROM public.whitelist WHERE email = 'rep@test.invalid'$$, 'an admin removing the superadmin from the roster');
SELECT test.denied(format($$UPDATE public.users SET reg_no = 'TA099' WHERE id = %L$$, test.uid('rep')), 'an admin changing the superadmin''s register number');
SELECT test.denied(format($$SELECT public.set_admin_role(%L, 'admin', true)$$, test.uid('student')), 'an admin appointing admins');
SELECT test.denied(format($$SELECT public.set_member_permissions(%L, '{governance_admin}')$$, test.uid('coord')), 'an admin extending their own permissions');
SELECT test.denied(format($$INSERT INTO public.user_permissions (user_id, permission_key) VALUES (%L, 'governance_admin')$$, test.uid('coord')), 'an admin inserting a permission directly');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"app_name": "x"}')$$, 'an admin changing settings');
SELECT public.assign_team_member(test.uid('student'), test.uid('teamA'));
SELECT public.set_team_leader(test.uid('teamA'), test.uid('student'));
SELECT test.ok((SELECT team_uuid = test.uid('teamA') AND public.is_team_leader(id) FROM public.users WHERE id = test.uid('student')), 'an admin building a squad and naming its leader');
SELECT test.denied(format('SELECT public.assign_team_member(%L, %L)', test.uid('junior'), test.uid('teamB')), 'an admin touching another batch''s squad');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- Placement representative (superadmin)
-- ---------------------------------------------------------------------------
SELECT test.login('rep');
SELECT test.ok((SELECT count(*) = 6 FROM public.users WHERE email LIKE '%@test.invalid'), 'the superadmin sees everyone');
SELECT test.allowed(format($$INSERT INTO public.announcements (title, message, batch_id, created_by) VALUES ('Hi', 'B', %L, %L)$$, test.uid('B'), test.uid('rep')), 'the superadmin announcing to any batch');
SELECT test.allowed(format($$INSERT INTO public.announcements (title, message, created_by) VALUES ('Hi', 'Everyone', %L)$$, test.uid('rep')), 'the superadmin announcing to everyone');
SELECT test.allowed($$INSERT INTO public.batches (batch_code, start_year, end_year, status) VALUES ('TESTC', 2095, 2097, 'pending_onboarding')$$, 'the superadmin adding a batch');
SELECT test.allowed($$UPDATE public.batches SET end_year = 2098 WHERE batch_code = 'TESTC'$$, 'the superadmin changing a batch');
SELECT test.allowed($$DELETE FROM public.batches WHERE batch_code = 'TESTC'$$, 'the superadmin removing an empty batch');
SELECT test.allowed(format('UPDATE public.placement_sessions SET is_locked = true WHERE id = %L', test.uid('sess')), 'the superadmin locking a session');
SELECT test.denied(format($$UPDATE public.placement_attendance SET status = 'absent' WHERE session_id = %L$$, test.uid('sess')), 'changing attendance after the session is locked');
SELECT test.denied(format('UPDATE public.readiness_scores SET score = 100 WHERE user_id = %L', test.uid('student')), 'the superadmin editing a readiness score');
SELECT test.denied(format($$INSERT INTO public.mock_exam_results (exam_id, student_id, score) VALUES (%L, %L, 100)$$, test.uid('x'), test.uid('rep')), 'the superadmin inventing an exam result');
SELECT test.denied('DELETE FROM public.audit_logs', 'the superadmin erasing the audit log');
SELECT test.denied('SELECT * FROM public.org_secrets', 'the superadmin reading secrets from the browser');

SELECT public.update_org_settings('branding', '{"app_name": "Test College Placements", "primary_color": "#0044CC"}');
SELECT test.ok(public.get_public_settings() #>> '{branding,app_name}' = 'Test College Placements', 'the superadmin renames the app');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"primary_color": "javascript:alert(1)"}')$$, 'an invalid colour');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"logo_url": "javascript:alert(1)"}')$$, 'a script as the logo link');
SELECT test.denied($$SELECT public.update_org_settings('roles', '{"coordinator_permissions": ["governance_admin"]}')$$, 'giving every admin governance rights');
SELECT test.denied($$SELECT public.update_org_settings('identity', '{"register_number_pattern": "("}')$$, 'a broken pattern');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"nope": 1}')$$, 'an unknown setting');
SELECT test.denied($$SELECT public.update_org_settings('features', '{"codebox": "yes"}')$$, 'a setting of the wrong type');
SELECT public.update_org_settings('features', '{"codebox": false}');
SELECT test.ok(NOT public.feature_enabled('codebox'), 'the superadmin switches a feature off');
SELECT public.update_org_settings('scoring', '{"daily_streak": 100, "session_attendance": 0, "task_completion": 0, "daily_accuracy": 0, "leetcode": 0}');

SELECT public.update_org_settings('roles', '{"coordinator_permissions": ["publish_announcements"], "coordinator_scope": "all"}');
SELECT test.login('coord');
SELECT test.ok(public.get_my_access() -> 'permissions' = '["publish_announcements"]', 'the superadmin limits what admins can do');
SELECT test.denied(format($$INSERT INTO public.whitelist (email, name, reg_no, batch, batch_id) VALUES ('z@test.invalid', 'Z', 'TA052', '', %L)$$, test.uid('A')), 'an admin without the member permission adding a student');
SELECT test.allowed(format($$INSERT INTO public.announcements (title, message, batch_id, created_by) VALUES ('Hi', 'B', %L, %L)$$, test.uid('B'), test.uid('coord')), 'an admin with all-batch scope announcing to another batch');

SELECT test.login('rep');
SELECT public.update_org_settings('roles', '{"coordinator_permissions": ["manage_members", "publish_announcements"], "coordinator_scope": "batch"}');
SELECT test.denied(format($$SELECT public.set_admin_role(%L, 'superadmin', false)$$, test.uid('rep')), 'the last superadmin stepping down without a successor');
SELECT public.set_admin_role(test.uid('student'), 'admin', true);
SELECT test.ok(public.is_admin(test.uid('student')), 'the superadmin appoints an admin');
SELECT public.set_admin_role(test.uid('student'), 'admin', false);
SELECT public.transfer_superadmin(test.uid('coord'), true);
SELECT test.ok(public.is_superadmin(test.uid('coord')) AND NOT public.is_superadmin(test.uid('rep')) AND public.is_admin(test.uid('rep')), 'the role is handed over and the outgoing person stays on as admin');
SELECT test.denied($$SELECT public.update_org_settings('branding', '{"app_name": "x"}')$$, 'the former superadmin changing settings');
RESET ROLE;
SELECT test.ok((SELECT count(*) = 0 FROM public.user_permissions WHERE user_id = test.uid('rep')), 'automatic permissions end with the role');

-- ---------------------------------------------------------------------------
-- Faculty and HOD
-- ---------------------------------------------------------------------------
SELECT test.login('faculty');
SELECT test.ok((SELECT count(*) >= 4 FROM public.users WHERE role_label = 'Student'), 'faculty see students of every batch');
SELECT test.denied(format($$SELECT public.set_admin_role(%L, 'superadmin', true)$$, test.uid('faculty')), 'faculty making themselves superadmin');
SELECT test.login('hod');
SELECT public.handover_placement_rep('TESTA', 'TESTB', 'TB003');
RESET ROLE;
SELECT test.ok(public.is_superadmin(test.uid('junior')) AND NOT public.is_superadmin(test.uid('coord')), 'the HOD hands the role to the next batch');

-- ---------------------------------------------------------------------------
-- Server jobs
-- ---------------------------------------------------------------------------
SELECT set_config('request.jwt.claims', '{"role": "service_role"}', true);
UPDATE public.batches SET start_year = 2000, end_year = 2002 WHERE id = test.uid('B');
SET LOCAL ROLE service_role;
SELECT public.rotate_batch_status();
SELECT test.ok((SELECT role_label = 'Alumni' AND public.is_superadmin(id) FROM public.users WHERE id = test.uid('junior')), 'graduation makes alumni but never removes the last superadmin');
SELECT test.ok(public.run_daily_maintenance() ? 'readiness_scores_computed', 'daily maintenance runs');
SELECT test.ok(public.grant_superadmin_by_email('student@test.invalid') = 'active', 'the server can recover a superadmin');
SELECT test.ok(public.grant_superadmin_by_email('first@test.invalid', 'First Person') = 'pending_first_sign_in', 'or appoint someone who has not signed in');
INSERT INTO public.push_subscriptions (endpoint, user_id, p256dh, auth)
SELECT 'https://push.test.invalid/' || person, test.uid(person), 'key', 'auth' FROM unnest(ARRAY['student', 'senior', 'faculty']) AS person
WHERE EXISTS (SELECT 1 FROM public.users WHERE id = test.uid(person));
SELECT count(*) FROM public.take_push_queue();
INSERT INTO public.notifications (title, message, notification_type, target_audience, target_user_id) VALUES ('Only you', 'x', 'alert', 'user', test.uid('student'));
SELECT test.ok((SELECT array_agg(endpoint) = ARRAY['https://push.test.invalid/student'] FROM public.take_push_queue()), 'a personal notification goes to that person''s device only');
SELECT test.ok((SELECT count(*) = 0 FROM public.take_push_queue()), 'and only once');
INSERT INTO public.announcements (title, message, batch_id) VALUES ('Batch news', 'x', (SELECT batch_id FROM public.users WHERE id = test.uid('student')));
SELECT test.ok((SELECT count(*) = 1 FROM public.take_push_queue() WHERE endpoint LIKE '%/student') , 'an announcement reaches the devices of its batch');
UPDATE public.batches SET status = 'active_senior' WHERE id = (SELECT batch_id FROM public.users WHERE id = test.uid('student'));
DELETE FROM public.daily_five_streaks WHERE user_id = test.uid('student');
SELECT test.ok((SELECT count(*) = 1 FROM public.daily_five_reminder_devices() WHERE endpoint LIKE '%/student'), 'students who still have questions to do are reminded');
RESET ROLE;
SELECT test.login('student');
SELECT test.denied($$SELECT * FROM public.push_subscriptions$$, 'a member reading people''s devices');
SELECT test.denied($$SELECT * FROM public.take_push_queue()$$, 'a member taking the notification queue');
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"role": "service_role"}', true);
DELETE FROM public.users WHERE id = test.uid('coord');
SELECT test.ok(NOT EXISTS (SELECT 1 FROM public.users WHERE id = test.uid('coord')), 'a member can be deleted without orphaning content');
SELECT test.ok(EXISTS (SELECT 1 FROM public.announcements WHERE title = 'Hi' AND created_by IS NULL), 'and what they published stays');

ROLLBACK;
