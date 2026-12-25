-- Baseline schema: types, tables, constraints and indexes.
--
-- Runs once on an empty database. Databases created from an older release
-- already have these tables: skip this file and apply 02 onwards
-- (scripts/migrate.sh detects that case, see docs/SELF_HOSTING.md).

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

CREATE TYPE public.quest_status AS ENUM (
    'draft',
    'published',
    'paused',
    'archived'
);

CREATE TYPE public.quest_type AS ENUM (
    'coding',
    'sql',
    'system_design',
    'debugging',
    'aptitude',
    'core_cs',
    'communication'
);

CREATE TYPE public.submission_verdict AS ENUM (
    'pending',
    'verified_complete',
    'failed_tests',
    'failed_ai_quality',
    'error',
    'timeout'
);


-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE public.ai_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'AI Senior conversation' NOT NULL,
    context_summary text DEFAULT '' NOT NULL,
    last_model_used text,
    last_message_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_conversations_pkey PRIMARY KEY (id)
);

CREATE TABLE public.ai_generated_tests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid,
    batch_id uuid NOT NULL,
    week_number smallint NOT NULL,
    year smallint NOT NULL,
    domain text NOT NULL,
    question_count smallint DEFAULT 10 NOT NULL,
    status text DEFAULT 'generated' NOT NULL,
    model_used text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    published_at timestamp with time zone,
    CONSTRAINT ai_generated_tests_domain_check CHECK (domain IN ('aptitude', 'core_cs', 'coding', 'dbms', 'networks', 'os', 'general')),
    CONSTRAINT ai_generated_tests_status_check CHECK (status IN ('generated', 'published', 'faculty_reviewed', 'cancelled')),
    CONSTRAINT ai_generated_tests_pkey PRIMARY KEY (id)
);

CREATE TABLE public.ai_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    model_used text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_messages_content_check CHECK (((char_length(content) >= 1) AND (char_length(content) <= 12000))),
    CONSTRAINT ai_messages_role_check CHECK (role IN ('user', 'assistant')),
    CONSTRAINT ai_messages_pkey PRIMARY KEY (id)
);

CREATE TABLE public.ai_query_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    query_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_query_logs_pkey PRIMARY KEY (id)
);

CREATE TABLE public.announcement_reads (
    announcement_id uuid NOT NULL,
    user_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT announcement_reads_pkey PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    is_priority boolean DEFAULT false NOT NULL,
    expiry_date timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    batch_id uuid,
    CONSTRAINT announcements_pkey PRIMARY KEY (id)
);

CREATE TABLE public.app_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    min_required_version text DEFAULT '1.0.0' NOT NULL,
    latest_version text DEFAULT '1.0.0' NOT NULL,
    force_update boolean DEFAULT false NOT NULL,
    update_message text DEFAULT 'A new version of the app is available.',
    github_release_url text,
    android_download_url text,
    ios_download_url text,
    emergency_block boolean DEFAULT false NOT NULL,
    emergency_message text DEFAULT 'App temporarily unavailable.',
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by text,
    rollout_stage text DEFAULT 'full' NOT NULL,
    enabled_batch_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    pilot_user_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    CONSTRAINT app_config_rollout_stage_check CHECK (rollout_stage IN ('internal', 'pilot', 'batch', 'full')),
    CONSTRAINT app_config_pkey PRIMARY KEY (id)
);

CREATE TABLE public.app_release_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    version text NOT NULL,
    title text NOT NULL,
    highlights text[] DEFAULT '{}' NOT NULL,
    description text,
    release_date date DEFAULT CURRENT_DATE NOT NULL,
    platform text DEFAULT 'all' NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT app_release_notes_platform_check CHECK (platform IN ('android', 'ios', 'all')),
    CONSTRAINT app_release_notes_pkey PRIMARY KEY (id),
    CONSTRAINT app_release_notes_version_key UNIQUE (version)
);

CREATE TABLE public.apti_dsa_daily_bank (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    day_of_year integer NOT NULL,
    dsa_title text NOT NULL,
    dsa_difficulty text NOT NULL,
    dsa_topic text NOT NULL,
    dsa_external_link text,
    dsa_hint text,
    aptitude_questions jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT apti_dsa_daily_bank_day_of_year_check CHECK (((day_of_year >= 1) AND (day_of_year <= 366))),
    CONSTRAINT apti_dsa_daily_bank_dsa_difficulty_check CHECK (dsa_difficulty IN ('easy', 'medium', 'hard')),
    CONSTRAINT apti_dsa_daily_bank_day_of_year_key UNIQUE (day_of_year),
    CONSTRAINT apti_dsa_daily_bank_pkey PRIMARY KEY (id)
);

CREATE TABLE public.assessment_blueprints (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid NOT NULL,
    owner_faculty_id uuid NOT NULL,
    title_prefix text DEFAULT 'Weekly readiness check' NOT NULL,
    topics text[] DEFAULT '{}' NOT NULL,
    question_count integer DEFAULT 20 NOT NULL,
    duration_minutes integer DEFAULT 30 NOT NULL,
    exams_per_week integer DEFAULT 1 NOT NULL,
    publish_weekday integer DEFAULT 6 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT assessment_blueprints_duration_minutes_check CHECK (((duration_minutes >= 10) AND (duration_minutes <= 120))),
    CONSTRAINT assessment_blueprints_exams_per_week_check CHECK (((exams_per_week >= 1) AND (exams_per_week <= 2))),
    CONSTRAINT assessment_blueprints_publish_weekday_check CHECK (((publish_weekday >= 1) AND (publish_weekday <= 7))),
    CONSTRAINT assessment_blueprints_question_count_check CHECK (((question_count >= 5) AND (question_count <= 50))),
    CONSTRAINT assessment_blueprints_batch_id_owner_faculty_id_key UNIQUE (batch_id, owner_faculty_id),
    CONSTRAINT assessment_blueprints_pkey PRIMARY KEY (id)
);

CREATE TABLE public.attendance_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    date date NOT NULL,
    team_id text NOT NULL,
    status text NOT NULL,
    marked_by uuid,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attendance_records_status_check CHECK (status IN ('PRESENT', 'ABSENT', 'NA')),
    CONSTRAINT attendance_records_pkey PRIMARY KEY (id),
    CONSTRAINT attendance_records_user_id_date_key UNIQUE (user_id, date)
);

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    batch_id uuid,
    CONSTRAINT audit_logs_pkey PRIMARY KEY (id)
);

CREATE TABLE public.batches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_code text NOT NULL,
    start_year integer NOT NULL,
    end_year integer NOT NULL,
    status text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT batches_status_check CHECK (status IN ('pending_onboarding', 'active_junior', 'active_senior', 'graduated')),
    CONSTRAINT batches_batch_code_key UNIQUE (batch_code),
    CONSTRAINT batches_pkey PRIMARY KEY (id)
);

CREATE TABLE public.ca_timetable_global (
    id integer DEFAULT 1 NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    synced_by text,
    CONSTRAINT single_row CHECK ((id = 1)),
    CONSTRAINT ca_timetable_global_pkey PRIMARY KEY (id)
);

CREATE TABLE public.code_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    quest_id uuid NOT NULL,
    student_id uuid NOT NULL,
    attempt_number smallint DEFAULT 1 NOT NULL,
    language text NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    code_storage_path text,
    piston_results_json jsonb,
    ai_evaluation_json jsonb,
    ai_model_used text,
    verdict public.submission_verdict DEFAULT 'pending'::public.submission_verdict NOT NULL,
    is_verified_complete boolean DEFAULT false NOT NULL,
    verification_reason text,
    code_sha256 text,
    source_bytes integer,
    completed_at timestamp with time zone,
    CONSTRAINT code_submissions_pkey PRIMARY KEY (id),
    CONSTRAINT code_submissions_quest_id_student_id_attempt_number_key UNIQUE (quest_id, student_id, attempt_number)
);

CREATE TABLE public.collaboration_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_type text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    visibility text DEFAULT 'batch' NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    posted_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    disclaimer text DEFAULT 'Community information only. This is not an official placement drive; confirm every opportunity with your placement office.' NOT NULL,
    moderation_status text DEFAULT 'approved' NOT NULL,
    moderated_by uuid,
    moderated_at timestamp with time zone,
    CONSTRAINT collaboration_posts_moderation_status_check CHECK (moderation_status IN ('approved', 'hidden')),
    CONSTRAINT collaboration_posts_post_type_check CHECK (post_type IN ('project', 'mentorship', 'learning_event', 'career_information', 'unofficial_opportunity', 'job')),
    CONSTRAINT collaboration_posts_visibility_check CHECK (visibility IN ('lineage_only', 'batch', 'department')),
    CONSTRAINT collaboration_posts_pkey PRIMARY KEY (id)
);

