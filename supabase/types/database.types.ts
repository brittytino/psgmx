// Generated from the migrations. Do not edit; see supabase/README.md.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      ai_conversations: {
        Row: {
          context_summary: string
          created_at: string
          id: string
          last_message_at: string
          last_model_used: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          context_summary?: string
          created_at?: string
          id?: string
          last_message_at?: string
          last_model_used?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          context_summary?: string
          created_at?: string
          id?: string
          last_message_at?: string
          last_model_used?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_conversations_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "ai_conversations_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_conversations_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_generated_tests: {
        Row: {
          batch_id: string
          created_at: string
          domain: string
          exam_id: string | null
          id: string
          model_used: string | null
          published_at: string | null
          question_count: number
          status: string
          week_number: number
          year: number
        }
        Insert: {
          batch_id: string
          created_at?: string
          domain: string
          exam_id?: string | null
          id?: string
          model_used?: string | null
          published_at?: string | null
          question_count?: number
          status?: string
          week_number: number
          year: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          domain?: string
          exam_id?: string | null
          id?: string
          model_used?: string | null
          published_at?: string | null
          question_count?: number
          status?: string
          week_number?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_generated_tests_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generated_tests_exam_id_fkey"
            columns: ["exam_id"]
            referencedRelation: "mock_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          model_used: string | null
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          model_used?: string | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          model_used?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_query_logs: {
        Row: {
          created_at: string
          id: string
          query_text: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          query_text: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          query_text?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_query_logs_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_query_logs_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "ai_query_logs_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_query_logs_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "announcement_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "announcement_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "announcement_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          batch_id: string | null
          created_at: string
          created_by: string | null
          expiry_date: string | null
          id: string
          is_priority: boolean
          message: string
          pushed_at: string | null
          title: string
        }
        Insert: {
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          expiry_date?: string | null
          id?: string
          is_priority?: boolean
          message: string
          pushed_at?: string | null
          title: string
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          expiry_date?: string | null
          id?: string
          is_priority?: boolean
          message?: string
          pushed_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      apti_dsa_daily_bank: {
        Row: {
          aptitude_questions: Json
          created_at: string
          day_of_year: number
          dsa_difficulty: string
          dsa_external_link: string | null
          dsa_hint: string | null
          dsa_title: string
          dsa_topic: string
          id: string
          is_active: boolean
        }
        Insert: {
          aptitude_questions: Json
          created_at?: string
          day_of_year: number
          dsa_difficulty: string
          dsa_external_link?: string | null
          dsa_hint?: string | null
          dsa_title: string
          dsa_topic: string
          id?: string
          is_active?: boolean
        }
        Update: {
          aptitude_questions?: Json
          created_at?: string
          day_of_year?: number
          dsa_difficulty?: string
          dsa_external_link?: string | null
          dsa_hint?: string | null
          dsa_title?: string
          dsa_topic?: string
          id?: string
          is_active?: boolean
        }
        Relationships: []
      }
      assessment_blueprints: {
        Row: {
          active: boolean
          batch_id: string
          created_at: string
          duration_minutes: number
          exams_per_week: number
          id: string
          owner_faculty_id: string
          publish_weekday: number
          question_count: number
          title_prefix: string
          topics: string[]
          updated_at: string
        }
        Insert: {
          active?: boolean
          batch_id: string
          created_at?: string
          duration_minutes?: number
          exams_per_week?: number
          id?: string
          owner_faculty_id: string
          publish_weekday?: number
          question_count?: number
          title_prefix?: string
          topics?: string[]
          updated_at?: string
        }
        Update: {
          active?: boolean
          batch_id?: string
          created_at?: string
          duration_minutes?: number
          exams_per_week?: number
          id?: string
          owner_faculty_id?: string
          publish_weekday?: number
          question_count?: number
          title_prefix?: string
          topics?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_blueprints_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_blueprints_owner_faculty_id_fkey"
            columns: ["owner_faculty_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "assessment_blueprints_owner_faculty_id_fkey"
            columns: ["owner_faculty_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assessment_blueprints_owner_faculty_id_fkey"
            columns: ["owner_faculty_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "assessment_blueprints_owner_faculty_id_fkey"
            columns: ["owner_faculty_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          created_at: string
          date: string
          id: string
          marked_by: string | null
          notes: string | null
          status: string
          team_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          marked_by?: string | null
          notes?: string | null
          status: string
          team_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          marked_by?: string | null
          notes?: string | null
          status?: string
          team_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "attendance_records_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_records_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "attendance_records_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          batch_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          batch_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          batch_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batches: {
        Row: {
          batch_code: string
          created_at: string
          end_year: number
          id: string
          start_year: number
          status: string
          updated_at: string
        }
        Insert: {
          batch_code: string
          created_at?: string
          end_year: number
          id?: string
          start_year: number
          status: string
          updated_at?: string
        }
        Update: {
          batch_code?: string
          created_at?: string
          end_year?: number
          id?: string
          start_year?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      ca_timetable_global: {
        Row: {
          data: Json
          id: number
          synced_at: string
          synced_by: string | null
        }
        Insert: {
          data?: Json
          id?: number
          synced_at?: string
          synced_by?: string | null
        }
        Update: {
          data?: Json
          id?: number
          synced_at?: string
          synced_by?: string | null
        }
        Relationships: []
      }
      code_submissions: {
        Row: {
          ai_evaluation_json: Json | null
          ai_model_used: string | null
          attempt_number: number
          code_sha256: string | null
          code_storage_path: string | null
          completed_at: string | null
          created_at: string
          id: string
          is_verified_complete: boolean
          language: string
          piston_results_json: Json | null
          quest_id: string
          source_bytes: number | null
          student_id: string
          submitted_at: string
          verdict: Database["public"]["Enums"]["submission_verdict"]
          verification_reason: string | null
        }
        Insert: {
          ai_evaluation_json?: Json | null
          ai_model_used?: string | null
          attempt_number?: number
          code_sha256?: string | null
          code_storage_path?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          is_verified_complete?: boolean
          language: string
          piston_results_json?: Json | null
          quest_id: string
          source_bytes?: number | null
          student_id: string
          submitted_at?: string
          verdict?: Database["public"]["Enums"]["submission_verdict"]
          verification_reason?: string | null
        }
        Update: {
          ai_evaluation_json?: Json | null
          ai_model_used?: string | null
          attempt_number?: number
          code_sha256?: string | null
          code_storage_path?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          is_verified_complete?: boolean
          language?: string
          piston_results_json?: Json | null
          quest_id?: string
          source_bytes?: number | null
          student_id?: string
          submitted_at?: string
          verdict?: Database["public"]["Enums"]["submission_verdict"]
          verification_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "code_submissions_quest_id_fkey"
            columns: ["quest_id"]
            referencedRelation: "quests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "code_submissions_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "code_submissions_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "code_submissions_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "code_submissions_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_posts: {
        Row: {
          created_at: string
          description: string
          disclaimer: string
          id: string
          is_active: boolean
          moderated_at: string | null
          moderated_by: string | null
          moderation_status: string
          post_type: string
          posted_by: string
          title: string
          visibility: string
        }
        Insert: {
          created_at?: string
          description: string
          disclaimer?: string
          id?: string
          is_active?: boolean
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_status?: string
          post_type: string
          posted_by: string
          title: string
          visibility?: string
        }
        Update: {
          created_at?: string
          description?: string
          disclaimer?: string
          id?: string
          is_active?: boolean
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_status?: string
          post_type?: string
          posted_by?: string
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_posts_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collaboration_posts_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "collaboration_posts_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collaboration_posts_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_posts_posted_by_fkey"
            columns: ["posted_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collaboration_posts_posted_by_fkey"
            columns: ["posted_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "collaboration_posts_posted_by_fkey"
            columns: ["posted_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "collaboration_posts_posted_by_fkey"
            columns: ["posted_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_attempts: {
        Row: {
          ai_evaluated_at: string | null
          ai_model_used: string | null
          ai_scores_json: Json | null
          audio_storage_path: string | null
          created_at: string
          duration_seconds: number | null
          faculty_notes: string | null
          faculty_reviewed: boolean
          faculty_reviewed_at: string | null
          faculty_reviewer_id: string | null
          faculty_score: number | null
          id: string
          is_active: boolean
          prompt_text: string
          student_id: string
          transcript: string | null
        }
        Insert: {
          ai_evaluated_at?: string | null
          ai_model_used?: string | null
          ai_scores_json?: Json | null
          audio_storage_path?: string | null
          created_at?: string
          duration_seconds?: number | null
          faculty_notes?: string | null
          faculty_reviewed?: boolean
          faculty_reviewed_at?: string | null
          faculty_reviewer_id?: string | null
          faculty_score?: number | null
          id?: string
          is_active?: boolean
          prompt_text: string
          student_id: string
          transcript?: string | null
        }
        Update: {
          ai_evaluated_at?: string | null
          ai_model_used?: string | null
          ai_scores_json?: Json | null
          audio_storage_path?: string | null
          created_at?: string
          duration_seconds?: number | null
          faculty_notes?: string | null
          faculty_reviewed?: boolean
          faculty_reviewed_at?: string | null
          faculty_reviewer_id?: string | null
          faculty_score?: number | null
          id?: string
          is_active?: boolean
          prompt_text?: string
          student_id?: string
          transcript?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_attempts_faculty_reviewer_id_fkey"
            columns: ["faculty_reviewer_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communication_attempts_faculty_reviewer_id_fkey"
            columns: ["faculty_reviewer_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "communication_attempts_faculty_reviewer_id_fkey"
            columns: ["faculty_reviewer_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communication_attempts_faculty_reviewer_id_fkey"
            columns: ["faculty_reviewer_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_attempts_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communication_attempts_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "communication_attempts_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communication_attempts_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_prompt_bank: {
        Row: {
          category: string
          created_at: string
          difficulty: string
          evaluation_focus: string[]
          id: string
          is_active: boolean
          prompt_text: string
        }
        Insert: {
          category: string
          created_at?: string
          difficulty: string
          evaluation_focus?: string[]
          id?: string
          is_active?: boolean
          prompt_text: string
        }
        Update: {
          category?: string
          created_at?: string
          difficulty?: string
          evaluation_focus?: string[]
          id?: string
          is_active?: boolean
          prompt_text?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          announced_at: string | null
          apply_by: string | null
          apply_url: string | null
          batch_id: string
          created_at: string
          created_by: string | null
          description: string | null
          eligibility: string | null
          id: string
          kind: string
          location: string | null
          max_backlogs: number | null
          min_degree: number | null
          min_grade: number | null
          min_tenth: number | null
          min_twelfth: number | null
          name: string
          package_band: string | null
          pay: number | null
          roles_offered: string[]
          rounds: Json
          status: string
          updated_at: string
          visit_date: string | null
        }
        Insert: {
          announced_at?: string | null
          apply_by?: string | null
          apply_url?: string | null
          batch_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          eligibility?: string | null
          id?: string
          kind?: string
          location?: string | null
          max_backlogs?: number | null
          min_degree?: number | null
          min_grade?: number | null
          min_tenth?: number | null
          min_twelfth?: number | null
          name: string
          package_band?: string | null
          pay?: number | null
          roles_offered?: string[]
          rounds?: Json
          status?: string
          updated_at?: string
          visit_date?: string | null
        }
        Update: {
          announced_at?: string | null
          apply_by?: string | null
          apply_url?: string | null
          batch_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          eligibility?: string | null
          id?: string
          kind?: string
          location?: string | null
          max_backlogs?: number | null
          min_degree?: number | null
          min_grade?: number | null
          min_tenth?: number | null
          min_twelfth?: number | null
          name?: string
          package_band?: string | null
          pay?: number | null
          roles_offered?: string[]
          rounds?: Json
          status?: string
          updated_at?: string
          visit_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_content_completions: {
        Row: {
          completed_at: string
          content_type: string
          item_date: string
          notes: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string
          content_type: string
          item_date?: string
          notes?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string
          content_type?: string
          item_date?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_content_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_content_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "daily_content_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_content_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_five_attempts: {
        Row: {
          accuracy_rate: number | null
          answers: Json | null
          attempt_date: string
          correct_count: number | null
          flag_reason: string | null
          flagged: boolean
          id: string
          question_ids: string[]
          started_at: string
          submitted_at: string | null
          user_id: string
        }
        Insert: {
          accuracy_rate?: number | null
          answers?: Json | null
          attempt_date?: string
          correct_count?: number | null
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          question_ids: string[]
          started_at?: string
          submitted_at?: string | null
          user_id: string
        }
        Update: {
          accuracy_rate?: number | null
          answers?: Json | null
          attempt_date?: string
          correct_count?: number | null
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          question_ids?: string[]
          started_at?: string
          submitted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_five_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_five_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "daily_five_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_five_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_five_streaks: {
        Row: {
          current_streak: number
          freezes_remaining: number
          freezes_reset_month: string
          last_accuracy_rate: number | null
          last_completed_date: string | null
          longest_streak: number
          updated_at: string
          user_id: string
        }
        Insert: {
          current_streak?: number
          freezes_remaining?: number
          freezes_reset_month?: string
          last_accuracy_rate?: number | null
          last_completed_date?: string | null
          longest_streak?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak?: number
          freezes_remaining?: number
          freezes_reset_month?: string
          last_accuracy_rate?: number | null
          last_completed_date?: string | null
          longest_streak?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_five_streaks_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_five_streaks_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "daily_five_streaks_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_five_streaks_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_tasks: {
        Row: {
          batch_id: string | null
          created_at: string
          date: string
          id: string
          reference_link: string | null
          subject: string | null
          title: string
          topic_type: string
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          batch_id?: string | null
          created_at?: string
          date: string
          id?: string
          reference_link?: string | null
          subject?: string | null
          title: string
          topic_type: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          date?: string
          id?: string
          reference_link?: string | null
          subject?: string | null
          title?: string
          topic_type?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_tasks_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_uploaded_by_fkey"
            columns: ["uploaded_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_tasks_uploaded_by_fkey"
            columns: ["uploaded_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "daily_tasks_uploaded_by_fkey"
            columns: ["uploaded_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "daily_tasks_uploaded_by_fkey"
            columns: ["uploaded_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      defaulter_flags: {
        Row: {
          attendance_percentage: number | null
          consecutive_absences: number
          defaulter_reason: string
          defaulter_status: boolean
          detected_at: string
          id: string
          notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          attendance_percentage?: number | null
          consecutive_absences?: number
          defaulter_reason?: string
          defaulter_status?: boolean
          detected_at?: string
          id?: string
          notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attendance_percentage?: number | null
          consecutive_absences?: number
          defaulter_reason?: string
          defaulter_status?: boolean
          detected_at?: string
          id?: string
          notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "defaulter_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "defaulter_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "defaulter_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "defaulter_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "defaulter_flags_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "defaulter_flags_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "defaulter_flags_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "defaulter_flags_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      drive_applications: {
        Row: {
          applied_at: string
          company_id: string
          id: string
          offer_pay: number | null
          round: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          applied_at?: string
          company_id: string
          id?: string
          offer_pay?: number | null
          round?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          applied_at?: string
          company_id?: string
          id?: string
          offer_pay?: number | null
          round?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "drive_applications_company_id_fkey"
            columns: ["company_id"]
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drive_applications_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "drive_applications_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "drive_applications_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "drive_applications_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ecampus_attendance: {
        Row: {
          data: Json
          id: string
          reg_no: string
          synced_at: string
        }
        Insert: {
          data: Json
          id?: string
          reg_no: string
          synced_at?: string
        }
        Update: {
          data?: Json
          id?: string
          reg_no?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_attendance_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_attendance_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      ecampus_bunked_subjects: {
        Row: {
          can_bunk: number
          course_code: string
          course_title: string | null
          id: string
          need_attend: number
          percentage: number | null
          reg_no: string
          synced_at: string
          total_hours: number
          total_present: number
        }
        Insert: {
          can_bunk?: number
          course_code: string
          course_title?: string | null
          id?: string
          need_attend?: number
          percentage?: number | null
          reg_no: string
          synced_at?: string
          total_hours?: number
          total_present?: number
        }
        Update: {
          can_bunk?: number
          course_code?: string
          course_title?: string | null
          id?: string
          need_attend?: number
          percentage?: number | null
          reg_no?: string
          synced_at?: string
          total_hours?: number
          total_present?: number
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_bunked_subjects_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_bunked_subjects_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      ecampus_ca_marks: {
        Row: {
          data: Json
          id: string
          reg_no: string
          synced_at: string
        }
        Insert: {
          data?: Json
          id?: string
          reg_no: string
          synced_at?: string
        }
        Update: {
          data?: Json
          id?: string
          reg_no?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_ca_marks_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_ca_marks_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      ecampus_ca_timetable: {
        Row: {
          data: Json
          id: string
          reg_no: string
          synced_at: string
        }
        Insert: {
          data?: Json
          id?: string
          reg_no: string
          synced_at?: string
        }
        Update: {
          data?: Json
          id?: string
          reg_no?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_ca_timetable_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_ca_timetable_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      ecampus_cgpa: {
        Row: {
          data: Json
          id: string
          reg_no: string
          synced_at: string
        }
        Insert: {
          data: Json
          id?: string
          reg_no: string
          synced_at?: string
        }
        Update: {
          data?: Json
          id?: string
          reg_no?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_cgpa_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_cgpa_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      ecampus_weekly_timetable: {
        Row: {
          data: Json
          id: string
          reg_no: string
          synced_at: string
          week_start: string
        }
        Insert: {
          data?: Json
          id?: string
          reg_no: string
          synced_at?: string
          week_start: string
        }
        Update: {
          data?: Json
          id?: string
          reg_no?: string
          synced_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_weekly_timetable_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_weekly_timetable_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      experience_events: {
        Row: {
          created_at: string
          event_key: string
          id: string
          source_id: string | null
          source_type: string
          user_id: string
          xp: number
        }
        Insert: {
          created_at?: string
          event_key: string
          id?: string
          source_id?: string | null
          source_type: string
          user_id: string
          xp: number
        }
        Update: {
          created_at?: string
          event_key?: string
          id?: string
          source_id?: string | null
          source_type?: string
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "experience_events_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "experience_events_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "experience_events_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "experience_events_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      fyp_feedback: {
        Row: {
          comment: string
          created_at: string
          faculty_id: string | null
          id: string
          project_id: string
        }
        Insert: {
          comment: string
          created_at?: string
          faculty_id?: string | null
          id?: string
          project_id: string
        }
        Update: {
          comment?: string
          created_at?: string
          faculty_id?: string | null
          id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fyp_feedback_faculty_id_fkey"
            columns: ["faculty_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "fyp_feedback_faculty_id_fkey"
            columns: ["faculty_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "fyp_feedback_faculty_id_fkey"
            columns: ["faculty_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "fyp_feedback_faculty_id_fkey"
            columns: ["faculty_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fyp_feedback_project_id_fkey"
            columns: ["project_id"]
            referencedRelation: "fyp_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      fyp_progress_logs: {
        Row: {
          created_at: string
          id: string
          note: string
          project_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note: string
          project_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          project_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fyp_progress_logs_project_id_fkey"
            columns: ["project_id"]
            referencedRelation: "fyp_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fyp_progress_logs_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "fyp_progress_logs_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "fyp_progress_logs_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "fyp_progress_logs_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      fyp_projects: {
        Row: {
          architecture_summary: string | null
          batch_id: string | null
          created_at: string
          demonstration_url: string | null
          description: string | null
          domain: string | null
          evidence_confidence: string
          guide_name: string | null
          id: string
          problem_statement: string | null
          repository_url: string | null
          status: string
          student_id: string
          team_members_count: number
          title: string
          updated_at: string
        }
        Insert: {
          architecture_summary?: string | null
          batch_id?: string | null
          created_at?: string
          demonstration_url?: string | null
          description?: string | null
          domain?: string | null
          evidence_confidence?: string
          guide_name?: string | null
          id?: string
          problem_statement?: string | null
          repository_url?: string | null
          status?: string
          student_id: string
          team_members_count?: number
          title: string
          updated_at?: string
        }
        Update: {
          architecture_summary?: string | null
          batch_id?: string | null
          created_at?: string
          demonstration_url?: string | null
          description?: string | null
          domain?: string | null
          evidence_confidence?: string
          guide_name?: string | null
          id?: string
          problem_statement?: string | null
          repository_url?: string | null
          status?: string
          student_id?: string
          team_members_count?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fyp_projects_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fyp_projects_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "fyp_projects_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "fyp_projects_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "fyp_projects_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_patterns: {
        Row: {
          advice: string
          approval_status: string
          author_id: string | null
          batch_year: string | null
          company_name: string | null
          created_at: string
          example_themes: string[]
          historical_context: string | null
          id: string
          is_system_archived: boolean
          mistakes: string | null
          pattern_type: string
          preparation_helped: string
          review_due_at: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          title: string
          updated_at: string
        }
        Insert: {
          advice: string
          approval_status?: string
          author_id?: string | null
          batch_year?: string | null
          company_name?: string | null
          created_at?: string
          example_themes?: string[]
          historical_context?: string | null
          id?: string
          is_system_archived?: boolean
          mistakes?: string | null
          pattern_type: string
          preparation_helped: string
          review_due_at?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          advice?: string
          approval_status?: string
          author_id?: string | null
          batch_year?: string | null
          company_name?: string | null
          created_at?: string
          example_themes?: string[]
          historical_context?: string | null
          id?: string
          is_system_archived?: boolean
          mistakes?: string | null
          pattern_type?: string
          preparation_helped?: string
          review_due_at?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_patterns_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "interview_patterns_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "interview_patterns_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "interview_patterns_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_patterns_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "interview_patterns_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "interview_patterns_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "interview_patterns_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_missions: {
        Row: {
          action_path: string | null
          completed_at: string | null
          created_at: string
          estimated_minutes: number
          id: string
          journey_id: string
          mission_type: string
          progress: Json
          skill_dimension: string | null
          status: string
          title: string
        }
        Insert: {
          action_path?: string | null
          completed_at?: string | null
          created_at?: string
          estimated_minutes?: number
          id?: string
          journey_id: string
          mission_type: string
          progress?: Json
          skill_dimension?: string | null
          status?: string
          title: string
        }
        Update: {
          action_path?: string | null
          completed_at?: string | null
          created_at?: string
          estimated_minutes?: number
          id?: string
          journey_id?: string
          mission_type?: string
          progress?: Json
          skill_dimension?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "journey_missions_journey_id_fkey"
            columns: ["journey_id"]
            referencedRelation: "weekly_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_brain_articles: {
        Row: {
          approval_status: string
          author_id: string | null
          batch_year: string | null
          company_name: string | null
          content: string
          created_at: string
          id: string
          review_due_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          search_vector: unknown
          source: string | null
          summary: string | null
          tags: string[]
          title: string
          updated_at: string
          view_count: number
        }
        Insert: {
          approval_status?: string
          author_id?: string | null
          batch_year?: string | null
          company_name?: string | null
          content: string
          created_at?: string
          id?: string
          review_due_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_vector?: unknown
          source?: string | null
          summary?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          approval_status?: string
          author_id?: string | null
          batch_year?: string | null
          company_name?: string | null
          content?: string
          created_at?: string
          id?: string
          review_due_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_vector?: unknown
          source?: string | null
          summary?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_brain_articles_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_author_id_fkey"
            columns: ["author_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "knowledge_brain_articles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_embeddings: {
        Row: {
          article_id: string
          chunk_index: number
          chunk_text: string
          created_at: string
          embedding: string | null
          id: string
        }
        Insert: {
          article_id: string
          chunk_index?: number
          chunk_text: string
          created_at?: string
          embedding?: string | null
          id?: string
        }
        Update: {
          article_id?: string
          chunk_index?: number
          chunk_text?: string
          created_at?: string
          embedding?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_embeddings_article_id_fkey"
            columns: ["article_id"]
            referencedRelation: "knowledge_brain_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      leetcode_stat_snapshots: {
        Row: {
          captured_at: string
          easy_solved: number
          hard_solved: number
          medium_solved: number
          ranking: number
          snapshot_date: string
          total_solved: number
          username: string
        }
        Insert: {
          captured_at?: string
          easy_solved?: number
          hard_solved?: number
          medium_solved?: number
          ranking?: number
          snapshot_date?: string
          total_solved?: number
          username: string
        }
        Update: {
          captured_at?: string
          easy_solved?: number
          hard_solved?: number
          medium_solved?: number
          ranking?: number
          snapshot_date?: string
          total_solved?: number
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "leetcode_stat_snapshots_username_fkey"
            columns: ["username"]
            referencedRelation: "leetcode_stats"
            referencedColumns: ["username"]
          },
        ]
      }
      leetcode_stats: {
        Row: {
          created_at: string | null
          easy_solved: number | null
          flag_reason: string | null
          flagged: boolean
          hard_solved: number | null
          last_updated: string | null
          medium_solved: number | null
          profile_picture: string | null
          ranking: number | null
          total_solved: number | null
          username: string
          username_last_changed_at: string | null
          weekly_score: number | null
        }
        Insert: {
          created_at?: string | null
          easy_solved?: number | null
          flag_reason?: string | null
          flagged?: boolean
          hard_solved?: number | null
          last_updated?: string | null
          medium_solved?: number | null
          profile_picture?: string | null
          ranking?: number | null
          total_solved?: number | null
          username: string
          username_last_changed_at?: string | null
          weekly_score?: number | null
        }
        Update: {
          created_at?: string | null
          easy_solved?: number | null
          flag_reason?: string | null
          flagged?: boolean
          hard_solved?: number | null
          last_updated?: string | null
          medium_solved?: number | null
          profile_picture?: string | null
          ranking?: number | null
          total_solved?: number | null
          username?: string
          username_last_changed_at?: string | null
          weekly_score?: number | null
        }
        Relationships: []
      }
      lineage_map: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          senior_quote: string | null
          senior_user_id: string | null
          student_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          senior_quote?: string | null
          senior_user_id?: string | null
          student_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          senior_quote?: string | null
          senior_user_id?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lineage_map_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_map_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "lineage_map_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_map_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineage_map_senior_user_id_fkey"
            columns: ["senior_user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_map_senior_user_id_fkey"
            columns: ["senior_user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "lineage_map_senior_user_id_fkey"
            columns: ["senior_user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_map_senior_user_id_fkey"
            columns: ["senior_user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineage_map_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_map_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "lineage_map_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_map_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      lineage_requests: {
        Row: {
          alumni_id: string
          created_at: string
          id: string
          question: string
          redirected_to: string | null
          responded_at: string | null
          status: string
          student_id: string
          topic: string
        }
        Insert: {
          alumni_id: string
          created_at?: string
          id?: string
          question: string
          redirected_to?: string | null
          responded_at?: string | null
          status?: string
          student_id: string
          topic: string
        }
        Update: {
          alumni_id?: string
          created_at?: string
          id?: string
          question?: string
          redirected_to?: string | null
          responded_at?: string | null
          status?: string
          student_id?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "lineage_requests_alumni_id_fkey"
            columns: ["alumni_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_requests_alumni_id_fkey"
            columns: ["alumni_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "lineage_requests_alumni_id_fkey"
            columns: ["alumni_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_requests_alumni_id_fkey"
            columns: ["alumni_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineage_requests_redirected_to_fkey"
            columns: ["redirected_to"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_requests_redirected_to_fkey"
            columns: ["redirected_to"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "lineage_requests_redirected_to_fkey"
            columns: ["redirected_to"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_requests_redirected_to_fkey"
            columns: ["redirected_to"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineage_requests_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_requests_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "lineage_requests_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lineage_requests_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_assignments: {
        Row: {
          active: boolean
          assigned_at: string
          assigned_by: string | null
          batch_id: string
          ended_at: string | null
          focus_areas: string[]
          id: string
          mentor_id: string
          student_id: string
        }
        Insert: {
          active?: boolean
          assigned_at?: string
          assigned_by?: string | null
          batch_id: string
          ended_at?: string | null
          focus_areas?: string[]
          id?: string
          mentor_id: string
          student_id: string
        }
        Update: {
          active?: boolean
          assigned_at?: string
          assigned_by?: string | null
          batch_id?: string
          ended_at?: string | null
          focus_areas?: string[]
          id?: string
          mentor_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mentor_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_assignments_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_assignments_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_assignments_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mentor_assignments_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_assignments_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_assignments_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_assignments_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mentor_assignments_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentor_assignments_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mentorship_requests: {
        Row: {
          context: string
          created_at: string
          id: string
          mentor_id: string | null
          preferred_response: string
          requester_id: string
          resolution_note: string | null
          resolved_at: string | null
          status: string
          topic: string
          updated_at: string
        }
        Insert: {
          context: string
          created_at?: string
          id?: string
          mentor_id?: string | null
          preferred_response?: string
          requester_id: string
          resolution_note?: string | null
          resolved_at?: string | null
          status?: string
          topic: string
          updated_at?: string
        }
        Update: {
          context?: string
          created_at?: string
          id?: string
          mentor_id?: string | null
          preferred_response?: string
          requester_id?: string
          resolution_note?: string | null
          resolved_at?: string | null
          status?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentorship_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentorship_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mentorship_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentorship_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentorship_requests_requester_id_fkey"
            columns: ["requester_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentorship_requests_requester_id_fkey"
            columns: ["requester_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mentorship_requests_requester_id_fkey"
            columns: ["requester_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentorship_requests_requester_id_fkey"
            columns: ["requester_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_exam_questions: {
        Row: {
          correct_option: string
          created_at: string
          difficulty: string | null
          exam_id: string
          explanation: string | null
          id: string
          marks: number
          option_a: string | null
          option_b: string | null
          option_c: string | null
          option_d: string | null
          order_index: number
          question_text: string
          topic_tag: string | null
        }
        Insert: {
          correct_option: string
          created_at?: string
          difficulty?: string | null
          exam_id: string
          explanation?: string | null
          id?: string
          marks?: number
          option_a?: string | null
          option_b?: string | null
          option_c?: string | null
          option_d?: string | null
          order_index?: number
          question_text: string
          topic_tag?: string | null
        }
        Update: {
          correct_option?: string
          created_at?: string
          difficulty?: string | null
          exam_id?: string
          explanation?: string | null
          id?: string
          marks?: number
          option_a?: string | null
          option_b?: string | null
          option_c?: string | null
          option_d?: string | null
          order_index?: number
          question_text?: string
          topic_tag?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mock_exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            referencedRelation: "mock_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_exam_results: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          out_of: number | null
          proctoring_flags: Json
          raw_marks: number | null
          reflected_at: string | null
          reflection: string | null
          score: number | null
          session_token: string
          started_at: string | null
          status: string
          student_id: string
          submitted_at: string | null
          total_questions: number | null
          voided_by: string | null
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          out_of?: number | null
          proctoring_flags?: Json
          raw_marks?: number | null
          reflected_at?: string | null
          reflection?: string | null
          score?: number | null
          session_token?: string
          started_at?: string | null
          status?: string
          student_id: string
          submitted_at?: string | null
          total_questions?: number | null
          voided_by?: string | null
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          out_of?: number | null
          proctoring_flags?: Json
          raw_marks?: number | null
          reflected_at?: string | null
          reflection?: string | null
          score?: number | null
          session_token?: string
          started_at?: string | null
          status?: string
          student_id?: string
          submitted_at?: string | null
          total_questions?: number | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mock_exam_results_exam_id_fkey"
            columns: ["exam_id"]
            referencedRelation: "mock_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_exam_results_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_exam_results_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mock_exam_results_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_exam_results_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_exam_results_voided_by_fkey"
            columns: ["voided_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_exam_results_voided_by_fkey"
            columns: ["voided_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mock_exam_results_voided_by_fkey"
            columns: ["voided_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_exam_results_voided_by_fkey"
            columns: ["voided_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_exams: {
        Row: {
          ai_generated: boolean
          auto_generated: boolean
          automation_key: string | null
          batch_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          domain: string | null
          duration_minutes: number
          exam_date: string | null
          generated_from_blueprint: string | null
          id: string
          title: string
          total_marks: number
        }
        Insert: {
          ai_generated?: boolean
          auto_generated?: boolean
          automation_key?: string | null
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          domain?: string | null
          duration_minutes?: number
          exam_date?: string | null
          generated_from_blueprint?: string | null
          id?: string
          title: string
          total_marks?: number
        }
        Update: {
          ai_generated?: boolean
          auto_generated?: boolean
          automation_key?: string | null
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          domain?: string | null
          duration_minutes?: number
          exam_date?: string | null
          generated_from_blueprint?: string | null
          id?: string
          title?: string
          total_marks?: number
        }
        Relationships: [
          {
            foreignKeyName: "mock_exams_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_exams_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_exams_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mock_exams_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_exams_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_exams_generated_from_blueprint_fkey"
            columns: ["generated_from_blueprint"]
            referencedRelation: "assessment_blueprints"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_interviews: {
        Row: {
          asked_by: string
          at: string
          clear: number | null
          confident: number | null
          correct: number | null
          created_at: string
          done_at: string | null
          good: string | null
          id: string
          improve: string | null
          kind: string
          partner_id: string
          place: string | null
          status: string
        }
        Insert: {
          asked_by: string
          at: string
          clear?: number | null
          confident?: number | null
          correct?: number | null
          created_at?: string
          done_at?: string | null
          good?: string | null
          id?: string
          improve?: string | null
          kind: string
          partner_id: string
          place?: string | null
          status?: string
        }
        Update: {
          asked_by?: string
          at?: string
          clear?: number | null
          confident?: number | null
          correct?: number | null
          created_at?: string
          done_at?: string | null
          good?: string | null
          id?: string
          improve?: string | null
          kind?: string
          partner_id?: string
          place?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "mock_interviews_asked_by_fkey"
            columns: ["asked_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_interviews_asked_by_fkey"
            columns: ["asked_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mock_interviews_asked_by_fkey"
            columns: ["asked_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_interviews_asked_by_fkey"
            columns: ["asked_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_interviews_partner_id_fkey"
            columns: ["partner_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_interviews_partner_id_fkey"
            columns: ["partner_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "mock_interviews_partner_id_fkey"
            columns: ["partner_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mock_interviews_partner_id_fkey"
            columns: ["partner_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_reads: {
        Row: {
          dismissed_at: string | null
          id: string
          notification_id: string
          read_at: string
          user_id: string
        }
        Insert: {
          dismissed_at?: string | null
          id?: string
          notification_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          dismissed_at?: string | null
          id?: string
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notification_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "notification_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notification_reads_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_path: string | null
          batch_id: string | null
          category: string
          created_by: string | null
          generated_at: string
          id: string
          is_active: boolean
          message: string
          notification_type: string
          pushed_at: string | null
          target_audience: string
          target_user_id: string | null
          title: string
          tone: string | null
          valid_until: string | null
        }
        Insert: {
          action_path?: string | null
          batch_id?: string | null
          category?: string
          created_by?: string | null
          generated_at?: string
          id?: string
          is_active?: boolean
          message: string
          notification_type: string
          pushed_at?: string | null
          target_audience: string
          target_user_id?: string | null
          title: string
          tone?: string | null
          valid_until?: string | null
        }
        Update: {
          action_path?: string | null
          batch_id?: string | null
          category?: string
          created_by?: string | null
          generated_at?: string
          id?: string
          is_active?: boolean
          message?: string
          notification_type?: string
          pushed_at?: string | null
          target_audience?: string
          target_user_id?: string | null
          title?: string
          tone?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_target_user_id_fkey"
            columns: ["target_user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_target_user_id_fkey"
            columns: ["target_user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "notifications_target_user_id_fkey"
            columns: ["target_user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_target_user_id_fkey"
            columns: ["target_user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      org_secrets: {
        Row: {
          ciphertext: string
          key: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          ciphertext: string
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ciphertext?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_secrets_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "org_secrets_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "org_secrets_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "org_secrets_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      org_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "org_settings_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "org_settings_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "org_settings_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "org_settings_updated_by_fkey"
            columns: ["updated_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_rate_log: {
        Row: {
          email: string
          id: string
          sent_at: string
        }
        Insert: {
          email: string
          id?: string
          sent_at?: string
        }
        Update: {
          email?: string
          id?: string
          sent_at?: string
        }
        Relationships: []
      }
      otp_verification_attempts: {
        Row: {
          email: string
          failed_count: number
          last_failed_at: string | null
          locked_until: string | null
          updated_at: string
        }
        Insert: {
          email: string
          failed_count?: number
          last_failed_at?: string | null
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          email?: string
          failed_count?: number
          last_failed_at?: string | null
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      placement_attendance: {
        Row: {
          marked_at: string
          marked_by: string | null
          notes: string | null
          session_id: string
          status: string
          user_id: string
        }
        Insert: {
          marked_at?: string
          marked_by?: string | null
          notes?: string | null
          session_id: string
          status: string
          user_id: string
        }
        Update: {
          marked_at?: string
          marked_by?: string | null
          notes?: string | null
          session_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "placement_attendance_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_attendance_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_attendance_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_attendance_marked_by_fkey"
            columns: ["marked_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_attendance_session_id_fkey"
            columns: ["session_id"]
            referencedRelation: "placement_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_attendance_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_attendance_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_attendance_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_attendance_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      placement_log_entries: {
        Row: {
          approval_status: string
          company_id: string
          created_at: string
          experience_text: string
          id: string
          is_moderated: boolean
          moderated_by: string | null
          round_name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          approval_status?: string
          company_id: string
          created_at?: string
          experience_text: string
          id?: string
          is_moderated?: boolean
          moderated_by?: string | null
          round_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approval_status?: string
          company_id?: string
          created_at?: string
          experience_text?: string
          id?: string
          is_moderated?: boolean
          moderated_by?: string | null
          round_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "placement_log_entries_company_id_fkey"
            columns: ["company_id"]
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_log_entries_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_log_entries_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_log_entries_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_log_entries_moderated_by_fkey"
            columns: ["moderated_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_log_entries_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_log_entries_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_log_entries_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_log_entries_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      placement_profiles: {
        Row: {
          backlogs: number | null
          degree: number | null
          grade: number | null
          phone: string | null
          resume_url: string | null
          tenth: number | null
          twelfth: number | null
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          backlogs?: number | null
          degree?: number | null
          grade?: number | null
          phone?: string | null
          resume_url?: string | null
          tenth?: number | null
          twelfth?: number | null
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          backlogs?: number | null
          degree?: number | null
          grade?: number | null
          phone?: string | null
          resume_url?: string | null
          tenth?: number | null
          twelfth?: number | null
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "placement_profiles_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_profiles_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_profiles_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_profiles_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_profiles_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_profiles_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_profiles_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_profiles_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      placement_sessions: {
        Row: {
          batch_id: string
          created_at: string
          description: string | null
          duration_minutes: number | null
          id: string
          is_locked: boolean | null
          location: string | null
          scheduled_by: string | null
          session_datetime: string
          session_mode: string | null
          session_type: string | null
          target_team_ids: string[] | null
          topic: string
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_locked?: boolean | null
          location?: string | null
          scheduled_by?: string | null
          session_datetime: string
          session_mode?: string | null
          session_type?: string | null
          target_team_ids?: string[] | null
          topic: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_locked?: boolean | null
          location?: string | null
          scheduled_by?: string | null
          session_datetime?: string
          session_mode?: string | null
          session_type?: string | null
          target_team_ids?: string[] | null
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "placement_sessions_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_sessions_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_sessions_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "placement_sessions_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "placement_sessions_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      preparation_tracks: {
        Row: {
          batch_id: string | null
          created_at: string
          created_by: string | null
          difficulty: string
          estimated_weeks: number
          id: string
          is_active: boolean
          skill_domains: string[]
          stage: string
          summary: string
          title: string
          updated_at: string
        }
        Insert: {
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string
          estimated_weeks?: number
          id?: string
          is_active?: boolean
          skill_domains?: string[]
          stage?: string
          summary: string
          title: string
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string
          estimated_weeks?: number
          id?: string
          is_active?: boolean
          skill_domains?: string[]
          stage?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preparation_tracks_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preparation_tracks_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "preparation_tracks_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "preparation_tracks_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "preparation_tracks_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_task_bank: {
        Row: {
          category: string
          created_at: string
          day_of_year: number
          description: string
          difficulty: string
          id: string
          is_active: boolean
          reference_link: string | null
          title: string
        }
        Insert: {
          category: string
          created_at?: string
          day_of_year: number
          description: string
          difficulty: string
          id?: string
          is_active?: boolean
          reference_link?: string | null
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          day_of_year?: number
          description?: string
          difficulty?: string
          id?: string
          is_active?: boolean
          reference_link?: string | null
          title?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_test_cases: {
        Row: {
          case_index: number
          created_at: string
          expected_stdout: string
          id: string
          is_sample: boolean
          quest_id: string
          stdin: string
        }
        Insert: {
          case_index: number
          created_at?: string
          expected_stdout: string
          id?: string
          is_sample?: boolean
          quest_id: string
          stdin?: string
        }
        Update: {
          case_index?: number
          created_at?: string
          expected_stdout?: string
          id?: string
          is_sample?: boolean
          quest_id?: string
          stdin?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_test_cases_quest_id_fkey"
            columns: ["quest_id"]
            referencedRelation: "quests"
            referencedColumns: ["id"]
          },
        ]
      }
      question_bank: {
        Row: {
          correct_option: number
          created_at: string
          created_by: string | null
          difficulty: string
          id: string
          is_active: boolean
          options: Json
          question_text: string
          topic: string
          updated_at: string
        }
        Insert: {
          correct_option: number
          created_at?: string
          created_by?: string | null
          difficulty: string
          id?: string
          is_active?: boolean
          options: Json
          question_text: string
          topic: string
          updated_at?: string
        }
        Update: {
          correct_option?: number
          created_at?: string
          created_by?: string | null
          difficulty?: string
          id?: string
          is_active?: boolean
          options?: Json
          question_text?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "question_bank_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "question_bank_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "question_bank_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      quests: {
        Row: {
          allowed_languages: string[]
          authored_by: string | null
          available_from: string | null
          bank_origin: string
          created_at: string
          difficulty: number
          due_at: string | null
          id: string
          is_system_seed: boolean
          max_attempts: number
          memory_limit_mb: number
          min_ai_quality_score: number
          min_pass_rate: number
          problem_md: string
          sample_cases_json: Json | null
          slug: string | null
          solution_contract: string
          starter_code_json: Json
          status: Database["public"]["Enums"]["quest_status"]
          target_batch_id: string | null
          target_team_ids: string[]
          test_suite_storage_path: string | null
          time_limit_seconds: number
          title: string
          topic_tags: string[]
          type: Database["public"]["Enums"]["quest_type"]
          updated_at: string
          xp_reward: number
        }
        Insert: {
          allowed_languages?: string[]
          authored_by?: string | null
          available_from?: string | null
          bank_origin?: string
          created_at?: string
          difficulty?: number
          due_at?: string | null
          id?: string
          is_system_seed?: boolean
          max_attempts?: number
          memory_limit_mb?: number
          min_ai_quality_score?: number
          min_pass_rate?: number
          problem_md: string
          sample_cases_json?: Json | null
          slug?: string | null
          solution_contract?: string
          starter_code_json?: Json
          status?: Database["public"]["Enums"]["quest_status"]
          target_batch_id?: string | null
          target_team_ids?: string[]
          test_suite_storage_path?: string | null
          time_limit_seconds?: number
          title: string
          topic_tags?: string[]
          type?: Database["public"]["Enums"]["quest_type"]
          updated_at?: string
          xp_reward?: number
        }
        Update: {
          allowed_languages?: string[]
          authored_by?: string | null
          available_from?: string | null
          bank_origin?: string
          created_at?: string
          difficulty?: number
          due_at?: string | null
          id?: string
          is_system_seed?: boolean
          max_attempts?: number
          memory_limit_mb?: number
          min_ai_quality_score?: number
          min_pass_rate?: number
          problem_md?: string
          sample_cases_json?: Json | null
          slug?: string | null
          solution_contract?: string
          starter_code_json?: Json
          status?: Database["public"]["Enums"]["quest_status"]
          target_batch_id?: string | null
          target_team_ids?: string[]
          test_suite_storage_path?: string | null
          time_limit_seconds?: number
          title?: string
          topic_tags?: string[]
          type?: Database["public"]["Enums"]["quest_type"]
          updated_at?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "quests_authored_by_fkey"
            columns: ["authored_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quests_authored_by_fkey"
            columns: ["authored_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "quests_authored_by_fkey"
            columns: ["authored_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quests_authored_by_fkey"
            columns: ["authored_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quests_target_batch_id_fkey"
            columns: ["target_batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      readiness_dimension_scores: {
        Row: {
          algorithm_version: string
          computed_at: string
          confidence: string
          dimension: string
          evidence: Json
          evidence_count: number
          evidence_fresh_at: string | null
          id: string
          score: number
          user_id: string
        }
        Insert: {
          algorithm_version?: string
          computed_at?: string
          confidence?: string
          dimension: string
          evidence?: Json
          evidence_count?: number
          evidence_fresh_at?: string | null
          id?: string
          score: number
          user_id: string
        }
        Update: {
          algorithm_version?: string
          computed_at?: string
          confidence?: string
          dimension?: string
          evidence?: Json
          evidence_count?: number
          evidence_fresh_at?: string | null
          id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "readiness_dimension_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "readiness_dimension_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "readiness_dimension_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "readiness_dimension_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      readiness_scores: {
        Row: {
          components_json: Json
          computed_at: string
          id: string
          score: number
          user_id: string
        }
        Insert: {
          components_json?: Json
          computed_at?: string
          id?: string
          score: number
          user_id: string
        }
        Update: {
          components_json?: Json
          computed_at?: string
          id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      resumes: {
        Row: {
          content: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          content: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumes_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "resumes_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "resumes_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "resumes_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_attendance_dates: {
        Row: {
          batch_id: string | null
          created_at: string
          date: string
          id: string
          is_working_day: boolean
          notes: string | null
          scheduled_by: string | null
          updated_at: string
        }
        Insert: {
          batch_id?: string | null
          created_at?: string
          date: string
          id?: string
          is_working_day?: boolean
          notes?: string | null
          scheduled_by?: string | null
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          date?: string
          id?: string
          is_working_day?: boolean
          notes?: string | null
          scheduled_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_attendance_dates_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_attendance_dates_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "scheduled_attendance_dates_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "scheduled_attendance_dates_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "scheduled_attendance_dates_scheduled_by_fkey"
            columns: ["scheduled_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      sprint_attempts: {
        Row: {
          accuracy_rate: number | null
          answers: Json | null
          correct_count: number | null
          domain: string | null
          duration_minutes: number
          id: string
          question_ids: string[]
          started_at: string
          submitted_at: string | null
          total_questions: number | null
          user_id: string
        }
        Insert: {
          accuracy_rate?: number | null
          answers?: Json | null
          correct_count?: number | null
          domain?: string | null
          duration_minutes: number
          id?: string
          question_ids: string[]
          started_at?: string
          submitted_at?: string | null
          total_questions?: number | null
          user_id: string
        }
        Update: {
          accuracy_rate?: number | null
          answers?: Json | null
          correct_count?: number | null
          domain?: string | null
          duration_minutes?: number
          id?: string
          question_ids?: string[]
          started_at?: string
          submitted_at?: string | null
          total_questions?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprint_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "sprint_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "sprint_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "sprint_attempts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      sprint_revisit_queue: {
        Row: {
          added_at: string
          due_on: string
          id: string
          question_id: string
          resolved_at: string | null
          stage: number
          topic: string
          user_id: string
        }
        Insert: {
          added_at?: string
          due_on?: string
          id?: string
          question_id: string
          resolved_at?: string | null
          stage?: number
          topic: string
          user_id: string
        }
        Update: {
          added_at?: string
          due_on?: string
          id?: string
          question_id?: string
          resolved_at?: string | null
          stage?: number
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprint_revisit_queue_question_id_fkey"
            columns: ["question_id"]
            referencedRelation: "question_bank"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprint_revisit_queue_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "sprint_revisit_queue_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "sprint_revisit_queue_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "sprint_revisit_queue_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      support_cases: {
        Row: {
          action_plan: Json
          case_type: string
          context: string
          created_at: string
          created_by: string | null
          goal: string | null
          id: string
          owner_id: string | null
          privacy_level: string
          resolution: string | null
          review_at: string | null
          status: string
          student_id: string
          title: string
          updated_at: string
        }
        Insert: {
          action_plan?: Json
          case_type: string
          context: string
          created_at?: string
          created_by?: string | null
          goal?: string | null
          id?: string
          owner_id?: string | null
          privacy_level?: string
          resolution?: string | null
          review_at?: string | null
          status?: string
          student_id: string
          title: string
          updated_at?: string
        }
        Update: {
          action_plan?: Json
          case_type?: string
          context?: string
          created_at?: string
          created_by?: string | null
          goal?: string | null
          id?: string
          owner_id?: string | null
          privacy_level?: string
          resolution?: string | null
          review_at?: string | null
          status?: string
          student_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_cases_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "support_cases_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "support_cases_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "support_cases_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_cases_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "support_cases_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "support_cases_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "support_cases_owner_id_fkey"
            columns: ["owner_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_cases_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "support_cases_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "support_cases_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "support_cases_student_id_fkey"
            columns: ["student_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      task_completions: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          id: string
          task_date: string
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          task_date: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          id?: string
          task_date?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "task_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "task_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "task_completions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_completions_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "task_completions_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "task_completions_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "task_completions_verified_by_fkey"
            columns: ["verified_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          batch_id: string
          created_at: string
          id: string
          objective: string | null
          target_size: number
          team_code: string
          team_leader_id: string | null
          team_name: string
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          id?: string
          objective?: string | null
          target_size?: number
          team_code: string
          team_leader_id?: string | null
          team_name: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          id?: string
          objective?: string | null
          target_size?: number
          team_code?: string
          team_leader_id?: string | null
          team_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_team_leader_id_fkey"
            columns: ["team_leader_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teams_team_leader_id_fkey"
            columns: ["team_leader_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "teams_team_leader_id_fkey"
            columns: ["team_leader_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teams_team_leader_id_fkey"
            columns: ["team_leader_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_auth_identities: {
        Row: {
          auth_user_id: string
          created_at: string
          email: string
          email_type: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          auth_user_id: string
          created_at?: string
          email: string
          email_type: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          email?: string
          email_type?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_auth_identities_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_auth_identities_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_auth_identities_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_auth_identities_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_ecampus_credentials: {
        Row: {
          encrypted_password: string
          updated_at: string
          user_id: string
        }
        Insert: {
          encrypted_password: string
          updated_at?: string
          user_id: string
        }
        Update: {
          encrypted_password?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_ecampus_credentials_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_ecampus_credentials_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_ecampus_credentials_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_ecampus_credentials_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_experience: {
        Row: {
          last_meaningful_action_at: string | null
          level: number
          lifetime_xp: number
          updated_at: string
          user_id: string
        }
        Insert: {
          last_meaningful_action_at?: string | null
          level?: number
          lifetime_xp?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          last_meaningful_action_at?: string | null
          level?: number
          lifetime_xp?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_experience_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_experience_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_experience_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_experience_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_feedback: {
        Row: {
          category: string
          created_at: string
          feedback_text: string
          id: string
          rating: number | null
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          feedback_text: string
          id?: string
          rating?: number | null
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          feedback_text?: string
          id?: string
          rating?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_feedback_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_feedback_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_feedback_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_feedback_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_mastery: {
        Row: {
          confidence: string
          evidence_count: number
          last_evidence_at: string | null
          level: string
          skill_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          confidence?: string
          evidence_count?: number
          last_evidence_at?: string | null
          level?: string
          skill_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          confidence?: string
          evidence_count?: number
          last_evidence_at?: string | null
          level?: string
          skill_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_mastery_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_mastery_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_mastery_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_mastery_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          granted_at: string
          granted_by: string | null
          permission_key: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          permission_key: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          permission_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_granted_by_fkey"
            columns: ["granted_by"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_permissions_granted_by_fkey"
            columns: ["granted_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_permissions_granted_by_fkey"
            columns: ["granted_by"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_permissions_granted_by_fkey"
            columns: ["granted_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_permissions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_permissions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "user_permissions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_permissions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          announcements_enabled: boolean | null
          arrears: Json
          attendance_alerts_enabled: boolean | null
          avatar_url: string | null
          batch: string
          batch_id: string | null
          birthday_notifications_enabled: boolean | null
          career_goal: string | null
          college_email: string | null
          confidence_aptitude: number | null
          confidence_coding: number | null
          confidence_communication: number | null
          confidence_core_cs: number | null
          created_at: string
          current_company: string | null
          current_role_title: string | null
          dob: string | null
          ecampus_password_set: boolean
          email: string
          gender: string | null
          github_url: string | null
          id: string
          interests: string[]
          leetcode_notifications_enabled: boolean | null
          leetcode_username: string | null
          linkedin_url: string | null
          mentorship_open: boolean
          name: string
          onboarding_complete: boolean
          personal_email: string | null
          practice_days_per_week: number | null
          reg_no: string
          reg_no_is_placeholder: boolean
          reminder_window: string | null
          role_label: string
          roles: Json
          show_birthday_publicly: boolean
          skills: string[]
          target_role_family: string | null
          task_reminders_enabled: boolean | null
          team_id: string | null
          team_uuid: string | null
          updated_at: string
        }
        Insert: {
          announcements_enabled?: boolean | null
          arrears?: Json
          attendance_alerts_enabled?: boolean | null
          avatar_url?: string | null
          batch?: string
          batch_id?: string | null
          birthday_notifications_enabled?: boolean | null
          career_goal?: string | null
          college_email?: string | null
          confidence_aptitude?: number | null
          confidence_coding?: number | null
          confidence_communication?: number | null
          confidence_core_cs?: number | null
          created_at?: string
          current_company?: string | null
          current_role_title?: string | null
          dob?: string | null
          ecampus_password_set?: boolean
          email: string
          gender?: string | null
          github_url?: string | null
          id: string
          interests?: string[]
          leetcode_notifications_enabled?: boolean | null
          leetcode_username?: string | null
          linkedin_url?: string | null
          mentorship_open?: boolean
          name: string
          onboarding_complete?: boolean
          personal_email?: string | null
          practice_days_per_week?: number | null
          reg_no: string
          reg_no_is_placeholder?: boolean
          reminder_window?: string | null
          role_label?: string
          roles?: Json
          show_birthday_publicly?: boolean
          skills?: string[]
          target_role_family?: string | null
          task_reminders_enabled?: boolean | null
          team_id?: string | null
          team_uuid?: string | null
          updated_at?: string
        }
        Update: {
          announcements_enabled?: boolean | null
          arrears?: Json
          attendance_alerts_enabled?: boolean | null
          avatar_url?: string | null
          batch?: string
          batch_id?: string | null
          birthday_notifications_enabled?: boolean | null
          career_goal?: string | null
          college_email?: string | null
          confidence_aptitude?: number | null
          confidence_coding?: number | null
          confidence_communication?: number | null
          confidence_core_cs?: number | null
          created_at?: string
          current_company?: string | null
          current_role_title?: string | null
          dob?: string | null
          ecampus_password_set?: boolean
          email?: string
          gender?: string | null
          github_url?: string | null
          id?: string
          interests?: string[]
          leetcode_notifications_enabled?: boolean | null
          leetcode_username?: string | null
          linkedin_url?: string | null
          mentorship_open?: boolean
          name?: string
          onboarding_complete?: boolean
          personal_email?: string | null
          practice_days_per_week?: number | null
          reg_no?: string
          reg_no_is_placeholder?: boolean
          reminder_window?: string | null
          role_label?: string
          roles?: Json
          show_birthday_publicly?: boolean
          skills?: string[]
          target_role_family?: string | null
          task_reminders_enabled?: boolean | null
          team_id?: string | null
          team_uuid?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "users_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "users_team_uuid_fkey"
            columns: ["team_uuid"]
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_journeys: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          stage: string
          status: string
          user_id: string
          week_start: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          stage: string
          status?: string
          user_id: string
          week_start: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          stage?: string
          status?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_journeys_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "weekly_journeys_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "weekly_journeys_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "weekly_journeys_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      whitelist: {
        Row: {
          batch: string | null
          batch_id: string | null
          college_email: string | null
          created_at: string | null
          dob: string | null
          email: string
          gender: string | null
          leetcode_username: string | null
          name: string | null
          personal_email: string | null
          reg_no: string | null
          reg_no_is_placeholder: boolean
          role_label: string
          roles: Json | null
          team_id: string | null
          team_uuid: string | null
        }
        Insert: {
          batch?: string | null
          batch_id?: string | null
          college_email?: string | null
          created_at?: string | null
          dob?: string | null
          email: string
          gender?: string | null
          leetcode_username?: string | null
          name?: string | null
          personal_email?: string | null
          reg_no?: string | null
          reg_no_is_placeholder?: boolean
          role_label?: string
          roles?: Json | null
          team_id?: string | null
          team_uuid?: string | null
        }
        Update: {
          batch?: string | null
          batch_id?: string | null
          college_email?: string | null
          created_at?: string | null
          dob?: string | null
          email?: string
          gender?: string | null
          leetcode_username?: string | null
          name?: string | null
          personal_email?: string | null
          reg_no?: string | null
          reg_no_is_placeholder?: boolean
          role_label?: string
          roles?: Json | null
          team_id?: string | null
          team_uuid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whitelist_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whitelist_team_uuid_fkey"
            columns: ["team_uuid"]
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      whitelist_email_aliases: {
        Row: {
          created_at: string
          email: string
          email_type: string
          whitelist_email: string
        }
        Insert: {
          created_at?: string
          email: string
          email_type: string
          whitelist_email: string
        }
        Update: {
          created_at?: string
          email?: string
          email_type?: string
          whitelist_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "whitelist_email_aliases_whitelist_email_fkey"
            columns: ["whitelist_email"]
            referencedRelation: "whitelist"
            referencedColumns: ["email"]
          },
        ]
      }
    }
    Views: {
      current_readiness_scores: {
        Row: {
          components_json: Json | null
          computed_at: string | null
          score: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "placement_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "readiness_scores_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      my_email_identities: {
        Row: {
          email: string | null
          email_type: string | null
          verified_at: string | null
        }
        Insert: {
          email?: string | null
          email_type?: string | null
          verified_at?: string | null
        }
        Update: {
          email?: string | null
          email_type?: string | null
          verified_at?: string | null
        }
        Relationships: []
      }
      placement_attendance_summary: {
        Row: {
          attendance_pct: number | null
          attended_sessions: number | null
          batch_id: string | null
          eligible_sessions: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_batch_id_fkey"
            columns: ["batch_id"]
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      student_attendance_summary: {
        Row: {
          absent_count: number | null
          attendance_percentage: number | null
          batch: string | null
          email: string | null
          name: string | null
          present_count: number | null
          reg_no: string | null
          student_id: string | null
          team_id: string | null
          total_working_days: number | null
          user_id: string | null
        }
        Relationships: []
      }
      v_ecampus_attendance_summary: {
        Row: {
          can_bunk: number | null
          name: string | null
          need_attend: number | null
          overall_pct: number | null
          reg_no: string | null
          synced_at: string | null
          total_hours: number | null
          total_present: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_attendance_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_attendance_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
      v_ecampus_cgpa_summary: {
        Row: {
          cgpa: number | null
          latest_semester: string | null
          name: string | null
          reg_no: string | null
          synced_at: string | null
          total_credits: number | null
          total_semesters: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ecampus_cgpa_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "student_attendance_summary"
            referencedColumns: ["reg_no"]
          },
          {
            foreignKeyName: "ecampus_cgpa_reg_no_fkey"
            columns: ["reg_no"]
            referencedRelation: "whitelist"
            referencedColumns: ["reg_no"]
          },
        ]
      }
    }
    Functions: {
      _ecampus_encryption_key: { Args: never; Returns: string }
      answer_mock_interview: {
        Args: { p_answer: string; p_id: string }
        Returns: undefined
      }
      apply_streak_freeze: { Args: { p_user_id: string }; Returns: string }
      apply_to_drive: { Args: { p_company_id: string }; Returns: undefined }
      ask_mock_interview: {
        Args: {
          p_at: string
          p_kind: string
          p_partner_id: string
          p_place: string
        }
        Returns: string
      }
      assert_self_or_service: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      assign_student_mentor: {
        Args: {
          p_focus_areas?: string[]
          p_mentor_id: string
          p_student_id: string
        }
        Returns: string
      }
      assign_team_member: {
        Args: { p_team_id: string; p_user_id: string }
        Returns: undefined
      }
      auto_assign_unassigned_squads: {
        Args: { p_batch_id?: string; p_target_size?: number }
        Returns: Json
      }
      batch_status_for: {
        Args: { p_end_year: number; p_start_year: number }
        Returns: string
      }
      can_access_batch: { Args: { p_batch_id: string }; Returns: boolean }
      can_manage_batch: {
        Args: { p_batch_id: string; p_user_id: string }
        Returns: boolean
      }
      check_marks: {
        Args: { p_checked: boolean; p_user_ids: string[] }
        Returns: number
      }
      compute_readiness_score: { Args: { p_user_id: string }; Returns: number }
      current_user_id: { Args: never; Returns: string }
      daily_five_reminder_devices: {
        Args: never
        Returns: {
          auth: string
          endpoint: string
          p256dh: string
          streak: number
        }[]
      }
      default_org_settings: { Args: never; Returns: Json }
      drive_counts: {
        Args: { p_batch_id: string }
        Returns: {
          applied: number
          company_id: string
          selected: number
        }[]
      }
      drive_problems: {
        Args: {
          p_company: Database["public"]["Tables"]["companies"]["Row"]
          p_user_id: string
        }
        Returns: string[]
      }
      feature_enabled: { Args: { p_feature: string }; Returns: boolean }
      generate_weekly_mock_exams: {
        Args: { p_week_start?: string }
        Returns: number
      }
      get_batch_placement_teams: {
        Args: { p_batch_code?: string }
        Returns: Json
      }
      get_classmates: {
        Args: never
        Returns: {
          id: string
          name: string
          squad: boolean
        }[]
      }
      get_daily_five_completed_review: {
        Args: { p_user_id?: string }
        Returns: Json
      }
      get_daily_five_questions: {
        Args: { p_user_id: string }
        Returns: {
          difficulty: string
          id: string
          options: Json
          question_text: string
          topic: string
        }[]
      }
      get_daily_five_results: {
        Args: { p_user_id?: string }
        Returns: {
          correct_option: number
          id: string
        }[]
      }
      get_drive_applicants: {
        Args: { p_company_id: string }
        Returns: {
          applied_at: string
          backlogs: number
          degree: number
          email: string
          grade: number
          has_resume: boolean
          name: string
          offer_pay: number
          phone: string
          reg_no: string
          resume_url: string
          round: number
          section: string
          status: string
          tenth: number
          twelfth: number
          user_id: string
          verified: boolean
        }[]
      }
      get_ecampus_password: { Args: { p_reg_no: string }; Returns: string }
      get_mock_exam_questions_full: {
        Args: { p_exam_id: string }
        Returns: {
          correct_option: string
          created_at: string
          difficulty: string | null
          exam_id: string
          explanation: string | null
          id: string
          marks: number
          option_a: string | null
          option_b: string | null
          option_c: string | null
          option_d: string | null
          order_index: number
          question_text: string
          topic_tag: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "mock_exam_questions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_my_access: { Args: never; Returns: Json }
      get_my_juniors: {
        Args: never
        Returns: {
          assigned_at: string
          junior_current_company: string
          junior_current_role_title: string
          junior_email: string
          junior_linkedin_url: string
          junior_name: string
          junior_reg_no: string
          junior_user_id: string
        }[]
      }
      get_my_lineage: {
        Args: never
        Returns: {
          assigned_at: string
          senior_avatar_url: string
          senior_current_company: string
          senior_current_role_title: string
          senior_email: string
          senior_linkedin_url: string
          senior_mentorship_open: boolean
          senior_name: string
          senior_quote: string
          senior_reg_no: string
          senior_user_id: string
        }[]
      }
      get_my_profile: {
        Args: never
        Returns: {
          announcements_enabled: boolean | null
          arrears: Json
          attendance_alerts_enabled: boolean | null
          avatar_url: string | null
          batch: string
          batch_id: string | null
          birthday_notifications_enabled: boolean | null
          career_goal: string | null
          college_email: string | null
          confidence_aptitude: number | null
          confidence_coding: number | null
          confidence_communication: number | null
          confidence_core_cs: number | null
          created_at: string
          current_company: string | null
          current_role_title: string | null
          dob: string | null
          ecampus_password_set: boolean
          email: string
          gender: string | null
          github_url: string | null
          id: string
          interests: string[]
          leetcode_notifications_enabled: boolean | null
          leetcode_username: string | null
          linkedin_url: string | null
          mentorship_open: boolean
          name: string
          onboarding_complete: boolean
          personal_email: string | null
          practice_days_per_week: number | null
          reg_no: string
          reg_no_is_placeholder: boolean
          reminder_window: string | null
          role_label: string
          roles: Json
          show_birthday_publicly: boolean
          skills: string[]
          target_role_family: string | null
          task_reminders_enabled: boolean | null
          team_id: string | null
          team_uuid: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "users"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_my_squad: { Args: never; Returns: Json }
      get_org_settings: { Args: never; Returns: Json }
      get_people: {
        Args: { p_ids: string[] }
        Returns: {
          avatar_url: string
          current_company: string
          current_role_title: string
          id: string
          name: string
          role_label: string
        }[]
      }
      get_practice_overview: { Args: never; Returns: Json }
      get_public_settings: { Args: never; Returns: Json }
      get_question_bank_full: {
        Args: never
        Returns: {
          correct_option: number
          created_at: string
          created_by: string | null
          difficulty: string
          id: string
          is_active: boolean
          options: Json
          question_text: string
          topic: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "question_bank"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_sprint_review: { Args: { p_attempt_id: string }; Returns: Json }
      get_user_batch_id: { Args: { p_user_id: string }; Returns: string }
      get_user_team: { Args: { user_id: string }; Returns: string }
      give_mock_feedback: {
        Args: {
          p_clear: number
          p_confident: number
          p_correct: number
          p_good: string
          p_id: string
          p_improve: string
        }
        Returns: undefined
      }
      grant_superadmin_by_email: {
        Args: { p_email: string; p_name?: string }
        Returns: string
      }
      handover_placement_rep: {
        Args: {
          p_incoming_batch_code: string
          p_incoming_identity: string
          p_outgoing_batch_code: string
          p_outgoing_identity?: string
        }
        Returns: Json
      }
      has_role: {
        Args: { role_name: string; user_id: string }
        Returns: boolean
      }
      increment_daily_five_streak: {
        Args: { p_accuracy_rate: number; p_user_id: string }
        Returns: undefined
      }
      is_admin: { Args: { p_user_id: string }; Returns: boolean }
      is_coordinator: { Args: { user_id: string }; Returns: boolean }
      is_date_scheduled: { Args: { check_date: string }; Returns: boolean }
      is_faculty_or_hod: { Args: { p_user_id: string }; Returns: boolean }
      is_governance_admin: { Args: { p_user_id: string }; Returns: boolean }
      is_hod: { Args: { p_user_id: string }; Returns: boolean }
      is_placement_rep: { Args: { user_id: string }; Returns: boolean }
      is_service_context: { Args: never; Returns: boolean }
      is_superadmin: { Args: { p_user_id: string }; Returns: boolean }
      is_team_leader: { Args: { user_id: string }; Returns: boolean }
      knowledge_semantic_search: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          article_id: string
          chunk_text: string
          id: string
          similarity: number
          title: string
        }[]
      }
      list_mentors: {
        Args: never
        Returns: {
          id: string
          name: string
          role_label: string
        }[]
      }
      manages_all_batches: { Args: { p_user_id: string }; Returns: boolean }
      manages_placements: { Args: { p_batch_id: string }; Returns: boolean }
      moderate_collaboration_post: {
        Args: { p_hide: boolean; p_post_id: string }
        Returns: undefined
      }
      move_applicants: {
        Args: {
          p_action: string
          p_company_id: string
          p_offer_pay?: number
          p_user_ids: string[]
        }
        Returns: number
      }
      my_drive_checks: {
        Args: never
        Returns: {
          company_id: string
          problems: string[]
        }[]
      }
      note_answer: {
        Args: { p_correct: boolean; p_question_id: string; p_user_id: string }
        Returns: boolean
      }
      org_setting: {
        Args: { p_field: string; p_section: string }
        Returns: Json
      }
      org_settings_effective: { Args: never; Returns: Json }
      permission_names: { Args: { p_key: string }; Returns: string[] }
      placement_summary: { Args: { p_batch_id: string }; Returns: Json }
      pr_bulk_assign_mentors: { Args: { p_batch_id?: string }; Returns: Json }
      provision_profile: {
        Args: { p_auth_user_id: string; p_email: string; p_verified_at: string }
        Returns: string
      }
      recent_question_ids: { Args: { p_user_id: string }; Returns: string[] }
      record_meaningful_experience: {
        Args: {
          p_event_key: string
          p_source_id: string
          p_source_type: string
          p_user_id: string
          p_xp: number
        }
        Returns: undefined
      }
      reset_daily_five_streak_violation: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      roster_row_is_privileged: {
        Args: { p_email: string; p_reg_no: string }
        Returns: boolean
      }
      rotate_batch_status: { Args: never; Returns: undefined }
      round_details: { Args: { p_round: Json }; Returns: string }
      run_daily_maintenance: { Args: never; Returns: Json }
      send_birthday_notifications: { Args: never; Returns: number }
      send_placement_reminders: { Args: never; Returns: number }
      set_admin_role: {
        Args: { p_enabled: boolean; p_role: string; p_user_id: string }
        Returns: Json
      }
      set_ecampus_password: { Args: { p_password: string }; Returns: undefined }
      set_member_permissions: {
        Args: { p_permissions: string[]; p_user_id: string }
        Returns: undefined
      }
      set_squad_objective: {
        Args: { p_objective: string; p_team_id: string }
        Returns: undefined
      }
      set_team_leader: {
        Args: { p_team_id: string; p_user_id: string }
        Returns: undefined
      }
      start_adaptive_sprint: {
        Args: {
          p_domain: string
          p_duration_minutes: number
          p_user_id: string
        }
        Returns: {
          difficulty: string
          id: string
          options: Json
          question_text: string
          topic: string
        }[]
      }
      start_mock_exam: {
        Args: { p_exam_id: string }
        Returns: {
          duration_minutes: number
          result_id: string
          session_token: string
          started_at: string
        }[]
      }
      submit_adaptive_sprint: {
        Args: { p_answers: Json; p_attempt_id: string; p_user_id: string }
        Returns: Json
      }
      submit_daily_five_answers: {
        Args: { p_answers: Json; p_user_id: string }
        Returns: Json
      }
      submit_exam_server_side: {
        Args: {
          p_answers: Json
          p_exam_id: string
          p_proctoring_flags: Json
          p_student_id: string
          p_time_taken_seconds: number
        }
        Returns: Json
      }
      superadmin_exists: { Args: never; Returns: boolean }
      take_push_queue: {
        Args: never
        Returns: {
          auth: string
          body: string
          endpoint: string
          p256dh: string
          path: string
          title: string
        }[]
      }
      tell_user: {
        Args: {
          p_category: string
          p_message: string
          p_path: string
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: undefined
      }
      transfer_superadmin: {
        Args: { p_stay_as_admin?: boolean; p_to_user_id: string }
        Returns: undefined
      }
      update_leetcode_username_unified: {
        Args: { p_new_username: string; p_user_id: string }
        Returns: undefined
      }
      update_org_settings: {
        Args: { p_section: string; p_values: Json }
        Returns: Json
      }
      user_has_permission: {
        Args: { p_key: string; p_user_id: string }
        Returns: boolean
      }
      withdraw_from_drive: {
        Args: { p_company_id: string }
        Returns: undefined
      }
    }
    Enums: {
      quest_status: "draft" | "published" | "paused" | "archived"
      quest_type:
        | "coding"
        | "sql"
        | "system_design"
        | "debugging"
        | "aptitude"
        | "core_cs"
        | "communication"
      submission_verdict:
        | "pending"
        | "verified_complete"
        | "failed_tests"
        | "failed_ai_quality"
        | "error"
        | "timeout"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      quest_status: ["draft", "published", "paused", "archived"],
      quest_type: [
        "coding",
        "sql",
        "system_design",
        "debugging",
        "aptitude",
        "core_cs",
        "communication",
      ],
      submission_verdict: [
        "pending",
        "verified_complete",
        "failed_tests",
        "failed_ai_quality",
        "error",
        "timeout",
      ],
    },
  },
} as const
