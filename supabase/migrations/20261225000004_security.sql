-- Access control: row level security, grants and realtime.
--
-- Re-runnable. All policies in the public schema are dropped and recreated so
-- that this file is the complete picture of who can do what:
--
--   * superadmin (Placement Representative)  everything, except other people's
--     private conversations and credentials, and never edits earned scores
--   * admin (Coordinator)                    the permissions a superadmin has
--     switched on, inside the batches they manage
--   * faculty and HOD                        academic content and all batches
--   * everyone else                          their own records and published content
--
-- The "*_batch_boundary" policies are RESTRICTIVE: they apply on top of all others.

DO $$
DECLARE
    p RECORD;
BEGIN
    FOR p IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
    END LOOP;
    FOR p IN SELECT relname AS tablename FROM pg_class
             WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relowner = current_user::regrole LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', p.tablename);
    END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- ai_conversations
CREATE POLICY ai_conversations_own ON public.ai_conversations TO authenticated USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());

-- ai_generated_tests
CREATE POLICY ai_generated_tests_read ON public.ai_generated_tests FOR SELECT TO authenticated USING ((public.is_faculty_or_hod(public.current_user_id()) OR public.is_placement_rep(public.current_user_id())));
CREATE POLICY superadmin_read ON public.ai_generated_tests FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- ai_messages
CREATE POLICY ai_messages_own ON public.ai_messages TO authenticated USING ((EXISTS ( SELECT 1 FROM public.ai_conversations c WHERE ((c.id = ai_messages.conversation_id) AND (c.user_id = public.current_user_id()))))) WITH CHECK ((EXISTS ( SELECT 1 FROM public.ai_conversations c WHERE ((c.id = ai_messages.conversation_id) AND (c.user_id = public.current_user_id())))));

-- ai_query_logs
CREATE POLICY ai_query_logs_select_faculty_hod ON public.ai_query_logs FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));

-- announcement_reads
CREATE POLICY announcement_reads_own_insert ON public.announcement_reads FOR INSERT TO authenticated WITH CHECK (user_id = public.current_user_id());
CREATE POLICY announcement_reads_own_select ON public.announcement_reads FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY announcement_reads_own_update ON public.announcement_reads FOR UPDATE TO authenticated USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());

-- announcements
CREATE POLICY announcements_batch_boundary ON public.announcements AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY announcements_manage ON public.announcements TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_announcements') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_announcements') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY announcements_read_all ON public.announcements FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_all ON public.announcements TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- app_config
CREATE POLICY app_config_read_public ON public.app_config FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY superadmin_all ON public.app_config TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- app_release_notes
CREATE POLICY release_notes_read ON public.app_release_notes FOR SELECT TO authenticated USING (is_published);
CREATE POLICY superadmin_all ON public.app_release_notes TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- apti_dsa_daily_bank
CREATE POLICY apti_dsa_daily_bank_read ON public.apti_dsa_daily_bank FOR SELECT TO authenticated USING ((is_active = true));
CREATE POLICY apti_dsa_daily_bank_write ON public.apti_dsa_daily_bank TO authenticated USING (public.user_has_permission(public.current_user_id(), 'publish_quests')) WITH CHECK (public.user_has_permission(public.current_user_id(), 'publish_quests'));
CREATE POLICY superadmin_all ON public.apti_dsa_daily_bank TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- assessment_blueprints
CREATE POLICY assessment_blueprints_faculty_manage ON public.assessment_blueprints TO authenticated USING (((owner_faculty_id = public.current_user_id()) OR (EXISTS ( SELECT 1 FROM public.users u WHERE ((u.id = public.current_user_id()) AND (u.role_label = 'HOD')))))) WITH CHECK (((owner_faculty_id = public.current_user_id()) OR (EXISTS ( SELECT 1 FROM public.users u WHERE ((u.id = public.current_user_id()) AND (u.role_label = 'HOD'))))));
CREATE POLICY superadmin_all ON public.assessment_blueprints TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- attendance_records
CREATE POLICY attendance_batch_boundary ON public.attendance_records AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY attendance_insert_placement_rep ON public.attendance_records FOR INSERT TO authenticated WITH CHECK (public.is_admin(public.current_user_id()));
CREATE POLICY attendance_insert_team_leader ON public.attendance_records FOR INSERT TO authenticated WITH CHECK ((public.is_team_leader(public.current_user_id()) AND (team_id = public.get_user_team(public.current_user_id())) AND public.is_date_scheduled(date)));
CREATE POLICY attendance_read_admins ON public.attendance_records FOR SELECT TO authenticated USING (public.is_admin(public.current_user_id()));
CREATE POLICY attendance_read_own ON public.attendance_records FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY attendance_read_team ON public.attendance_records FOR SELECT TO authenticated USING ((public.is_team_leader(public.current_user_id()) AND (team_id = public.get_user_team(public.current_user_id()))));
CREATE POLICY attendance_update_placement_rep ON public.attendance_records FOR UPDATE TO authenticated USING (public.is_admin(public.current_user_id()));
CREATE POLICY attendance_update_team_leader ON public.attendance_records FOR UPDATE TO authenticated USING ((public.is_team_leader(public.current_user_id()) AND (team_id = public.get_user_team(public.current_user_id())) AND public.is_date_scheduled(date))) WITH CHECK ((public.is_team_leader(public.current_user_id()) AND (team_id = public.get_user_team(public.current_user_id())) AND public.is_date_scheduled(date)));
CREATE POLICY superadmin_all ON public.attendance_records TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- audit_logs
CREATE POLICY audit_logs_batch_boundary ON public.audit_logs AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY audit_logs_read ON public.audit_logs FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));
CREATE POLICY audit_logs_select_faculty_hod ON public.audit_logs FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY audit_logs_write ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (actor_id = public.current_user_id() AND (public.is_admin(public.current_user_id()) OR public.is_faculty_or_hod(public.current_user_id())));