CREATE TABLE public.communication_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    student_id uuid NOT NULL,
    prompt_text text NOT NULL,
    audio_storage_path text,
    duration_seconds smallint,
    transcript text,
    ai_scores_json jsonb,
    ai_model_used text,
    ai_evaluated_at timestamp with time zone,
    faculty_reviewed boolean DEFAULT false NOT NULL,
    faculty_reviewer_id uuid,
    faculty_score smallint,
    faculty_notes text,
    faculty_reviewed_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT communication_attempts_faculty_score_check CHECK (((faculty_score >= 0) AND (faculty_score <= 10))),
    CONSTRAINT communication_attempts_pkey PRIMARY KEY (id)
);

CREATE TABLE public.communication_prompt_bank (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    prompt_text text NOT NULL,
    category text NOT NULL,
    difficulty text NOT NULL,
    evaluation_focus text[] DEFAULT '{}' NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT communication_prompt_bank_category_check CHECK (category IN ('introduction', 'behavioural', 'technical_explanation', 'project_defence', 'group_discussion', 'workplace', 'storytelling')),
    CONSTRAINT communication_prompt_bank_difficulty_check CHECK (difficulty IN ('easy', 'medium', 'hard')),
    CONSTRAINT communication_prompt_bank_pkey PRIMARY KEY (id),
    CONSTRAINT communication_prompt_bank_prompt_text_key UNIQUE (prompt_text)
);

CREATE TABLE public.companies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid NOT NULL,
    name text NOT NULL,
    visit_date date NOT NULL,
    roles_offered text[] DEFAULT '{}' NOT NULL,
    package_band text,
    eligibility text,
    rounds jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT companies_pkey PRIMARY KEY (id)
);

CREATE TABLE public.daily_content_completions (
    user_id uuid NOT NULL,
    content_type text NOT NULL,
    item_date date DEFAULT CURRENT_DATE NOT NULL,
    completed_at timestamp with time zone DEFAULT now() NOT NULL,
    notes text,
    CONSTRAINT daily_content_completions_content_type_check CHECK (content_type IN ('project_task', 'apti_dsa')),
    CONSTRAINT daily_content_completions_pkey PRIMARY KEY (user_id, content_type, item_date)
);

CREATE TABLE public.daily_five_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    attempt_date date DEFAULT CURRENT_DATE NOT NULL,
    question_ids uuid[] NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    correct_count integer,
    accuracy_rate numeric,
    flagged boolean DEFAULT false NOT NULL,
    flag_reason text,
    answers jsonb,
    CONSTRAINT daily_five_attempts_pkey PRIMARY KEY (id),
    CONSTRAINT daily_five_attempts_user_id_attempt_date_key UNIQUE (user_id, attempt_date)
);

CREATE TABLE public.daily_five_streaks (
    user_id uuid NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    freezes_remaining integer DEFAULT 2 NOT NULL,
    freezes_reset_month text DEFAULT to_char(now(), 'YYYY-MM') NOT NULL,
    last_completed_date date,
    last_accuracy_rate numeric(4,3),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT daily_five_streaks_current_streak_check CHECK ((current_streak >= 0)),
    CONSTRAINT daily_five_streaks_freezes_remaining_check CHECK (((freezes_remaining >= 0) AND (freezes_remaining <= 2))),
    CONSTRAINT daily_five_streaks_last_accuracy_rate_check CHECK (((last_accuracy_rate >= (0)::numeric) AND (last_accuracy_rate <= (1)::numeric))),
    CONSTRAINT daily_five_streaks_longest_streak_check CHECK ((longest_streak >= 0)),
    CONSTRAINT daily_five_streaks_pkey PRIMARY KEY (user_id)
);

CREATE TABLE public.daily_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    date date NOT NULL,
    topic_type text NOT NULL,
    title text NOT NULL,
    reference_link text,
    subject text,
    uploaded_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    batch_id uuid,
    CONSTRAINT daily_tasks_topic_type_check CHECK (topic_type IN ('leetcode', 'core')),
    CONSTRAINT daily_tasks_pkey PRIMARY KEY (id)
);

CREATE TABLE public.defaulter_flags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    defaulter_status boolean DEFAULT false NOT NULL,
    defaulter_reason text DEFAULT '' NOT NULL,
    consecutive_absences integer DEFAULT 0 NOT NULL,
    attendance_percentage numeric(5,2),
    detected_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    notes text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT defaulter_flags_pkey PRIMARY KEY (id),
    CONSTRAINT defaulter_flags_user_id_key UNIQUE (user_id)
);

CREATE TABLE public.device_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token text NOT NULL,
    platform text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT device_tokens_platform_check CHECK (platform IN ('android', 'ios', 'web')),
    CONSTRAINT device_tokens_pkey PRIMARY KEY (id),
    CONSTRAINT device_tokens_token_key UNIQUE (token)
);

CREATE TABLE public.ecampus_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reg_no text NOT NULL,
    data jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ecampus_attendance_pkey PRIMARY KEY (id),
    CONSTRAINT ecampus_attendance_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.ecampus_bunked_subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reg_no text NOT NULL,
    course_code text NOT NULL,
    course_title text,
    total_hours integer DEFAULT 0 NOT NULL,
    total_present integer DEFAULT 0 NOT NULL,
    percentage numeric,
    can_bunk integer DEFAULT 0 NOT NULL,
    need_attend integer DEFAULT 0 NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ecampus_bunked_subjects_pkey PRIMARY KEY (id),
    CONSTRAINT ecampus_bunked_subjects_reg_no_course_code_key UNIQUE (reg_no, course_code)
);

CREATE TABLE public.ecampus_ca_marks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reg_no text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ecampus_ca_marks_pkey PRIMARY KEY (id),
    CONSTRAINT ecampus_ca_marks_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.ecampus_ca_timetable (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reg_no text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ecampus_ca_timetable_pkey PRIMARY KEY (id),
    CONSTRAINT ecampus_ca_timetable_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.ecampus_cgpa (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reg_no text NOT NULL,
    data jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ecampus_cgpa_pkey PRIMARY KEY (id),
    CONSTRAINT ecampus_cgpa_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.ecampus_weekly_timetable (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reg_no text NOT NULL,
    week_start date NOT NULL,
    data jsonb DEFAULT '[]'::jsonb NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ecampus_weekly_timetable_pkey PRIMARY KEY (id),
    CONSTRAINT ecampus_weekly_timetable_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.experience_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    event_key text NOT NULL,
    source_type text NOT NULL,
    source_id uuid,
    xp integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT experience_events_xp_check CHECK (((xp >= 1) AND (xp <= 500))),
    CONSTRAINT experience_events_pkey PRIMARY KEY (id),
    CONSTRAINT experience_events_user_id_event_key_source_type_source_id_key UNIQUE (user_id, event_key, source_type, source_id)
);

CREATE TABLE public.fyp_feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    faculty_id uuid NOT NULL,
    comment text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fyp_feedback_pkey PRIMARY KEY (id)
);

CREATE TABLE public.fyp_progress_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    student_id uuid NOT NULL,
    note text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fyp_progress_logs_pkey PRIMARY KEY (id)
);

CREATE TABLE public.fyp_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid,
    student_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    guide_name text,
    team_members_count integer DEFAULT 1 NOT NULL,
    status text DEFAULT 'proposal' NOT NULL,
    repository_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    domain text,
    problem_statement text,
    architecture_summary text,
    demonstration_url text,
    evidence_confidence text DEFAULT 'low' NOT NULL,
    CONSTRAINT fyp_projects_evidence_confidence_check CHECK (evidence_confidence IN ('low', 'medium', 'high')),
    CONSTRAINT fyp_projects_status_check CHECK (status IN ('proposal', 'in_progress', 'completed', 'archived')),
    CONSTRAINT fyp_projects_pkey PRIMARY KEY (id)
);

