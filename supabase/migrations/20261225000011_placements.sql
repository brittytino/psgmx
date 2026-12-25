-- The placements themselves: company visits with eligibility, applications and
-- rounds; each student's marks and resume; and mock interviews between
-- classmates.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.companies ALTER COLUMN visit_date DROP NOT NULL;
ALTER TABLE public.companies
    ADD COLUMN IF NOT EXISTS kind         TEXT NOT NULL DEFAULT 'job' CHECK (kind IN ('job', 'internship', 'both')),
    ADD COLUMN IF NOT EXISTS status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed', 'cancelled')),
    ADD COLUMN IF NOT EXISTS location     TEXT,
    ADD COLUMN IF NOT EXISTS description  TEXT CHECK (length(description) <= 10000),
    ADD COLUMN IF NOT EXISTS apply_url    TEXT CHECK (apply_url ~ '^https?://[^\s"<>]+$'),
    ADD COLUMN IF NOT EXISTS apply_by     TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS pay          NUMERIC(8, 2) CHECK (pay >= 0),
    ADD COLUMN IF NOT EXISTS min_grade    NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS min_tenth    NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS min_twelfth  NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS min_degree   NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS max_backlogs SMALLINT CHECK (max_backlogs >= 0),
    ADD COLUMN IF NOT EXISTS announced_at TIMESTAMPTZ;
ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_rounds_check;
ALTER TABLE public.companies ADD CONSTRAINT companies_rounds_check CHECK (jsonb_typeof(rounds) = 'array' AND jsonb_array_length(rounds) <= 12);
COMMENT ON COLUMN public.companies.rounds IS 'Ordered list of {name, at, place}; at and place may be missing until they are known.';
COMMENT ON COLUMN public.companies.pay IS 'Yearly pay as a number, in the unit named in the settings. package_band holds the details as text.';

CREATE TABLE IF NOT EXISTS public.drive_applications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    status     TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'in_progress', 'selected', 'not_selected', 'withdrawn')),
    -- The round the student is in, counted from 1. 0: applied, not shortlisted yet.
    round      SMALLINT NOT NULL DEFAULT 0 CHECK (round >= 0),
    offer_pay  NUMERIC(8, 2) CHECK (offer_pay >= 0),
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, user_id)
);
CREATE INDEX IF NOT EXISTS drive_applications_user_idx ON public.drive_applications (user_id);