-- batches
CREATE POLICY batches_read_all ON public.batches FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_all ON public.batches TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- ca_timetable_global
CREATE POLICY authenticated_read_ca_timetable_global ON public.ca_timetable_global FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_all ON public.ca_timetable_global TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- code_submissions
CREATE POLICY submissions_faculty_read_assigned ON public.code_submissions FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1 FROM public.mentor_assignments ma WHERE ((ma.student_id = code_submissions.student_id) AND (ma.mentor_id = public.current_user_id()) AND ma.active))) OR (EXISTS ( SELECT 1 FROM public.users u WHERE ((u.id = public.current_user_id()) AND (u.role_label = 'HOD'))))));
CREATE POLICY submissions_students_read_own ON public.code_submissions FOR SELECT TO authenticated USING (student_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.code_submissions FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- collaboration_posts
CREATE POLICY collaboration_posts_insert_own ON public.collaboration_posts FOR INSERT TO authenticated WITH CHECK (posted_by = public.current_user_id());
CREATE POLICY collaboration_posts_moderator_read ON public.collaboration_posts FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR public.user_has_permission(public.current_user_id(), 'moderate_interview_patterns'));
-- Also needed to close a post: the changed row must still be readable.
CREATE POLICY collaboration_posts_select_own ON public.collaboration_posts FOR SELECT TO authenticated USING (posted_by = public.current_user_id());
CREATE POLICY collaboration_posts_select ON public.collaboration_posts FOR SELECT TO authenticated USING (((is_active = true) AND ((moderation_status = 'approved') OR (posted_by = public.current_user_id())) AND ((visibility = 'department') OR (posted_by = public.current_user_id()) OR (EXISTS ( SELECT 1 FROM public.users viewer, public.users author WHERE ((viewer.id = public.current_user_id()) AND (author.id = collaboration_posts.posted_by) AND (collaboration_posts.visibility = 'batch') AND (viewer.batch_id = author.batch_id)))) OR ((visibility = 'lineage_only') AND (EXISTS ( SELECT 1 FROM public.lineage_map lineage WHERE (((lineage.student_id = public.current_user_id()) AND (lineage.senior_user_id = collaboration_posts.posted_by)) OR ((lineage.senior_user_id = public.current_user_id()) AND (lineage.student_id = collaboration_posts.posted_by)))))))));
CREATE POLICY collaboration_posts_update_own ON public.collaboration_posts FOR UPDATE TO authenticated USING (posted_by = public.current_user_id()) WITH CHECK (posted_by = public.current_user_id());
CREATE POLICY superadmin_all ON public.collaboration_posts TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- communication_attempts
CREATE POLICY communication_faculty_read_assigned ON public.communication_attempts FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1 FROM public.mentor_assignments ma WHERE ((ma.student_id = communication_attempts.student_id) AND (ma.mentor_id = public.current_user_id()) AND ma.active))) OR (EXISTS ( SELECT 1 FROM public.users u WHERE ((u.id = public.current_user_id()) AND (u.role_label = 'HOD'))))));
CREATE POLICY communication_students_read_own ON public.communication_attempts FOR SELECT TO authenticated USING (student_id = public.current_user_id());

-- communication_prompt_bank
CREATE POLICY communication_prompts_faculty_write ON public.communication_prompt_bank TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY communication_prompts_read ON public.communication_prompt_bank FOR SELECT TO authenticated USING (is_active);
CREATE POLICY superadmin_all ON public.communication_prompt_bank TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- companies
CREATE POLICY companies_batch_boundary ON public.companies AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY companies_manage ON public.companies TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'manage_company_records') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'manage_company_records') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY companies_read_all ON public.companies FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_all ON public.companies TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- daily_content_completions
CREATE POLICY daily_content_completions_own ON public.daily_content_completions TO authenticated USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.daily_content_completions FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- daily_five_attempts
CREATE POLICY attempts_batch_boundary ON public.daily_five_attempts AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY daily_five_attempts_select_assigned_faculty ON public.daily_five_attempts FOR SELECT TO authenticated USING ((public.is_hod(public.current_user_id()) OR (EXISTS ( SELECT 1 FROM public.mentor_assignments ma WHERE ((ma.student_id = daily_five_attempts.user_id) AND (ma.mentor_id = public.current_user_id()) AND ma.active)))));
CREATE POLICY daily_five_attempts_select_own ON public.daily_five_attempts FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.daily_five_attempts FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- daily_five_streaks
CREATE POLICY streaks_batch_boundary ON public.daily_five_streaks AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY streaks_read_faculty_hod ON public.daily_five_streaks FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY streaks_read_own ON public.daily_five_streaks FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.daily_five_streaks FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- daily_tasks
CREATE POLICY daily_tasks_batch_boundary ON public.daily_tasks AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY daily_tasks_manage ON public.daily_tasks TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_quests') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_quests') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY daily_tasks_read_all ON public.daily_tasks FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_all ON public.daily_tasks TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- defaulter_flags
CREATE POLICY defaulter_read_own ON public.defaulter_flags FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY defaulter_read_team ON public.defaulter_flags FOR SELECT TO authenticated USING ((public.is_team_leader(public.current_user_id()) AND (EXISTS ( SELECT 1 FROM public.users WHERE ((users.id = defaulter_flags.user_id) AND (users.team_id = public.get_user_team(public.current_user_id())))))));
CREATE POLICY defaulters_batch_boundary ON public.defaulter_flags AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY defaulters_manage ON public.defaulter_flags TO authenticated USING (public.is_admin(public.current_user_id()) AND public.can_manage_batch(public.current_user_id(), public.get_user_batch_id(user_id))) WITH CHECK (public.is_admin(public.current_user_id()) AND public.can_manage_batch(public.current_user_id(), public.get_user_batch_id(user_id)));
CREATE POLICY superadmin_all ON public.defaulter_flags TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- device_tokens
CREATE POLICY device_tokens_own_delete ON public.device_tokens FOR DELETE TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY device_tokens_own_read ON public.device_tokens FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY device_tokens_own_update ON public.device_tokens FOR UPDATE TO authenticated USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());
CREATE POLICY device_tokens_own_write ON public.device_tokens FOR INSERT TO authenticated WITH CHECK (user_id = public.current_user_id());

