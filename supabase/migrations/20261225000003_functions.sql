-- Functions and triggers.
--
-- Safe to re-run: every object is replaced in place. Functions that take a
-- user id check that the caller is allowed to act for that user, because most
-- of them run with the owner's rights (SECURITY DEFINER).

SET check_function_bodies = false;

-- Signatures that changed since older releases.
DROP FUNCTION IF EXISTS public.get_daily_five_results(uuid);
DROP FUNCTION IF EXISTS public.get_daily_five_completed_review(uuid);
DROP FUNCTION IF EXISTS public.get_batch_placement_teams(text);

-- Helpers no client or function uses any more.
DROP FUNCTION IF EXISTS public.calculate_attendance_streak(uuid);
DROP FUNCTION IF EXISTS public.check_and_flag_defaulters(numeric, integer);
DROP FUNCTION IF EXISTS public.get_ecampus_passwords_bulk();
DROP FUNCTION IF EXISTS public.get_mock_exam_question_with_answer(uuid);
DROP FUNCTION IF EXISTS public.get_scheduled_dates(date, date);
DROP FUNCTION IF EXISTS public.get_team_attendance_for_date(date, text);
DROP FUNCTION IF EXISTS public.get_team_task_completion_stats(text, date);
DROP FUNCTION IF EXISTS public.get_user_team_uuid(uuid);
DROP FUNCTION IF EXISTS public.get_weekly_mock_domain(smallint);
DROP FUNCTION IF EXISTS public.mca_college_email(text);
DROP FUNCTION IF EXISTS public.pr_assign_mentor(uuid, uuid, text[]);
DROP FUNCTION IF EXISTS public.update_leetcode_username_rate_limited(uuid, text);
DROP FUNCTION IF EXISTS public.weekly_mock_exists(text, smallint, smallint, uuid);

-- ---------------------------------------------------------------------------
-- Identity: who is calling?
-- ---------------------------------------------------------------------------

-- One person may sign in with several verified email addresses. Each address is
-- its own auth user; this resolves all of them to the same profile id.
CREATE OR REPLACE FUNCTION public.current_user_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(
        (SELECT i.user_id FROM public.user_auth_identities i WHERE i.auth_user_id = auth.uid()),
        auth.uid()
    );
$$;

-- True for the web server (service role key), scheduled jobs and a database
-- console; false for every signed-in or anonymous API client.
CREATE OR REPLACE FUNCTION public.is_service_context() RETURNS boolean
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT COALESCE(auth.role(), '') = 'service_role'
        OR (COALESCE(auth.role(), '') = '' AND session_user <> 'authenticator');
$$;

-- ---------------------------------------------------------------------------
-- Organisation settings
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.default_org_settings() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
SELECT '{
  "branding": {
    "app_name": "Placement Platform",
    "short_name": "Placement",
    "tagline": "Prepare together. Get placed.",
    "logo_url": "",
    "favicon_url": "",
    "primary_color": "#FF5A1F",
    "support_email": "",
    "footer_text": "",
    "show_mascot": true
  },
  "institution": {
    "name": "Your Institution",
    "department": "",
    "programme": "",
    "city": "",
    "website": "",
    "timezone": "Asia/Kolkata"
  },
  "identity": {
    "email_domains": [],
    "register_number_label": "Register number",
    "register_number_pattern": "",
    "register_number_example": "",
    "college_email_template": "",
    "sections": [],
    "academic_year_start_month": 7,
    "lineage_suffix_length": 3
  },
  "labels": {
    "superadmin": "Placement Representative",
    "admin": "Coordinator",
    "team_leader": "Team Leader",
    "student": "Student",
    "alumni": "Alumni",
    "faculty": "Faculty",
    "hod": "Head of Department"
  },
  "features": {
    "companies": true,
    "resume": true,
    "mock_interviews": true,
    "daily_five": true,
    "tasks": true,
    "codebox": true,
    "mock_exams": true,
    "auto_mock_exams": true,
    "communication": true,
    "knowledge_brain": true,
    "interview_patterns": true,
    "ai_senior": true,
    "leetcode": true,
    "squads": true,
    "lineage": true,
    "community": true,
    "fyp": true,
    "recovery_hub": true,
    "announcements": true,
    "faculty_portal": true,
    "alumni_portal": true,
    "birthdays": true,
    "ecampus": false
  },
  "landing": {
    "enabled": true,
    "badge": "",
    "headline": "Placement preparation, together.",
    "subheadline": "Daily practice, mock tests, squads and senior guidance in one place, run by your own placement team.",
    "cta_label": "Sign in"
  },
  "legal": {
    "privacy_policy": "",
    "terms_of_use": "",
    "community_disclaimer": "Community information only. This is not an official placement drive; confirm every opportunity with your placement office."
  },
  "placements": {
    "grade_label": "CGPA",
    "pay_unit": "LPA",
    "after_offer": "open",
    "better_times": 1.5,
    "checked_marks_only": false,
    "show_results": true
  },
  "scoring": {
    "session_attendance": 30,
    "daily_streak": 20,
    "task_completion": 20,
    "daily_accuracy": 15,
    "leetcode": 15
  },
  "messages": {
    "email_from_name": "",
    "email_signature": "",
    "birthday_title": "Happy Birthday, {first_name}! 🎂",
    "birthday_message": "Have a wonderful day and a great year ahead, from everyone at {app_name}."
  },
  "roles": {
    "coordinator_scope": "batch",
    "coordinator_permissions": [
      "manage_members",
      "configure_teams",
      "schedule_preparation_sessions",
      "mark_preparation_participation",
      "publish_quests",
      "publish_announcements",
      "manage_preparation_tracks",
      "moderate_interview_patterns",
      "manage_company_records",
      "view_batch_analytics",
      "view_ai_mentor"
    ],
    "hod_can_appoint_superadmin": true
  }
}'::jsonb;
$$;
COMMENT ON FUNCTION public.default_org_settings() IS 'The value of every setting that has not been changed. Neutral on purpose: a fresh install carries no institution details.';

-- Defaults with the stored changes on top.
CREATE OR REPLACE FUNCTION public.org_settings_effective() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT jsonb_object_agg(d.key, d.value || COALESCE(s.value, '{}'::jsonb))
    FROM jsonb_each(public.default_org_settings()) d
    LEFT JOIN public.org_settings s ON s.key = d.key;
$$;

-- Read by every client before sign-in, so "roles" (who may do what) stays out.
CREATE OR REPLACE FUNCTION public.get_public_settings() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT (public.org_settings_effective() - 'roles')
        || jsonb_build_object('updated_at', (SELECT max(updated_at) FROM public.org_settings));
$$;