CREATE TABLE public.interview_patterns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author_id uuid,
    title text NOT NULL,
    pattern_type text NOT NULL,
    historical_context text,
    preparation_helped text NOT NULL,
    mistakes text,
    example_themes text[] DEFAULT '{}' NOT NULL,
    advice text NOT NULL,
    company_name text,
    batch_year text,
    approval_status text DEFAULT 'pending' NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    review_notes text,
    review_due_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_system_archived boolean DEFAULT false NOT NULL,
    CONSTRAINT interview_patterns_advice_check CHECK ((char_length(TRIM(BOTH FROM advice)) >= 20)),
    CONSTRAINT interview_patterns_approval_status_check CHECK (approval_status IN ('draft', 'pending', 'changes_requested', 'approved', 'rejected', 'retired')),
    CONSTRAINT interview_patterns_pattern_type_check CHECK (pattern_type IN ('aptitude_screening', 'coding_round', 'technical_deep_dive', 'fyp_discussion', 'behavioural', 'group_discussion', 'general')),
    CONSTRAINT interview_patterns_preparation_helped_check CHECK ((char_length(TRIM(BOTH FROM preparation_helped)) >= 20)),
    CONSTRAINT interview_patterns_title_check CHECK (((char_length(TRIM(BOTH FROM title)) >= 5) AND (char_length(TRIM(BOTH FROM title)) <= 160))),
    CONSTRAINT interview_patterns_pkey PRIMARY KEY (id)
);

CREATE TABLE public.journey_missions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    journey_id uuid NOT NULL,
    mission_type text NOT NULL,
    title text NOT NULL,
    skill_dimension text,
    estimated_minutes integer DEFAULT 5 NOT NULL,
    action_path text,
    status text DEFAULT 'available' NOT NULL,
    progress jsonb DEFAULT '{}'::jsonb NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT journey_missions_estimated_minutes_check CHECK (((estimated_minutes >= 1) AND (estimated_minutes <= 180))),
    CONSTRAINT journey_missions_status_check CHECK (status IN ('available', 'in_progress', 'completed', 'skipped')),
    CONSTRAINT journey_missions_pkey PRIMARY KEY (id)
);

CREATE TABLE public.knowledge_brain_articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author_id uuid,
    title text NOT NULL,
    summary text,
    content text NOT NULL,
    tags text[] DEFAULT '{}' NOT NULL,
    company_name text,
    source text,
    batch_year text,
    view_count integer DEFAULT 0 NOT NULL,
    approval_status text DEFAULT 'pending' NOT NULL,
    search_vector tsvector,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    review_due_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_brain_articles_approval_status_check CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    CONSTRAINT knowledge_brain_articles_pkey PRIMARY KEY (id)
);

CREATE TABLE public.knowledge_embeddings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    chunk_text text NOT NULL,
    chunk_index integer DEFAULT 0 NOT NULL,
    embedding public.vector(384),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT knowledge_embeddings_pkey PRIMARY KEY (id)
);

CREATE TABLE public.leetcode_stat_snapshots (
    username text NOT NULL,
    snapshot_date date DEFAULT CURRENT_DATE NOT NULL,
    total_solved integer DEFAULT 0 NOT NULL,
    easy_solved integer DEFAULT 0 NOT NULL,
    medium_solved integer DEFAULT 0 NOT NULL,
    hard_solved integer DEFAULT 0 NOT NULL,
    ranking integer DEFAULT 0 NOT NULL,
    captured_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leetcode_stat_snapshots_pkey PRIMARY KEY (username, snapshot_date)
);

CREATE TABLE public.leetcode_stats (
    username text NOT NULL,
    total_solved integer DEFAULT 0,
    easy_solved integer DEFAULT 0,
    medium_solved integer DEFAULT 0,
    hard_solved integer DEFAULT 0,
    ranking integer DEFAULT 0,
    weekly_score integer DEFAULT 0,
    profile_picture text,
    username_last_changed_at timestamp with time zone,
    flagged boolean DEFAULT false NOT NULL,
    flag_reason text,
    last_updated timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT leetcode_stats_pkey PRIMARY KEY (username)
);

CREATE TABLE public.lineage_map (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    senior_user_id uuid,
    senior_quote text,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL,
    assigned_by uuid,
    CONSTRAINT lineage_map_pkey PRIMARY KEY (id),
    CONSTRAINT lineage_map_student_id_key UNIQUE (student_id)
);

CREATE TABLE public.lineage_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    alumni_id uuid NOT NULL,
    topic text NOT NULL,
    question text NOT NULL,
    status text DEFAULT 'pending' NOT NULL,
    redirected_to uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    responded_at timestamp with time zone,
    CONSTRAINT lineage_requests_question_check CHECK (((char_length(TRIM(BOTH FROM question)) >= 5) AND (char_length(TRIM(BOTH FROM question)) <= 1000))),
    CONSTRAINT lineage_requests_status_check CHECK (status IN ('pending', 'accepted', 'declined', 'redirected')),
    CONSTRAINT lineage_requests_topic_check CHECK (((char_length(TRIM(BOTH FROM topic)) >= 2) AND (char_length(TRIM(BOTH FROM topic)) <= 120))),
    CONSTRAINT lineage_requests_pkey PRIMARY KEY (id)
);

CREATE TABLE public.mentor_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    mentor_id uuid NOT NULL,
    batch_id uuid NOT NULL,
    assigned_by uuid NOT NULL,
    focus_areas text[] DEFAULT '{}' NOT NULL,
    active boolean DEFAULT true NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone,
    CONSTRAINT mentor_assignments_pkey PRIMARY KEY (id)
);

CREATE TABLE public.mentorship_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    requester_id uuid NOT NULL,
    mentor_id uuid,
    topic text NOT NULL,
    context text NOT NULL,
    preferred_response text DEFAULT 'async' NOT NULL,
    status text DEFAULT 'requested' NOT NULL,
    resolution_note text,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mentorship_requests_context_check CHECK (((char_length(TRIM(BOTH FROM context)) >= 10) AND (char_length(TRIM(BOTH FROM context)) <= 1500))),
    CONSTRAINT mentorship_requests_preferred_response_check CHECK (preferred_response IN ('async', 'call', 'in_person')),
    CONSTRAINT mentorship_requests_status_check CHECK (status IN ('requested', 'accepted', 'answered', 'declined', 'redirected', 'cancelled')),
    CONSTRAINT mentorship_requests_topic_check CHECK (((char_length(TRIM(BOTH FROM topic)) >= 3) AND (char_length(TRIM(BOTH FROM topic)) <= 100))),
    CONSTRAINT mentorship_requests_pkey PRIMARY KEY (id)
);

CREATE TABLE public.mock_exam_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    question_text text NOT NULL,
    option_a text,
    option_b text,
    option_c text,
    option_d text,
    correct_option text NOT NULL,
    marks integer DEFAULT 1 NOT NULL,
    order_index integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    explanation text,
    difficulty text,
    topic_tag text,
    CONSTRAINT mock_exam_questions_correct_option_check CHECK (correct_option IN ('A', 'B', 'C', 'D')),
    CONSTRAINT mock_exam_questions_difficulty_check CHECK (difficulty IN ('easy', 'medium', 'hard')),
    CONSTRAINT mock_exam_questions_pkey PRIMARY KEY (id)
);

CREATE TABLE public.mock_exam_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    student_id uuid NOT NULL,
    session_token uuid DEFAULT gen_random_uuid() NOT NULL,
    started_at timestamp with time zone,
    submitted_at timestamp with time zone,
    score numeric,
    raw_marks numeric,
    out_of numeric,
    total_questions integer,
    proctoring_flags jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'in_progress' NOT NULL,
    voided_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reflection text,
    reflected_at timestamp with time zone,
    CONSTRAINT mock_exam_results_status_check CHECK (status IN ('in_progress', 'submitted', 'auto_submitted', 'voided')),
    CONSTRAINT mock_exam_results_exam_id_student_id_key UNIQUE (exam_id, student_id),
    CONSTRAINT mock_exam_results_pkey PRIMARY KEY (id)
);

CREATE TABLE public.mock_exams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    duration_minutes integer DEFAULT 60 NOT NULL,
    total_marks integer DEFAULT 0 NOT NULL,
    exam_date timestamp with time zone,
    batch_id uuid,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    automation_key text,
    generated_from_blueprint uuid,
    auto_generated boolean DEFAULT false NOT NULL,
    ai_generated boolean DEFAULT false NOT NULL,
    domain text,
    CONSTRAINT mock_exams_domain_check CHECK (domain IN ('aptitude', 'core_cs', 'coding', 'dbms', 'networks', 'os', 'general')),
    CONSTRAINT mock_exams_pkey PRIMARY KEY (id)
);