-- ecampus_attendance
CREATE POLICY ecampus_attendance_analytics_read ON public.ecampus_attendance FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'view_batch_analytics') AND EXISTS (SELECT 1 FROM public.users u WHERE u.reg_no = ecampus_attendance.reg_no AND public.can_manage_batch(public.current_user_id(), u.batch_id))));
CREATE POLICY students_read_own_attendance ON public.ecampus_attendance FOR SELECT TO authenticated USING ((reg_no = ( SELECT users.reg_no FROM public.users WHERE (users.id = public.current_user_id()))));
CREATE POLICY superadmin_read ON public.ecampus_attendance FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- ecampus_bunked_subjects
CREATE POLICY ecampus_bunked_subjects_analytics_read ON public.ecampus_bunked_subjects FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'view_batch_analytics') AND EXISTS (SELECT 1 FROM public.users u WHERE u.reg_no = ecampus_bunked_subjects.reg_no AND public.can_manage_batch(public.current_user_id(), u.batch_id))));
CREATE POLICY students_read_own_bunked ON public.ecampus_bunked_subjects FOR SELECT TO authenticated USING ((reg_no = ( SELECT users.reg_no FROM public.users WHERE (users.id = public.current_user_id()))));
CREATE POLICY superadmin_read ON public.ecampus_bunked_subjects FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- ecampus_ca_marks
CREATE POLICY ecampus_ca_marks_analytics_read ON public.ecampus_ca_marks FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'view_batch_analytics') AND EXISTS (SELECT 1 FROM public.users u WHERE u.reg_no = ecampus_ca_marks.reg_no AND public.can_manage_batch(public.current_user_id(), u.batch_id))));
CREATE POLICY student_read_own_ca ON public.ecampus_ca_marks FOR SELECT TO authenticated USING ((reg_no = ( SELECT users.reg_no FROM public.users WHERE (users.id = public.current_user_id()))));
CREATE POLICY superadmin_read ON public.ecampus_ca_marks FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- ecampus_ca_timetable
CREATE POLICY ecampus_ca_timetable_analytics_read ON public.ecampus_ca_timetable FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'view_batch_analytics') AND EXISTS (SELECT 1 FROM public.users u WHERE u.reg_no = ecampus_ca_timetable.reg_no AND public.can_manage_batch(public.current_user_id(), u.batch_id))));
CREATE POLICY student_read_own_ca_timetable ON public.ecampus_ca_timetable FOR SELECT TO authenticated USING ((reg_no = ( SELECT users.reg_no FROM public.users WHERE (users.id = public.current_user_id()))));
CREATE POLICY superadmin_read ON public.ecampus_ca_timetable FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- ecampus_cgpa
CREATE POLICY ecampus_cgpa_analytics_read ON public.ecampus_cgpa FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'view_batch_analytics') AND EXISTS (SELECT 1 FROM public.users u WHERE u.reg_no = ecampus_cgpa.reg_no AND public.can_manage_batch(public.current_user_id(), u.batch_id))));
CREATE POLICY students_read_own_cgpa ON public.ecampus_cgpa FOR SELECT TO authenticated USING ((reg_no = ( SELECT users.reg_no FROM public.users WHERE (users.id = public.current_user_id()))));
CREATE POLICY superadmin_read ON public.ecampus_cgpa FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- ecampus_weekly_timetable
CREATE POLICY ecampus_timetable_own ON public.ecampus_weekly_timetable FOR SELECT TO authenticated USING ((reg_no = ( SELECT u.reg_no FROM public.users u WHERE (u.id = public.current_user_id()))));
CREATE POLICY superadmin_read ON public.ecampus_weekly_timetable FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- experience_events
CREATE POLICY experience_events_read_own ON public.experience_events FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.experience_events FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- fyp_feedback
CREATE POLICY fyp_feedback_insert_faculty_hod ON public.fyp_feedback FOR INSERT TO authenticated WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY fyp_feedback_select_faculty_hod ON public.fyp_feedback FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY fyp_feedback_select_own ON public.fyp_feedback FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1 FROM public.fyp_projects p WHERE ((p.id = fyp_feedback.project_id) AND (p.student_id = public.current_user_id())))));
CREATE POLICY superadmin_all ON public.fyp_feedback TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- fyp_progress_logs
CREATE POLICY fyp_progress_logs_insert_own ON public.fyp_progress_logs FOR INSERT TO authenticated WITH CHECK (student_id = public.current_user_id());
CREATE POLICY fyp_progress_logs_select_faculty_hod ON public.fyp_progress_logs FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY fyp_progress_logs_select_own ON public.fyp_progress_logs FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1 FROM public.fyp_projects p WHERE ((p.id = fyp_progress_logs.project_id) AND (p.student_id = public.current_user_id())))));
CREATE POLICY superadmin_all ON public.fyp_progress_logs TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- fyp_projects
CREATE POLICY fyp_projects_select_faculty_hod ON public.fyp_projects FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY fyp_projects_select_own ON public.fyp_projects FOR SELECT TO authenticated USING (student_id = public.current_user_id());
CREATE POLICY fyp_projects_update_faculty_hod ON public.fyp_projects FOR UPDATE TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY fyp_projects_update_own ON public.fyp_projects FOR UPDATE TO authenticated USING (student_id = public.current_user_id()) WITH CHECK (student_id = public.current_user_id());
CREATE POLICY fyp_projects_write_own ON public.fyp_projects FOR INSERT TO authenticated WITH CHECK (student_id = public.current_user_id());
CREATE POLICY superadmin_all ON public.fyp_projects TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- interview_patterns
CREATE POLICY interview_patterns_author_insert ON public.interview_patterns FOR INSERT TO authenticated WITH CHECK (author_id = public.current_user_id());
CREATE POLICY interview_patterns_author_update_draft ON public.interview_patterns FOR UPDATE TO authenticated USING (((author_id = public.current_user_id()) AND (approval_status = ANY (ARRAY['draft', 'pending', 'changes_requested'])))) WITH CHECK (author_id = public.current_user_id());
CREATE POLICY interview_patterns_moderate ON public.interview_patterns FOR UPDATE TO authenticated USING ((public.is_faculty_or_hod(public.current_user_id()) OR public.user_has_permission(public.current_user_id(), 'moderate_interview_patterns'))) WITH CHECK ((public.is_faculty_or_hod(public.current_user_id()) OR public.user_has_permission(public.current_user_id(), 'moderate_interview_patterns')));
CREATE POLICY interview_patterns_read_approved_or_own ON public.interview_patterns FOR SELECT TO authenticated USING (((approval_status = 'approved') OR (author_id = public.current_user_id()) OR public.is_faculty_or_hod(public.current_user_id()) OR public.user_has_permission(public.current_user_id(), 'moderate_interview_patterns')));
CREATE POLICY superadmin_all ON public.interview_patterns TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- journey_missions
CREATE POLICY journey_missions_own ON public.journey_missions FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1 FROM public.weekly_journeys j WHERE ((j.id = journey_missions.journey_id) AND (j.user_id = public.current_user_id())))));
CREATE POLICY journey_missions_update_own ON public.journey_missions FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1 FROM public.weekly_journeys j WHERE ((j.id = journey_missions.journey_id) AND (j.user_id = public.current_user_id())))));
CREATE POLICY superadmin_read ON public.journey_missions FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- knowledge_brain_articles
CREATE POLICY knowledge_brain_articles_insert_own ON public.knowledge_brain_articles FOR INSERT TO authenticated WITH CHECK (author_id = public.current_user_id());
CREATE POLICY knowledge_brain_articles_select_approved ON public.knowledge_brain_articles FOR SELECT TO authenticated USING ((approval_status = 'approved'));
CREATE POLICY knowledge_brain_articles_select_faculty_hod ON public.knowledge_brain_articles FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY knowledge_brain_articles_select_own ON public.knowledge_brain_articles FOR SELECT TO authenticated USING (author_id = public.current_user_id());
CREATE POLICY knowledge_brain_articles_update_faculty_hod ON public.knowledge_brain_articles FOR UPDATE TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY superadmin_all ON public.knowledge_brain_articles TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- knowledge_embeddings
CREATE POLICY knowledge_embeddings_write_faculty_hod ON public.knowledge_embeddings TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY superadmin_all ON public.knowledge_embeddings TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- leetcode_stat_snapshots
CREATE POLICY leetcode_snapshots_authenticated_read ON public.leetcode_stat_snapshots FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_read ON public.leetcode_stat_snapshots FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- leetcode_stats
CREATE POLICY leetcode_stats_read_faculty_hod ON public.leetcode_stats FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY leetcode_stats_read_own ON public.leetcode_stats FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1 FROM public.users u WHERE ((u.id = public.current_user_id()) AND (lower(u.leetcode_username) = lower(leetcode_stats.username))))));
CREATE POLICY superadmin_read ON public.leetcode_stats FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- lineage_map
CREATE POLICY lineage_map_select_faculty_hod ON public.lineage_map FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY lineage_map_select_own ON public.lineage_map FOR SELECT TO authenticated USING (((student_id = public.current_user_id()) OR (senior_user_id = public.current_user_id())));
CREATE POLICY lineage_map_write_faculty_hod ON public.lineage_map TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY superadmin_all ON public.lineage_map TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- lineage_requests
CREATE POLICY lineage_requests_alumni_read ON public.lineage_requests FOR SELECT TO authenticated USING (alumni_id = public.current_user_id());
CREATE POLICY lineage_requests_alumni_respond ON public.lineage_requests FOR UPDATE TO authenticated USING (alumni_id = public.current_user_id()) WITH CHECK (((alumni_id = public.current_user_id()) AND (status = ANY (ARRAY['accepted', 'declined', 'redirected']))));
CREATE POLICY lineage_requests_student_insert ON public.lineage_requests FOR INSERT TO authenticated WITH CHECK (student_id = public.current_user_id());
CREATE POLICY lineage_requests_student_read ON public.lineage_requests FOR SELECT TO authenticated USING (student_id = public.current_user_id());

