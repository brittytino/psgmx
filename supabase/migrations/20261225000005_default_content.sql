-- Starting content every installation needs. Nothing here identifies an
-- institution: batches, people and branding are entered in the setup wizard.

-- Exactly one row; edited under Admin > Mobile app.
INSERT INTO public.app_config (min_required_version, latest_version, rollout_stage)
SELECT '1.0.0', '1.0.0', 'full' WHERE NOT EXISTS (SELECT 1 FROM public.app_config);

INSERT INTO public.communication_prompt_bank (prompt_text, category, difficulty, evaluation_focus) VALUES
  ('Introduce yourself in 90 seconds for a software engineering interview.', 'introduction', 'easy', ARRAY['clarity','structure','relevance']),
  ('Explain one technical project without using jargon that a non-technical interviewer would understand.', 'project_defence', 'medium', ARRAY['clarity','audience awareness','impact']),
  ('Describe a disagreement in a team and how you helped the group reach a decision.', 'behavioural', 'medium', ARRAY['STAR structure','ownership','reflection']),
  ('Explain database indexing and one situation where an index can make performance worse.', 'technical_explanation', 'hard', ARRAY['accuracy','trade-offs','examples']),
  ('Defend one architecture decision in your final-year project and compare it with an alternative.', 'project_defence', 'hard', ARRAY['reasoning','trade-offs','evidence']),
  ('Speak for one minute on whether generative AI improves or weakens student learning.', 'group_discussion', 'medium', ARRAY['balance','structure','conclusion']),
  ('Describe a production bug you would investigate and narrate your debugging approach.', 'technical_explanation', 'hard', ARRAY['sequence','hypothesis','verification']),
  ('Explain a time you missed a deadline and what changed in your working method afterward.', 'behavioural', 'medium', ARRAY['accountability','learning','specificity']),
  ('Give a concise status update when a task is blocked by another team.', 'workplace', 'easy', ARRAY['brevity','ownership','next step']),
  ('Tell a two-minute story about learning a difficult technical concept.', 'storytelling', 'easy', ARRAY['narrative','clarity','reflection'])
ON CONFLICT (prompt_text) DO NOTHING;