CREATE TABLE public.notification_reads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    notification_id uuid NOT NULL,
    user_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    dismissed_at timestamp with time zone,
    CONSTRAINT notification_reads_notification_id_user_id_key UNIQUE (notification_id, user_id),
    CONSTRAINT notification_reads_pkey PRIMARY KEY (id)
);

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    notification_type text NOT NULL,
    tone text,
    target_audience text NOT NULL,
    generated_at timestamp with time zone DEFAULT now() NOT NULL,
    valid_until timestamp with time zone,
    created_by uuid,
    is_active boolean DEFAULT true NOT NULL,
    batch_id uuid,
    target_user_id uuid,
    action_path text,
    category text DEFAULT 'announcement' NOT NULL,
    CONSTRAINT notifications_category_check CHECK (category IN ('action_required', 'scheduled_reminder', 'progress', 'community', 'announcement', 'system')),
    CONSTRAINT notifications_notification_type_check CHECK (notification_type IN ('motivation', 'reminder', 'alert', 'announcement', 'birthday', 'action_required', 'progress', 'community', 'system')),
    CONSTRAINT notifications_target_audience_check CHECK (target_audience IN ('all', 'students', 'team_leaders', 'coordinators', 'placement_reps', 'G1', 'G2', 'user')),
    CONSTRAINT notifications_tone_check CHECK (tone IN ('serious', 'friendly', 'humorous')),
    CONSTRAINT notifications_pkey PRIMARY KEY (id)
);

CREATE TABLE public.otp_rate_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT otp_rate_log_pkey PRIMARY KEY (id)
);

CREATE TABLE public.otp_verification_attempts (
    email text NOT NULL,
    failed_count integer DEFAULT 0 NOT NULL,
    last_failed_at timestamp with time zone,
    locked_until timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT otp_verification_attempts_failed_count_check CHECK ((failed_count >= 0)),
    CONSTRAINT otp_verification_attempts_pkey PRIMARY KEY (email)
);

CREATE TABLE public.placement_attendance (
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    status text NOT NULL,
    marked_by uuid NOT NULL,
    marked_at timestamp with time zone DEFAULT now() NOT NULL,
    notes text,
    CONSTRAINT placement_attendance_status_check CHECK (status IN ('present', 'absent', 'excused')),
    CONSTRAINT placement_attendance_pkey PRIMARY KEY (session_id, user_id)
);

CREATE TABLE public.placement_log_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    user_id uuid NOT NULL,
    round_name text NOT NULL,
    experience_text text NOT NULL,
    is_moderated boolean DEFAULT false NOT NULL,
    moderated_by uuid,
    approval_status text DEFAULT 'pending' NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT placement_log_entries_approval_status_check CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    CONSTRAINT placement_log_entries_pkey PRIMARY KEY (id)
);

CREATE TABLE public.placement_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid NOT NULL,
    scheduled_by uuid NOT NULL,
    session_datetime timestamp with time zone NOT NULL,
    topic text NOT NULL,
    description text,
    session_type character varying(50) DEFAULT 'Other'::character varying,
    session_mode character varying(20) DEFAULT 'Offline'::character varying,
    duration_minutes integer DEFAULT 60,
    location character varying(255) DEFAULT 'TBA'::character varying,
    is_locked boolean DEFAULT false,
    target_team_ids text[],
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT placement_sessions_pkey PRIMARY KEY (id)
);

CREATE TABLE public.preparation_tracks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid,
    title text NOT NULL,
    summary text NOT NULL,
    stage text DEFAULT 'all' NOT NULL,
    skill_domains text[] DEFAULT '{}' NOT NULL,
    difficulty text DEFAULT 'adaptive' NOT NULL,
    estimated_weeks integer DEFAULT 4 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT preparation_tracks_difficulty_check CHECK (difficulty IN ('foundation', 'intermediate', 'advanced', 'adaptive')),
    CONSTRAINT preparation_tracks_estimated_weeks_check CHECK (((estimated_weeks >= 1) AND (estimated_weeks <= 24))),
    CONSTRAINT preparation_tracks_stage_check CHECK (stage IN ('foundation', 'proof', 'all')),
    CONSTRAINT preparation_tracks_summary_check CHECK (((char_length(TRIM(BOTH FROM summary)) >= 10) AND (char_length(TRIM(BOTH FROM summary)) <= 1000))),
    CONSTRAINT preparation_tracks_title_check CHECK (((char_length(TRIM(BOTH FROM title)) >= 3) AND (char_length(TRIM(BOTH FROM title)) <= 120))),
    CONSTRAINT preparation_tracks_pkey PRIMARY KEY (id)
);

CREATE TABLE public.project_task_bank (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    day_of_year integer NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    category text NOT NULL,
    difficulty text NOT NULL,
    reference_link text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT project_task_bank_category_check CHECK (category IN ('Web Dev', 'DBMS', 'OOP-Java', 'System Design', 'Git-DevOps', 'Testing', 'Cloud Basics')),
    CONSTRAINT project_task_bank_day_of_year_check CHECK (((day_of_year >= 1) AND (day_of_year <= 366))),
    CONSTRAINT project_task_bank_difficulty_check CHECK (difficulty IN ('easy', 'medium', 'hard')),
    CONSTRAINT project_task_bank_day_of_year_key UNIQUE (day_of_year),
    CONSTRAINT project_task_bank_pkey PRIMARY KEY (id)
);

CREATE TABLE public.quest_test_cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quest_id uuid NOT NULL,
    case_index smallint NOT NULL,
    stdin text DEFAULT '' NOT NULL,
    expected_stdout text NOT NULL,
    is_sample boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quest_test_cases_case_index_check CHECK (((case_index >= 0) AND (case_index <= 50))),
    CONSTRAINT quest_test_cases_pkey PRIMARY KEY (id),
    CONSTRAINT quest_test_cases_quest_id_case_index_key UNIQUE (quest_id, case_index)
);

CREATE TABLE public.question_bank (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_text text NOT NULL,
    options jsonb NOT NULL,
    correct_option integer NOT NULL,
    topic text NOT NULL,
    difficulty text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT question_bank_correct_option_check CHECK (((correct_option >= 0) AND (correct_option <= 3))),
    CONSTRAINT question_bank_difficulty_check CHECK (difficulty IN ('easy', 'medium', 'hard')),
    CONSTRAINT question_bank_pkey PRIMARY KEY (id)
);

CREATE TABLE public.quests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    authored_by uuid,
    title text NOT NULL,
    type public.quest_type DEFAULT 'coding'::public.quest_type NOT NULL,
    status public.quest_status DEFAULT 'draft'::public.quest_status NOT NULL,
    problem_md text NOT NULL,
    difficulty smallint DEFAULT 3 NOT NULL,
    allowed_languages text[] DEFAULT ARRAY['python', 'java', 'cpp', 'javascript'] NOT NULL,
    time_limit_seconds smallint DEFAULT 3 NOT NULL,
    memory_limit_mb smallint DEFAULT 256 NOT NULL,
    test_suite_storage_path text,
    sample_cases_json jsonb,
    min_pass_rate numeric(4,3) DEFAULT 0.700 NOT NULL,
    min_ai_quality_score smallint DEFAULT 5 NOT NULL,
    max_attempts smallint DEFAULT 10 NOT NULL,
    target_batch_id uuid,
    target_team_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    available_from timestamp with time zone,
    due_at timestamp with time zone,
    topic_tags text[] DEFAULT '{}' NOT NULL,
    xp_reward smallint DEFAULT 50 NOT NULL,
    slug text,
    bank_origin text DEFAULT 'original' NOT NULL,
    is_system_seed boolean DEFAULT false NOT NULL,
    starter_code_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    solution_contract text DEFAULT 'stdin_stdout' NOT NULL,
    CONSTRAINT quests_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 5))),
    CONSTRAINT quests_min_ai_quality_score_check CHECK (((min_ai_quality_score >= 0) AND (min_ai_quality_score <= 10))),
    CONSTRAINT quests_min_pass_rate_check CHECK (((min_pass_rate >= (0)::numeric) AND (min_pass_rate <= (1)::numeric))),
    CONSTRAINT quests_solution_contract_check CHECK ((solution_contract = 'stdin_stdout')),
    CONSTRAINT quests_time_limit_seconds_check CHECK (((time_limit_seconds >= 1) AND (time_limit_seconds <= 10))),
    CONSTRAINT quests_title_check CHECK (((char_length(title) >= 3) AND (char_length(title) <= 200))),
    CONSTRAINT quests_pkey PRIMARY KEY (id)
);