-- mentor_assignments
CREATE POLICY mentor_assignments_manage_insert ON public.mentor_assignments FOR INSERT TO authenticated WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'configure_teams') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY mentor_assignments_manage_update ON public.mentor_assignments FOR UPDATE TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'configure_teams') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'configure_teams') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY mentor_assignments_managed_read ON public.mentor_assignments FOR SELECT TO authenticated USING (public.user_has_permission(public.current_user_id(), 'configure_teams') AND public.can_manage_batch(public.current_user_id(), batch_id));
CREATE POLICY mentor_assignments_participants_read ON public.mentor_assignments FOR SELECT TO authenticated USING (((student_id = public.current_user_id()) OR (mentor_id = public.current_user_id()) OR (assigned_by = public.current_user_id()) OR public.is_faculty_or_hod(public.current_user_id())));
CREATE POLICY superadmin_all ON public.mentor_assignments TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- mentorship_requests
CREATE POLICY mentorship_participants_read ON public.mentorship_requests FOR SELECT TO authenticated USING (((requester_id = public.current_user_id()) OR (mentor_id = public.current_user_id()) OR public.is_faculty_or_hod(public.current_user_id())));
CREATE POLICY mentorship_participants_update ON public.mentorship_requests FOR UPDATE TO authenticated USING (((requester_id = public.current_user_id()) OR (mentor_id = public.current_user_id()) OR public.is_faculty_or_hod(public.current_user_id())));
CREATE POLICY mentorship_requester_insert ON public.mentorship_requests FOR INSERT TO authenticated WITH CHECK (requester_id = public.current_user_id());

