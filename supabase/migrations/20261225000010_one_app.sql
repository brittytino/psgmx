-- The website is the one app, on phones too. This adds notifications for
-- installed devices (Web Push) and removes what only the old phone app used.

DROP TABLE IF EXISTS public.app_config, public.app_release_notes, public.device_tokens CASCADE;
DROP FUNCTION IF EXISTS public.update_app_config_timestamp();
UPDATE public.org_settings SET value = value - 'mobile_app' WHERE key = 'features';
UPDATE public.org_settings SET value = value - 'android_url' - 'ios_url' WHERE key = 'landing';

-- One row per browser or phone that allowed notifications.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    endpoint   TEXT PRIMARY KEY CHECK (endpoint ~ '^https://' AND length(endpoint) <= 2000),
    user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    p256dh     TEXT NOT NULL,
    auth       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON public.push_subscriptions (user_id);
-- Written by the web server only: a device can pass from one person to another.
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS pushed_at TIMESTAMPTZ;
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS pushed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS notifications_unpushed_idx ON public.notifications (generated_at) WHERE pushed_at IS NULL;
CREATE INDEX IF NOT EXISTS announcements_unpushed_idx ON public.announcements (created_at) WHERE pushed_at IS NULL;

-- Everything published since the last call, once per device that should hear of
-- it. Rows are marked first, so two callers never send the same one. Older rows
-- are marked without being sent. Audiences match the notifications_read policy.
CREATE OR REPLACE FUNCTION public.take_push_queue() RETURNS TABLE (endpoint text, p256dh text, auth text, title text, body text, path text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
    IF NOT public.is_service_context() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    RETURN QUERY
    WITH taken_notifications AS (
        UPDATE public.notifications SET pushed_at = now() WHERE pushed_at IS NULL AND generated_at <= now() RETURNING *
    ), taken_announcements AS (
        UPDATE public.announcements SET pushed_at = now() WHERE pushed_at IS NULL RETURNING *
    ), messages AS (
        SELECT u.id AS user_id, n.title, n.message, COALESCE(n.action_path, '') AS path
        FROM taken_notifications n
        JOIN public.users u ON CASE
            WHEN n.target_user_id IS NOT NULL THEN u.id = n.target_user_id
            ELSE (n.batch_id IS NULL OR n.batch_id = u.batch_id) AND CASE n.target_audience
                WHEN 'all' THEN true
                WHEN 'students' THEN u.role_label = 'Student'
                WHEN 'team_leaders' THEN public.is_team_leader(u.id)
                WHEN 'coordinators' THEN public.is_coordinator(u.id)
                WHEN 'placement_reps' THEN public.is_superadmin(u.id)
                ELSE false END
            END
        WHERE n.is_active AND n.generated_at > now() - INTERVAL '2 hours' AND (n.valid_until IS NULL OR n.valid_until > now())
          AND CASE n.notification_type WHEN 'announcement' THEN u.announcements_enabled WHEN 'reminder' THEN u.task_reminders_enabled ELSE true END
        UNION ALL
        SELECT u.id, a.title, a.message, ''
        FROM taken_announcements a
        JOIN public.users u ON a.batch_id IS NULL OR a.batch_id = u.batch_id
        WHERE a.created_at > now() - INTERVAL '2 hours' AND (a.expiry_date IS NULL OR a.expiry_date > now()) AND u.announcements_enabled
    )
    SELECT s.endpoint, s.p256dh, s.auth, m.title, left(m.message, 300), m.path
    FROM messages m JOIN public.push_subscriptions s ON s.user_id = m.user_id;
END;
$$;

-- Devices of students who switched reminders on and have not done today's
-- questions yet.
CREATE OR REPLACE FUNCTION public.daily_five_reminder_devices() RETURNS TABLE (endpoint text, p256dh text, auth text, streak integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
    IF NOT public.is_service_context() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
    IF NOT public.feature_enabled('daily_five') THEN RETURN; END IF;
    RETURN QUERY
    SELECT s.endpoint, s.p256dh, s.auth, COALESCE(k.current_streak, 0)
    FROM public.push_subscriptions s
    JOIN public.users u ON u.id = s.user_id
    JOIN public.batches b ON b.id = u.batch_id AND b.status IN ('active_junior', 'active_senior')
    LEFT JOIN public.daily_five_streaks k ON k.user_id = u.id
    WHERE u.role_label = 'Student' AND u.task_reminders_enabled
      AND k.last_completed_date IS DISTINCT FROM CURRENT_DATE;
END;
$$;

REVOKE ALL ON FUNCTION public.take_push_queue(), public.daily_five_reminder_devices() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_push_queue(), public.daily_five_reminder_devices() TO service_role;