CREATE TABLE public.readiness_dimension_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    dimension text NOT NULL,
    score numeric(5,2) NOT NULL,
    confidence text DEFAULT 'low' NOT NULL,
    evidence_count integer DEFAULT 0 NOT NULL,
    evidence_fresh_at timestamp with time zone,
    algorithm_version text DEFAULT 'v2' NOT NULL,
    evidence jsonb DEFAULT '[]'::jsonb NOT NULL,
    computed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT readiness_dimension_scores_confidence_check CHECK (confidence IN ('low', 'medium', 'high')),
    CONSTRAINT readiness_dimension_scores_dimension_check CHECK (dimension IN ('aptitude_reasoning', 'coding_problem_solving', 'core_computer_science', 'communication_interview', 'assessment_performance', 'portfolio_project')),
    CONSTRAINT readiness_dimension_scores_evidence_count_check CHECK ((evidence_count >= 0)),
    CONSTRAINT readiness_dimension_scores_score_check CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric))),
    CONSTRAINT readiness_dimension_scores_pkey PRIMARY KEY (id),
    CONSTRAINT readiness_dimension_scores_user_id_dimension_algorithm_vers_key UNIQUE (user_id, dimension, algorithm_version)
);

CREATE TABLE public.readiness_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    score numeric(5,2) NOT NULL,
    computed_at timestamp with time zone DEFAULT now() NOT NULL,
    components_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT readiness_scores_score_check CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric))),
    CONSTRAINT readiness_scores_pkey PRIMARY KEY (id)
);

CREATE TABLE public.scheduled_attendance_dates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    date date NOT NULL,
    is_working_day boolean DEFAULT true NOT NULL,
    scheduled_by uuid,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    batch_id uuid,
    CONSTRAINT scheduled_attendance_dates_pkey PRIMARY KEY (id)
);

CREATE TABLE public.sprint_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    domain text,
    duration_minutes smallint NOT NULL,
    question_ids uuid[] NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    correct_count integer,
    total_questions integer,
    accuracy_rate numeric(4,3),
    answers jsonb,
    CONSTRAINT sprint_attempts_duration_minutes_check CHECK (duration_minutes IN (5, 10, 20)),
    CONSTRAINT sprint_attempts_pkey PRIMARY KEY (id)
);

CREATE TABLE public.sprint_revisit_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    question_id uuid NOT NULL,
    topic text NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    -- 0: not answered correctly yet. 1: once; it comes back on due_on to be sure.
    stage smallint DEFAULT 0 NOT NULL,
    due_on date DEFAULT CURRENT_DATE NOT NULL,
    resolved_at timestamp with time zone,
    CONSTRAINT sprint_revisit_queue_pkey PRIMARY KEY (id)
);

CREATE TABLE public.support_cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    case_type text NOT NULL,
    title text NOT NULL,
    context text NOT NULL,
    status text DEFAULT 'requested' NOT NULL,
    owner_id uuid,
    goal text,
    action_plan jsonb DEFAULT '[]'::jsonb NOT NULL,
    review_at timestamp with time zone,
    resolution text,
    privacy_level text DEFAULT 'faculty_student' NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT support_cases_case_type_check CHECK (case_type IN ('student_request', 'evidence_gap', 'assessment_support', 'academic_continuity', 'identity', 'privacy', 'technical')),
    CONSTRAINT support_cases_privacy_level_check CHECK (privacy_level IN ('faculty_student', 'governance')),
    CONSTRAINT support_cases_status_check CHECK (status IN ('suggested', 'requested', 'active', 'review_due', 'resolved', 'closed')),
    CONSTRAINT support_cases_pkey PRIMARY KEY (id)
);

CREATE TABLE public.task_completions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    task_date date NOT NULL,
    completed boolean DEFAULT false NOT NULL,
    completed_at timestamp with time zone,
    verified_by uuid,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT task_completions_pkey PRIMARY KEY (id),
    CONSTRAINT task_completions_user_id_task_date_key UNIQUE (user_id, task_date)
);

CREATE TABLE public.teams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    batch_id uuid NOT NULL,
    team_name text NOT NULL,
    team_leader_id uuid,
    target_size integer DEFAULT 6 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    team_code text NOT NULL,
    objective text,
    CONSTRAINT teams_target_size_check CHECK (((target_size >= 3) AND (target_size <= 20))),
    CONSTRAINT teams_pkey PRIMARY KEY (id)
);

CREATE TABLE public.user_auth_identities (
    auth_user_id uuid NOT NULL,
    user_id uuid NOT NULL,
    email text NOT NULL,
    email_type text NOT NULL,
    verified_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_auth_identities_email_type_check CHECK (email_type IN ('personal', 'college')),
    CONSTRAINT user_auth_identities_pkey PRIMARY KEY (auth_user_id)
);

CREATE TABLE public.user_ecampus_credentials (
    user_id uuid NOT NULL,
    encrypted_password bytea NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_ecampus_credentials_pkey PRIMARY KEY (user_id)
);

CREATE TABLE public.user_experience (
    user_id uuid NOT NULL,
    lifetime_xp integer DEFAULT 0 NOT NULL,
    level integer DEFAULT 1 NOT NULL,
    last_meaningful_action_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_experience_level_check CHECK ((level >= 1)),
    CONSTRAINT user_experience_lifetime_xp_check CHECK ((lifetime_xp >= 0)),
    CONSTRAINT user_experience_pkey PRIMARY KEY (user_id)
);

CREATE TABLE public.user_feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    category text DEFAULT 'general' NOT NULL,
    feedback_text text NOT NULL,
    rating integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_feedback_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT user_feedback_pkey PRIMARY KEY (id)
);

CREATE TABLE public.user_mastery (
    user_id uuid NOT NULL,
    skill_key text NOT NULL,
    level text DEFAULT 'discovering' NOT NULL,
    confidence text DEFAULT 'low' NOT NULL,
    evidence_count integer DEFAULT 0 NOT NULL,
    last_evidence_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_mastery_confidence_check CHECK (confidence IN ('low', 'medium', 'high')),
    CONSTRAINT user_mastery_level_check CHECK (level IN ('discovering', 'practising', 'applying', 'demonstrating', 'maintaining')),
    CONSTRAINT user_mastery_pkey PRIMARY KEY (user_id, skill_key)
);

CREATE TABLE public.user_permissions (
    user_id uuid NOT NULL,
    permission_key text NOT NULL,
    granted_by uuid,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_permissions_permission_key_check CHECK (permission_key IN ('manage_members', 'configure_teams', 'schedule_preparation_sessions', 'mark_preparation_participation', 'publish_quests', 'publish_announcements', 'manage_preparation_tracks', 'moderate_interview_patterns', 'view_batch_analytics', 'view_ai_mentor', 'governance_admin', 'schedule_placement_sessions', 'mark_placement_attendance', 'publish_tasks', 'manage_company_records', 'moderate_placement_log')),
    CONSTRAINT user_permissions_pkey PRIMARY KEY (user_id, permission_key)
);