-- mock_exam_questions
CREATE POLICY mock_exam_questions_faculty ON public.mock_exam_questions TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY mock_exam_questions_read_open ON public.mock_exam_questions FOR SELECT TO authenticated USING (
    public.is_faculty_or_hod(public.current_user_id()) OR EXISTS (
        SELECT 1 FROM public.mock_exams e
        WHERE e.id = exam_id AND (e.exam_date IS NULL OR e.exam_date <= now())
          AND (e.batch_id IS NULL OR e.batch_id = public.get_user_batch_id(public.current_user_id()))
    )
);

-- mock_exam_results
CREATE POLICY mock_exam_results_select_assigned_faculty ON public.mock_exam_results FOR SELECT TO authenticated USING ((public.is_hod(public.current_user_id()) OR (EXISTS ( SELECT 1 FROM public.mentor_assignments ma WHERE ((ma.student_id = mock_exam_results.student_id) AND (ma.mentor_id = public.current_user_id()) AND ma.active)))));
CREATE POLICY mock_exam_results_select_own ON public.mock_exam_results FOR SELECT TO authenticated USING (student_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.mock_exam_results FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- mock_exams
CREATE POLICY mock_exams_select_scope ON public.mock_exams FOR SELECT TO authenticated USING (((batch_id IS NULL) OR (batch_id = public.get_user_batch_id(public.current_user_id())) OR public.is_faculty_or_hod(public.current_user_id()) OR public.is_placement_rep(public.current_user_id())));
CREATE POLICY mock_exams_write_faculty_hod ON public.mock_exams TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY superadmin_all ON public.mock_exams TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- notification_reads
CREATE POLICY notification_reads_own ON public.notification_reads TO authenticated USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());

-- notifications
CREATE POLICY notifications_batch_boundary ON public.notifications AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY notifications_manage_delete ON public.notifications FOR DELETE TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_announcements') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY notifications_manage_insert ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_announcements') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY notifications_manage_update ON public.notifications FOR UPDATE TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_announcements') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_announcements') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY notifications_read ON public.notifications FOR SELECT TO authenticated USING (
    created_by = public.current_user_id() AND target_audience <> 'user'
    OR is_active AND (valid_until IS NULL OR valid_until > now()) AND (
        target_user_id = public.current_user_id()
        OR (target_audience = 'user' AND target_user_id IS NULL AND created_by = public.current_user_id())
        OR ((batch_id IS NULL OR batch_id = public.get_user_batch_id(public.current_user_id())) AND (
            target_audience = 'all'
            OR (target_audience = 'students' AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = public.current_user_id() AND u.role_label = 'Student'))
            OR (target_audience = 'placement_reps' AND public.is_superadmin(public.current_user_id()))
            OR (target_audience = 'coordinators' AND public.is_coordinator(public.current_user_id()))
            OR (target_audience = 'team_leaders' AND public.is_team_leader(public.current_user_id()))
        ))
    )
);

-- placement_attendance
CREATE POLICY placement_attendance_batch_boundary ON public.placement_attendance AS RESTRICTIVE TO authenticated USING ((EXISTS ( SELECT 1 FROM public.placement_sessions s WHERE ((s.id = placement_attendance.session_id) AND public.can_access_batch(s.batch_id))))) WITH CHECK ((EXISTS ( SELECT 1 FROM public.placement_sessions s WHERE ((s.id = placement_attendance.session_id) AND public.can_access_batch(s.batch_id)))));
CREATE POLICY placement_attendance_mark ON public.placement_attendance TO authenticated USING (public.user_has_permission(public.current_user_id(), 'mark_preparation_participation') AND EXISTS (SELECT 1 FROM public.placement_sessions s WHERE s.id = session_id AND NOT COALESCE(s.is_locked, false) AND public.can_manage_batch(public.current_user_id(), s.batch_id))) WITH CHECK (public.user_has_permission(public.current_user_id(), 'mark_preparation_participation') AND EXISTS (SELECT 1 FROM public.placement_sessions s WHERE s.id = session_id AND NOT COALESCE(s.is_locked, false) AND public.can_manage_batch(public.current_user_id(), s.batch_id)));
CREATE POLICY placement_attendance_read_managed ON public.placement_attendance FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.placement_sessions s WHERE s.id = session_id AND (public.is_faculty_or_hod(public.current_user_id()) OR ((public.user_has_permission(public.current_user_id(), 'view_batch_analytics') OR public.user_has_permission(public.current_user_id(), 'mark_preparation_participation')) AND public.can_manage_batch(public.current_user_id(), s.batch_id)))));
CREATE POLICY placement_attendance_read_own ON public.placement_attendance FOR SELECT TO authenticated USING (user_id = public.current_user_id());