CREATE OR REPLACE FUNCTION public.org_setting(p_section text, p_field text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(
        (SELECT s.value -> p_field FROM public.org_settings s WHERE s.key = p_section),
        public.default_org_settings() -> p_section -> p_field
    );
$$;

CREATE OR REPLACE FUNCTION public.feature_enabled(p_feature text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE((public.org_setting('features', p_feature))::text = 'true', false);
$$;

CREATE OR REPLACE FUNCTION public.get_org_settings() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT (public.is_service_context() OR public.is_superadmin(public.current_user_id())) THEN
        RAISE EXCEPTION 'Only a superadmin can read these settings' USING ERRCODE = '42501';
    END IF;
    RETURN public.org_settings_effective();
END;
$$;

-- Merges the given fields into one section. A field set to null returns to its
-- default. Unknown sections and fields are rejected so typos cannot hide.
CREATE OR REPLACE FUNCTION public.update_org_settings(p_section text, p_values jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor    UUID := public.current_user_id();
    v_defaults JSONB := public.default_org_settings() -> p_section;
    v_current  JSONB;
    v_next     JSONB;
    v_field    TEXT;
    v_value    JSONB;
    v_text     TEXT;
    v_problem  TEXT;
BEGIN
    IF NOT (public.is_service_context() OR public.is_superadmin(v_actor)) THEN
        RAISE EXCEPTION 'Only a superadmin can change settings' USING ERRCODE = '42501';
    END IF;
    IF v_defaults IS NULL THEN
        RAISE EXCEPTION 'Unknown settings section "%"', p_section USING ERRCODE = '22023';
    END IF;
    IF p_values IS NULL OR jsonb_typeof(p_values) <> 'object' THEN
        RAISE EXCEPTION 'Settings must be an object' USING ERRCODE = '22023';
    END IF;
    IF length(p_values::text) > 200000 THEN
        RAISE EXCEPTION 'These settings are too large' USING ERRCODE = '22023';
    END IF;

    FOR v_field, v_value IN SELECT * FROM jsonb_each(p_values) LOOP
        IF NOT v_defaults ? v_field THEN
            RAISE EXCEPTION 'Unknown setting "%.%"', p_section, v_field USING ERRCODE = '22023';
        END IF;
        IF jsonb_typeof(v_value) <> 'null'
           AND jsonb_typeof(v_value) <> jsonb_typeof(v_defaults -> v_field) THEN
            RAISE EXCEPTION 'Setting "%.%" must be a %', p_section, v_field, jsonb_typeof(v_defaults -> v_field)
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    -- Values that end up in links, styles, patterns or access rules.
    FOR v_field, v_value IN SELECT * FROM jsonb_each(p_values) WHERE value NOT IN ('null'::jsonb, '""'::jsonb) LOOP
        v_text := v_value #>> '{}';
        v_problem := CASE
            WHEN v_field = 'primary_color' AND v_text !~ '^#[0-9A-Fa-f]{6}$'
                THEN 'must be a colour like #0044CC'
            WHEN (v_field LIKE '%\_url' OR v_field = 'website') AND v_text !~ '^(https?://|/)[^\s"<>]*$'
                THEN 'must be a link that starts with https://'
            WHEN v_field = 'support_email' AND v_text !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
                THEN 'must be an email address'
            WHEN v_field = 'timezone' AND NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_text)
                THEN 'must be a time zone like Asia/Kolkata'
            WHEN v_field = 'academic_year_start_month' AND (v_text::numeric NOT BETWEEN 1 AND 12 OR v_text::numeric % 1 <> 0)
                THEN 'must be a month from 1 to 12'
            WHEN v_field = 'lineage_suffix_length' AND (v_text::numeric NOT BETWEEN 1 AND 6 OR v_text::numeric % 1 <> 0)
                THEN 'must be from 1 to 6'
            WHEN v_field = 'email_domains' AND EXISTS (
                SELECT 1 FROM jsonb_array_elements_text(v_value) d WHERE d !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$')
                THEN 'must be a list of domains like college.edu, in lower case'
            WHEN v_field = 'coordinator_scope' AND v_text NOT IN ('batch', 'all')
                THEN 'must be "batch" or "all"'
            WHEN v_field = 'after_offer' AND v_text NOT IN ('open', 'better', 'stop')
                THEN 'must be "open", "better" or "stop"'
            WHEN v_field = 'better_times' AND v_text::numeric NOT BETWEEN 1 AND 10
                THEN 'must be from 1 to 10'
            WHEN v_field = 'coordinator_permissions' AND NOT v_value <@ (public.default_org_settings() #> '{roles,coordinator_permissions}')
                THEN 'contains an unknown permission'
            WHEN p_section = 'scoring' AND v_text::numeric NOT BETWEEN 0 AND 100
                THEN 'must be between 0 and 100'
        END;
        IF v_problem IS NOT NULL THEN
            RAISE EXCEPTION 'Setting "%.%" %', p_section, v_field, v_problem USING ERRCODE = '22023';
        END IF;
        IF v_field = 'register_number_pattern' THEN
            BEGIN
                PERFORM '' ~ v_text;
            EXCEPTION WHEN invalid_regular_expression THEN
                RAISE EXCEPTION 'The register number pattern is not a valid regular expression' USING ERRCODE = '22023';
            END;
        END IF;
    END LOOP;

    SELECT value INTO v_current FROM public.org_settings WHERE key = p_section FOR UPDATE;
    v_next := jsonb_strip_nulls(COALESCE(v_current, '{}'::jsonb) || p_values);

    INSERT INTO public.org_settings (key, value, updated_at, updated_by)
    VALUES (p_section, v_next, now(), v_actor)
    ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = now(), updated_by = EXCLUDED.updated_by;

    INSERT INTO public.audit_logs (actor_id, action, entity_type, metadata)
    VALUES (v_actor, 'SETTINGS_UPDATED', 'org_settings',
            jsonb_build_object('section', p_section, 'fields', (SELECT jsonb_agg(k) FROM jsonb_object_keys(p_values) k)));

    RETURN v_defaults || v_next;
END;
$$;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
-- superadmin = roles.isPlacementRep, whatever the person's role_label is.
-- admin      = roles.isCoordinator, limited to the permissions a superadmin
--              has switched on for coordinators.

CREATE OR REPLACE FUNCTION public.has_role(user_id uuid, role_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE((SELECT (u.roles ->> role_name)::boolean FROM public.users u WHERE u.id = has_role.user_id), false);
$$;

CREATE OR REPLACE FUNCTION public.is_placement_rep(user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_role(user_id, 'isPlacementRep');
$$;

CREATE OR REPLACE FUNCTION public.is_superadmin(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_role(p_user_id, 'isPlacementRep');
$$;

CREATE OR REPLACE FUNCTION public.is_coordinator(user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_role(user_id, 'isCoordinator');
$$;

CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_role(p_user_id, 'isPlacementRep') OR public.has_role(p_user_id, 'isCoordinator');
$$;

CREATE OR REPLACE FUNCTION public.is_team_leader(user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.has_role(user_id, 'isTeamLeader');
$$;

CREATE OR REPLACE FUNCTION public.is_faculty_or_hod(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND role_label IN ('Faculty', 'HOD'));
$$;

CREATE OR REPLACE FUNCTION public.is_hod(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND role_label = 'HOD');
$$;

CREATE OR REPLACE FUNCTION public.get_user_batch_id(p_user_id uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT batch_id FROM public.users WHERE id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.get_user_team(user_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT u.team_id FROM public.users u WHERE u.id = get_user_team.user_id;
$$;

-- Older releases used different names for the same permission.
CREATE OR REPLACE FUNCTION public.permission_names(p_key text) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
    SELECT CASE
        WHEN p_key IN ('publish_quests', 'publish_tasks') THEN ARRAY['publish_quests', 'publish_tasks']
        WHEN p_key IN ('schedule_preparation_sessions', 'schedule_placement_sessions') THEN ARRAY['schedule_preparation_sessions', 'schedule_placement_sessions']
        WHEN p_key IN ('mark_preparation_participation', 'mark_placement_attendance') THEN ARRAY['mark_preparation_participation', 'mark_placement_attendance']
        WHEN p_key IN ('moderate_interview_patterns', 'moderate_placement_log') THEN ARRAY['moderate_interview_patterns', 'moderate_placement_log']
        ELSE ARRAY[p_key]
    END;
$$;

CREATE OR REPLACE FUNCTION public.user_has_permission(p_user_id uuid, p_key text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_superadmin(p_user_id)
        OR EXISTS (
            SELECT 1 FROM public.user_permissions up
            WHERE up.user_id = p_user_id AND up.permission_key = ANY (public.permission_names(p_key))
        )
        OR (
            public.is_coordinator(p_user_id)
            AND public.org_setting('roles', 'coordinator_permissions') ?| public.permission_names(p_key)
        );
$$;

CREATE OR REPLACE FUNCTION public.is_governance_admin(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_hod(p_user_id) OR public.user_has_permission(p_user_id, 'governance_admin');
$$;

-- What the caller can do, for clients deciding which screens to show.
CREATE OR REPLACE FUNCTION public.get_my_access() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT jsonb_build_object(
        'is_superadmin', public.is_superadmin(me.id),
        'is_admin', public.is_admin(me.id),
        'all_batches', public.manages_all_batches(me.id),
        'permissions', COALESCE((
            SELECT jsonb_agg(p.key ORDER BY p.key)
            FROM unnest(ARRAY[
                'manage_members', 'configure_teams', 'schedule_preparation_sessions',
                'mark_preparation_participation', 'publish_quests', 'publish_announcements',
                'manage_preparation_tracks', 'moderate_interview_patterns', 'manage_company_records',
                'view_batch_analytics', 'view_ai_mentor', 'governance_admin'
            ]) AS p(key)
            WHERE public.user_has_permission(me.id, p.key)
        ), '[]'::jsonb)
    )
    FROM (SELECT public.current_user_id() AS id) me;
$$;

-- Superadmins, faculty and (if so configured) coordinators work across batches.
CREATE OR REPLACE FUNCTION public.manages_all_batches(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_superadmin(p_user_id)
        OR public.is_faculty_or_hod(p_user_id)
        OR (public.is_coordinator(p_user_id)
            AND public.org_setting('roles', 'coordinator_scope') #>> '{}' = 'all');
$$;

-- Outer boundary for rows that belong to a batch: can the caller see it at all?
CREATE OR REPLACE FUNCTION public.can_access_batch(p_batch_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p_batch_id IS NULL
        OR p_batch_id = public.get_user_batch_id(public.current_user_id())
        OR public.manages_all_batches(public.current_user_id());
$$;

-- Does this person's authority cover the batch? (The permission itself is
-- checked separately.) Something without a batch reaches every batch, so it
-- takes authority over all of them.
CREATE OR REPLACE FUNCTION public.can_manage_batch(p_user_id uuid, p_batch_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(p_batch_id = public.get_user_batch_id(p_user_id), false)
        OR public.manages_all_batches(p_user_id);
$$;

CREATE OR REPLACE FUNCTION public.assert_self_or_service(p_user_id uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF public.is_service_context() THEN RETURN; END IF;
    IF p_user_id IS NULL OR public.current_user_id() IS DISTINCT FROM p_user_id THEN
        RAISE EXCEPTION 'Not authorized for this user' USING ERRCODE = '42501';
    END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Appointing superadmins and admins
-- ---------------------------------------------------------------------------

-- p_role: 'superadmin' (Placement Representative) or 'admin' (Coordinator).
CREATE OR REPLACE FUNCTION public.set_admin_role(p_user_id uuid, p_role text, p_enabled boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
    v_flag  TEXT;
    v_roles JSONB;
BEGIN
    v_flag := CASE p_role WHEN 'superadmin' THEN 'isPlacementRep' WHEN 'admin' THEN 'isCoordinator' END;
    IF v_flag IS NULL THEN
        RAISE EXCEPTION 'Role must be superadmin or admin' USING ERRCODE = '22023';
    END IF;
    IF NOT (
        public.is_service_context()
        OR public.is_superadmin(v_actor)
        OR (public.is_hod(v_actor) AND public.org_setting('roles', 'hod_can_appoint_superadmin') = 'true'::jsonb)
    ) THEN
        RAISE EXCEPTION 'Only a superadmin can appoint administrators' USING ERRCODE = '42501';
    END IF;

    UPDATE public.users
    SET roles = COALESCE(roles, '{}'::jsonb) || jsonb_build_object(v_flag, p_enabled), updated_at = now()
    WHERE id = p_user_id
    RETURNING roles INTO v_roles;
    IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002'; END IF;

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (v_actor, CASE WHEN p_enabled THEN 'ADMIN_ROLE_GRANTED' ELSE 'ADMIN_ROLE_REVOKED' END, 'users', p_user_id,
            jsonb_build_object('role', p_role));
    RETURN v_roles;
END;
$$;

-- Hand the superadmin role to a successor in one step. The outgoing person can
-- stay on as a coordinator.
CREATE OR REPLACE FUNCTION public.transfer_superadmin(p_to_user_id uuid, p_stay_as_admin boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
BEGIN
    IF v_actor IS NULL OR NOT public.is_superadmin(v_actor) THEN
        RAISE EXCEPTION 'Only a superadmin can hand over this role' USING ERRCODE = '42501';
    END IF;
    IF p_to_user_id = v_actor THEN
        RAISE EXCEPTION 'Choose someone else to hand over to' USING ERRCODE = '22023';
    END IF;
    PERFORM public.set_admin_role(p_to_user_id, 'superadmin', true);
    UPDATE public.users
    SET roles = roles || jsonb_build_object('isPlacementRep', false, 'isCoordinator', p_stay_as_admin), updated_at = now()
    WHERE id = v_actor;
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (v_actor, 'SUPERADMIN_HANDOVER', 'users', p_to_user_id, jsonb_build_object('stayed_as_admin', p_stay_as_admin));
END;
$$;

-- Yearly handover between batches, used by the governance screens.
CREATE OR REPLACE FUNCTION public.handover_placement_rep(
    p_outgoing_batch_code text, p_incoming_batch_code text, p_incoming_identity text, p_outgoing_identity text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor    UUID := public.current_user_id();
    v_outgoing UUID;
    v_incoming UUID;
    v_new_pr   UUID;
    v_new      TEXT := lower(trim(p_incoming_identity));
    v_old      TEXT := lower(trim(COALESCE(p_outgoing_identity, '')));
BEGIN
    IF NOT (
        public.is_superadmin(v_actor)
        OR (public.is_governance_admin(v_actor) AND public.org_setting('roles', 'hod_can_appoint_superadmin') = 'true'::jsonb)
    ) THEN
        RAISE EXCEPTION 'You are not allowed to hand over this role' USING ERRCODE = '42501';
    END IF;
    SELECT id INTO v_outgoing FROM public.batches WHERE upper(batch_code) = upper(trim(p_outgoing_batch_code));
    SELECT id INTO v_incoming FROM public.batches WHERE upper(batch_code) = upper(trim(p_incoming_batch_code));
    IF v_outgoing IS NULL OR v_incoming IS NULL OR v_outgoing = v_incoming THEN
        RAISE EXCEPTION 'Select two valid batches';
    END IF;

    IF v_old <> '' AND NOT EXISTS (
        SELECT 1 FROM public.users
        WHERE batch_id = v_outgoing AND public.is_superadmin(id)
          AND v_old IN (lower(reg_no), lower(email), lower(personal_email), lower(college_email))
    ) THEN
        RAISE EXCEPTION 'The outgoing person is not a superadmin of the outgoing batch';
    END IF;

    SELECT id INTO v_new_pr FROM public.users
    WHERE batch_id = v_incoming AND role_label = 'Student'
      AND v_new IN (lower(reg_no), lower(email), lower(personal_email), lower(college_email))
    LIMIT 1;
    IF v_new_pr IS NULL THEN
        RAISE EXCEPTION 'The incoming person must be a student of the incoming batch who has signed in at least once';
    END IF;

    -- Appoint first, so there is never a moment without a superadmin.
    UPDATE public.users SET roles = roles || '{"isPlacementRep": true}'::jsonb, updated_at = now() WHERE id = v_new_pr;
    UPDATE public.users SET roles = roles || '{"isPlacementRep": false}'::jsonb, updated_at = now()
    WHERE batch_id = v_outgoing AND public.is_superadmin(id);

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (v_actor, 'SUPERADMIN_HANDOVER', 'users', v_new_pr,
            jsonb_build_object('outgoing_batch', upper(trim(p_outgoing_batch_code)), 'incoming_batch', upper(trim(p_incoming_batch_code))));
    RETURN jsonb_build_object('success', true, 'incoming_pr_id', v_new_pr);
END;
$$;

-- Extra permissions for one person, on top of what their role gives them.
CREATE OR REPLACE FUNCTION public.set_member_permissions(p_user_id uuid, p_permissions text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
    v_wanted TEXT[] := COALESCE(p_permissions, '{}');
BEGIN
    IF NOT (public.is_service_context() OR public.is_superadmin(v_actor)) THEN
        RAISE EXCEPTION 'Only a superadmin can change permissions' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
        RAISE EXCEPTION 'Member not found' USING ERRCODE = 'P0002';
    END IF;
    DELETE FROM public.user_permissions WHERE user_id = p_user_id AND permission_key <> ALL (v_wanted);
    INSERT INTO public.user_permissions (user_id, permission_key, granted_by)
    SELECT p_user_id, k, v_actor FROM unnest(v_wanted) k
    ON CONFLICT (user_id, permission_key) DO NOTHING;
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (v_actor, 'MEMBER_PERMISSIONS_UPDATED', 'users', p_user_id, jsonb_build_object('permissions', v_wanted));
END;
$$;

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------

-- Row level security decides which rows a client may update, not which columns.
-- Without this, "update your own profile" would include your own roles.
-- Functions in this file run as the owner and are not affected.
CREATE OR REPLACE FUNCTION public.guard_user_privileges() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_actor   UUID;
    v_changed TEXT[];
BEGIN
    IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
    v_actor := public.current_user_id();
    IF public.is_superadmin(v_actor) THEN RETURN NEW; END IF;

    SELECT array_agg(n.key) INTO v_changed
    FROM jsonb_each(to_jsonb(NEW)) n
    WHERE to_jsonb(OLD) -> n.key IS DISTINCT FROM n.value
      AND n.key <> ALL (ARRAY[
          'name', 'avatar_url', 'gender', 'dob', 'linkedin_url', 'github_url', 'current_company',
          'current_role_title', 'skills', 'interests', 'career_goal', 'arrears', 'onboarding_complete',
          'mentorship_open', 'show_birthday_publicly', 'birthday_notifications_enabled',
          'leetcode_notifications_enabled', 'task_reminders_enabled', 'attendance_alerts_enabled',
          'announcements_enabled', 'target_role_family', 'confidence_aptitude', 'confidence_coding',
          'confidence_core_cs', 'confidence_communication', 'practice_days_per_week', 'reminder_window',
          'updated_at'
      ]);
    IF v_changed IS NULL THEN RETURN NEW; END IF;

    -- Admins may correct student records in batches they manage, not roles.
    IF public.user_has_permission(v_actor, 'manage_members')
       AND public.can_manage_batch(v_actor, OLD.batch_id) AND public.can_manage_batch(v_actor, NEW.batch_id)
       AND NOT public.is_admin(OLD.id)
       AND v_changed <@ ARRAY['reg_no', 'reg_no_is_placeholder', 'batch', 'batch_id', 'team_id', 'team_uuid', 'leetcode_username']
    THEN RETURN NEW; END IF;
    IF public.user_has_permission(v_actor, 'configure_teams')
       AND public.can_manage_batch(v_actor, OLD.batch_id)
       AND v_changed <@ ARRAY['team_id', 'team_uuid']
    THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'You cannot change: %', array_to_string(v_changed, ', ') USING ERRCODE = '42501';
END;
$$;

-- The roster decides what role someone gets on first sign-in, and every email
-- address on a roster row can sign in as that person. So only a superadmin may
-- assign roles here, or touch the row of anyone who holds one.
CREATE OR REPLACE FUNCTION public.guard_whitelist_privileges() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_actor UUID;
    v_rows  JSONB[] := '{}';
    v_row   JSONB;
BEGIN
    IF current_user NOT IN ('authenticated', 'anon') THEN RETURN COALESCE(NEW, OLD); END IF;
    v_actor := public.current_user_id();
    IF public.is_superadmin(v_actor) THEN RETURN COALESCE(NEW, OLD); END IF;

    IF TG_OP <> 'INSERT' THEN v_rows := v_rows || to_jsonb(OLD); END IF;
    IF TG_OP <> 'DELETE' THEN v_rows := v_rows || to_jsonb(NEW); END IF;
    FOREACH v_row IN ARRAY v_rows LOOP
        IF COALESCE(v_row ->> 'role_label', 'Student') NOT IN ('Student', 'Alumni')
           OR COALESCE((v_row #>> '{roles,isPlacementRep}')::boolean, false)
           OR COALESCE((v_row #>> '{roles,isCoordinator}')::boolean, false)
           OR public.roster_row_is_privileged(v_row ->> 'reg_no', v_row ->> 'email')
        THEN
            RAISE EXCEPTION 'Only a superadmin can assign roles or edit people who hold one' USING ERRCODE = '42501';
        END IF;
    END LOOP;
    RETURN COALESCE(NEW, OLD);
END;
$$;

-- Does the person behind this register number or address hold a role?
CREATE OR REPLACE FUNCTION public.roster_row_is_privileged(p_reg_no text, p_email text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.users u
        WHERE (u.reg_no = p_reg_no OR lower(u.email) = lower(p_email))
          AND (public.is_admin(u.id) OR public.is_faculty_or_hod(u.id))
    );
$$;

-- An installation without a superadmin cannot be configured by anyone.
CREATE OR REPLACE FUNCTION public.keep_one_superadmin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF COALESCE((OLD.roles ->> 'isPlacementRep')::boolean, false)
       AND (TG_OP = 'DELETE' OR NOT COALESCE((NEW.roles ->> 'isPlacementRep')::boolean, false))
       AND COALESCE(current_setting('app.allow_no_superadmin', true), '') <> 'on'
    THEN
        PERFORM pg_advisory_xact_lock(hashtext('keep_one_superadmin'));
        IF NOT EXISTS (
            SELECT 1 FROM public.users
            WHERE id <> OLD.id AND COALESCE((roles ->> 'isPlacementRep')::boolean, false)
        ) THEN
            RAISE EXCEPTION 'This is the only superadmin. Appoint another one first.' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

-- Authors cannot approve their own work or undo a moderator's decision.
CREATE OR REPLACE FUNCTION public.guard_moderation() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_actor UUID;
    v_new   JSONB := to_jsonb(NEW);
    v_old   JSONB := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
BEGIN
    IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
    v_actor := public.current_user_id();
    IF public.is_faculty_or_hod(v_actor) OR public.user_has_permission(v_actor, 'moderate_interview_patterns') THEN
        RETURN NEW;
    END IF;
    IF v_new ? 'approval_status' THEN
        IF v_new ->> 'approval_status' NOT IN ('draft', 'pending')
           AND v_new -> 'approval_status' IS DISTINCT FROM v_old -> 'approval_status' THEN
            RAISE EXCEPTION 'A moderator must approve this' USING ERRCODE = '42501';
        END IF;
        IF v_new -> 'reviewed_by' IS DISTINCT FROM COALESCE(v_old -> 'reviewed_by', 'null'::jsonb) THEN
            RAISE EXCEPTION 'A moderator must review this' USING ERRCODE = '42501';
        END IF;
    END IF;
    IF v_new ? 'moderation_status'
       AND v_new ->> 'moderation_status' <> COALESCE(v_old ->> 'moderation_status', 'approved') THEN
        RAISE EXCEPTION 'Only a moderator can change visibility after moderation' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Accounts: from the roster (whitelist) to a profile
-- ---------------------------------------------------------------------------

-- Creates the profile for a verified email address on the roster, or links the
-- address to the profile that already exists for the same person.
CREATE OR REPLACE FUNCTION public.provision_profile(p_auth_user_id uuid, p_email text, p_verified_at timestamptz) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_email   TEXT := lower(trim(p_email));
    v_alias   public.whitelist_email_aliases%ROWTYPE;
    v_wl      public.whitelist%ROWTYPE;
    v_user_id UUID;
    v_reg_no  TEXT;
    v_label   TEXT;
BEGIN
    SELECT * INTO v_alias FROM public.whitelist_email_aliases WHERE lower(email) = v_email LIMIT 1;
    IF NOT FOUND THEN RETURN NULL; END IF;
    SELECT * INTO v_wl FROM public.whitelist WHERE email = v_alias.whitelist_email;
    IF NOT FOUND THEN RETURN NULL; END IF;

    -- Staff often have no register number; the column still needs a unique value.
    v_reg_no := COALESCE(NULLIF(trim(v_wl.reg_no), ''), 'ID-' || upper(substr(md5(v_wl.email), 1, 8)));
    v_label  := COALESCE(v_wl.role_label, 'Student');

    SELECT id INTO v_user_id FROM public.users WHERE reg_no = v_reg_no;
    IF NOT FOUND THEN
        INSERT INTO public.users (
            id, email, personal_email, college_email, reg_no, reg_no_is_placeholder, name,
            team_id, batch, batch_id, gender, role_label, roles, leetcode_username, dob, onboarding_complete
        ) VALUES (
            p_auth_user_id, v_email, v_wl.personal_email, v_wl.college_email, v_reg_no,
            COALESCE(v_wl.reg_no_is_placeholder, false) OR v_wl.reg_no IS NULL,
            COALESCE(NULLIF(trim(v_wl.name), ''), split_part(v_email, '@', 1)),
            v_wl.team_id, COALESCE(v_wl.batch, ''), v_wl.batch_id, v_wl.gender, v_label,
            jsonb_build_object('isStudent', v_label = 'Student', 'isTeamLeader', false, 'isCoordinator', false, 'isPlacementRep', false)
                || COALESCE(v_wl.roles, '{}'::jsonb),
            v_wl.leetcode_username, v_wl.dob, v_label <> 'Student'
        )
        RETURNING id INTO v_user_id;
    ELSE
        UPDATE public.users
        SET personal_email = COALESCE(v_wl.personal_email, personal_email),
            college_email  = COALESCE(v_wl.college_email, college_email),
            updated_at     = now()
        WHERE id = v_user_id;
    END IF;

    INSERT INTO public.user_auth_identities (auth_user_id, user_id, email, email_type, verified_at)
    VALUES (p_auth_user_id, v_user_id, v_email, v_alias.email_type, p_verified_at)
    ON CONFLICT (auth_user_id) DO UPDATE
        SET user_id = EXCLUDED.user_id, email = EXCLUDED.email, email_type = EXCLUDED.email_type,
            verified_at = COALESCE(EXCLUDED.verified_at, public.user_auth_identities.verified_at);
    RETURN v_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM public.provision_profile(NEW.id, NEW.email, NEW.email_confirmed_at);
    RETURN NEW;
END;
$$;

-- The caller's own profile. Creates it if the person was added to the roster
-- after their sign-in account already existed.
CREATE OR REPLACE FUNCTION public.get_my_profile() RETURNS SETOF public.users
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_user_id UUID := public.current_user_id();
    v_auth    RECORD;
BEGIN
    IF auth.uid() IS NULL THEN RETURN; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = v_user_id) THEN
        SELECT email, email_confirmed_at INTO v_auth FROM auth.users WHERE id = auth.uid();
        IF v_auth.email IS NOT NULL AND v_auth.email_confirmed_at IS NOT NULL THEN
            v_user_id := public.provision_profile(auth.uid(), v_auth.email, v_auth.email_confirmed_at);
        END IF;
    END IF;
    RETURN QUERY SELECT * FROM public.users WHERE id = v_user_id;
END;
$$;

-- Every address on a roster row can be used to sign in.
CREATE OR REPLACE FUNCTION public.sync_whitelist_email_aliases() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_domains JSONB := public.org_setting('identity', 'email_domains');
BEGIN
    -- Addresses that were replaced can no longer sign in. Extra addresses that
    -- were added to the alias table directly are kept.
    IF TG_OP = 'UPDATE' THEN
        DELETE FROM public.whitelist_email_aliases
        WHERE whitelist_email = NEW.email
          AND email IN (lower(OLD.email), lower(OLD.personal_email), lower(OLD.college_email))
          AND email NOT IN (lower(NEW.email), COALESCE(lower(NEW.personal_email), ''), COALESCE(lower(NEW.college_email), ''));
    END IF;

    INSERT INTO public.whitelist_email_aliases (email, whitelist_email, email_type)
    SELECT DISTINCT ON (a.email) a.email, NEW.email, a.kind
    FROM (VALUES
        (1, lower(NULLIF(trim(NEW.college_email), '')), 'college'),
        (2, lower(NULLIF(trim(NEW.personal_email), '')), 'personal'),
        (3, lower(trim(NEW.email)), CASE WHEN v_domains ? lower(split_part(NEW.email, '@', 2)) THEN 'college' ELSE 'personal' END)
    ) AS a(rank, email, kind)
    WHERE a.email IS NOT NULL
    ORDER BY a.email, a.rank
    ON CONFLICT (email) DO NOTHING;
    RETURN NEW;
END;
$$;

-- Removing an address, or a whole person, from the roster signs that address out.
CREATE OR REPLACE FUNCTION public.revoke_removed_address() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    DELETE FROM auth.sessions s USING auth.users a WHERE a.id = s.user_id AND lower(a.email) = lower(OLD.email);
    DELETE FROM public.user_auth_identities WHERE lower(email) = lower(OLD.email);
    RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_user_team_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.team_uuid IS NULL AND OLD.team_uuid IS NOT NULL
       AND NEW.team_id IS NOT DISTINCT FROM OLD.team_id THEN
        NEW.team_id := NULL;  -- removed from the squad
    ELSIF NEW.team_uuid IS NOT NULL
          AND (TG_OP = 'INSERT' OR NEW.team_uuid IS DISTINCT FROM OLD.team_uuid OR NEW.team_id IS NOT DISTINCT FROM OLD.team_id) THEN
        SELECT team_code INTO NEW.team_id FROM public.teams WHERE id = NEW.team_uuid;
    ELSIF NEW.team_id IS NOT NULL THEN
        SELECT id INTO NEW.team_uuid FROM public.teams WHERE batch_id = NEW.batch_id AND team_code = NEW.team_id;
    ELSE
        NEW.team_uuid := NULL;
    END IF;
    RETURN NEW;
END;
$$;

-- Superadmins hold every permission through their role. Their rows are still
-- written because older mobile releases read user_permissions directly.
-- granted_by = the person themselves marks a row as automatic.
CREATE OR REPLACE FUNCTION public.ensure_rep_permissions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF COALESCE((NEW.roles ->> 'isPlacementRep')::boolean, false) THEN
        INSERT INTO public.user_permissions (user_id, permission_key, granted_by)
        SELECT NEW.id, k, NEW.id
        FROM unnest(ARRAY[
            'manage_members', 'configure_teams', 'schedule_preparation_sessions', 'mark_preparation_participation',
            'publish_quests', 'publish_announcements', 'manage_preparation_tracks', 'moderate_interview_patterns',
            'manage_company_records', 'view_batch_analytics', 'view_ai_mentor'
        ]) k
        ON CONFLICT (user_id, permission_key) DO NOTHING;
    ELSIF TG_OP = 'UPDATE' AND COALESCE((OLD.roles ->> 'isPlacementRep')::boolean, false) THEN
        DELETE FROM public.user_permissions WHERE user_id = NEW.id AND granted_by = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Lineage: students are paired with the senior who had the same roll suffix
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_lineage_senior() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_len    INT := GREATEST(COALESCE((public.org_setting('identity', 'lineage_suffix_length') #>> '{}')::int, 3), 1);
    v_suffix TEXT;
    v_year   INT;
    v_senior UUID;
BEGIN
    IF NOT public.feature_enabled('lineage') OR NEW.role_label NOT IN ('Student', 'Alumni')
       OR NEW.reg_no_is_placeholder OR NEW.batch_id IS NULL
       OR NEW.reg_no !~ ('[0-9]{' || v_len || '}$') THEN
        RETURN NEW;
    END IF;
    v_suffix := right(NEW.reg_no, v_len);
    SELECT start_year INTO v_year FROM public.batches WHERE id = NEW.batch_id;

    SELECT u.id INTO v_senior
    FROM public.users u JOIN public.batches b ON b.id = u.batch_id
    WHERE u.id <> NEW.id AND NOT u.reg_no_is_placeholder AND u.role_label IN ('Student', 'Alumni')
      AND right(u.reg_no, v_len) = v_suffix AND b.start_year < v_year
    ORDER BY b.start_year DESC LIMIT 1;

    IF v_senior IS NOT NULL THEN
        INSERT INTO public.lineage_map (student_id, senior_user_id, assigned_at)
        VALUES (NEW.id, v_senior, now())
        ON CONFLICT (student_id) DO UPDATE
            SET senior_user_id = EXCLUDED.senior_user_id, assigned_at = EXCLUDED.assigned_at
            WHERE public.lineage_map.senior_user_id IS DISTINCT FROM EXCLUDED.senior_user_id
              AND public.lineage_map.assigned_by IS NULL;  -- never undo a manual pairing
    END IF;

    -- This person may be the senior someone in a later batch was waiting for.
    INSERT INTO public.lineage_map (student_id, senior_user_id, assigned_at)
    SELECT j.id, NEW.id, now()
    FROM public.users j JOIN public.batches b ON b.id = j.batch_id
    WHERE j.id <> NEW.id AND NOT j.reg_no_is_placeholder AND j.role_label IN ('Student', 'Alumni')
      AND right(j.reg_no, v_len) = v_suffix AND b.start_year > v_year
      AND NOT EXISTS (SELECT 1 FROM public.lineage_map lm WHERE lm.student_id = j.id)
    ON CONFLICT (student_id) DO NOTHING;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Mentors and squads
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_student_mentor(p_student_id uuid, p_mentor_id uuid, p_focus_areas text[] DEFAULT '{}') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor      UUID := public.current_user_id();
    v_batch      UUID;
    v_assignment UUID;
BEGIN
    SELECT batch_id INTO v_batch FROM public.users WHERE id = p_student_id AND role_label = 'Student';
    IF v_batch IS NULL THEN RAISE EXCEPTION 'Student or batch not found'; END IF;
    IF NOT public.is_faculty_or_hod(p_mentor_id) THEN RAISE EXCEPTION 'The mentor must be a faculty member'; END IF;
    IF NOT (public.is_faculty_or_hod(v_actor)
            OR (public.user_has_permission(v_actor, 'configure_teams') AND public.can_manage_batch(v_actor, v_batch))) THEN
        RAISE EXCEPTION 'Not authorized for this batch' USING ERRCODE = '42501';
    END IF;

    UPDATE public.mentor_assignments SET active = false, ended_at = now() WHERE student_id = p_student_id AND active;
    INSERT INTO public.mentor_assignments (student_id, mentor_id, batch_id, assigned_by, focus_areas)
    VALUES (p_student_id, p_mentor_id, v_batch, v_actor, COALESCE(p_focus_areas, '{}'))
    RETURNING id INTO v_assignment;
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, batch_id, metadata)
    VALUES (v_actor, 'MENTOR_ASSIGNED', 'user', p_student_id, v_batch,
            jsonb_build_object('mentor_id', p_mentor_id, 'focus_areas', p_focus_areas));
    RETURN v_assignment;
END;
$$;

CREATE OR REPLACE FUNCTION public.pr_bulk_assign_mentors(p_batch_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor   UUID := public.current_user_id();
    v_batch   UUID := COALESCE(p_batch_id, public.get_user_batch_id(v_actor));
    v_faculty UUID[];
    v_student UUID;
    v_count   INT := 0;
BEGIN
    IF v_batch IS NULL THEN RAISE EXCEPTION 'Choose a batch'; END IF;
    IF NOT (public.is_faculty_or_hod(v_actor)
            OR (public.user_has_permission(v_actor, 'configure_teams') AND public.can_manage_batch(v_actor, v_batch))) THEN
        RAISE EXCEPTION 'Not authorized for this batch' USING ERRCODE = '42501';
    END IF;
    -- Least-loaded mentors first, so repeated runs stay balanced.
    SELECT array_agg(f.id ORDER BY f.load, f.name) INTO v_faculty
    FROM (
        SELECT u.id, u.name, count(ma.id) AS load
        FROM public.users u LEFT JOIN public.mentor_assignments ma ON ma.mentor_id = u.id AND ma.active
        WHERE u.role_label IN ('Faculty', 'HOD') GROUP BY u.id, u.name
    ) f;
    IF v_faculty IS NULL THEN RETURN jsonb_build_object('assigned', 0, 'message', 'No faculty found'); END IF;

    FOR v_student IN
        SELECT u.id FROM public.users u
        WHERE u.batch_id = v_batch AND u.role_label = 'Student'
          AND NOT EXISTS (SELECT 1 FROM public.mentor_assignments ma WHERE ma.student_id = u.id AND ma.active)
        ORDER BY u.reg_no
    LOOP
        PERFORM public.assign_student_mentor(v_student, v_faculty[(v_count % cardinality(v_faculty)) + 1], '{}');
        v_count := v_count + 1;
    END LOOP;
    IF v_count = 0 THEN RETURN jsonb_build_object('assigned', 0, 'message', 'All students already have mentors'); END IF;
    RETURN jsonb_build_object('assigned', v_count, 'faculty_count', cardinality(v_faculty));
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_team_member(p_user_id uuid, p_team_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
    v_batch UUID;
BEGIN
    SELECT t.batch_id INTO v_batch
    FROM public.teams t JOIN public.users u ON u.batch_id = t.batch_id
    WHERE t.id = p_team_id AND u.id = p_user_id;
    IF v_batch IS NULL THEN RAISE EXCEPTION 'Student and squad must belong to the same batch'; END IF;
    IF NOT (public.is_faculty_or_hod(v_actor)
            OR (public.user_has_permission(v_actor, 'configure_teams') AND public.can_manage_batch(v_actor, v_batch))) THEN
        RAISE EXCEPTION 'Not authorized to assign this squad' USING ERRCODE = '42501';
    END IF;

    UPDATE public.teams SET team_leader_id = NULL, updated_at = now() WHERE team_leader_id = p_user_id AND id <> p_team_id;
    IF FOUND THEN
        UPDATE public.users SET roles = roles || '{"isTeamLeader": false}'::jsonb WHERE id = p_user_id;
    END IF;
    UPDATE public.users SET team_uuid = p_team_id, updated_at = now() WHERE id = p_user_id;
    UPDATE public.whitelist w
    SET team_uuid = p_team_id, team_id = (SELECT team_code FROM public.teams WHERE id = p_team_id)
    WHERE w.reg_no = (SELECT reg_no FROM public.users WHERE id = p_user_id);
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, batch_id, metadata)
    VALUES (v_actor, 'TEAM_MEMBER_ASSIGNED', 'user', p_user_id, v_batch, jsonb_build_object('team_id', p_team_id));
END;
$$;

CREATE OR REPLACE FUNCTION public.set_team_leader(p_team_id uuid, p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
    v_batch UUID;
BEGIN
    SELECT batch_id INTO v_batch FROM public.teams WHERE id = p_team_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Squad not found'; END IF;
    PERFORM public.assign_team_member(p_user_id, p_team_id);  -- checks authority and batch
    UPDATE public.users SET roles = roles || '{"isTeamLeader": false}'::jsonb, updated_at = now()
    WHERE team_uuid = p_team_id AND id <> p_user_id AND public.is_team_leader(id);
    UPDATE public.users SET roles = roles || '{"isTeamLeader": true}'::jsonb, updated_at = now() WHERE id = p_user_id;
    UPDATE public.teams SET team_leader_id = p_user_id, updated_at = now() WHERE id = p_team_id;
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, batch_id, metadata)
    VALUES (v_actor, 'TEAM_LEADER_SET', 'team', p_team_id, v_batch, jsonb_build_object('user_id', p_user_id));
END;
$$;

DROP FUNCTION IF EXISTS public.auto_assign_unassigned_squads(integer);
CREATE OR REPLACE FUNCTION public.auto_assign_unassigned_squads(p_target_size integer DEFAULT 6, p_batch_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor    UUID := public.current_user_id();
    v_batch    UUID := COALESCE(p_batch_id, public.get_user_batch_id(v_actor));
    v_total    INTEGER;
    v_existing INTEGER;
    v_required INTEGER;
    v_number   INTEGER := 0;
    v_created  INTEGER := 0;
    v_assigned INTEGER := 0;
    v_team     UUID;
    v_student  RECORD;
BEGIN
    IF p_target_size NOT BETWEEN 2 AND 20 THEN RAISE EXCEPTION 'Squad size must be between 2 and 20'; END IF;
    IF v_batch IS NULL THEN RAISE EXCEPTION 'Choose a batch'; END IF;
    IF NOT (public.is_faculty_or_hod(v_actor)
            OR (public.user_has_permission(v_actor, 'configure_teams') AND public.can_manage_batch(v_actor, v_batch))) THEN
        RAISE EXCEPTION 'Not authorized to configure this batch' USING ERRCODE = '42501';
    END IF;

    SELECT count(*) INTO v_total FROM public.users WHERE batch_id = v_batch AND role_label = 'Student';
    SELECT count(*) INTO v_existing FROM public.teams WHERE batch_id = v_batch;
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE batch_id = v_batch AND role_label = 'Student' AND team_uuid IS NULL) THEN
        RETURN jsonb_build_object('assigned', 0, 'created', 0, 'message', 'Every student already has a squad.');
    END IF;

    v_required := CEIL(v_total::numeric / p_target_size)::integer;
    WHILE v_existing + v_created < v_required LOOP
        v_number := v_number + 1;
        INSERT INTO public.teams (batch_id, team_name, team_code, target_size)
        VALUES (v_batch, 'Squad ' || lpad(v_number::text, 2, '0'), 'T' || lpad(v_number::text, 2, '0'), p_target_size)
        ON CONFLICT DO NOTHING;
        IF FOUND THEN v_created := v_created + 1; END IF;
    END LOOP;

    -- Strongest students first, each into the emptiest squad.
    FOR v_student IN
        SELECT u.id
        FROM public.users u
        LEFT JOIN public.current_readiness_scores r ON r.user_id = u.id
        WHERE u.batch_id = v_batch AND u.role_label = 'Student' AND u.team_uuid IS NULL
        ORDER BY COALESCE(r.score, 0) DESC, u.reg_no
    LOOP
        SELECT t.id INTO v_team
        FROM public.teams t LEFT JOIN public.users m ON m.team_uuid = t.id
        WHERE t.batch_id = v_batch
        GROUP BY t.id, t.team_code ORDER BY count(m.id), t.team_code LIMIT 1;
        PERFORM public.assign_team_member(v_student.id, v_team);
        v_assigned := v_assigned + 1;
    END LOOP;

    INSERT INTO public.audit_logs (actor_id, action, entity_type, batch_id, metadata)
    VALUES (v_actor, 'SQUADS_AUTO_ASSIGNED', 'batch', v_batch,
            jsonb_build_object('assigned', v_assigned, 'created', v_created, 'target_size', p_target_size));
    RETURN jsonb_build_object('assigned', v_assigned, 'created', v_created);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_squad_objective(p_team_id uuid, p_objective text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
    v_batch UUID;
BEGIN
    SELECT batch_id INTO v_batch FROM public.teams WHERE id = p_team_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Squad not found'; END IF;
    IF NOT (public.is_faculty_or_hod(v_actor)
            OR ((public.user_has_permission(v_actor, 'publish_quests') OR public.user_has_permission(v_actor, 'configure_teams'))
                AND public.can_manage_batch(v_actor, v_batch))) THEN
        RAISE EXCEPTION 'Not authorized to set squad objectives' USING ERRCODE = '42501';
    END IF;
    UPDATE public.teams SET objective = NULLIF(trim(p_objective), ''), updated_at = now() WHERE id = p_team_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_squad() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    WITH me AS (SELECT team_uuid FROM public.users WHERE id = public.current_user_id()),
    members AS (
        SELECT u.id, u.name, u.reg_no, u.roles, COALESCE(s.current_streak, 0) AS streak,
               (SELECT count(*) FROM public.code_submissions c WHERE c.student_id = u.id AND c.is_verified_complete) AS verified
        FROM public.users u LEFT JOIN public.daily_five_streaks s ON s.user_id = u.id
        WHERE u.team_uuid = (SELECT team_uuid FROM me)
    ),
    -- Completions, not scores: a squad celebrates progress, it does not rank.
    feed AS (
        SELECT m.name, q.title, c.submitted_at
        FROM public.code_submissions c JOIN members m ON m.id = c.student_id JOIN public.quests q ON q.id = c.quest_id
        WHERE c.is_verified_complete AND c.submitted_at > now() - INTERVAL '7 days'
        ORDER BY c.submitted_at DESC LIMIT 20
    )
    SELECT jsonb_build_object(
        'team_id', t.id, 'team_name', t.team_name, 'team_code', t.team_code,
        'objective', COALESCE(t.objective, format('Complete %s verified CodeBox quests together and keep your Daily Five streaks alive.',
                                                  GREATEST((SELECT count(*) FROM members), 1) * 3)),
        'members', COALESCE((SELECT jsonb_agg(jsonb_build_object(
            'id', m.id, 'name', m.name, 'reg_no', m.reg_no,
            'is_team_leader', COALESCE((m.roles ->> 'isTeamLeader')::boolean, false),
            'current_streak', m.streak, 'verified_quest_count', m.verified) ORDER BY m.name) FROM members m), '[]'::jsonb),
        'feed', COALESCE((SELECT jsonb_agg(jsonb_build_object(
            'member_name', f.name, 'quest_title', f.title, 'completed_at', f.submitted_at) ORDER BY f.submitted_at DESC) FROM feed f), '[]'::jsonb)
    )
    FROM public.teams t WHERE t.id = (SELECT team_uuid FROM me);
$$;

-- Squads and members of a batch, including students who have not signed in yet.
CREATE OR REPLACE FUNCTION public.get_batch_placement_teams(p_batch_code text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_batch UUID;
BEGIN
    IF p_batch_code IS NULL THEN
        v_batch := public.get_user_batch_id(public.current_user_id());
    ELSE
        SELECT id INTO v_batch FROM public.batches WHERE upper(batch_code) = upper(trim(p_batch_code));
    END IF;
    IF v_batch IS NULL OR NOT (public.is_service_context() OR public.can_access_batch(v_batch)) THEN
        RETURN '[]'::jsonb;
    END IF;
    RETURN COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
            'id', t.id, 'team_code', t.team_code, 'team_name', t.team_name, 'objective', t.objective,
            'target_size', t.target_size, 'team_leader_id', t.team_leader_id,
            'members', COALESCE((
                SELECT jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'roll_no', m.reg_no, 'is_leader', m.is_leader)
                                 ORDER BY m.is_leader DESC, m.reg_no)
                FROM (
                    SELECT u.id::text AS id, u.name, u.reg_no,
                           (u.id = t.team_leader_id OR public.is_team_leader(u.id)) IS TRUE AS is_leader
                    FROM public.users u WHERE u.team_uuid = t.id
                    UNION ALL
                    SELECT COALESCE(w.reg_no, w.email), w.name, w.reg_no,
                           COALESCE((w.roles ->> 'isTeamLeader')::boolean, false)
                    FROM public.whitelist w
                    WHERE (w.team_uuid = t.id OR (w.team_uuid IS NULL AND w.batch_id = v_batch AND w.team_id = t.team_code))
                      AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.reg_no = w.reg_no)
                ) m
            ), '[]'::jsonb)
        ) ORDER BY t.team_code)
        FROM public.teams t WHERE t.batch_id = v_batch
    ), '[]'::jsonb);
END;
$$;

-- ---------------------------------------------------------------------------
-- Daily Five
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_daily_five_answers(p_user_id uuid, p_answers jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor    UUID := public.current_user_id();
    v_attempt  public.daily_five_attempts%ROWTYPE;
    v_question RECORD;
    v_correct  INTEGER := 0;
    v_total    INTEGER := 0;
    v_answer   TEXT;
    v_accuracy NUMERIC;
    v_flagged  BOOLEAN;
BEGIN
    IF auth.uid() IS NULL OR v_actor IS DISTINCT FROM p_user_id THEN
        RAISE EXCEPTION 'Not authenticated as this student' USING ERRCODE = '42501';
    END IF;
    IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN RAISE EXCEPTION 'Answers must be an object'; END IF;

    SELECT * INTO v_attempt FROM public.daily_five_attempts
    WHERE user_id = v_actor AND attempt_date = CURRENT_DATE FOR UPDATE;
    IF NOT FOUND THEN
        -- Answered offline: grade against the set this student is assigned today,
        -- never against a set chosen by the client.
        PERFORM public.get_daily_five_questions(v_actor);
        UPDATE public.daily_five_attempts SET started_at = now() - INTERVAL '1 minute'
        WHERE user_id = v_actor AND attempt_date = CURRENT_DATE RETURNING * INTO v_attempt;
    END IF;
    IF v_attempt.submitted_at IS NOT NULL THEN
        RETURN jsonb_build_object(
            'correct_count', COALESCE(v_attempt.correct_count, 0), 'total_questions', cardinality(v_attempt.question_ids),
            'accuracy_rate', COALESCE(v_attempt.accuracy_rate, 0), 'flagged', v_attempt.flagged, 'already_completed', true);
    END IF;

    FOR v_question IN SELECT id, correct_option FROM public.question_bank WHERE id = ANY (v_attempt.question_ids) LOOP
        v_total := v_total + 1;
        v_answer := p_answers ->> v_question.id::text;
        IF v_answer ~ '^[0-3]$' AND v_answer::integer = v_question.correct_option THEN
            v_correct := v_correct + 1;
            PERFORM public.note_answer(v_actor, v_question.id, true);
        ELSE
            PERFORM public.note_answer(v_actor, v_question.id, false);
        END IF;
    END LOOP;
    IF v_total = 0 THEN RAISE EXCEPTION 'Today''s questions are no longer available'; END IF;
    v_accuracy := v_correct::numeric / v_total;
    v_flagged := now() - v_attempt.started_at < INTERVAL '3 seconds';

    UPDATE public.daily_five_attempts
    SET submitted_at = now(), correct_count = v_correct, accuracy_rate = v_accuracy, answers = p_answers, flagged = v_flagged,
        flag_reason = CASE WHEN v_flagged THEN 'Submitted faster than the questions can be read' END
    WHERE id = v_attempt.id;
    PERFORM public.increment_daily_five_streak(v_actor, v_accuracy);
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (v_actor, 'DAILY_FIVE_COMPLETED', 'daily_five_attempts', v_attempt.id,
            jsonb_build_object('accuracy_rate', v_accuracy, 'correct_count', v_correct, 'total_questions', v_total, 'flagged', v_flagged));
    RETURN jsonb_build_object('correct_count', v_correct, 'total_questions', v_total, 'accuracy_rate', v_accuracy, 'flagged', v_flagged);
END;
$$;

-- Correct options for today's questions, only after the student has submitted.
CREATE OR REPLACE FUNCTION public.get_daily_five_results(p_user_id uuid DEFAULT NULL) RETURNS TABLE (id uuid, correct_option integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT q.id, q.correct_option
    FROM public.daily_five_attempts a JOIN public.question_bank q ON q.id = ANY (a.question_ids)
    WHERE a.user_id = public.current_user_id() AND COALESCE(p_user_id, a.user_id) = a.user_id
      AND a.attempt_date = CURRENT_DATE AND a.submitted_at IS NOT NULL;
$$;

-- Today's questions with the student's choice and the correct answer.
CREATE OR REPLACE FUNCTION public.get_daily_five_completed_review(p_user_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT jsonb_build_object(
        'attempt_id', a.id, 'correct_count', a.correct_count, 'accuracy_rate', a.accuracy_rate,
        'questions', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', q.id, 'question_text', q.question_text, 'options', q.options, 'correct_option', q.correct_option,
                'selected_option', CASE WHEN a.answers ->> q.id::text ~ '^[0-3]$' THEN (a.answers ->> q.id::text)::integer END,
                'topic', q.topic, 'difficulty', q.difficulty) ORDER BY array_position(a.question_ids, q.id))
            FROM public.question_bank q WHERE q.id = ANY (a.question_ids)
        ), '[]'::jsonb))
    FROM public.daily_five_attempts a
    WHERE a.user_id = public.current_user_id() AND COALESCE(p_user_id, a.user_id) = a.user_id
      AND a.attempt_date = CURRENT_DATE AND a.submitted_at IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.apply_streak_freeze(p_user_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_rec public.daily_five_streaks%ROWTYPE;
BEGIN
    PERFORM public.assert_self_or_service(p_user_id);
    SELECT * INTO v_rec FROM public.daily_five_streaks WHERE user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RETURN 'no_streak'; END IF;
    IF v_rec.last_completed_date = CURRENT_DATE THEN RETURN 'already_completed'; END IF;
    IF v_rec.freezes_remaining <= 0 THEN RETURN 'no_freezes'; END IF;
    UPDATE public.daily_five_streaks
    SET freezes_remaining = freezes_remaining - 1, last_completed_date = CURRENT_DATE - 1, updated_at = now()
    WHERE user_id = p_user_id;
    RETURN 'ok';
END;
$$;

-- The full bank with answers, for the people who maintain it.
CREATE OR REPLACE FUNCTION public.get_question_bank_full() RETURNS SETOF public.question_bank
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT (public.is_faculty_or_hod(public.current_user_id())
            OR public.user_has_permission(public.current_user_id(), 'publish_quests')) THEN
        RAISE EXCEPTION 'You need permission to publish questions' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.question_bank ORDER BY topic, created_at;
END;
$$;

-- An exam's questions with answers, for the people who set it.
CREATE OR REPLACE FUNCTION public.get_mock_exam_questions_full(p_exam_id uuid) RETURNS SETOF public.mock_exam_questions
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.is_faculty_or_hod(public.current_user_id()) THEN
        RAISE EXCEPTION 'Only faculty can see the answers' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.mock_exam_questions WHERE exam_id = p_exam_id ORDER BY order_index;
END;
$$;

-- ---------------------------------------------------------------------------
-- Readiness, experience and other activity triggers
-- ---------------------------------------------------------------------------

-- Weighted average of five signals. Weights come from the "scoring" settings
-- and are rescaled, so they do not have to add up to 100. A signal the student
-- could not have produced (no sessions held, LeetCode switched off) is left out.
CREATE OR REPLACE FUNCTION public.compute_readiness_score(p_user_id uuid) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_weights    JSONB := public.default_org_settings() -> 'scoring'
                          || COALESCE((SELECT value FROM public.org_settings WHERE key = 'scoring'), '{}'::jsonb);
    v_since      DATE := CURRENT_DATE - 30;
    v_batch      UUID := public.get_user_batch_id(p_user_id);
    v_attendance NUMERIC;
    v_streak     NUMERIC;
    v_tasks      NUMERIC;
    v_accuracy   NUMERIC;
    v_leetcode   NUMERIC;
    v_score      NUMERIC;
BEGIN
    -- Triggers reach this as the owner on behalf of whoever caused the event.
    IF pg_trigger_depth() = 0 THEN PERFORM public.assert_self_or_service(p_user_id); END IF;

    SELECT attendance_pct INTO v_attendance
    FROM public.placement_attendance_summary WHERE user_id = p_user_id AND eligible_sessions > 0;

    SELECT CASE WHEN last_completed_date >= v_since THEN LEAST(current_streak, 30) * 100.0 / 30 END, last_accuracy_rate * 100
    INTO v_streak, v_accuracy
    FROM public.daily_five_streaks WHERE user_id = p_user_id;

    SELECT count(*) FILTER (WHERE completed) * 100.0 / NULLIF(count(*), 0) INTO v_tasks
    FROM public.task_completions WHERE user_id = p_user_id AND task_date >= v_since;

    IF public.feature_enabled('leetcode') THEN
        SELECT r.pct INTO v_leetcode
        FROM (
            SELECT u.id, percent_rank() OVER (ORDER BY ls.total_solved) * 100 AS pct
            FROM public.leetcode_stats ls JOIN public.users u ON lower(u.leetcode_username) = lower(ls.username)
            WHERE u.batch_id = v_batch
        ) r WHERE r.id = p_user_id;
        v_leetcode := COALESCE(v_leetcode, 0);
    END IF;

    SELECT COALESCE(sum(s.value * s.weight) / NULLIF(sum(s.weight), 0), 0) INTO v_score
    FROM (VALUES
        (v_attendance, (v_weights ->> 'session_attendance')::numeric),
        (COALESCE(v_streak, 0), (v_weights ->> 'daily_streak')::numeric),
        (COALESCE(v_tasks, 0), (v_weights ->> 'task_completion')::numeric),
        (COALESCE(v_accuracy, 0), (v_weights ->> 'daily_accuracy')::numeric),
        (v_leetcode, (v_weights ->> 'leetcode')::numeric)
    ) AS s(value, weight)
    WHERE s.value IS NOT NULL;
    v_score := round(LEAST(GREATEST(v_score, 0), 100), 2);

    INSERT INTO public.readiness_scores (user_id, score, computed_at, components_json)
    VALUES (p_user_id, v_score, clock_timestamp(), jsonb_strip_nulls(jsonb_build_object(
        'placement_attendance_pct', round(v_attendance, 2),
        'daily_five_adherence_pct', round(COALESCE(v_streak, 0), 2),
        'task_completion_rate_pct', round(COALESCE(v_tasks, 0), 2),
        'daily_five_accuracy_pct', round(COALESCE(v_accuracy, 0), 2),
        'leetcode_momentum_percentile', round(v_leetcode::numeric, 2)
    )));
    RETURN v_score;
END;
$$;

-- One function serves three tables with different columns. NEW.<column> may only
-- be read inside the branch for the table that has it.
CREATE OR REPLACE FUNCTION public.award_companion_experience() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF TG_TABLE_NAME = 'daily_five_attempts' THEN
        IF NEW.submitted_at IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.submitted_at IS NULL) THEN
            PERFORM public.record_meaningful_experience(NEW.user_id, 'daily_five_submitted', TG_TABLE_NAME::text, NEW.id, 25);
        END IF;
    ELSIF TG_TABLE_NAME = 'task_completions' THEN
        IF NEW.completed AND (TG_OP = 'INSERT' OR NOT OLD.completed) THEN
            PERFORM public.record_meaningful_experience(NEW.user_id, 'quest_completed', TG_TABLE_NAME::text, NEW.id, 20);
        END IF;
    ELSIF TG_TABLE_NAME = 'mock_exam_results' THEN
        IF NEW.reflected_at IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.reflected_at IS NULL) THEN
            PERFORM public.record_meaningful_experience(NEW.student_id, 'assessment_reflected', TG_TABLE_NAME::text, NEW.id, 40);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.audit_submission_verdict() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF OLD.verdict IS DISTINCT FROM NEW.verdict THEN
        INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
        VALUES (
            (SELECT id FROM public.users WHERE id = public.current_user_id()),
            'SUBMISSION_VERDICT_CHANGED', 'code_submissions', NEW.id,
            jsonb_build_object('from', OLD.verdict, 'to', NEW.verdict, 'verified', NEW.is_verified_complete)
        );
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_attendance_schedule() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    INSERT INTO public.notifications (title, message, notification_type, tone, target_audience, created_by, batch_id)
    VALUES ('Attendance scheduled', 'Attendance will be marked on ' || to_char(NEW.date, 'DD Mon YYYY') || '. Team leaders, please be ready.',
            'reminder', 'serious', 'team_leaders', NEW.scheduled_by, NEW.batch_id);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_new_daily_task() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    INSERT INTO public.notifications (title, message, notification_type, tone, target_audience, created_by, batch_id)
    VALUES ('New task: ' || NEW.title, 'A new task is ready for ' || to_char(NEW.date, 'DD Mon YYYY') || '.',
            'alert', 'friendly', 'all', NEW.uploaded_by, NEW.batch_id);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_leetcode_milestone() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_user RECORD;
BEGIN
    -- The first sync goes from 0 to the current total; that is not a milestone.
    IF COALESCE(OLD.total_solved, 0) = 0 OR OLD.total_solved / 50 = NEW.total_solved / 50 THEN RETURN NEW; END IF;
    SELECT name, batch_id INTO v_user FROM public.users WHERE lower(leetcode_username) = lower(NEW.username) LIMIT 1;
    IF FOUND THEN
        INSERT INTO public.notifications (title, message, notification_type, tone, target_audience, batch_id)
        VALUES ('🏆 New milestone', v_user.name || ' has solved ' || NEW.total_solved || ' LeetCode problems!',
                'motivation', 'friendly', 'all', v_user.batch_id);
    END IF;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- LeetCode and eCampus accounts
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_leetcode_username_unified(p_user_id uuid, p_new_username text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_new TEXT := NULLIF(trim(p_new_username), '');
    v_old TEXT;
    v_reg TEXT;
BEGIN
    IF NOT public.is_superadmin(public.current_user_id()) THEN PERFORM public.assert_self_or_service(p_user_id); END IF;
    IF v_new IS NOT NULL AND v_new !~ '^[A-Za-z0-9_-]{1,40}$' THEN
        RAISE EXCEPTION 'This does not look like a LeetCode username' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM public.users WHERE lower(leetcode_username) = lower(v_new) AND id <> p_user_id) THEN
        RAISE EXCEPTION 'Another member already uses this LeetCode username' USING ERRCODE = '23505';
    END IF;
    SELECT leetcode_username, reg_no INTO v_old, v_reg FROM public.users WHERE id = p_user_id;
    UPDATE public.users SET leetcode_username = v_new, updated_at = now() WHERE id = p_user_id;
    UPDATE public.whitelist SET leetcode_username = v_new WHERE reg_no = v_reg;
    IF v_old IS DISTINCT FROM v_new THEN
        DELETE FROM public.leetcode_stats WHERE username = v_old;
    END IF;
    IF v_new IS NOT NULL THEN
        INSERT INTO public.leetcode_stats (username) VALUES (v_new) ON CONFLICT (username) DO NOTHING;
    END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Moderation, lifecycle and scheduled work
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.moderate_collaboration_post(p_post_id uuid, p_hide boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_actor UUID := public.current_user_id();
BEGIN
    IF NOT (public.is_faculty_or_hod(v_actor) OR public.user_has_permission(v_actor, 'moderate_interview_patterns')) THEN
        RAISE EXCEPTION 'Not authorized to moderate the community board' USING ERRCODE = '42501';
    END IF;
    UPDATE public.collaboration_posts
    SET moderation_status = CASE WHEN p_hide THEN 'hidden' ELSE 'approved' END, moderated_by = v_actor, moderated_at = now()
    WHERE id = p_post_id;
END;
$$;

-- Moves batches through their life from their start and end years: onboarding,
-- junior, senior (final year), graduated. Graduates become alumni and lose
-- student-side roles, except that the last superadmin is never removed.
CREATE OR REPLACE FUNCTION public.batch_status_for(p_start_year integer, p_end_year integer) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT CASE
        WHEN CURRENT_DATE >= make_date(p_end_year, m.month, 1) THEN 'graduated'
        WHEN CURRENT_DATE >= make_date(p_end_year - 1, m.month, 1) THEN 'active_senior'
        WHEN CURRENT_DATE >= make_date(p_start_year, m.month, 1) THEN 'active_junior'
        ELSE 'pending_onboarding'
    END
    FROM (SELECT LEAST(GREATEST(COALESCE((public.org_setting('identity', 'academic_year_start_month') #>> '{}')::int, 7), 1), 12) AS month) m;
$$;

-- The status always follows from the years, also right after a batch is created.
CREATE OR REPLACE FUNCTION public.set_batch_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    NEW.status := public.batch_status_for(NEW.start_year, NEW.end_year);
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_batch_status() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_batch RECORD;
    v_next  TEXT;
    v_keep  BOOLEAN;
BEGIN
    FOR v_batch IN SELECT * FROM public.batches ORDER BY start_year FOR UPDATE LOOP
        v_next := public.batch_status_for(v_batch.start_year, v_batch.end_year);
        IF v_batch.status IS DISTINCT FROM v_next THEN
            UPDATE public.batches SET status = v_next, updated_at = now() WHERE id = v_batch.id;
            INSERT INTO public.audit_logs (action, entity_type, entity_id, batch_id, metadata)
            VALUES ('BATCH_STATUS_CHANGED', 'batch', v_batch.id, v_batch.id,
                    jsonb_build_object('batch_code', v_batch.batch_code, 'from', v_batch.status, 'to', v_next));
        END IF;
        CONTINUE WHEN v_next <> 'graduated';

        SELECT NOT EXISTS (
            SELECT 1 FROM public.users u
            WHERE public.is_superadmin(u.id) AND NOT (u.batch_id IS NOT DISTINCT FROM v_batch.id AND u.role_label = 'Student')
        ) INTO v_keep;
        IF v_keep THEN
            INSERT INTO public.audit_logs (action, entity_type, entity_id, batch_id, metadata)
            SELECT 'SUPERADMIN_KEPT_AFTER_GRADUATION', 'users', id, v_batch.id, '{"reason": "no successor appointed"}'::jsonb
            FROM public.users WHERE batch_id = v_batch.id AND role_label = 'Student' AND public.is_superadmin(id);
        END IF;
        UPDATE public.users
        SET role_label = 'Alumni', updated_at = now(),
            roles = roles || jsonb_build_object('isStudent', false, 'isCoordinator', false, 'isTeamLeader', false,
                                                'isPlacementRep', v_keep AND public.is_superadmin(id))
        WHERE batch_id = v_batch.id AND role_label = 'Student';
        UPDATE public.whitelist SET role_label = 'Alumni' WHERE batch_id = v_batch.id AND role_label = 'Student';
        DELETE FROM public.user_permissions up USING public.users u
        WHERE u.id = up.user_id AND u.batch_id = v_batch.id AND u.role_label = 'Alumni' AND NOT public.is_superadmin(u.id);
    END LOOP;
END;
$$;
COMMENT ON FUNCTION public.rotate_batch_status() IS 'Idempotent. Derives every batch status from its years and the configured start of the academic year.';

CREATE OR REPLACE FUNCTION public.send_birthday_notifications() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_title TEXT := public.org_setting('messages', 'birthday_title') #>> '{}';
    v_body  TEXT := public.org_setting('messages', 'birthday_message') #>> '{}';
    v_app   TEXT := public.org_setting('branding', 'app_name') #>> '{}';
    v_user  RECORD;
    v_first TEXT;
    v_count INTEGER := 0;
BEGIN
    IF NOT public.feature_enabled('birthdays') THEN RETURN 0; END IF;
    FOR v_user IN
        SELECT u.id, u.name, u.batch_id, u.show_birthday_publicly FROM public.users u
        WHERE to_char(u.dob, 'MMDD') = to_char(CURRENT_DATE, 'MMDD')
          AND NOT EXISTS (
              SELECT 1 FROM public.notifications n
              WHERE n.notification_type = 'birthday' AND n.target_user_id = u.id AND n.generated_at::date = CURRENT_DATE)
    LOOP
        v_first := split_part(v_user.name, ' ', 1);
        INSERT INTO public.notifications (title, message, notification_type, tone, target_audience, target_user_id, created_by, valid_until)
        VALUES (replace(replace(v_title, '{first_name}', v_first), '{app_name}', v_app),
                replace(replace(v_body, '{first_name}', v_first), '{app_name}', v_app),
                'birthday', 'friendly', 'user', v_user.id, v_user.id, CURRENT_DATE + 1);
        IF v_user.show_birthday_publicly THEN
            INSERT INTO public.notifications (title, message, notification_type, tone, target_audience, batch_id, created_by, valid_until)
            VALUES ('🎉 Today''s birthday', v_first || ' is celebrating a birthday today!',
                    'birthday', 'friendly', 'all', v_user.batch_id, v_user.id, CURRENT_DATE + 1);
        END IF;
        v_count := v_count + 1;
    END LOOP;
    RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.run_daily_maintenance() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_user      RECORD;
    v_scores    INTEGER := 0;
    v_exams     INTEGER := 0;
    v_birthdays INTEGER;
BEGIN
    IF NOT public.is_service_context() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    DELETE FROM public.otp_rate_log WHERE sent_at < now() - INTERVAL '24 hours';
    v_birthdays := public.send_birthday_notifications();
    IF public.feature_enabled('mock_exams') THEN v_exams := public.generate_weekly_mock_exams(); END IF;
    FOR v_user IN
        SELECT u.id FROM public.users u JOIN public.batches b ON b.id = u.batch_id
        WHERE u.role_label = 'Student' AND b.status IN ('active_junior', 'active_senior')
    LOOP
        PERFORM public.compute_readiness_score(v_user.id);
        v_scores := v_scores + 1;
    END LOOP;
    -- One score per day is enough for the trend charts; keep the recent detail.
    DELETE FROM public.readiness_scores r
    WHERE r.computed_at < now() - INTERVAL '30 days'
      AND EXISTS (SELECT 1 FROM public.readiness_scores newer
                  WHERE newer.user_id = r.user_id AND newer.computed_at::date = r.computed_at::date AND newer.computed_at > r.computed_at);
    RETURN jsonb_build_object('readiness_scores_computed', v_scores, 'birthday_notifications', v_birthdays, 'mock_exams_created', v_exams);
END;
$$;

-- ---------------------------------------------------------------------------
-- Lookups
-- ---------------------------------------------------------------------------

-- Names for bylines (articles, community posts). Members cannot read each
-- other's profiles, which also hold dates of birth and email addresses.
CREATE OR REPLACE FUNCTION public.get_people(p_ids uuid[]) RETURNS TABLE (
    id uuid, name text, role_label text, avatar_url text, current_role_title text, current_company text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT u.id, u.name, u.role_label, u.avatar_url, u.current_role_title, u.current_company
    FROM public.users u
    WHERE u.id = ANY (p_ids[1:500])
      AND EXISTS (SELECT 1 FROM public.users me WHERE me.id = public.current_user_id());
$$;

-- Staff who can be chosen as mentors.
CREATE OR REPLACE FUNCTION public.list_mentors() RETURNS TABLE (id uuid, name text, role_label text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT u.id, u.name, u.role_label
    FROM public.users u
    WHERE u.role_label IN ('Faculty', 'HOD')
      AND (public.is_faculty_or_hod(public.current_user_id()) OR public.user_has_permission(public.current_user_id(), 'configure_teams'))
    ORDER BY u.name;
$$;

-- ---------------------------------------------------------------------------
-- First-time setup and recovery (server only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.superadmin_exists() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM public.users WHERE COALESCE((roles ->> 'isPlacementRep')::boolean, false));
$$;

-- Makes a person superadmin by email, adding them to the roster if needed. They
-- get the role now if they have signed in before, otherwise at first sign-in.
-- From the server: ./placement.sh superadmin person@example.edu "Full Name"
CREATE OR REPLACE FUNCTION public.grant_superadmin_by_email(p_email text, p_name text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_email   TEXT := lower(trim(p_email));
    v_roster  TEXT;
    v_user_id UUID;
BEGIN
    IF NOT public.is_service_context() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = '22023'; END IF;

    SELECT whitelist_email INTO v_roster FROM public.whitelist_email_aliases WHERE email = v_email;
    IF v_roster IS NULL THEN
        INSERT INTO public.whitelist (email, personal_email, name, role_label, roles, batch)
        VALUES (v_email, v_email, COALESCE(NULLIF(trim(p_name), ''), split_part(v_email, '@', 1)), 'Student', '{"isPlacementRep": true}'::jsonb, '')
        RETURNING email INTO v_roster;
    ELSE
        UPDATE public.whitelist SET roles = COALESCE(roles, '{}'::jsonb) || '{"isPlacementRep": true}'::jsonb WHERE email = v_roster;
    END IF;

    SELECT u.id INTO v_user_id
    FROM public.users u LEFT JOIN public.user_auth_identities i ON i.user_id = u.id
    WHERE lower(u.email) = v_email OR lower(i.email) = v_email LIMIT 1;
    IF v_user_id IS NOT NULL THEN
        UPDATE public.users SET roles = roles || '{"isPlacementRep": true}'::jsonb, updated_at = now() WHERE id = v_user_id;
    END IF;
    INSERT INTO public.audit_logs (action, entity_type, entity_id, metadata)
    VALUES ('SUPERADMIN_GRANTED_FROM_SERVER', 'users', v_user_id, jsonb_build_object('email', v_email));
    RETURN CASE WHEN v_user_id IS NULL THEN 'pending_first_sign_in' ELSE 'active' END;
END;
$$;

-- ---------------------------------------------------------------------------
-- Unchanged building blocks
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._ecampus_encryption_key() RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = public
    AS $$
    SELECT current_setting('app.ecampus_encryption_key', true);
$$;

CREATE OR REPLACE FUNCTION public._flag_leetcode_anomaly() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = public
    AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.total_solved IS NOT NULL
       AND NEW.total_solved - OLD.total_solved > 50
       AND NEW.last_updated - OLD.last_updated < INTERVAL '2 days' THEN
        NEW.flagged := true;
        NEW.flag_reason := format(
            'Jumped from %s to %s solved (+%s) between %s and %s',
            OLD.total_solved, NEW.total_solved, NEW.total_solved - OLD.total_solved,
            OLD.last_updated, NEW.last_updated
        );
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_weekly_mock_exams(p_week_start date DEFAULT (date_trunc('week'::text, now()))::date) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_blueprint RECORD;
  v_sequence INTEGER;
  v_exam_id UUID;
  v_key TEXT;
  v_created INTEGER := 0;
BEGIN
  FOR v_blueprint IN SELECT * FROM public.assessment_blueprints WHERE active LOOP
    FOR v_sequence IN 1..v_blueprint.exams_per_week LOOP
      v_key := v_blueprint.id::text || ':' || p_week_start::text || ':' || v_sequence::text;
      IF EXISTS (SELECT 1 FROM public.mock_exams WHERE automation_key = v_key) THEN CONTINUE; END IF;

      INSERT INTO public.mock_exams(
        title, description, duration_minutes, total_marks, exam_date,
        batch_id, created_by, automation_key, generated_from_blueprint, auto_generated
      ) VALUES (
        v_blueprint.title_prefix || ' · ' || to_char(p_week_start, 'DD Mon') ||
          CASE WHEN v_blueprint.exams_per_week > 1 THEN ' · ' || v_sequence ELSE '' END,
        'Automatically assembled from the faculty-approved question bank blueprint. Reflect after submission to turn the score into a next step.',
        v_blueprint.duration_minutes,
        v_blueprint.question_count,
        (p_week_start + (v_blueprint.publish_weekday - 1) + ((v_sequence - 1) * 3))::timestamp + time '09:00',
        v_blueprint.batch_id,
        v_blueprint.owner_faculty_id,
        v_key,
        v_blueprint.id,
        true
      ) RETURNING id INTO v_exam_id;

      INSERT INTO public.mock_exam_questions(
        exam_id, question_text, option_a, option_b, option_c, option_d,
        correct_option, marks, order_index
      )
      SELECT v_exam_id, q.question_text,
        q.options->>0, q.options->>1, q.options->>2, q.options->>3,
        chr(65 + q.correct_option), 1,
        row_number() OVER (ORDER BY md5(q.id::text || v_key)) - 1
      FROM public.question_bank q
      WHERE q.is_active
        AND (cardinality(v_blueprint.topics) = 0 OR q.topic = ANY(v_blueprint.topics))
      ORDER BY md5(q.id::text || v_key)
      LIMIT v_blueprint.question_count;

      UPDATE public.mock_exams
      SET total_marks = (SELECT count(*) FROM public.mock_exam_questions WHERE exam_id = v_exam_id)
      WHERE id = v_exam_id;
      v_created := v_created + 1;
    END LOOP;
  END LOOP;
  RETURN v_created;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_daily_five_questions(p_user_id uuid) RETURNS TABLE(id uuid, question_text text, options jsonb, topic text, difficulty text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_actor UUID := public.current_user_id();
  v_attempt public.daily_five_attempts%ROWTYPE;
  v_question_ids UUID[];
  v_seed FLOAT;
  v_accuracy NUMERIC;
  v_difficulty TEXT;
BEGIN
  IF auth.uid() IS NULL OR v_actor IS NULL OR v_actor <> p_user_id THEN
    RAISE EXCEPTION 'Not authenticated as this student';
  END IF;

  SELECT * INTO v_attempt FROM public.daily_five_attempts
  WHERE user_id = v_actor AND attempt_date = CURRENT_DATE;
  IF FOUND THEN
    IF v_attempt.submitted_at IS NOT NULL THEN RAISE EXCEPTION 'Already completed today''s Daily Five'; END IF;
    RETURN QUERY SELECT q.id, q.question_text, q.options, q.topic, q.difficulty
      FROM public.question_bank q WHERE q.id = ANY(v_attempt.question_ids)
      ORDER BY array_position(v_attempt.question_ids, q.id);
    RETURN;
  END IF;

  -- The level follows how many the student got right lately.
  SELECT avg(accuracy_rate) INTO v_accuracy FROM (
    SELECT accuracy_rate FROM public.daily_five_attempts
    WHERE user_id = v_actor AND submitted_at IS NOT NULL ORDER BY attempt_date DESC LIMIT 5) lately;
  v_difficulty := CASE WHEN COALESCE(v_accuracy, 0) < 0.55 THEN 'easy'
                       WHEN v_accuracy < 0.85 THEN 'medium' ELSE 'hard' END;
  v_seed := (('x' || substr(md5(v_actor::TEXT || CURRENT_DATE::TEXT), 1, 8))::bit(32)::BIGINT::FLOAT / 2147483647.0) - 1.0;
  PERFORM setseed(v_seed);

  -- Up to two that were wrong before, then new ones from different topics.
  SELECT array_agg(due.id) INTO v_question_ids FROM (
    SELECT q.id FROM public.sprint_revisit_queue r JOIN public.question_bank q ON q.id = r.question_id AND q.is_active
    WHERE r.user_id = v_actor AND r.resolved_at IS NULL AND r.due_on <= CURRENT_DATE
    ORDER BY r.due_on, r.added_at LIMIT 2
  ) due;
  v_question_ids := COALESCE(v_question_ids, '{}');
  SELECT v_question_ids || COALESCE(array_agg(fresh.id), '{}') INTO v_question_ids FROM (
    SELECT ranked.id FROM (
      SELECT q.id, row_number() OVER (PARTITION BY q.topic
               ORDER BY q.id IN (SELECT * FROM public.recent_question_ids(v_actor)), (q.difficulty = v_difficulty) DESC, random()) AS place
      FROM public.question_bank q WHERE q.is_active AND q.id <> ALL (v_question_ids)
    ) ranked
    ORDER BY ranked.place, random()
    LIMIT 5 - cardinality(v_question_ids)
  ) fresh;
  IF COALESCE(array_length(v_question_ids, 1), 0) < 5 THEN
    RAISE EXCEPTION 'At least five active questions are required';
  END IF;

  INSERT INTO public.daily_five_attempts(user_id, attempt_date, question_ids, started_at)
  VALUES (v_actor, CURRENT_DATE, v_question_ids, now());
  RETURN QUERY SELECT q.id, q.question_text, q.options, q.topic, q.difficulty
    FROM public.question_bank q WHERE q.id = ANY(v_question_ids)
    ORDER BY array_position(v_question_ids, q.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_ecampus_password(p_reg_no text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
    v_user_id UUID;
    v_encrypted BYTEA;
BEGIN
    SELECT id INTO v_user_id FROM users WHERE reg_no = p_reg_no;
    IF v_user_id IS NULL THEN RETURN NULL; END IF;

    SELECT encrypted_password INTO v_encrypted FROM user_ecampus_credentials WHERE user_id = v_user_id;
    IF v_encrypted IS NULL THEN RETURN NULL; END IF;

    RETURN extensions.pgp_sym_decrypt(v_encrypted, _ecampus_encryption_key());
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_juniors() RETURNS TABLE(junior_user_id uuid, junior_name text, junior_reg_no text, junior_email text, junior_linkedin_url text, junior_current_company text, junior_current_role_title text, assigned_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = public
    AS $$
  SELECT
    u.id,
    u.name,
    u.reg_no,
    u.email,
    u.linkedin_url,
    u.current_company,
    u.current_role_title,
    lm.assigned_at
  FROM public.lineage_map lm
  JOIN public.users u ON u.id = lm.student_id
  WHERE lm.senior_user_id = public.current_user_id();
$$;

CREATE OR REPLACE FUNCTION public.get_my_lineage() RETURNS TABLE(senior_user_id uuid, senior_name text, senior_reg_no text, senior_avatar_url text, senior_current_company text, senior_current_role_title text, senior_linkedin_url text, senior_email text, senior_mentorship_open boolean, senior_quote text, assigned_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = public
    AS $$
  SELECT
    senior.id,
    senior.name,
    senior.reg_no,
    senior.avatar_url,
    senior.current_company,
    senior.current_role_title,
    senior.linkedin_url,
    senior.email,
    senior.mentorship_open,
    lineage.senior_quote,
    lineage.assigned_at
  FROM public.lineage_map lineage
  JOIN public.users senior ON senior.id = lineage.senior_user_id
  WHERE lineage.student_id = public.current_user_id();
$$;

CREATE OR REPLACE FUNCTION public.increment_daily_five_streak(p_user_id uuid, p_accuracy_rate numeric) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
    v_rec           daily_five_streaks%ROWTYPE;
    v_current_month TEXT := TO_CHAR(NOW(), 'YYYY-MM');
BEGIN
    INSERT INTO daily_five_streaks (user_id, current_streak, longest_streak, freezes_remaining, freezes_reset_month, last_completed_date, last_accuracy_rate)
    VALUES (p_user_id, 0, 0, 2, v_current_month, NULL, NULL)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_rec FROM daily_five_streaks WHERE user_id = p_user_id;

    IF v_rec.freezes_reset_month <> v_current_month THEN
        v_rec.freezes_remaining := 2;
        v_rec.freezes_reset_month := v_current_month;
    END IF;

    IF v_rec.last_completed_date IS NULL OR v_rec.last_completed_date = CURRENT_DATE - 1 THEN
        v_rec.current_streak := v_rec.current_streak + 1;
    ELSIF v_rec.last_completed_date = CURRENT_DATE THEN
        NULL;
    ELSE
        v_rec.current_streak := 1;
    END IF;

    v_rec.longest_streak := GREATEST(v_rec.longest_streak, v_rec.current_streak);
    v_rec.last_completed_date := CURRENT_DATE;
    v_rec.last_accuracy_rate := p_accuracy_rate;
    v_rec.updated_at := NOW();

    UPDATE daily_five_streaks SET
        current_streak = v_rec.current_streak, longest_streak = v_rec.longest_streak,
        freezes_remaining = v_rec.freezes_remaining, freezes_reset_month = v_rec.freezes_reset_month,
        last_completed_date = v_rec.last_completed_date, last_accuracy_rate = v_rec.last_accuracy_rate,
        updated_at = v_rec.updated_at
    WHERE user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_date_scheduled(check_date date) RETURNS boolean
    LANGUAGE plpgsql STABLE
    SET search_path = public
    AS $$
BEGIN
    RETURN EXISTS (SELECT 1 FROM scheduled_attendance_dates WHERE date = check_date);
END;
$$;

CREATE OR REPLACE FUNCTION public.knowledge_semantic_search(query_embedding public.vector, match_threshold double precision DEFAULT 0.5, match_count integer DEFAULT 5) RETURNS TABLE(id uuid, article_id uuid, chunk_text text, title text, similarity double precision)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = public
    AS $$
    SELECT ke.id, ke.article_id, ke.chunk_text, kba.title, 1 - (ke.embedding <=> query_embedding) AS similarity
    FROM knowledge_embeddings ke
    JOIN knowledge_brain_articles kba ON kba.id = ke.article_id AND kba.approval_status = 'approved'
    WHERE ke.embedding IS NOT NULL AND (1 - (ke.embedding <=> query_embedding)) >= match_threshold
    ORDER BY ke.embedding <=> query_embedding
    LIMIT match_count;
$$;

CREATE OR REPLACE FUNCTION public.recompute_readiness_after_activity() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
    v_user_id UUID;
BEGIN
    IF TG_TABLE_NAME = 'leetcode_stats' THEN
        SELECT id INTO v_user_id FROM public.users
        WHERE lower(leetcode_username) = lower(NEW.username) LIMIT 1;
    ELSE
        v_user_id := NEW.user_id;
    END IF;
    IF v_user_id IS NOT NULL THEN PERFORM public.compute_readiness_score(v_user_id); END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_meaningful_experience(p_user_id uuid, p_event_key text, p_source_type text, p_source_id uuid, p_xp integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_inserted INTEGER;
BEGIN
  INSERT INTO public.experience_events(user_id, event_key, source_type, source_id, xp)
  VALUES (p_user_id, p_event_key, p_source_type, p_source_id, p_xp)
  ON CONFLICT (user_id, event_key, source_type, source_id) DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN RETURN; END IF;

  INSERT INTO public.user_experience(user_id, lifetime_xp, level, last_meaningful_action_at)
  VALUES (p_user_id, p_xp, floor(sqrt(p_xp::numeric / 100))::integer + 1, now())
  ON CONFLICT (user_id) DO UPDATE SET
    lifetime_xp = public.user_experience.lifetime_xp + EXCLUDED.lifetime_xp,
    level = floor(sqrt((public.user_experience.lifetime_xp + EXCLUDED.lifetime_xp)::numeric / 100))::integer + 1,
    last_meaningful_action_at = now(),
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.refresh_readiness_dimensions() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_components JSONB := NEW.components_json;
  v_computed TIMESTAMPTZ := NEW.computed_at;
BEGIN
  INSERT INTO public.readiness_dimension_scores(
    user_id, dimension, score, confidence, evidence_count,
    evidence_fresh_at, algorithm_version, evidence, computed_at
  )
  SELECT NEW.user_id, dimension, score, confidence, evidence_count,
    CASE WHEN evidence_count > 0 THEN v_computed ELSE NULL END,
    'v2', evidence, v_computed
  FROM (VALUES
    ('aptitude_reasoning',
      (COALESCE((v_components->>'daily_five_accuracy_pct')::numeric, 0) * .60 + COALESCE((v_components->>'daily_five_adherence_pct')::numeric, 0) * .40),
      'medium', 2, jsonb_build_array('daily_five_accuracy_pct', 'daily_five_adherence_pct')),
    ('coding_problem_solving',
      COALESCE((v_components->>'leetcode_momentum_percentile')::numeric, 0),
      CASE WHEN v_components ? 'leetcode_momentum_percentile' THEN 'medium' ELSE 'low' END,
      CASE WHEN v_components ? 'leetcode_momentum_percentile' THEN 1 ELSE 0 END,
      CASE WHEN v_components ? 'leetcode_momentum_percentile' THEN jsonb_build_array('leetcode_momentum_percentile') ELSE '[]'::jsonb END),
    ('core_computer_science',
      COALESCE((v_components->>'task_completion_rate_pct')::numeric, 0),
      CASE WHEN v_components ? 'task_completion_rate_pct' THEN 'low' ELSE 'low' END,
      CASE WHEN v_components ? 'task_completion_rate_pct' THEN 1 ELSE 0 END,
      CASE WHEN v_components ? 'task_completion_rate_pct' THEN jsonb_build_array('quest_completion_rate_pct') ELSE '[]'::jsonb END),
    ('assessment_performance',
      COALESCE((v_components->>'daily_five_accuracy_pct')::numeric, 0),
      CASE WHEN v_components ? 'daily_five_accuracy_pct' THEN 'medium' ELSE 'low' END,
      CASE WHEN v_components ? 'daily_five_accuracy_pct' THEN 1 ELSE 0 END,
      CASE WHEN v_components ? 'daily_five_accuracy_pct' THEN jsonb_build_array('daily_five_accuracy_pct') ELSE '[]'::jsonb END),
    ('communication_interview', 0::numeric, 'low', 0, '[]'::jsonb),
    ('portfolio_project', 0::numeric, 'low', 0, '[]'::jsonb)
  ) AS dimensions(dimension, score, confidence, evidence_count, evidence)
  ON CONFLICT (user_id, dimension, algorithm_version) DO UPDATE SET
    score = EXCLUDED.score,
    confidence = EXCLUDED.confidence,
    evidence_count = EXCLUDED.evidence_count,
    evidence_fresh_at = EXCLUDED.evidence_fresh_at,
    evidence = EXCLUDED.evidence,
    computed_at = EXCLUDED.computed_at;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_daily_five_streak_violation(p_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
BEGIN
    IF public.current_user_id() IS NULL OR public.current_user_id() != p_user_id THEN
        RAISE EXCEPTION 'Not authenticated as this user';
    END IF;
    UPDATE daily_five_streaks SET current_streak = 0 WHERE user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_ecampus_password(p_password text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
    v_key TEXT := _ecampus_encryption_key();
BEGIN
    IF public.current_user_id() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    IF p_password IS NULL OR btrim(p_password) = '' THEN
        DELETE FROM user_ecampus_credentials WHERE user_id = public.current_user_id();
        UPDATE users SET ecampus_password_set = false WHERE id = public.current_user_id();
        RETURN;
    END IF;

    IF v_key IS NULL OR v_key = '' THEN
        RAISE EXCEPTION 'eCampus encryption key is not configured on this database';
    END IF;

    INSERT INTO user_ecampus_credentials (user_id, encrypted_password, updated_at)
    VALUES (public.current_user_id(), extensions.pgp_sym_encrypt(btrim(p_password), v_key), now())
    ON CONFLICT (user_id) DO UPDATE SET encrypted_password = EXCLUDED.encrypted_password, updated_at = now();

    UPDATE users SET ecampus_password_set = true WHERE id = public.current_user_id();
END;
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = public
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Keeps the list of mistakes. A wrong answer puts the question on it. A right one
-- brings it back once more after four days, and then takes it off. Returns
-- whether the question had been wrong before.
CREATE OR REPLACE FUNCTION public.note_answer(p_user_id uuid, p_question_id uuid, p_correct boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF p_correct THEN
        UPDATE public.sprint_revisit_queue
        SET resolved_at = CASE WHEN stage = 1 THEN now() END, stage = 1, due_on = CURRENT_DATE + 4
        WHERE user_id = p_user_id AND question_id = p_question_id AND resolved_at IS NULL AND (stage = 0 OR due_on <= CURRENT_DATE);
        RETURN FOUND;
    END IF;
    INSERT INTO public.sprint_revisit_queue (user_id, question_id, topic, due_on)
    SELECT p_user_id, q.id, q.topic, CURRENT_DATE + 1 FROM public.question_bank q WHERE q.id = p_question_id
    ON CONFLICT (user_id, question_id) WHERE resolved_at IS NULL DO UPDATE SET stage = 0, due_on = CURRENT_DATE + 1;
    RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.recent_question_ids(p_user_id uuid) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT unnest(question_ids) FROM public.daily_five_attempts WHERE user_id = p_user_id AND attempt_date > CURRENT_DATE - 60
    UNION SELECT unnest(question_ids) FROM public.sprint_attempts WHERE user_id = p_user_id AND started_at > now() - INTERVAL '60 days';
$$;

-- The caller's own practice: mistakes that wait, and how each topic goes.
CREATE OR REPLACE FUNCTION public.get_practice_overview() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    WITH me AS (SELECT public.current_user_id() AS id), answered AS (
        SELECT q.topic, (a.answers ->> q.id::text) = q.correct_option::text AS correct
        FROM (
            SELECT question_ids, answers FROM public.daily_five_attempts, me WHERE user_id = me.id AND submitted_at > now() - INTERVAL '60 days'
            UNION ALL
            SELECT question_ids, answers FROM public.sprint_attempts, me WHERE user_id = me.id AND submitted_at > now() - INTERVAL '60 days' AND answers IS NOT NULL
        ) a CROSS JOIN LATERAL unnest(a.question_ids) AS qid JOIN public.question_bank q ON q.id = qid
    )
    SELECT jsonb_build_object(
        'mistakes', (SELECT count(*) FROM public.sprint_revisit_queue r JOIN public.question_bank q ON q.id = r.question_id AND q.is_active, me
                     WHERE r.user_id = me.id AND r.resolved_at IS NULL AND (r.stage = 0 OR r.due_on <= CURRENT_DATE)),
        'topics', COALESCE((SELECT jsonb_agg(jsonb_build_object('topic', b.topic, 'answered', COALESCE(t.answered, 0), 'correct', COALESCE(t.correct, 0)) ORDER BY b.topic)
            FROM (SELECT DISTINCT topic FROM public.question_bank WHERE is_active) b
            LEFT JOIN (SELECT topic, count(*) AS answered, count(*) FILTER (WHERE correct) AS correct FROM answered GROUP BY topic) t USING (topic)), '[]'::jsonb));
$$;

-- Questions of a finished sprint with the right answers, for its owner.
CREATE OR REPLACE FUNCTION public.get_sprint_review(p_attempt_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', q.id, 'question_text', q.question_text, 'options', q.options, 'correct_option', q.correct_option,
        'selected_option', CASE WHEN a.answers ->> q.id::text ~ '^[0-3]$' THEN (a.answers ->> q.id::text)::integer END,
        'topic', q.topic, 'difficulty', q.difficulty) ORDER BY array_position(a.question_ids, q.id)), '[]'::jsonb)
    FROM public.sprint_attempts a JOIN public.question_bank q ON q.id = ANY (a.question_ids)
    WHERE a.id = p_attempt_id AND a.user_id = public.current_user_id() AND a.submitted_at IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.start_adaptive_sprint(p_user_id uuid, p_domain text, p_duration_minutes smallint) RETURNS TABLE(id uuid, question_text text, options jsonb, topic text, difficulty text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_question_count INTEGER;
  v_revisit_ids UUID[];
  v_remaining INTEGER;
  v_question_ids UUID[];
  v_attempt_id UUID;
  v_accuracy NUMERIC;
  v_easy NUMERIC; v_medium NUMERIC; v_hard NUMERIC;
BEGIN
  IF public.current_user_id() IS NULL OR public.current_user_id() != p_user_id THEN
    RAISE EXCEPTION 'Not authenticated as this user';
  END IF;
  IF p_duration_minutes NOT IN (5, 10, 20) THEN
    RAISE EXCEPTION 'duration_minutes must be 5, 10, or 20';
  END IF;

  v_question_count := CASE p_duration_minutes WHEN 5 THEN 5 WHEN 10 THEN 10 ELSE 18 END;

  -- Questions that were wrong before come back: at most half of a sprint, or all
  -- of it when the student asks for their mistakes (domain 'mistakes').
  SELECT array_agg(sub.id) INTO v_revisit_ids FROM (
    SELECT q.id
    FROM public.sprint_revisit_queue rq
    JOIN public.question_bank q ON q.id = rq.question_id AND q.is_active
    WHERE rq.user_id = p_user_id AND rq.resolved_at IS NULL
      AND (rq.due_on <= CURRENT_DATE OR (p_domain = 'mistakes' AND rq.stage = 0))
      AND (p_domain IS NULL OR p_domain = 'mistakes' OR q.topic = p_domain)
    ORDER BY rq.due_on, rq.added_at
    LIMIT CASE WHEN p_domain = 'mistakes' THEN v_question_count ELSE v_question_count / 2 END
  ) sub;
  v_revisit_ids := COALESCE(v_revisit_ids, '{}');

  IF p_domain IS DISTINCT FROM 'mistakes' THEN
    v_remaining := v_question_count - cardinality(v_revisit_ids);
    -- The mix of levels follows the last sprints, so a sprint is neither too
    -- easy nor hopeless. Weights are the chance of each level to be picked.
    SELECT avg(accuracy_rate) INTO v_accuracy FROM (
      SELECT accuracy_rate FROM public.sprint_attempts
      WHERE user_id = p_user_id AND submitted_at IS NOT NULL AND (p_domain IS NULL OR domain = p_domain)
      ORDER BY submitted_at DESC LIMIT 5) lately;
    SELECT w.easy, w.medium, w.hard INTO v_easy, v_medium, v_hard FROM (VALUES
      (0.55, 6, 3, 1), (0.8, 2, 5, 3), (1.01, 1, 3, 6)) AS w(below, easy, medium, hard)
    WHERE COALESCE(v_accuracy, 0.5) < w.below ORDER BY w.below LIMIT 1;

    SELECT array_agg(sub.id) INTO v_question_ids FROM (
      SELECT q.id
      FROM public.question_bank q
      WHERE q.is_active AND (p_domain IS NULL OR q.topic = p_domain) AND q.id <> ALL (v_revisit_ids)
      ORDER BY q.id IN (SELECT * FROM public.recent_question_ids(p_user_id)),
               -ln(1 - random()) / CASE q.difficulty WHEN 'easy' THEN v_easy WHEN 'medium' THEN v_medium ELSE v_hard END
      LIMIT v_remaining
    ) sub;
  END IF;

  SELECT array_agg(q.id ORDER BY CASE q.difficulty WHEN 'easy' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, random()) INTO v_question_ids
  FROM public.question_bank q WHERE q.id = ANY (v_revisit_ids || COALESCE(v_question_ids, '{}'));

  IF v_question_ids IS NULL OR array_length(v_question_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'No active questions found for this domain';
  END IF;

  INSERT INTO public.sprint_attempts (user_id, domain, duration_minutes, question_ids)
  VALUES (p_user_id, p_domain, p_duration_minutes, v_question_ids)
  RETURNING sprint_attempts.id INTO v_attempt_id;

  RETURN QUERY
    SELECT q.id, q.question_text, q.options, q.topic, q.difficulty
    FROM public.question_bank q
    WHERE q.id = ANY(v_question_ids)
    ORDER BY array_position(v_question_ids, q.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.start_mock_exam(p_exam_id uuid) RETURNS TABLE(result_id uuid, session_token uuid, started_at timestamp with time zone, duration_minutes integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_student UUID := public.current_user_id();
  v_existing public.mock_exam_results%ROWTYPE;
  v_exam public.mock_exams%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR v_student IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_exam FROM public.mock_exams WHERE id = p_exam_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exam not found'; END IF;
  IF v_exam.batch_id IS NOT NULL AND v_exam.batch_id <> public.get_user_batch_id(v_student) THEN
    RAISE EXCEPTION 'Exam belongs to another batch';
  END IF;
  IF v_exam.exam_date IS NOT NULL AND v_exam.exam_date > now() THEN RAISE EXCEPTION 'Exam is not open yet'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.mock_exam_questions WHERE exam_id = p_exam_id) THEN
    RAISE EXCEPTION 'Exam has no reviewed questions';
  END IF;

  SELECT * INTO v_existing FROM public.mock_exam_results
  WHERE exam_id = p_exam_id AND student_id = v_student;
  IF FOUND AND v_existing.status IN ('submitted', 'auto_submitted') THEN RAISE EXCEPTION 'Already submitted'; END IF;
  IF FOUND THEN
    RETURN QUERY SELECT v_existing.id, v_existing.session_token, v_existing.started_at, v_exam.duration_minutes;
    RETURN;
  END IF;

  INSERT INTO public.mock_exam_results(exam_id, student_id, session_token, started_at, status)
  VALUES (p_exam_id, v_student, gen_random_uuid(), now(), 'in_progress')
  RETURNING * INTO v_existing;
  RETURN QUERY SELECT v_existing.id, v_existing.session_token, v_existing.started_at, v_exam.duration_minutes;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_adaptive_sprint(p_user_id uuid, p_attempt_id uuid, p_answers jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_attempt public.sprint_attempts%ROWTYPE;
  v_question RECORD;
  v_student_answer INTEGER;
  v_correct_count INTEGER := 0;
  v_total INTEGER := 0;
  v_easy_correct INTEGER := 0; v_easy_total INTEGER := 0;
  v_medium_correct INTEGER := 0; v_medium_total INTEGER := 0;
  v_hard_correct INTEGER := 0; v_hard_total INTEGER := 0;
  v_resolved_count INTEGER := 0;
  v_accuracy NUMERIC;
BEGIN
  IF public.current_user_id() IS NULL OR public.current_user_id() != p_user_id THEN
    RAISE EXCEPTION 'Not authenticated as this user';
  END IF;

  SELECT * INTO v_attempt FROM public.sprint_attempts
  WHERE id = p_attempt_id AND user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sprint attempt not found';
  END IF;
  IF v_attempt.submitted_at IS NOT NULL THEN
    RAISE EXCEPTION 'This sprint was already submitted';
  END IF;

  FOR v_question IN
    SELECT id, correct_option, difficulty FROM public.question_bank WHERE id = ANY(v_attempt.question_ids)
  LOOP
    v_total := v_total + 1;
    v_student_answer := (p_answers ->> v_question.id::TEXT)::INTEGER;
    IF v_student_answer IS NOT NULL AND v_student_answer = v_question.correct_option THEN
      v_correct_count := v_correct_count + 1;
      IF v_question.difficulty = 'easy' THEN v_easy_correct := v_easy_correct + 1;
      ELSIF v_question.difficulty = 'medium' THEN v_medium_correct := v_medium_correct + 1;
      ELSE v_hard_correct := v_hard_correct + 1; END IF;

      IF public.note_answer(p_user_id, v_question.id, true) THEN v_resolved_count := v_resolved_count + 1; END IF;
    ELSE
      PERFORM public.note_answer(p_user_id, v_question.id, false);
    END IF;

    IF v_question.difficulty = 'easy' THEN v_easy_total := v_easy_total + 1;
    ELSIF v_question.difficulty = 'medium' THEN v_medium_total := v_medium_total + 1;
    ELSE v_hard_total := v_hard_total + 1; END IF;
  END LOOP;

  v_accuracy := CASE WHEN v_total > 0 THEN v_correct_count::NUMERIC / v_total ELSE 0 END;

  UPDATE public.sprint_attempts SET
    submitted_at = now(), correct_count = v_correct_count, total_questions = v_total, accuracy_rate = v_accuracy, answers = p_answers
  WHERE id = p_attempt_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (p_user_id, 'ADAPTIVE_SPRINT_COMPLETED', 'sprint_attempts', p_attempt_id,
          jsonb_build_object('accuracy_rate', v_accuracy, 'correct_count', v_correct_count, 'total_questions', v_total));

  RETURN jsonb_build_object(
    'correct_count', v_correct_count,
    'total_questions', v_total,
    'accuracy_rate', v_accuracy,
    'resolved_revisit_count', v_resolved_count,
    'by_difficulty', jsonb_build_object(
      'easy', jsonb_build_object('correct', v_easy_correct, 'total', v_easy_total),
      'medium', jsonb_build_object('correct', v_medium_correct, 'total', v_medium_total),
      'hard', jsonb_build_object('correct', v_hard_correct, 'total', v_hard_total)
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_exam_server_side(p_exam_id uuid, p_student_id uuid, p_answers jsonb, p_time_taken_seconds integer, p_proctoring_flags jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_student UUID := public.current_user_id();
  v_result public.mock_exam_results%ROWTYPE;
  v_duration INTEGER;
  v_question RECORD;
  v_raw NUMERIC := 0;
  v_out_of NUMERIC := 0;
  v_total INTEGER := 0;
  v_answer TEXT;
  v_elapsed INTEGER;
  v_status TEXT := 'submitted';
BEGIN
  IF auth.uid() IS NULL OR v_student IS NULL OR v_student <> p_student_id THEN
    RAISE EXCEPTION 'Not authenticated as the submitting student';
  END IF;
  IF jsonb_typeof(p_answers) <> 'object' THEN RAISE EXCEPTION 'Answers must be an object'; END IF;

  SELECT * INTO v_result FROM public.mock_exam_results
  WHERE exam_id = p_exam_id AND student_id = v_student FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No active exam session'; END IF;
  IF v_result.status IN ('submitted', 'auto_submitted') THEN RAISE EXCEPTION 'Already submitted'; END IF;

  SELECT duration_minutes INTO v_duration FROM public.mock_exams WHERE id = p_exam_id;
  v_elapsed := extract(epoch FROM (now() - v_result.started_at))::integer;
  IF v_elapsed > (v_duration * 60) + 120 THEN v_status := 'auto_submitted'; END IF;

  FOR v_question IN SELECT * FROM public.mock_exam_questions WHERE exam_id = p_exam_id ORDER BY order_index LOOP
    v_total := v_total + 1;
    v_out_of := v_out_of + v_question.marks;
    v_answer := upper(COALESCE(p_answers ->> v_question.id::text, ''));
    IF v_answer = v_question.correct_option THEN v_raw := v_raw + v_question.marks; END IF;
  END LOOP;
  IF v_total = 0 THEN RAISE EXCEPTION 'Exam has no questions'; END IF;

  UPDATE public.mock_exam_results SET
    submitted_at = now(), score = round((v_raw / v_out_of) * 100, 2),
    raw_marks = v_raw, out_of = v_out_of, total_questions = v_total,
    proctoring_flags = COALESCE(p_proctoring_flags, '[]'::jsonb), status = v_status
  WHERE id = v_result.id;

  RETURN jsonb_build_object('result_id', v_result.id, 'score', round((v_raw / v_out_of) * 100, 2),
    'raw_marks', v_raw, 'out_of', v_out_of, 'status', v_status, 'elapsed_seconds', v_elapsed);
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_approved_interview_pattern() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = public
    AS $$
DECLARE
  v_source TEXT := 'interview_pattern:' || NEW.id::TEXT;
  v_content TEXT;
BEGIN
  IF NEW.approval_status <> 'approved' THEN
    UPDATE public.knowledge_brain_articles
      SET approval_status = 'rejected', updated_at = now()
    WHERE source = v_source AND NEW.approval_status IN ('rejected', 'retired');
    RETURN NEW;
  END IF;

  v_content := concat_ws(E'\n\n',
    NULLIF(NEW.historical_context, ''),
    'Preparation that helped: ' || NEW.preparation_helped,
    CASE WHEN NULLIF(NEW.mistakes, '') IS NOT NULL THEN 'Mistakes and lessons: ' || NEW.mistakes END,
    'Advice: ' || NEW.advice
  );

  INSERT INTO public.knowledge_brain_articles(
    author_id, title, summary, content, tags, company_name, source,
    batch_year, approval_status, reviewed_by, reviewed_at
  ) VALUES (
    NEW.author_id, NEW.title, left(NEW.advice, 300), v_content,
    ARRAY['interview-pattern', NEW.pattern_type], NEW.company_name, v_source,
    NEW.batch_year, 'approved', NEW.reviewed_by, NEW.reviewed_at
  )
  ON CONFLICT (source) WHERE source LIKE 'interview_pattern:%'
  DO UPDATE SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    content = EXCLUDED.content,
    tags = EXCLUDED.tags,
    company_name = EXCLUDED.company_name,
    batch_year = EXCLUDED.batch_year,
    approval_status = 'approved',
    reviewed_by = EXCLUDED.reviewed_by,
    reviewed_at = EXCLUDED.reviewed_at,
    updated_at = now();

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_app_config_timestamp() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = public
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_knowledge_search_vector() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = public
    AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.summary, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(NEW.company_name, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(array_to_string(NEW.tags, ' '), '')), 'C') ||
        setweight(to_tsvector('english', COALESCE(substring(NEW.content, 1, 2000), '')), 'D');
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Views (run with the caller's rights)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.current_readiness_scores WITH (security_invoker='true') AS
 SELECT DISTINCT ON (readiness_scores.user_id) readiness_scores.user_id,
    readiness_scores.score,
    readiness_scores.components_json,
    readiness_scores.computed_at
   FROM public.readiness_scores
  ORDER BY readiness_scores.user_id, readiness_scores.computed_at DESC;

CREATE OR REPLACE VIEW public.my_email_identities WITH (security_invoker='true') AS
 SELECT user_auth_identities.email,
    user_auth_identities.email_type,
    user_auth_identities.verified_at
   FROM public.user_auth_identities
  WHERE (user_auth_identities.user_id = public.current_user_id());

-- Counts the sessions a student was marked for. Planned sessions, sessions
-- without a register and excused absences do not lower anyone's percentage.
CREATE OR REPLACE VIEW public.placement_attendance_summary WITH (security_invoker='true') AS
 SELECT u.id AS user_id,
    u.batch_id,
    count(*) AS eligible_sessions,
    count(*) FILTER (WHERE pa.status = 'present') AS attended_sessions,
    round(count(*) FILTER (WHERE pa.status = 'present') * 100.0 / count(*), 2) AS attendance_pct
   FROM public.users u
     JOIN public.placement_sessions ps ON ps.batch_id = u.batch_id
     JOIN public.placement_attendance pa ON pa.session_id = ps.id AND pa.user_id = u.id
  WHERE pa.status IN ('present', 'absent')
  GROUP BY u.id, u.batch_id;

CREATE OR REPLACE VIEW public.student_attendance_summary WITH (security_invoker='true') AS
 SELECT u.id AS student_id,
    u.id AS user_id,
    COALESCE(u.email, w.email) AS email,
    w.reg_no,
    COALESCE(u.name, w.name) AS name,
    COALESCE(u.team_id, w.team_id) AS team_id,
    COALESCE(u.batch, w.batch) AS batch,
    (COALESCE(sum(
        CASE
            WHEN (ar.status = 'PRESENT'::text) THEN 1
            ELSE 0
        END), (0)::bigint))::integer AS present_count,
    (COALESCE(sum(
        CASE
            WHEN (ar.status = 'ABSENT'::text) THEN 1
            ELSE 0
        END), (0)::bigint))::integer AS absent_count,
    (COALESCE(sum(
        CASE
            WHEN (ar.status = ANY (ARRAY['PRESENT'::text, 'ABSENT'::text])) THEN 1
            ELSE 0
        END), (0)::bigint))::integer AS total_working_days,
        CASE
            WHEN (COALESCE(sum(
            CASE
                WHEN (ar.status = ANY (ARRAY['PRESENT'::text, 'ABSENT'::text])) THEN 1
                ELSE 0
            END), (0)::bigint) = 0) THEN 0.0
            ELSE round((((COALESCE(sum(
            CASE
                WHEN (ar.status = 'PRESENT'::text) THEN 1
                ELSE 0
            END), (0)::bigint))::numeric / (NULLIF(COALESCE(sum(
            CASE
                WHEN (ar.status = ANY (ARRAY['PRESENT'::text, 'ABSENT'::text])) THEN 1
                ELSE 0
            END), (0)::bigint), 0))::numeric) * (100)::numeric), 2)
        END AS attendance_percentage
   FROM ((public.whitelist w
     LEFT JOIN public.users u ON ((u.reg_no = w.reg_no)))
     LEFT JOIN public.attendance_records ar ON ((ar.user_id = u.id)))
  WHERE (w.reg_no IS NOT NULL)
  GROUP BY w.reg_no, w.email, w.name, w.team_id, w.batch, u.id, u.email, u.name, u.team_id, u.batch;

CREATE OR REPLACE VIEW public.v_ecampus_attendance_summary WITH (security_invoker='true') AS
 SELECT ea.reg_no,
    u.name,
    (((ea.data -> 'summary'::text) ->> 'total_hours'::text))::integer AS total_hours,
    (((ea.data -> 'summary'::text) ->> 'total_present'::text))::integer AS total_present,
    (((ea.data -> 'summary'::text) ->> 'overall_percentage'::text))::numeric AS overall_pct,
    (((ea.data -> 'summary'::text) ->> 'overall_can_bunk'::text))::integer AS can_bunk,
    (((ea.data -> 'summary'::text) ->> 'overall_need_attend'::text))::integer AS need_attend,
    ea.synced_at
   FROM (public.ecampus_attendance ea
     JOIN public.users u ON ((u.reg_no = ea.reg_no)));

CREATE OR REPLACE VIEW public.v_ecampus_cgpa_summary WITH (security_invoker='true') AS
 SELECT ec.reg_no,
    u.name,
    ((ec.data ->> 'cgpa'::text))::numeric AS cgpa,
    ((ec.data ->> 'total_credits'::text))::integer AS total_credits,
    (ec.data ->> 'latest_semester'::text) AS latest_semester,
    ((ec.data ->> 'total_semesters'::text))::integer AS total_semesters,
    ec.synced_at
   FROM (public.ecampus_cgpa ec
     JOIN public.users u ON ((u.reg_no = ec.reg_no)));

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
DROP TRIGGER IF EXISTS revoke_removed_address ON public.whitelist_email_aliases;
CREATE TRIGGER revoke_removed_address AFTER DELETE ON public.whitelist_email_aliases FOR EACH ROW EXECUTE FUNCTION public.revoke_removed_address();
DROP TRIGGER IF EXISTS guard_user_privileges ON public.users;
CREATE TRIGGER guard_user_privileges BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.guard_user_privileges();
DROP TRIGGER IF EXISTS keep_one_superadmin ON public.users;
CREATE TRIGGER keep_one_superadmin BEFORE DELETE OR UPDATE OF roles ON public.users FOR EACH ROW EXECUTE FUNCTION public.keep_one_superadmin();
DROP TRIGGER IF EXISTS guard_whitelist_privileges ON public.whitelist;
CREATE TRIGGER guard_whitelist_privileges BEFORE INSERT OR UPDATE OR DELETE ON public.whitelist FOR EACH ROW EXECUTE FUNCTION public.guard_whitelist_privileges();
DROP TRIGGER IF EXISTS guard_moderation ON public.interview_patterns;
CREATE TRIGGER guard_moderation BEFORE INSERT OR UPDATE ON public.interview_patterns FOR EACH ROW EXECUTE FUNCTION public.guard_moderation();
DROP TRIGGER IF EXISTS guard_moderation ON public.knowledge_brain_articles;
CREATE TRIGGER guard_moderation BEFORE INSERT OR UPDATE ON public.knowledge_brain_articles FOR EACH ROW EXECUTE FUNCTION public.guard_moderation();
DROP TRIGGER IF EXISTS guard_moderation ON public.collaboration_posts;
CREATE TRIGGER guard_moderation BEFORE INSERT OR UPDATE ON public.collaboration_posts FOR EACH ROW EXECUTE FUNCTION public.guard_moderation();
DROP TRIGGER IF EXISTS app_config_updated_at ON public.app_config;
CREATE TRIGGER app_config_updated_at BEFORE UPDATE ON public.app_config FOR EACH ROW EXECUTE FUNCTION public.update_app_config_timestamp();
DROP TRIGGER IF EXISTS assign_lineage_senior_trigger ON public.users;
CREATE TRIGGER assign_lineage_senior_trigger AFTER INSERT OR UPDATE OF reg_no, batch_id ON public.users FOR EACH ROW EXECUTE FUNCTION public.assign_lineage_senior();
DROP TRIGGER IF EXISTS audit_submission_verdict_trigger ON public.code_submissions;
CREATE TRIGGER audit_submission_verdict_trigger AFTER UPDATE ON public.code_submissions FOR EACH ROW EXECUTE FUNCTION public.audit_submission_verdict();
DROP TRIGGER IF EXISTS award_daily_five_experience ON public.daily_five_attempts;
CREATE TRIGGER award_daily_five_experience AFTER INSERT OR UPDATE OF submitted_at ON public.daily_five_attempts FOR EACH ROW EXECUTE FUNCTION public.award_companion_experience();
DROP TRIGGER IF EXISTS award_quest_experience ON public.task_completions;
CREATE TRIGGER award_quest_experience AFTER INSERT OR UPDATE OF completed ON public.task_completions FOR EACH ROW EXECUTE FUNCTION public.award_companion_experience();
DROP TRIGGER IF EXISTS award_reflection_experience ON public.mock_exam_results;
CREATE TRIGGER award_reflection_experience AFTER INSERT OR UPDATE OF reflected_at ON public.mock_exam_results FOR EACH ROW EXECUTE FUNCTION public.award_companion_experience();
DROP TRIGGER IF EXISTS ensure_rep_permissions_trigger ON public.users;
CREATE TRIGGER ensure_rep_permissions_trigger AFTER INSERT OR UPDATE OF roles ON public.users FOR EACH ROW EXECUTE FUNCTION public.ensure_rep_permissions();
DROP TRIGGER IF EXISTS on_attendance_scheduled ON public.scheduled_attendance_dates;
CREATE TRIGGER on_attendance_scheduled AFTER INSERT ON public.scheduled_attendance_dates FOR EACH ROW EXECUTE FUNCTION public.notify_attendance_schedule();
DROP TRIGGER IF EXISTS on_daily_task_created ON public.daily_tasks;
CREATE TRIGGER on_daily_task_created AFTER INSERT ON public.daily_tasks FOR EACH ROW EXECUTE FUNCTION public.notify_new_daily_task();
DROP TRIGGER IF EXISTS on_leetcode_stat_update ON public.leetcode_stats;
CREATE TRIGGER on_leetcode_stat_update AFTER UPDATE OF total_solved ON public.leetcode_stats FOR EACH ROW WHEN ((new.total_solved > old.total_solved)) EXECUTE FUNCTION public.notify_leetcode_milestone();
DROP TRIGGER IF EXISTS quests_updated_at ON public.quests;
CREATE TRIGGER quests_updated_at BEFORE UPDATE ON public.quests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS readiness_after_daily_five ON public.daily_five_attempts;
CREATE TRIGGER readiness_after_daily_five AFTER INSERT OR UPDATE OF submitted_at ON public.daily_five_attempts FOR EACH ROW WHEN ((new.submitted_at IS NOT NULL)) EXECUTE FUNCTION public.recompute_readiness_after_activity();
DROP TRIGGER IF EXISTS readiness_after_leetcode_sync ON public.leetcode_stats;
CREATE TRIGGER readiness_after_leetcode_sync AFTER INSERT OR UPDATE OF total_solved, weekly_score ON public.leetcode_stats FOR EACH ROW EXECUTE FUNCTION public.recompute_readiness_after_activity();
DROP TRIGGER IF EXISTS readiness_after_placement_attendance ON public.placement_attendance;
CREATE TRIGGER readiness_after_placement_attendance AFTER INSERT OR UPDATE OF status ON public.placement_attendance FOR EACH ROW EXECUTE FUNCTION public.recompute_readiness_after_activity();
DROP TRIGGER IF EXISTS readiness_after_task_completion ON public.task_completions;
CREATE TRIGGER readiness_after_task_completion AFTER INSERT OR UPDATE OF completed, verified_at ON public.task_completions FOR EACH ROW EXECUTE FUNCTION public.recompute_readiness_after_activity();
DROP TRIGGER IF EXISTS refresh_readiness_dimensions_trigger ON public.readiness_scores;
CREATE TRIGGER refresh_readiness_dimensions_trigger AFTER INSERT OR UPDATE OF components_json ON public.readiness_scores FOR EACH ROW EXECUTE FUNCTION public.refresh_readiness_dimensions();
DROP TRIGGER IF EXISTS set_device_tokens_updated_at ON public.device_tokens;
CREATE TRIGGER set_device_tokens_updated_at BEFORE UPDATE ON public.device_tokens FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_batch_status ON public.batches;
CREATE TRIGGER set_batch_status BEFORE INSERT OR UPDATE OF start_year, end_year ON public.batches FOR EACH ROW EXECUTE FUNCTION public.set_batch_status();
DROP TRIGGER IF EXISTS set_updated_at_batches ON public.batches;
CREATE TRIGGER set_updated_at_batches BEFORE UPDATE ON public.batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_companies ON public.companies;
CREATE TRIGGER set_updated_at_companies BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_daily_tasks ON public.daily_tasks;
CREATE TRIGGER set_updated_at_daily_tasks BEFORE UPDATE ON public.daily_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_defaulter_flags ON public.defaulter_flags;
CREATE TRIGGER set_updated_at_defaulter_flags BEFORE UPDATE ON public.defaulter_flags FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_fyp_projects ON public.fyp_projects;
CREATE TRIGGER set_updated_at_fyp_projects BEFORE UPDATE ON public.fyp_projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_knowledge_brain_articles ON public.knowledge_brain_articles;
CREATE TRIGGER set_updated_at_knowledge_brain_articles BEFORE UPDATE ON public.knowledge_brain_articles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_log_entries ON public.placement_log_entries;
CREATE TRIGGER set_updated_at_log_entries BEFORE UPDATE ON public.placement_log_entries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_placement_sessions ON public.placement_sessions;
CREATE TRIGGER set_updated_at_placement_sessions BEFORE UPDATE ON public.placement_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_question_bank ON public.question_bank;
CREATE TRIGGER set_updated_at_question_bank BEFORE UPDATE ON public.question_bank FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_task_completions ON public.task_completions;
CREATE TRIGGER set_updated_at_task_completions BEFORE UPDATE ON public.task_completions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_teams ON public.teams;
CREATE TRIGGER set_updated_at_teams BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_users ON public.users;
CREATE TRIGGER set_updated_at_users BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS sync_approved_interview_pattern_trigger ON public.interview_patterns;
CREATE TRIGGER sync_approved_interview_pattern_trigger AFTER INSERT OR UPDATE OF approval_status, title, preparation_helped, mistakes, advice ON public.interview_patterns FOR EACH ROW EXECUTE FUNCTION public.sync_approved_interview_pattern();
DROP TRIGGER IF EXISTS sync_users_team_code_trigger ON public.users;
CREATE TRIGGER sync_users_team_code_trigger BEFORE INSERT OR UPDATE OF team_uuid, team_id, batch_id ON public.users FOR EACH ROW EXECUTE FUNCTION public.sync_user_team_code();
DROP TRIGGER IF EXISTS sync_whitelist_email_aliases_trigger ON public.whitelist;
CREATE TRIGGER sync_whitelist_email_aliases_trigger AFTER INSERT OR UPDATE OF email, personal_email, college_email ON public.whitelist FOR EACH ROW EXECUTE FUNCTION public.sync_whitelist_email_aliases();
DROP TRIGGER IF EXISTS trig_knowledge_search_vector ON public.knowledge_brain_articles;
CREATE TRIGGER trig_knowledge_search_vector BEFORE INSERT OR UPDATE OF title, summary, content, tags, company_name ON public.knowledge_brain_articles FOR EACH ROW EXECUTE FUNCTION public.update_knowledge_search_vector();
DROP TRIGGER IF EXISTS trig_leetcode_anomaly_flag ON public.leetcode_stats;
CREATE TRIGGER trig_leetcode_anomaly_flag BEFORE UPDATE ON public.leetcode_stats FOR EACH ROW EXECUTE FUNCTION public._flag_leetcode_anomaly();