CREATE TABLE IF NOT EXISTS public.placement_profiles (
    user_id     UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    grade       NUMERIC(5, 2) CHECK (grade BETWEEN 0 AND 100),
    tenth       NUMERIC(5, 2) CHECK (tenth BETWEEN 0 AND 100),
    twelfth     NUMERIC(5, 2) CHECK (twelfth BETWEEN 0 AND 100),
    degree      NUMERIC(5, 2) CHECK (degree BETWEEN 0 AND 100),
    backlogs    SMALLINT CHECK (backlogs BETWEEN 0 AND 99),
    phone       TEXT CHECK (length(phone) <= 30),
    resume_url  TEXT CHECK (resume_url ~ '^https?://[^\s"<>]+$' AND length(resume_url) <= 500),
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resumes (
    user_id    UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    content    JSONB NOT NULL CHECK (jsonb_typeof(content) = 'object' AND length(content::text) <= 30000),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mock_interviews (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asked_by   UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    partner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE CHECK (partner_id <> asked_by),
    kind       TEXT NOT NULL CHECK (kind IN ('technical', 'hr', 'project')),
    at         TIMESTAMPTZ NOT NULL,
    place      TEXT CHECK (length(place) <= 300),
    status     TEXT NOT NULL DEFAULT 'asked' CHECK (status IN ('asked', 'accepted', 'declined', 'cancelled', 'done')),
    -- Given by the partner, from 1 (needs work) to 4 (ready).
    clear      SMALLINT CHECK (clear BETWEEN 1 AND 4),
    correct    SMALLINT CHECK (correct BETWEEN 1 AND 4),
    confident  SMALLINT CHECK (confident BETWEEN 1 AND 4),
    good       TEXT CHECK (length(good) <= 2000),
    improve    TEXT CHECK (length(improve) <= 2000),
    done_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mock_interviews_asked_idx ON public.mock_interviews (asked_by, at DESC);
CREATE INDEX IF NOT EXISTS mock_interviews_partner_idx ON public.mock_interviews (partner_id, at DESC);

-- ---------------------------------------------------------------------------
-- Who may do what
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.manages_placements(p_batch_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_faculty_or_hod(public.current_user_id())
        OR (public.user_has_permission(public.current_user_id(), 'manage_company_records')
            AND public.can_manage_batch(public.current_user_id(), p_batch_id));
$$;

ALTER TABLE public.drive_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_interviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.drive_applications, public.placement_profiles, public.resumes, public.mock_interviews FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.drive_applications, public.placement_profiles, public.resumes, public.mock_interviews TO service_role;
-- Applications and mock interviews change only through the functions below.
GRANT SELECT ON public.drive_applications, public.mock_interviews TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.placement_profiles, public.resumes TO authenticated;

DROP POLICY IF EXISTS companies_read_all ON public.companies;
DROP POLICY IF EXISTS companies_read_published ON public.companies;
CREATE POLICY companies_read_published ON public.companies FOR SELECT TO authenticated USING (status <> 'draft');

DROP POLICY IF EXISTS drive_applications_own ON public.drive_applications;
CREATE POLICY drive_applications_own ON public.drive_applications FOR SELECT TO authenticated USING (user_id = public.current_user_id());
DROP POLICY IF EXISTS drive_applications_managers ON public.drive_applications;
CREATE POLICY drive_applications_managers ON public.drive_applications FOR SELECT TO authenticated
    USING (public.manages_placements((SELECT c.batch_id FROM public.companies c WHERE c.id = company_id)));

DROP POLICY IF EXISTS placement_profiles_own ON public.placement_profiles;
CREATE POLICY placement_profiles_own ON public.placement_profiles TO authenticated
    USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS placement_profiles_managers ON public.placement_profiles;
CREATE POLICY placement_profiles_managers ON public.placement_profiles FOR SELECT TO authenticated
    USING (public.manages_placements(public.get_user_batch_id(user_id)));

DROP POLICY IF EXISTS resumes_own ON public.resumes;
CREATE POLICY resumes_own ON public.resumes TO authenticated
    USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS resumes_managers ON public.resumes;
CREATE POLICY resumes_managers ON public.resumes FOR SELECT TO authenticated
    USING (public.manages_placements(public.get_user_batch_id(user_id)));

DROP POLICY IF EXISTS mock_interviews_own ON public.mock_interviews;
CREATE POLICY mock_interviews_own ON public.mock_interviews FOR SELECT TO authenticated
    USING (public.current_user_id() IN (asked_by, partner_id));

-- Changed marks have to be checked again, and nobody can mark their own as checked.
CREATE OR REPLACE FUNCTION public.guard_placement_profile() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    NEW.updated_at := now();
    IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' AND (NEW.grade, NEW.tenth, NEW.twelfth, NEW.degree, NEW.backlogs)
        IS NOT DISTINCT FROM (OLD.grade, OLD.tenth, OLD.twelfth, OLD.degree, OLD.backlogs) THEN
        NEW.verified_at := OLD.verified_at;
        NEW.verified_by := OLD.verified_by;
    ELSE
        NEW.verified_at := NULL;
        NEW.verified_by := NULL;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_placement_profile ON public.placement_profiles;
CREATE TRIGGER guard_placement_profile BEFORE INSERT OR UPDATE ON public.placement_profiles FOR EACH ROW EXECUTE FUNCTION public.guard_placement_profile();
DROP TRIGGER IF EXISTS set_updated_at_resumes ON public.resumes;
CREATE TRIGGER set_updated_at_resumes BEFORE UPDATE ON public.resumes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_drive_applications ON public.drive_applications;
CREATE TRIGGER set_updated_at_drive_applications BEFORE UPDATE ON public.drive_applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Eligibility and applications
-- ---------------------------------------------------------------------------

-- What keeps a student from applying, in words for the student. Empty: nothing.
CREATE OR REPLACE FUNCTION public.drive_problems(p_company public.companies, p_user_id uuid) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_rules    JSONB := public.org_settings_effective() -> 'placements';
    v_grade    TEXT := COALESCE(NULLIF(v_rules ->> 'grade_label', ''), 'CGPA');
    m          public.placement_profiles%ROWTYPE;
    v_problems TEXT[] := '{}';
    v_offers   INTEGER;
    v_best     NUMERIC;
    r          RECORD;
BEGIN
    SELECT * INTO m FROM public.placement_profiles WHERE user_id = p_user_id;
    FOR r IN SELECT * FROM (VALUES
        (v_grade, p_company.min_grade, m.grade), ('10th marks', p_company.min_tenth, m.tenth),
        ('12th marks', p_company.min_twelfth, m.twelfth), ('degree marks', p_company.min_degree, m.degree)
    ) AS v(label, needed, own) WHERE needed IS NOT NULL LOOP
        IF r.own IS NULL THEN
            v_problems := v_problems || format('Add your %s to your profile', r.label);
        ELSIF r.own < r.needed THEN
            v_problems := v_problems || format('You need %s in %s; you have %s', trim_scale(r.needed), r.label, trim_scale(r.own));
        END IF;
    END LOOP;
    IF p_company.max_backlogs IS NOT NULL THEN
        IF m.backlogs IS NULL THEN
            v_problems := v_problems || 'Add your open backlogs to your profile (0 if you have none)'::text;
        ELSIF m.backlogs > p_company.max_backlogs THEN
            v_problems := v_problems || CASE WHEN p_company.max_backlogs = 0
                THEN format('Open backlogs are not allowed; you have %s', m.backlogs)
                ELSE format('At most %s open backlogs are allowed; you have %s', p_company.max_backlogs, m.backlogs) END;
        END IF;
    END IF;
    IF cardinality(v_problems) = 0 AND m.verified_at IS NULL AND (v_rules ->> 'checked_marks_only')::boolean
       AND num_nonnulls(p_company.min_grade, p_company.min_tenth, p_company.min_twelfth, p_company.min_degree, p_company.max_backlogs) > 0 THEN
        v_problems := v_problems || 'Your placement team has to check your marks first'::text;
    END IF;

    IF v_rules ->> 'after_offer' <> 'open' THEN
        SELECT count(*), max(COALESCE(a.offer_pay, c.pay)) INTO v_offers, v_best
        FROM public.drive_applications a JOIN public.companies c ON c.id = a.company_id
        WHERE a.user_id = p_user_id AND a.status = 'selected' AND a.company_id <> p_company.id;
        IF v_offers > 0 AND v_rules ->> 'after_offer' = 'stop' THEN
            v_problems := v_problems || 'You already have an offer. Your college keeps the other places for classmates without one'::text;
        ELSIF v_offers > 0 AND p_company.pay < v_best * (v_rules ->> 'better_times')::numeric THEN
            v_problems := v_problems || format('You already have an offer. You can apply where the pay is %s %s or more',
                trim_scale(round(v_best * (v_rules ->> 'better_times')::numeric, 2)), v_rules ->> 'pay_unit');
        END IF;
    END IF;
    RETURN v_problems;
END;
$$;

CREATE OR REPLACE FUNCTION public.my_drive_checks() RETURNS TABLE (company_id uuid, problems text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT c.id, public.drive_problems(c, me.id)
    FROM public.users me JOIN public.companies c ON c.batch_id = me.batch_id
    WHERE me.id = public.current_user_id() AND me.role_label = 'Student' AND c.status = 'open';
$$;

CREATE OR REPLACE FUNCTION public.apply_to_drive(p_company_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_me       UUID := public.current_user_id();
    c          public.companies%ROWTYPE;
    v_problems TEXT[];
BEGIN
    SELECT * INTO c FROM public.companies WHERE id = p_company_id AND status <> 'draft';
    IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = v_me AND role_label = 'Student' AND batch_id = c.batch_id) THEN
        RAISE EXCEPTION 'This company is not open to you' USING ERRCODE = '42501';
    END IF;
    IF NOT public.feature_enabled('companies') OR c.status <> 'open' OR c.apply_by <= now() THEN
        RAISE EXCEPTION 'Applications for % are closed', c.name;
    END IF;
    v_problems := public.drive_problems(c, v_me);
    IF cardinality(v_problems) > 0 THEN RAISE EXCEPTION '%', array_to_string(v_problems, '. ') || '.'; END IF;
    INSERT INTO public.drive_applications (company_id, user_id) VALUES (c.id, v_me)
    ON CONFLICT (company_id, user_id) DO UPDATE SET status = 'applied', round = 0, applied_at = now()
        WHERE drive_applications.status = 'withdrawn';
END;
$$;

CREATE OR REPLACE FUNCTION public.withdraw_from_drive(p_company_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    UPDATE public.drive_applications a SET status = 'withdrawn' FROM public.companies c
    WHERE c.id = a.company_id AND a.company_id = p_company_id AND a.user_id = public.current_user_id()
      AND a.status = 'applied' AND c.status = 'open' AND (c.apply_by IS NULL OR c.apply_by > now());
    IF NOT FOUND THEN RAISE EXCEPTION 'It is too late to withdraw here. Tell your placement team'; END IF;
END;
$$;

-- "12 Jan, 10:00 in Seminar hall", or as much of it as is known.
CREATE OR REPLACE FUNCTION public.round_details(p_round jsonb) RETURNS text
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT COALESCE(NULLIF(concat_ws(', ',
        to_char((NULLIF(p_round ->> 'at', ''))::timestamptz AT TIME ZONE COALESCE(NULLIF(public.org_setting('institution', 'timezone') #>> '{}', ''), 'UTC'), 'FMDD Mon, HH24:MI'),
        NULLIF(p_round ->> 'place', '')), ''), 'Time and place will follow');
$$;

CREATE OR REPLACE FUNCTION public.tell_user(p_user_id uuid, p_title text, p_message text, p_type text, p_category text, p_path text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    INSERT INTO public.notifications (title, message, notification_type, category, target_audience, target_user_id, action_path, created_by)
    VALUES (left(p_title, 200), p_message, p_type, p_category, 'user', p_user_id, p_path, public.current_user_id());
$$;

-- Moves applicants on: 'next' round, 'back' one step (to undo), 'selected' or
-- 'not_selected'. Each student hears about it, except when undoing.
CREATE OR REPLACE FUNCTION public.move_applicants(p_company_id uuid, p_user_ids uuid[], p_action text, p_offer_pay numeric DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    c       public.companies%ROWTYPE;
    a       public.drive_applications%ROWTYPE;
    v_round JSONB;
    v_path  TEXT := '/student/companies/' || p_company_id;
    v_count INTEGER := 0;
BEGIN
    SELECT * INTO c FROM public.companies WHERE id = p_company_id;
    IF NOT FOUND OR NOT public.manages_placements(c.batch_id) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    IF p_action NOT IN ('next', 'back', 'selected', 'not_selected') THEN RAISE EXCEPTION 'Unknown action' USING ERRCODE = '22023'; END IF;

    FOR a IN SELECT * FROM public.drive_applications WHERE company_id = c.id AND user_id = ANY (p_user_ids) AND status <> 'withdrawn' FOR UPDATE LOOP
        IF p_action = 'back' THEN
            -- A result is taken back first, then the round.
            IF a.status IN ('applied', 'in_progress') THEN
                CONTINUE WHEN a.round = 0;
                a.round := a.round - 1;
            END IF;
            UPDATE public.drive_applications SET status = CASE WHEN a.round = 0 THEN 'applied' ELSE 'in_progress' END, round = a.round, offer_pay = NULL WHERE id = a.id;
        ELSE
            CONTINUE WHEN a.status NOT IN ('applied', 'in_progress');
            IF p_action = 'next' THEN
                CONTINUE WHEN a.round >= jsonb_array_length(c.rounds);
                v_round := c.rounds -> a.round::integer;
                UPDATE public.drive_applications SET status = 'in_progress', round = a.round + 1 WHERE id = a.id;
                PERFORM public.tell_user(a.user_id, c.name || ': you are through to ' || (v_round ->> 'name'), public.round_details(v_round) || '.', 'action_required', 'action_required', v_path);
            ELSIF p_action = 'selected' THEN
                UPDATE public.drive_applications SET status = 'selected', offer_pay = COALESCE(p_offer_pay, c.pay) WHERE id = a.id;
                PERFORM public.tell_user(a.user_id, 'Congratulations! ' || c.name || ' selected you', 'Well done. Your placement team will tell you what comes next.', 'progress', 'progress', v_path);
            ELSE
                UPDATE public.drive_applications SET status = 'not_selected' WHERE id = a.id;
                PERFORM public.tell_user(a.user_id, 'Your result from ' || c.name, 'They did not choose you this time. Write down what they asked while you remember it; it will help you in the next one.', 'progress', 'progress', v_path);
            END IF;
        END IF;
        v_count := v_count + 1;
    END LOOP;
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (public.current_user_id(), 'APPLICANTS_MOVED', 'companies', c.id, jsonb_build_object('action', p_action, 'count', v_count));
    RETURN v_count;
END;
$$;

-- Applicants, then those who could still apply (status is null).
CREATE OR REPLACE FUNCTION public.get_drive_applicants(p_company_id uuid) RETURNS TABLE (
    user_id uuid, name text, reg_no text, section text, email text, phone text, status text, round smallint, offer_pay numeric, applied_at timestamptz,
    grade numeric, tenth numeric, twelfth numeric, degree numeric, backlogs smallint, verified boolean, resume_url text, has_resume boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
    c public.companies%ROWTYPE;
BEGIN
    SELECT * INTO c FROM public.companies WHERE id = p_company_id;
    IF NOT FOUND OR NOT public.manages_placements(c.batch_id) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    RETURN QUERY
    SELECT u.id, u.name, u.reg_no, u.batch, u.email, p.phone, a.status, a.round, a.offer_pay, a.applied_at,
           p.grade, p.tenth, p.twelfth, p.degree, p.backlogs, p.verified_at IS NOT NULL, p.resume_url, r.user_id IS NOT NULL
    FROM public.users u
    LEFT JOIN public.drive_applications a ON a.user_id = u.id AND a.company_id = c.id
    LEFT JOIN public.placement_profiles p ON p.user_id = u.id
    LEFT JOIN public.resumes r ON r.user_id = u.id
    WHERE a.id IS NOT NULL
       OR (c.status = 'open' AND u.batch_id = c.batch_id AND u.role_label = 'Student' AND public.drive_problems(c, u.id) = '{}')
    ORDER BY u.reg_no;
END;
$$;

CREATE OR REPLACE FUNCTION public.drive_counts(p_batch_id uuid) RETURNS TABLE (company_id uuid, applied bigint, selected bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT c.id, count(*), count(*) FILTER (WHERE a.status = 'selected')
    FROM public.companies c JOIN public.drive_applications a ON a.company_id = c.id AND a.status <> 'withdrawn'
    WHERE c.batch_id = p_batch_id AND public.manages_placements(p_batch_id)
    GROUP BY c.id;
$$;

CREATE OR REPLACE FUNCTION public.check_marks(p_user_ids uuid[], p_checked boolean) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_count INTEGER;
BEGIN
    IF EXISTS (SELECT 1 FROM unnest(p_user_ids) id WHERE NOT public.manages_placements(public.get_user_batch_id(id))) THEN
        RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
    END IF;
    UPDATE public.placement_profiles
    SET verified_at = CASE WHEN p_checked THEN now() END, verified_by = CASE WHEN p_checked THEN public.current_user_id() END
    WHERE user_id = ANY (p_user_ids) AND (verified_at IS NOT NULL) <> p_checked;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    INSERT INTO public.audit_logs (actor_id, action, entity_type, metadata)
    VALUES (public.current_user_id(), 'MARKS_CHECKED', 'placement_profiles', jsonb_build_object('checked', p_checked, 'count', v_count));
    RETURN v_count;
END;
$$;

-- Numbers without names. Members of the batch see them if the settings say so.
CREATE OR REPLACE FUNCTION public.placement_summary(p_batch_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT (public.manages_placements(p_batch_id)
            OR (public.can_access_batch(p_batch_id) AND (public.org_setting('placements', 'show_results') #>> '{}')::boolean)) THEN
        RETURN NULL;
    END IF;
    RETURN (
        WITH offers AS (
            SELECT a.user_id, COALESCE(a.offer_pay, c.pay) AS pay
            FROM public.drive_applications a JOIN public.companies c ON c.id = a.company_id
            WHERE c.batch_id = p_batch_id AND a.status = 'selected'
        ), best AS (SELECT user_id, max(pay) AS pay FROM offers GROUP BY user_id)
        SELECT jsonb_build_object(
            'students', (SELECT count(*) FROM public.users WHERE batch_id = p_batch_id AND role_label IN ('Student', 'Alumni')),
            'companies', (SELECT count(*) FROM public.companies WHERE batch_id = p_batch_id AND status IN ('open', 'closed')),
            'offers', (SELECT count(*) FROM offers),
            'placed', (SELECT count(*) FROM best),
            'highest', (SELECT max(pay) FROM best),
            'median', (SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY pay))::numeric, 2) FROM best)
        )
    );
END;
$$;

-- ---------------------------------------------------------------------------
-- News about companies
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_company_changes() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    a RECORD;
    v_path TEXT := '/student/companies/' || NEW.id;
BEGIN
    IF NEW.status = 'open' AND NEW.announced_at IS NULL THEN
        NEW.announced_at := now();
        INSERT INTO public.notifications (title, message, notification_type, category, target_audience, batch_id, action_path, created_by)
        VALUES (left(NEW.name || ' is hiring', 200),
                concat_ws('. ', NULLIF(array_to_string(NEW.roles_offered, ', '), ''),
                    'Apply by ' || to_char(NEW.apply_by AT TIME ZONE COALESCE(NULLIF(public.org_setting('institution', 'timezone') #>> '{}', ''), 'UTC'), 'FMDD Mon, HH24:MI')) || '. See if you can apply.',
                'action_required', 'action_required', 'students', NEW.batch_id, v_path, public.current_user_id());
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.status = 'cancelled' AND OLD.status = 'open' THEN
        PERFORM public.tell_user(d.user_id, NEW.name || ' is not coming', 'The visit was cancelled. Your application counts for nothing here, and you can apply to other companies.', 'alert', 'action_required', v_path)
        FROM public.drive_applications d WHERE d.company_id = NEW.id AND d.status IN ('applied', 'in_progress');
    ELSIF TG_OP = 'UPDATE' AND NEW.rounds IS DISTINCT FROM OLD.rounds AND NEW.status = 'open' THEN
        FOR a IN SELECT d.user_id, NEW.rounds -> (d.round - 1) AS round FROM public.drive_applications d
                 WHERE d.company_id = NEW.id AND d.status = 'in_progress' AND NEW.rounds -> (d.round - 1) IS DISTINCT FROM OLD.rounds -> (d.round - 1) LOOP
            PERFORM public.tell_user(a.user_id, NEW.name || ': new details for ' || COALESCE(a.round ->> 'name', 'your round'), public.round_details(a.round) || '.', 'action_required', 'action_required', v_path);
        END LOOP;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS notify_company_changes ON public.companies;
CREATE TRIGGER notify_company_changes BEFORE INSERT OR UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.notify_company_changes();

-- Every evening: rounds tomorrow, and applications that close within a day.
CREATE OR REPLACE FUNCTION public.send_placement_reminders() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_sent INTEGER := 0;
    v_rows INTEGER;
BEGIN
    IF NOT public.is_service_context() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    IF public.feature_enabled('companies') THEN
        PERFORM public.tell_user(u.id, c.name || ' closes soon', 'You can apply, and you have not yet. Applications close ' ||
                to_char(c.apply_by AT TIME ZONE COALESCE(NULLIF(public.org_setting('institution', 'timezone') #>> '{}', ''), 'UTC'), 'FMDD Mon, HH24:MI') || '.',
                'reminder', 'action_required', '/student/companies/' || c.id)
        FROM public.companies c JOIN public.users u ON u.batch_id = c.batch_id AND u.role_label = 'Student' AND u.task_reminders_enabled
        WHERE c.status = 'open' AND c.apply_by BETWEEN now() AND now() + INTERVAL '30 hours'
          AND NOT EXISTS (SELECT 1 FROM public.drive_applications a WHERE a.company_id = c.id AND a.user_id = u.id)
          AND public.drive_problems(c, u.id) = '{}';
        GET DIAGNOSTICS v_sent = ROW_COUNT;
        PERFORM public.tell_user(a.user_id, (c.rounds -> (a.round - 1) ->> 'name') || ' at ' || c.name, public.round_details(c.rounds -> (a.round - 1)) || '. Sleep well tonight.',
                'reminder', 'scheduled_reminder', '/student/companies/' || c.id)
        FROM public.drive_applications a JOIN public.companies c ON c.id = a.company_id
        WHERE a.status = 'in_progress' AND c.status = 'open'
          AND NULLIF(c.rounds -> (a.round - 1) ->> 'at', '')::timestamptz BETWEEN now() AND now() + INTERVAL '30 hours';
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        v_sent := v_sent + v_rows;
    END IF;
    RETURN v_sent;
END;
$$;

-- ---------------------------------------------------------------------------
-- Mock interviews between classmates
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_classmates() RETURNS TABLE (id uuid, name text, squad boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT u.id, u.name, COALESCE(u.team_uuid = me.team_uuid, false)
    FROM public.users me JOIN public.users u ON u.batch_id = me.batch_id AND u.id <> me.id AND u.role_label = 'Student'
    WHERE me.id = public.current_user_id() AND me.role_label = 'Student'
    ORDER BY 3 DESC, 2;
$$;

CREATE OR REPLACE FUNCTION public.ask_mock_interview(p_partner_id uuid, p_kind text, p_at timestamptz, p_place text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_me UUID := public.current_user_id();
    v_id UUID;
BEGIN
    IF NOT public.feature_enabled('mock_interviews') OR NOT EXISTS (SELECT 1 FROM public.get_classmates() c WHERE c.id = p_partner_id) THEN
        RAISE EXCEPTION 'You can ask people in your own batch' USING ERRCODE = '42501';
    END IF;
    IF p_at < now() THEN RAISE EXCEPTION 'Choose a time that is still to come'; END IF;
    IF (SELECT count(*) FROM public.mock_interviews WHERE asked_by = v_me AND status IN ('asked', 'accepted') AND at > now()) >= 5 THEN
        RAISE EXCEPTION 'You already have five interviews planned. Finish or cancel one first';
    END IF;
    INSERT INTO public.mock_interviews (asked_by, partner_id, kind, at, place) VALUES (v_me, p_partner_id, p_kind, p_at, NULLIF(trim(p_place), '')) RETURNING id INTO v_id;
    PERFORM public.tell_user(p_partner_id, (SELECT name FROM public.users WHERE id = v_me) || ' asks you for a mock interview',
        public.round_details(jsonb_build_object('at', p_at, 'place', p_place)) || '. You ask the questions; we give you a list.', 'community', 'action_required', '/student/mock-interviews');
    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.answer_mock_interview(p_id uuid, p_answer text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_me   UUID := public.current_user_id();
    v_name TEXT := (SELECT name FROM public.users WHERE id = public.current_user_id());
    m      public.mock_interviews%ROWTYPE;
BEGIN
    SELECT * INTO m FROM public.mock_interviews WHERE id = p_id AND v_me IN (asked_by, partner_id) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Not found' USING ERRCODE = '42501'; END IF;
    IF NOT ((p_answer IN ('accepted', 'declined') AND v_me = m.partner_id AND m.status = 'asked')
            OR (p_answer = 'cancelled' AND m.status IN ('asked', 'accepted'))) THEN
        RAISE EXCEPTION 'This cannot be changed any more' USING ERRCODE = '22023';
    END IF;
    UPDATE public.mock_interviews SET status = p_answer WHERE id = m.id;
    PERFORM public.tell_user(CASE WHEN v_me = m.partner_id THEN m.asked_by ELSE m.partner_id END,
        v_name || CASE p_answer WHEN 'accepted' THEN ' will interview you' WHEN 'declined' THEN ' cannot do the mock interview' ELSE ' cancelled the mock interview' END,
        CASE p_answer WHEN 'accepted' THEN public.round_details(jsonb_build_object('at', m.at, 'place', m.place)) || '.' ELSE 'Try another time or another classmate.' END,
        'community', 'community', '/student/mock-interviews');
END;
$$;

CREATE OR REPLACE FUNCTION public.give_mock_feedback(p_id uuid, p_clear smallint, p_correct smallint, p_confident smallint, p_good text, p_improve text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    m public.mock_interviews%ROWTYPE;
BEGIN
    IF length(trim(COALESCE(p_good, ''))) < 10 OR length(trim(COALESCE(p_improve, ''))) < 10 THEN
        RAISE EXCEPTION 'Write one sentence for each question, so your classmate can learn from it';
    END IF;
    UPDATE public.mock_interviews SET status = 'done', done_at = now(), clear = p_clear, correct = p_correct, confident = p_confident, good = trim(p_good), improve = trim(p_improve)
    WHERE id = p_id AND partner_id = public.current_user_id() AND status = 'accepted' RETURNING * INTO m;
    IF NOT FOUND THEN RAISE EXCEPTION 'Not found' USING ERRCODE = '42501'; END IF;
    PERFORM public.tell_user(m.asked_by, 'Feedback on your mock interview', 'See what went well and what to practise next.', 'progress', 'progress', '/student/mock-interviews');
END;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY[
        'manages_placements(uuid)', 'my_drive_checks()', 'apply_to_drive(uuid)', 'withdraw_from_drive(uuid)', 'move_applicants(uuid, uuid[], text, numeric)',
        'get_drive_applicants(uuid)', 'drive_counts(uuid)', 'check_marks(uuid[], boolean)', 'placement_summary(uuid)', 'get_classmates()',
        'ask_mock_interview(uuid, text, timestamptz, text)', 'answer_mock_interview(uuid, text)', 'give_mock_feedback(uuid, smallint, smallint, smallint, text, text)'
    ] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
    END LOOP;
    FOREACH f IN ARRAY ARRAY[
        'drive_problems(public.companies, uuid)', 'round_details(jsonb)', 'tell_user(uuid, text, text, text, text, text)',
        'send_placement_reminders()', 'guard_placement_profile()', 'notify_company_changes()'
    ] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
    END LOOP;
END;
$$;