-- placement_log_entries
CREATE POLICY log_entries_insert_senior ON public.placement_log_entries FOR INSERT TO authenticated WITH CHECK (((user_id = public.current_user_id()) AND (EXISTS ( SELECT 1 FROM (public.users u JOIN public.batches b ON ((b.id = u.batch_id))) WHERE ((u.id = public.current_user_id()) AND (b.status = 'active_senior'))))));
CREATE POLICY log_entries_moderate ON public.placement_log_entries FOR UPDATE TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR public.user_has_permission(public.current_user_id(), 'moderate_interview_patterns'));
CREATE POLICY log_entries_read_all ON public.placement_log_entries FOR SELECT TO authenticated USING (true);
CREATE POLICY log_entries_update_own ON public.placement_log_entries FOR UPDATE TO authenticated USING (((user_id = public.current_user_id()) AND (is_moderated = false))) WITH CHECK (user_id = public.current_user_id());
CREATE POLICY placement_log_batch_boundary ON public.placement_log_entries AS RESTRICTIVE TO authenticated USING ((EXISTS ( SELECT 1 FROM public.companies c WHERE ((c.id = placement_log_entries.company_id) AND public.can_access_batch(c.batch_id))))) WITH CHECK ((EXISTS ( SELECT 1 FROM public.companies c WHERE ((c.id = placement_log_entries.company_id) AND public.can_access_batch(c.batch_id)))));
CREATE POLICY superadmin_all ON public.placement_log_entries TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- placement_sessions
CREATE POLICY placement_sessions_batch_boundary ON public.placement_sessions AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY placement_sessions_manage ON public.placement_sessions TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'schedule_preparation_sessions') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'schedule_preparation_sessions') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY placement_sessions_read ON public.placement_sessions FOR SELECT TO authenticated USING ((batch_id = public.get_user_batch_id(public.current_user_id())));
CREATE POLICY superadmin_all ON public.placement_sessions TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- preparation_tracks
CREATE POLICY preparation_tracks_manage ON public.preparation_tracks TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'manage_preparation_tracks') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'manage_preparation_tracks') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY preparation_tracks_read ON public.preparation_tracks FOR SELECT TO authenticated USING ((is_active AND ((batch_id IS NULL) OR public.can_access_batch(batch_id))));
CREATE POLICY superadmin_all ON public.preparation_tracks TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- project_task_bank
CREATE POLICY project_task_bank_read ON public.project_task_bank FOR SELECT TO authenticated USING ((is_active = true));
CREATE POLICY project_task_bank_write ON public.project_task_bank TO authenticated USING (public.user_has_permission(public.current_user_id(), 'publish_quests')) WITH CHECK (public.user_has_permission(public.current_user_id(), 'publish_quests'));
CREATE POLICY superadmin_all ON public.project_task_bank TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- quest_test_cases
CREATE POLICY quest_test_cases_manage ON public.quest_test_cases TO authenticated USING (EXISTS (SELECT 1 FROM public.quests q WHERE q.id = quest_id AND (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_quests') AND public.can_manage_batch(public.current_user_id(), q.target_batch_id))))) WITH CHECK (EXISTS (SELECT 1 FROM public.quests q WHERE q.id = quest_id AND (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_quests') AND public.can_manage_batch(public.current_user_id(), q.target_batch_id)))));
CREATE POLICY superadmin_all ON public.quest_test_cases TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- question_bank
CREATE POLICY qbank_read_active ON public.question_bank FOR SELECT TO authenticated USING ((is_active = true));
CREATE POLICY qbank_write ON public.question_bank TO authenticated USING (public.user_has_permission(public.current_user_id(), 'publish_quests')) WITH CHECK (public.user_has_permission(public.current_user_id(), 'publish_quests'));
CREATE POLICY superadmin_all ON public.question_bank TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- quests
CREATE POLICY quests_manage ON public.quests TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_quests') AND public.can_manage_batch(public.current_user_id(), target_batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'publish_quests') AND public.can_manage_batch(public.current_user_id(), target_batch_id)));
CREATE POLICY quests_students_targeted_read ON public.quests FOR SELECT TO authenticated USING (((status = 'published'::public.quest_status) AND ((available_from IS NULL) OR (available_from <= now())) AND ((target_batch_id IS NULL) OR (target_batch_id = public.get_user_batch_id(public.current_user_id()))) AND ((cardinality(target_team_ids) = 0) OR (( SELECT u.team_uuid FROM public.users u WHERE (u.id = public.current_user_id())) = ANY (target_team_ids)))));
CREATE POLICY superadmin_all ON public.quests TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- readiness_dimension_scores
CREATE POLICY readiness_dimensions_read_faculty ON public.readiness_dimension_scores FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY readiness_dimensions_read_own ON public.readiness_dimension_scores FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.readiness_dimension_scores FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- readiness_scores
CREATE POLICY readiness_batch_boundary ON public.readiness_scores AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY readiness_read_faculty_hod ON public.readiness_scores FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY readiness_read_own ON public.readiness_scores FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.readiness_scores FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- scheduled_attendance_dates
CREATE POLICY scheduled_dates_batch_boundary ON public.scheduled_attendance_dates AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY scheduled_dates_manage ON public.scheduled_attendance_dates TO authenticated USING (public.is_admin(public.current_user_id()) AND public.can_manage_batch(public.current_user_id(), batch_id)) WITH CHECK (public.is_admin(public.current_user_id()) AND public.can_manage_batch(public.current_user_id(), batch_id));
CREATE POLICY scheduled_dates_read_all ON public.scheduled_attendance_dates FOR SELECT TO authenticated USING (true);
CREATE POLICY superadmin_all ON public.scheduled_attendance_dates TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- sprint_attempts
CREATE POLICY sprint_attempts_read_own ON public.sprint_attempts FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.sprint_attempts FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- sprint_revisit_queue
CREATE POLICY sprint_revisit_read_own ON public.sprint_revisit_queue FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_read ON public.sprint_revisit_queue FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));

-- support_cases
CREATE POLICY support_cases_faculty_manage ON public.support_cases TO authenticated USING (public.is_faculty_or_hod(public.current_user_id())) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY support_cases_student_read ON public.support_cases FOR SELECT TO authenticated USING (student_id = public.current_user_id());
CREATE POLICY support_cases_student_request ON public.support_cases FOR INSERT TO authenticated WITH CHECK (((student_id = public.current_user_id()) AND (created_by = public.current_user_id()) AND (case_type = ANY (ARRAY['student_request', 'identity', 'privacy', 'technical']))));