CREATE TABLE public.users (
    id uuid NOT NULL,
    email text NOT NULL,
    reg_no text NOT NULL,
    reg_no_is_placeholder boolean DEFAULT false NOT NULL,
    name text NOT NULL,
    team_id text,
    batch text DEFAULT '' NOT NULL,
    batch_id uuid,
    gender text,
    dob date,
    role_label text DEFAULT 'Student' NOT NULL,
    roles jsonb DEFAULT '{"isStudent": true, "isTeamLeader": false, "isCoordinator": false, "isPlacementRep": false}'::jsonb NOT NULL,
    leetcode_username text,
    ecampus_password_set boolean DEFAULT false NOT NULL,
    onboarding_complete boolean DEFAULT false NOT NULL,
    mentorship_open boolean DEFAULT false NOT NULL,
    show_birthday_publicly boolean DEFAULT false NOT NULL,
    avatar_url text,
    linkedin_url text,
    github_url text,
    current_company text,
    current_role_title text,
    skills text[] DEFAULT '{}' NOT NULL,
    interests text[] DEFAULT '{}' NOT NULL,
    career_goal text,
    arrears jsonb DEFAULT '[]'::jsonb NOT NULL,
    birthday_notifications_enabled boolean DEFAULT true,
    leetcode_notifications_enabled boolean DEFAULT true,
    task_reminders_enabled boolean DEFAULT true,
    attendance_alerts_enabled boolean DEFAULT true,
    announcements_enabled boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    personal_email text,
    college_email text,
    team_uuid uuid,
    target_role_family text,
    confidence_aptitude smallint,
    confidence_coding smallint,
    confidence_core_cs smallint,
    confidence_communication smallint,
    practice_days_per_week smallint,
    reminder_window text,
    CONSTRAINT users_confidence_aptitude_check CHECK (((confidence_aptitude >= 1) AND (confidence_aptitude <= 3))),
    CONSTRAINT users_confidence_coding_check CHECK (((confidence_coding >= 1) AND (confidence_coding <= 3))),
    CONSTRAINT users_confidence_communication_check CHECK (((confidence_communication >= 1) AND (confidence_communication <= 3))),
    CONSTRAINT users_confidence_core_cs_check CHECK (((confidence_core_cs >= 1) AND (confidence_core_cs <= 3))),
    CONSTRAINT users_practice_days_per_week_check CHECK (((practice_days_per_week >= 1) AND (practice_days_per_week <= 7))),
    CONSTRAINT users_reminder_window_check CHECK (reminder_window IN ('morning', 'afternoon', 'evening')),
    CONSTRAINT users_role_label_check CHECK (role_label IN ('Student', 'Faculty', 'Alumni', 'HOD')),
    CONSTRAINT users_target_role_family_check CHECK (target_role_family IN ('product_engineering', 'service_engineering', 'research', 'undecided')),
    CONSTRAINT users_email_key UNIQUE (email),
    CONSTRAINT users_pkey PRIMARY KEY (id),
    CONSTRAINT users_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.weekly_journeys (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    week_start date NOT NULL,
    stage text NOT NULL,
    status text DEFAULT 'active' NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT weekly_journeys_stage_check CHECK (stage IN ('foundation', 'proof', 'alumni_contribution')),
    CONSTRAINT weekly_journeys_status_check CHECK (status IN ('active', 'completed', 'expired')),
    CONSTRAINT weekly_journeys_pkey PRIMARY KEY (id),
    CONSTRAINT weekly_journeys_user_id_week_start_key UNIQUE (user_id, week_start)
);

CREATE TABLE public.whitelist (
    email text NOT NULL,
    name text,
    reg_no text,
    reg_no_is_placeholder boolean DEFAULT false NOT NULL,
    batch text,
    batch_id uuid,
    team_id text,
    gender text,
    dob date,
    leetcode_username text,
    roles jsonb,
    created_at timestamp with time zone DEFAULT now(),
    personal_email text,
    college_email text,
    team_uuid uuid,
    role_label text DEFAULT 'Student' NOT NULL,
    CONSTRAINT whitelist_role_label_check CHECK (role_label IN ('Student', 'Faculty', 'Alumni', 'HOD')),
    CONSTRAINT whitelist_pkey PRIMARY KEY (email),
    CONSTRAINT whitelist_reg_no_key UNIQUE (reg_no)
);

CREATE TABLE public.whitelist_email_aliases (
    email text NOT NULL,
    whitelist_email text NOT NULL,
    email_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whitelist_email_aliases_email_type_check CHECK (email_type IN ('personal', 'college')),
    CONSTRAINT whitelist_email_aliases_pkey PRIMARY KEY (email)
);


-- ---------------------------------------------------------------------------
-- Foreign keys
-- ---------------------------------------------------------------------------

ALTER TABLE ONLY public.ai_conversations ADD CONSTRAINT ai_conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.ai_generated_tests ADD CONSTRAINT ai_generated_tests_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.ai_generated_tests ADD CONSTRAINT ai_generated_tests_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.mock_exams(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.ai_messages ADD CONSTRAINT ai_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.ai_conversations(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.ai_query_logs ADD CONSTRAINT ai_query_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.announcement_reads ADD CONSTRAINT announcement_reads_announcement_id_fkey FOREIGN KEY (announcement_id) REFERENCES public.announcements(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.announcement_reads ADD CONSTRAINT announcement_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.announcements ADD CONSTRAINT announcements_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.announcements ADD CONSTRAINT announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.assessment_blueprints ADD CONSTRAINT assessment_blueprints_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.assessment_blueprints ADD CONSTRAINT assessment_blueprints_owner_faculty_id_fkey FOREIGN KEY (owner_faculty_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.attendance_records ADD CONSTRAINT attendance_records_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.attendance_records ADD CONSTRAINT attendance_records_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.audit_logs ADD CONSTRAINT audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.audit_logs ADD CONSTRAINT audit_logs_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.code_submissions ADD CONSTRAINT code_submissions_quest_id_fkey FOREIGN KEY (quest_id) REFERENCES public.quests(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.code_submissions ADD CONSTRAINT code_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.collaboration_posts ADD CONSTRAINT collaboration_posts_moderated_by_fkey FOREIGN KEY (moderated_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.collaboration_posts ADD CONSTRAINT collaboration_posts_posted_by_fkey FOREIGN KEY (posted_by) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.communication_attempts ADD CONSTRAINT communication_attempts_faculty_reviewer_id_fkey FOREIGN KEY (faculty_reviewer_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.communication_attempts ADD CONSTRAINT communication_attempts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.companies ADD CONSTRAINT companies_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.companies ADD CONSTRAINT companies_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.daily_content_completions ADD CONSTRAINT daily_content_completions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.daily_five_attempts ADD CONSTRAINT daily_five_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.daily_five_streaks ADD CONSTRAINT daily_five_streaks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.daily_tasks ADD CONSTRAINT daily_tasks_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.daily_tasks ADD CONSTRAINT daily_tasks_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.defaulter_flags ADD CONSTRAINT defaulter_flags_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.defaulter_flags ADD CONSTRAINT defaulter_flags_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.device_tokens ADD CONSTRAINT device_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.ecampus_attendance ADD CONSTRAINT ecampus_attendance_reg_no_fkey FOREIGN KEY (reg_no) REFERENCES public.whitelist(reg_no) ON DELETE CASCADE;
ALTER TABLE ONLY public.ecampus_bunked_subjects ADD CONSTRAINT ecampus_bunked_subjects_reg_no_fkey FOREIGN KEY (reg_no) REFERENCES public.whitelist(reg_no) ON DELETE CASCADE;
ALTER TABLE ONLY public.ecampus_ca_marks ADD CONSTRAINT ecampus_ca_marks_reg_no_fkey FOREIGN KEY (reg_no) REFERENCES public.whitelist(reg_no) ON DELETE CASCADE;
ALTER TABLE ONLY public.ecampus_ca_timetable ADD CONSTRAINT ecampus_ca_timetable_reg_no_fkey FOREIGN KEY (reg_no) REFERENCES public.whitelist(reg_no) ON DELETE CASCADE;
ALTER TABLE ONLY public.ecampus_cgpa ADD CONSTRAINT ecampus_cgpa_reg_no_fkey FOREIGN KEY (reg_no) REFERENCES public.whitelist(reg_no) ON DELETE CASCADE;
ALTER TABLE ONLY public.ecampus_weekly_timetable ADD CONSTRAINT ecampus_weekly_timetable_reg_no_fkey FOREIGN KEY (reg_no) REFERENCES public.whitelist(reg_no) ON DELETE CASCADE;
ALTER TABLE ONLY public.experience_events ADD CONSTRAINT experience_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fyp_feedback ADD CONSTRAINT fyp_feedback_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.fyp_feedback ADD CONSTRAINT fyp_feedback_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.fyp_projects(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fyp_progress_logs ADD CONSTRAINT fyp_progress_logs_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.fyp_projects(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fyp_progress_logs ADD CONSTRAINT fyp_progress_logs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fyp_projects ADD CONSTRAINT fyp_projects_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.fyp_projects ADD CONSTRAINT fyp_projects_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.interview_patterns ADD CONSTRAINT interview_patterns_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.interview_patterns ADD CONSTRAINT interview_patterns_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.journey_missions ADD CONSTRAINT journey_missions_journey_id_fkey FOREIGN KEY (journey_id) REFERENCES public.weekly_journeys(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.knowledge_brain_articles ADD CONSTRAINT knowledge_brain_articles_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.knowledge_brain_articles ADD CONSTRAINT knowledge_brain_articles_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.knowledge_embeddings ADD CONSTRAINT knowledge_embeddings_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.knowledge_brain_articles(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.leetcode_stat_snapshots ADD CONSTRAINT leetcode_stat_snapshots_username_fkey FOREIGN KEY (username) REFERENCES public.leetcode_stats(username) ON DELETE CASCADE;
ALTER TABLE ONLY public.lineage_map ADD CONSTRAINT lineage_map_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.lineage_map ADD CONSTRAINT lineage_map_senior_user_id_fkey FOREIGN KEY (senior_user_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.lineage_map ADD CONSTRAINT lineage_map_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.lineage_requests ADD CONSTRAINT lineage_requests_alumni_id_fkey FOREIGN KEY (alumni_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.lineage_requests ADD CONSTRAINT lineage_requests_redirected_to_fkey FOREIGN KEY (redirected_to) REFERENCES public.users(id);
ALTER TABLE ONLY public.lineage_requests ADD CONSTRAINT lineage_requests_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mentor_assignments ADD CONSTRAINT mentor_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.mentor_assignments ADD CONSTRAINT mentor_assignments_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mentor_assignments ADD CONSTRAINT mentor_assignments_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.mentor_assignments ADD CONSTRAINT mentor_assignments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mentorship_requests ADD CONSTRAINT mentorship_requests_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.mentorship_requests ADD CONSTRAINT mentorship_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_questions ADD CONSTRAINT mock_exam_questions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.mock_exams(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_results ADD CONSTRAINT mock_exam_results_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.mock_exams(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_results ADD CONSTRAINT mock_exam_results_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_results ADD CONSTRAINT mock_exam_results_voided_by_fkey FOREIGN KEY (voided_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.mock_exams ADD CONSTRAINT mock_exams_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.mock_exams ADD CONSTRAINT mock_exams_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.mock_exams ADD CONSTRAINT mock_exams_generated_from_blueprint_fkey FOREIGN KEY (generated_from_blueprint) REFERENCES public.assessment_blueprints(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.notification_reads ADD CONSTRAINT notification_reads_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES public.notifications(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.notification_reads ADD CONSTRAINT notification_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.placement_attendance ADD CONSTRAINT placement_attendance_marked_by_fkey FOREIGN KEY (marked_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.placement_attendance ADD CONSTRAINT placement_attendance_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.placement_sessions(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.placement_attendance ADD CONSTRAINT placement_attendance_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.placement_log_entries ADD CONSTRAINT placement_log_entries_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.placement_log_entries ADD CONSTRAINT placement_log_entries_moderated_by_fkey FOREIGN KEY (moderated_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.placement_log_entries ADD CONSTRAINT placement_log_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.placement_sessions ADD CONSTRAINT placement_sessions_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.placement_sessions ADD CONSTRAINT placement_sessions_scheduled_by_fkey FOREIGN KEY (scheduled_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.preparation_tracks ADD CONSTRAINT preparation_tracks_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.preparation_tracks ADD CONSTRAINT preparation_tracks_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.quest_test_cases ADD CONSTRAINT quest_test_cases_quest_id_fkey FOREIGN KEY (quest_id) REFERENCES public.quests(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.question_bank ADD CONSTRAINT question_bank_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.quests ADD CONSTRAINT quests_authored_by_fkey FOREIGN KEY (authored_by) REFERENCES public.users(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.quests ADD CONSTRAINT quests_target_batch_id_fkey FOREIGN KEY (target_batch_id) REFERENCES public.batches(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.readiness_dimension_scores ADD CONSTRAINT readiness_dimension_scores_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.readiness_scores ADD CONSTRAINT readiness_scores_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.scheduled_attendance_dates ADD CONSTRAINT scheduled_attendance_dates_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.scheduled_attendance_dates ADD CONSTRAINT scheduled_attendance_dates_scheduled_by_fkey FOREIGN KEY (scheduled_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.sprint_attempts ADD CONSTRAINT sprint_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.sprint_revisit_queue ADD CONSTRAINT sprint_revisit_queue_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.question_bank(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.sprint_revisit_queue ADD CONSTRAINT sprint_revisit_queue_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.support_cases ADD CONSTRAINT support_cases_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.support_cases ADD CONSTRAINT support_cases_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.support_cases ADD CONSTRAINT support_cases_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.task_completions ADD CONSTRAINT task_completions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.task_completions ADD CONSTRAINT task_completions_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.teams ADD CONSTRAINT teams_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.teams ADD CONSTRAINT teams_team_leader_id_fkey FOREIGN KEY (team_leader_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.user_auth_identities ADD CONSTRAINT user_auth_identities_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_auth_identities ADD CONSTRAINT user_auth_identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_ecampus_credentials ADD CONSTRAINT user_ecampus_credentials_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_experience ADD CONSTRAINT user_experience_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_feedback ADD CONSTRAINT user_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_mastery ADD CONSTRAINT user_mastery_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_permissions ADD CONSTRAINT user_permissions_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.user_permissions ADD CONSTRAINT user_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.users ADD CONSTRAINT users_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.users ADD CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.users ADD CONSTRAINT users_team_uuid_fkey FOREIGN KEY (team_uuid) REFERENCES public.teams(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.weekly_journeys ADD CONSTRAINT weekly_journeys_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.whitelist ADD CONSTRAINT whitelist_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.batches(id);
ALTER TABLE ONLY public.whitelist_email_aliases ADD CONSTRAINT whitelist_email_aliases_whitelist_email_fkey FOREIGN KEY (whitelist_email) REFERENCES public.whitelist(email) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.whitelist ADD CONSTRAINT whitelist_team_uuid_fkey FOREIGN KEY (team_uuid) REFERENCES public.teams(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX idx_ai_conversations_user_time ON public.ai_conversations USING btree (user_id, last_message_at DESC);
CREATE INDEX idx_ai_messages_conversation_time ON public.ai_messages USING btree (conversation_id, created_at DESC);
CREATE UNIQUE INDEX idx_ai_tests_week_domain_batch ON public.ai_generated_tests USING btree (week_number, year, domain, batch_id);
CREATE INDEX idx_announcements_created_at ON public.announcements USING btree (created_at DESC);
CREATE INDEX idx_announcements_priority ON public.announcements USING btree (is_priority DESC);
CREATE INDEX idx_apti_dsa_daily_bank_doy ON public.apti_dsa_daily_bank USING btree (day_of_year);
CREATE INDEX idx_attendance_date ON public.attendance_records USING btree (date);
CREATE INDEX idx_attendance_status ON public.attendance_records USING btree (status);
CREATE INDEX idx_attendance_team_id ON public.attendance_records USING btree (team_id);
CREATE INDEX idx_attendance_user_id ON public.attendance_records USING btree (user_id);
CREATE INDEX idx_audit_logs_actor_id ON public.audit_logs USING btree (actor_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs USING btree (created_at DESC);
CREATE INDEX idx_batches_code ON public.batches USING btree (batch_code);
CREATE INDEX idx_batches_status ON public.batches USING btree (status);
CREATE INDEX idx_comm_active ON public.communication_attempts USING btree (student_id, is_active) WHERE (is_active = true);
CREATE INDEX idx_comm_student ON public.communication_attempts USING btree (student_id);
CREATE INDEX idx_companies_batch_date ON public.companies USING btree (batch_id, visit_date);
CREATE INDEX idx_completions_task_date ON public.task_completions USING btree (task_date);
CREATE INDEX idx_completions_user_id ON public.task_completions USING btree (user_id);
CREATE UNIQUE INDEX idx_daily_tasks_batch_date_topic ON public.daily_tasks USING btree (batch_id, date, topic_type) NULLS NOT DISTINCT;
CREATE INDEX idx_daily_tasks_date ON public.daily_tasks USING btree (date);
CREATE INDEX idx_daily_tasks_topic_type ON public.daily_tasks USING btree (topic_type);
CREATE INDEX idx_defaulter_detected_at ON public.defaulter_flags USING btree (detected_at DESC);
CREATE INDEX idx_defaulter_status ON public.defaulter_flags USING btree (defaulter_status);
CREATE INDEX idx_device_tokens_user ON public.device_tokens USING btree (user_id);
CREATE INDEX idx_ecampus_att_pct ON public.ecampus_attendance USING btree ((((data -> 'summary'::text) ->> 'overall_percentage'::text)));
CREATE INDEX idx_ecampus_att_reg_no ON public.ecampus_attendance USING btree (reg_no);
CREATE INDEX idx_ecampus_att_synced_at ON public.ecampus_attendance USING btree (synced_at DESC);
CREATE INDEX idx_ecampus_bunked_reg_no ON public.ecampus_bunked_subjects USING btree (reg_no);
CREATE INDEX idx_ecampus_bunked_synced_at ON public.ecampus_bunked_subjects USING btree (synced_at DESC);
CREATE INDEX idx_ecampus_ca_reg_no ON public.ecampus_ca_marks USING btree (reg_no);
CREATE INDEX idx_ecampus_ca_synced_at ON public.ecampus_ca_marks USING btree (synced_at DESC);
CREATE INDEX idx_ecampus_ca_tt_reg_no ON public.ecampus_ca_timetable USING btree (reg_no);
CREATE INDEX idx_ecampus_ca_tt_synced_at ON public.ecampus_ca_timetable USING btree (synced_at DESC);
CREATE INDEX idx_ecampus_cgpa_reg_no ON public.ecampus_cgpa USING btree (reg_no);
CREATE INDEX idx_ecampus_cgpa_synced_at ON public.ecampus_cgpa USING btree (synced_at DESC);
CREATE INDEX idx_ecampus_cgpa_val ON public.ecampus_cgpa USING btree (((data ->> 'cgpa'::text)));
CREATE INDEX idx_interview_patterns_status_created ON public.interview_patterns USING btree (approval_status, created_at DESC);
CREATE INDEX idx_knowledge_review_due ON public.knowledge_brain_articles USING btree (review_due_at) WHERE (review_due_at IS NOT NULL);
CREATE UNIQUE INDEX idx_knowledge_source_unique ON public.knowledge_brain_articles USING btree (source) WHERE (source ~~ 'interview_pattern:%'::text);
CREATE INDEX idx_leetcode_stats_total ON public.leetcode_stats USING btree (total_solved DESC);
CREATE INDEX idx_leetcode_stats_weekly ON public.leetcode_stats USING btree (weekly_score DESC);
CREATE INDEX idx_lineage_requests_alumni_open ON public.lineage_requests USING btree (alumni_id) WHERE (status = 'pending'::text);
CREATE INDEX idx_lineage_requests_student ON public.lineage_requests USING btree (student_id, created_at DESC);
CREATE INDEX idx_log_entries_company ON public.placement_log_entries USING btree (company_id, created_at DESC);
CREATE INDEX idx_log_entries_user ON public.placement_log_entries USING btree (user_id);
CREATE UNIQUE INDEX idx_mock_exam_automation_key ON public.mock_exams USING btree (automation_key) WHERE (automation_key IS NOT NULL);
CREATE UNIQUE INDEX idx_one_active_mentor_per_student ON public.mentor_assignments USING btree (student_id) WHERE active;
CREATE INDEX idx_otp_rate_log_email_time ON public.otp_rate_log USING btree (email, sent_at DESC);
CREATE INDEX idx_placement_attendance_session ON public.placement_attendance USING btree (session_id);
CREATE INDEX idx_placement_attendance_user ON public.placement_attendance USING btree (user_id, session_id);
CREATE INDEX idx_placement_sessions_batch ON public.placement_sessions USING btree (batch_id, session_datetime DESC);
CREATE INDEX idx_placement_sessions_datetime ON public.placement_sessions USING btree (session_datetime);
CREATE INDEX idx_preparation_tracks_batch_stage ON public.preparation_tracks USING btree (batch_id, stage, is_active);
CREATE INDEX idx_project_task_bank_doy ON public.project_task_bank USING btree (day_of_year);
CREATE INDEX idx_question_bank_active ON public.question_bank USING btree (is_active);
CREATE INDEX idx_question_bank_difficulty ON public.question_bank USING btree (difficulty);
CREATE INDEX idx_question_bank_topic ON public.question_bank USING btree (topic);
CREATE INDEX idx_quests_authored_by ON public.quests USING btree (authored_by);
CREATE INDEX idx_quests_batch ON public.quests USING btree (target_batch_id);
CREATE INDEX idx_quests_due ON public.quests USING btree (due_at);
CREATE UNIQUE INDEX idx_quests_slug_unique ON public.quests USING btree (slug) WHERE (slug IS NOT NULL);
CREATE INDEX idx_quests_status ON public.quests USING btree (status);
CREATE INDEX idx_readiness_user_time ON public.readiness_scores USING btree (user_id, computed_at DESC);
CREATE UNIQUE INDEX idx_scheduled_dates_batch_date ON public.scheduled_attendance_dates USING btree (batch_id, date) NULLS NOT DISTINCT;
CREATE INDEX idx_scheduled_dates_date ON public.scheduled_attendance_dates USING btree (date);
CREATE INDEX idx_sprint_attempts_user_time ON public.sprint_attempts USING btree (user_id, started_at DESC);
CREATE INDEX idx_sprint_revisit_open ON public.sprint_revisit_queue USING btree (user_id) WHERE (resolved_at IS NULL);
CREATE UNIQUE INDEX idx_sprint_revisit_unique_open ON public.sprint_revisit_queue USING btree (user_id, question_id) WHERE (resolved_at IS NULL);
CREATE INDEX idx_submissions_quest ON public.code_submissions USING btree (quest_id);
CREATE INDEX idx_submissions_student ON public.code_submissions USING btree (student_id);
CREATE INDEX idx_submissions_verified ON public.code_submissions USING btree (is_verified_complete) WHERE (is_verified_complete = true);
CREATE UNIQUE INDEX idx_teams_batch_code_unique ON public.teams USING btree (batch_id, team_code);
CREATE INDEX idx_teams_batch_id ON public.teams USING btree (batch_id);
CREATE UNIQUE INDEX idx_user_auth_identities_lower_email ON public.user_auth_identities USING btree (lower(email));
CREATE INDEX idx_user_auth_identities_user_id ON public.user_auth_identities USING btree (user_id);
CREATE INDEX idx_user_permissions_user ON public.user_permissions USING btree (user_id);
CREATE INDEX idx_users_batch ON public.users USING btree (batch);
CREATE INDEX idx_users_batch_id ON public.users USING btree (batch_id);
CREATE UNIQUE INDEX idx_users_college_email_unique ON public.users USING btree (lower(college_email)) WHERE (college_email IS NOT NULL);
CREATE INDEX idx_users_email ON public.users USING btree (email);
CREATE UNIQUE INDEX idx_users_personal_email_unique ON public.users USING btree (lower(personal_email)) WHERE (personal_email IS NOT NULL);
CREATE INDEX idx_users_reg_no ON public.users USING btree (reg_no);
CREATE INDEX idx_users_roles ON public.users USING gin (roles);
CREATE INDEX idx_users_team_id ON public.users USING btree (team_id);
CREATE INDEX idx_users_team_uuid ON public.users USING btree (team_uuid);
CREATE UNIQUE INDEX idx_whitelist_aliases_lower_email ON public.whitelist_email_aliases USING btree (lower(email));
CREATE UNIQUE INDEX idx_whitelist_college_email_unique ON public.whitelist USING btree (lower(college_email)) WHERE (college_email IS NOT NULL);
CREATE INDEX idx_whitelist_email ON public.whitelist USING btree (email);
CREATE UNIQUE INDEX idx_whitelist_personal_email_unique ON public.whitelist USING btree (lower(personal_email)) WHERE (personal_email IS NOT NULL);
CREATE INDEX idx_whitelist_reg_no ON public.whitelist USING btree (reg_no);
CREATE INDEX idx_whitelist_team_uuid ON public.whitelist USING btree (team_uuid);
CREATE INDEX knowledge_brain_articles_search_idx ON public.knowledge_brain_articles USING gin (search_vector);
CREATE INDEX knowledge_embeddings_article_idx ON public.knowledge_embeddings USING btree (article_id);

-- ---------------------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------------------

COMMENT ON COLUMN public.users.reg_no_is_placeholder IS 'True when the real register number is not known yet (new intake, or staff without one). Every other table joins on user id, so reg_no can be corrected at any time.';
COMMENT ON COLUMN public.users.interests IS 'Student-selected technical or career interests used to personalize preparation.';
COMMENT ON COLUMN public.users.career_goal IS 'Optional student career direction captured during first login.';
COMMENT ON TABLE public.ai_generated_tests IS 'Tracks AI-generated weekly mock tests so the scheduler never generates the same week twice. Status: generated -> published -> faculty_reviewed.';
COMMENT ON COLUMN public.batches.status IS 'pending_onboarding: batch has arrived but students only have placeholder register numbers (see users.reg_no_is_placeholder) — not yet fully onboarded. active_junior/active_senior/graduated follow the normal 2-year lifecycle.';
COMMENT ON TABLE public.companies IS 'Company visits recorded per batch: date, roles, eligibility and rounds.';
COMMENT ON TABLE public.mentor_assignments IS 'One-to-one mentorship: each active student has at most one active faculty mentor. Assigned by an administrator or Faculty/HOD. All changes are audit-logged by the assign_student_mentor trigger.';
COMMENT ON TABLE public.otp_verification_attempts IS 'Service-role-only OTP failure state. Three invalid attempts lock an email for 15 minutes.';
COMMENT ON TABLE public.placement_log_entries IS 'Round-by-round experiences written against a company visit. New long-form write-ups belong in interview_patterns.';
COMMENT ON TABLE public.user_ecampus_credentials IS 'eCampus portal password, encrypted with pgcrypto (pgp_sym_encrypt). No RLS policies granted to authenticated/anon — service_role only. The encryption key is a database-level setting (app.ecampus_encryption_key) set once by an admin, never shipped to any client — only the SECURITY DEFINER functions in 06_functions.sql ever read it.';