-- task_completions
CREATE POLICY completions_batch_boundary ON public.task_completions AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY superadmin_all ON public.task_completions TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));
CREATE POLICY task_completions_insert_own ON public.task_completions FOR INSERT TO authenticated WITH CHECK (((user_id = public.current_user_id()) OR (public.is_team_leader(public.current_user_id()) AND (EXISTS ( SELECT 1 FROM public.users WHERE ((users.id = task_completions.user_id) AND (users.team_id = public.get_user_team(public.current_user_id())))))) OR public.is_admin(public.current_user_id())));
CREATE POLICY task_completions_read_own ON public.task_completions FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY task_completions_read_rep ON public.task_completions FOR SELECT TO authenticated USING (public.is_admin(public.current_user_id()));
CREATE POLICY task_completions_read_team ON public.task_completions FOR SELECT TO authenticated USING ((public.is_team_leader(public.current_user_id()) AND (EXISTS ( SELECT 1 FROM public.users WHERE ((users.id = task_completions.user_id) AND (users.team_id = public.get_user_team(public.current_user_id())))))));
CREATE POLICY task_completions_update_own ON public.task_completions FOR UPDATE TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY task_completions_update_verify ON public.task_completions FOR UPDATE TO authenticated USING (((public.is_team_leader(public.current_user_id()) AND (EXISTS ( SELECT 1 FROM public.users WHERE ((users.id = task_completions.user_id) AND (users.team_id = public.get_user_team(public.current_user_id())))))) OR public.is_admin(public.current_user_id())));

-- teams
CREATE POLICY superadmin_all ON public.teams TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));
CREATE POLICY teams_batch_boundary ON public.teams AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY teams_manage ON public.teams TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'configure_teams') AND public.can_manage_batch(public.current_user_id(), batch_id))) WITH CHECK (public.is_faculty_or_hod(public.current_user_id()) OR (public.user_has_permission(public.current_user_id(), 'configure_teams') AND public.can_manage_batch(public.current_user_id(), batch_id)));
CREATE POLICY teams_read_all ON public.teams FOR SELECT TO authenticated USING (true);

-- user_auth_identities
CREATE POLICY identities_read_own ON public.user_auth_identities FOR SELECT TO authenticated USING (user_id = public.current_user_id());

-- user_experience
CREATE POLICY superadmin_read ON public.user_experience FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));
CREATE POLICY user_experience_read_own ON public.user_experience FOR SELECT TO authenticated USING (user_id = public.current_user_id());

-- user_feedback
CREATE POLICY superadmin_read ON public.user_feedback FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));
CREATE POLICY user_feedback_insert_own ON public.user_feedback FOR INSERT TO authenticated WITH CHECK (user_id = public.current_user_id());
CREATE POLICY user_feedback_select_faculty_hod ON public.user_feedback FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY user_feedback_select_own ON public.user_feedback FOR SELECT TO authenticated USING (user_id = public.current_user_id());

-- user_mastery
CREATE POLICY superadmin_read ON public.user_mastery FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));
CREATE POLICY user_mastery_read_own ON public.user_mastery FOR SELECT TO authenticated USING (user_id = public.current_user_id());

-- user_permissions
CREATE POLICY permissions_batch_boundary ON public.user_permissions AS RESTRICTIVE TO authenticated USING (public.can_access_batch(public.get_user_batch_id(user_id))) WITH CHECK (public.can_access_batch(public.get_user_batch_id(user_id)));
CREATE POLICY permissions_read_managed ON public.user_permissions FOR SELECT TO authenticated USING (public.user_has_permission(public.current_user_id(), 'manage_members'));
CREATE POLICY permissions_read_own ON public.user_permissions FOR SELECT TO authenticated USING (user_id = public.current_user_id());
CREATE POLICY superadmin_all ON public.user_permissions TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- users
CREATE POLICY superadmin_all ON public.users TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));
CREATE POLICY users_batch_boundary ON public.users AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY users_manage_update ON public.users FOR UPDATE TO authenticated USING ((public.user_has_permission(public.current_user_id(), 'manage_members') OR public.user_has_permission(public.current_user_id(), 'configure_teams')) AND public.can_manage_batch(public.current_user_id(), batch_id) AND role_label = 'Student') WITH CHECK ((public.user_has_permission(public.current_user_id(), 'manage_members') OR public.user_has_permission(public.current_user_id(), 'configure_teams')) AND public.can_manage_batch(public.current_user_id(), batch_id) AND role_label = 'Student');
CREATE POLICY users_read_faculty_hod ON public.users FOR SELECT TO authenticated USING (public.is_faculty_or_hod(public.current_user_id()));
CREATE POLICY users_read_managed ON public.users FOR SELECT TO authenticated USING (public.is_admin(public.current_user_id()) AND public.can_manage_batch(public.current_user_id(), batch_id));
CREATE POLICY users_read_own ON public.users FOR SELECT TO authenticated USING ((public.current_user_id() = id));
CREATE POLICY users_read_team ON public.users FOR SELECT TO authenticated USING ((public.is_team_leader(public.current_user_id()) AND (team_id = public.get_user_team(public.current_user_id()))));
CREATE POLICY users_update_own ON public.users FOR UPDATE TO authenticated USING ((public.current_user_id() = id));

-- weekly_journeys
CREATE POLICY superadmin_read ON public.weekly_journeys FOR SELECT TO authenticated USING (public.is_superadmin(public.current_user_id()));
CREATE POLICY weekly_journeys_own ON public.weekly_journeys FOR SELECT TO authenticated USING (user_id = public.current_user_id());

-- whitelist
CREATE POLICY superadmin_all ON public.whitelist TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));
CREATE POLICY whitelist_batch_boundary ON public.whitelist AS RESTRICTIVE TO authenticated USING (public.can_access_batch(batch_id)) WITH CHECK (public.can_access_batch(batch_id));
CREATE POLICY whitelist_manage ON public.whitelist TO authenticated USING (public.user_has_permission(public.current_user_id(), 'manage_members') AND public.can_manage_batch(public.current_user_id(), batch_id)) WITH CHECK (public.user_has_permission(public.current_user_id(), 'manage_members') AND public.can_manage_batch(public.current_user_id(), batch_id));
CREATE POLICY whitelist_read_own ON public.whitelist FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1 FROM public.users u WHERE ((u.id = public.current_user_id()) AND (u.reg_no = whitelist.reg_no)))));

-- whitelist_email_aliases
CREATE POLICY superadmin_all ON public.whitelist_email_aliases TO authenticated USING (public.is_superadmin(public.current_user_id())) WITH CHECK (public.is_superadmin(public.current_user_id()));

-- ---------------------------------------------------------------------------
-- Table privileges
-- ---------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

-- The app checks for forced updates before sign-in.
GRANT SELECT ON public.app_config TO anon;

-- Server only.
REVOKE ALL ON public.org_secrets, public.org_settings, public.otp_rate_log,
    public.otp_verification_attempts, public.user_ecampus_credentials FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.leetcode_stats, public.readiness_scores, public.mock_exam_results,
    public.daily_five_attempts, public.daily_five_streaks, public.code_submissions FROM authenticated;

-- Answers are readable only through get_question_bank_full() and friends. A
-- column cannot be revoked while the whole table is granted, so grant the rest.
REVOKE SELECT ON public.question_bank, public.mock_exam_questions FROM authenticated;
GRANT SELECT (id, question_text, options, topic, difficulty, created_by, created_at, updated_at, is_active)
    ON public.question_bank TO authenticated;
GRANT SELECT (id, exam_id, question_text, option_a, option_b, option_c, option_d, marks, order_index, created_at, difficulty, topic_tag)
    ON public.mock_exam_questions TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Function privileges: closed by default, opened one by one
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    f RECORD;
    v_allowed CONSTANT TEXT[] := ARRAY[
        'current_user_id()',
        'has_role(uuid, text)',
        'is_placement_rep(uuid)',
        'is_superadmin(uuid)',
        'is_coordinator(uuid)',
        'is_admin(uuid)',
        'is_team_leader(uuid)',
        'is_faculty_or_hod(uuid)',
        'is_hod(uuid)',
        'is_governance_admin(uuid)',
        'get_user_batch_id(uuid)',
        'get_user_team(uuid)',
        'user_has_permission(uuid, text)',
        'can_access_batch(uuid)',
        'can_manage_batch(uuid, uuid)',
        'manages_all_batches(uuid)',
        'is_date_scheduled(date)',
        'feature_enabled(text)',
        'roster_row_is_privileged(text, text)',
        'get_public_settings()',
        'get_org_settings()',
        'update_org_settings(text, jsonb)',
        'get_my_access()',
        'get_my_profile()',
        'get_people(uuid[])',
        'list_mentors()',
        'set_admin_role(uuid, text, boolean)',
        'transfer_superadmin(uuid, boolean)',
        'handover_placement_rep(text, text, text, text)',
        'set_member_permissions(uuid, text[])',
        'assign_student_mentor(uuid, uuid, text[])',
        'pr_bulk_assign_mentors(uuid)',
        'assign_team_member(uuid, uuid)',
        'set_team_leader(uuid, uuid)',
        'auto_assign_unassigned_squads(integer, uuid)',
        'set_squad_objective(uuid, text)',
        'get_my_squad()',
        'get_batch_placement_teams(text)',
        'get_daily_five_questions(uuid)',
        'submit_daily_five_answers(uuid, jsonb)',
        'get_daily_five_results(uuid)',
        'get_daily_five_completed_review(uuid)',
        'apply_streak_freeze(uuid)',
        'reset_daily_five_streak_violation(uuid)',
        'compute_readiness_score(uuid)',
        'start_adaptive_sprint(uuid, text, smallint)',
        'submit_adaptive_sprint(uuid, uuid, jsonb)',
        'get_practice_overview()',
        'get_sprint_review(uuid)',
        'start_mock_exam(uuid)',
        'submit_exam_server_side(uuid, uuid, jsonb, integer, jsonb)',
        'get_question_bank_full()',
        'get_mock_exam_questions_full(uuid)',
        'get_my_lineage()',
        'get_my_juniors()',
        'moderate_collaboration_post(uuid, boolean)',
        'update_leetcode_username_unified(uuid, text)',
        'set_ecampus_password(text)'
    ];
    v_missing TEXT;
BEGIN
    FOR f IN
        SELECT p.oid, p.oid::regprocedure AS signature
        FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace AND p.proowner = current_user::regrole
          AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
    LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.signature);
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.signature);
    END LOOP;

    SELECT string_agg(a, ', ') INTO v_missing FROM unnest(v_allowed) a WHERE to_regprocedure('public.' || a) IS NULL;
    IF v_missing IS NOT NULL THEN RAISE EXCEPTION 'Functions not found: %', v_missing; END IF;
    FOR f IN SELECT to_regprocedure('public.' || a) AS signature FROM unnest(v_allowed) a LOOP
        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.signature);
    END LOOP;
    GRANT EXECUTE ON FUNCTION public.get_public_settings() TO anon;
END;
$$;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    t TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        CREATE PUBLICATION supabase_realtime;
    END IF;
    FOREACH t IN ARRAY ARRAY['notifications', 'notification_reads', 'announcements', 'ecampus_attendance', 'ecampus_cgpa', 'ecampus_weekly_timetable'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        END IF;
    END LOOP;
END;
$$;
