export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      clients: {
        Row: {
          id: string
          email: string
          name: string
          company_name: string | null
          phone: string | null
          auth_user_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          email: string
          name: string
          company_name?: string | null
          phone?: string | null
          auth_user_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string
          company_name?: string | null
          phone?: string | null
          auth_user_id?: string | null
          created_at?: string
        }
      }
      projects: {
        Row: {
          id: string
          client_id: string
          name: string
          client_name: string
          current_stage: number
          progress_percent: number
          start_date: string | null
          build_start_date: string | null
          estimated_end: string | null
          clickup_space_id?: string | null
          clickup_task_id: string | null
          clickup_list_id?: string | null
          pm_name: string | null
          designer_name: string | null
          developer_name: string | null
          shopify_store_domain: string | null
          shopify_admin_access_token: string | null
          shopify_terms_handle: string | null
          shopify_privacy_handle: string | null
          teams_group_id: string | null
          teams_channel_id: string | null
          status: 'active' | 'completed' | 'on_hold'
          training_completed: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          client_id: string
          name: string
          client_name: string
          current_stage?: number
          progress_percent?: number
          start_date?: string | null
          build_start_date?: string | null
          estimated_end?: string | null
          clickup_space_id?: string | null
          clickup_task_id?: string | null
          clickup_list_id?: string | null
          pm_name?: string | null
          designer_name?: string | null
          developer_name?: string | null
          shopify_store_domain?: string | null
          shopify_admin_access_token?: string | null
          shopify_terms_handle?: string | null
          shopify_privacy_handle?: string | null
          teams_group_id?: string | null
          teams_channel_id?: string | null
          status?: 'active' | 'completed' | 'on_hold'
          training_completed?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          client_id?: string
          name?: string
          client_name?: string
          current_stage?: number
          progress_percent?: number
          start_date?: string | null
          build_start_date?: string | null
          estimated_end?: string | null
          clickup_space_id?: string | null
          clickup_task_id?: string | null
          clickup_list_id?: string | null
          pm_name?: string | null
          designer_name?: string | null
          developer_name?: string | null
          shopify_store_domain?: string | null
          shopify_admin_access_token?: string | null
          shopify_terms_handle?: string | null
          shopify_privacy_handle?: string | null
          teams_group_id?: string | null
          teams_channel_id?: string | null
          status?: 'active' | 'completed' | 'on_hold'
          training_completed?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      updates: {
        Row: {
          id: string
          project_id: string
          type: 'status' | 'milestone' | 'action' | 'reminder'
          message: string
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          type: 'status' | 'milestone' | 'action' | 'reminder'
          message: string
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          type?: 'status' | 'milestone' | 'action' | 'reminder'
          message?: string
          created_at?: string
        }
      }
      work_journal_entries: {
        Row: {
          id: string
          project_id: string
          worker_name: string
          entry_date: string
          work_items: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          worker_name: string
          entry_date: string
          work_items?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          worker_name?: string
          entry_date?: string
          work_items?: Json
          created_at?: string
          updated_at?: string
        }
      }
      project_stage_history: {
        Row: {
          id: string
          project_id: string
          from_stage: number | null
          to_stage: number
          responsible_worker: string | null
          changed_at: string
        }
        Insert: {
          id?: string
          project_id: string
          from_stage?: number | null
          to_stage: number
          responsible_worker?: string | null
          changed_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          from_stage?: number | null
          to_stage?: number
          responsible_worker?: string | null
          changed_at?: string
        }
      }
      project_launch_approvals: {
        Row: {
          id: string
          project_id: string
          request_token: string
          email_sent_at: string | null
          full_name: string | null
          approved: boolean
          approved_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          request_token: string
          email_sent_at?: string | null
          full_name?: string | null
          approved?: boolean
          approved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          request_token?: string
          email_sent_at?: string | null
          full_name?: string | null
          approved?: boolean
          approved_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      client_tasks: {
        Row: {
          id: string
          project_id: string
          title: string
          is_urgent: boolean
          due_date: string | null
          is_completed: boolean
          completed_at: string | null
          completed_by: string | null
          client_note: string | null
          client_note_updated_at: string | null
          client_can_complete: boolean
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          title: string
          is_urgent?: boolean
          due_date?: string | null
          is_completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          client_note?: string | null
          client_note_updated_at?: string | null
          client_can_complete?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          title?: string
          is_urgent?: boolean
          due_date?: string | null
          is_completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          client_note?: string | null
          client_note_updated_at?: string | null
          client_can_complete?: boolean
          created_at?: string
        }
      }
      email_templates: {
        Row: {
          id: string
          trigger_type: string
          stage_number: number | null
          name: string
          subject: string
          body_html: string
          updated_at: string
        }
        Insert: {
          id?: string
          trigger_type: string
          stage_number?: number | null
          name: string
          subject: string
          body_html: string
          updated_at?: string
        }
        Update: {
          id?: string
          trigger_type?: string
          stage_number?: number | null
          name?: string
          subject?: string
          body_html?: string
          updated_at?: string
        }
      }
      faq_categories: {
        Row: {
          id: string
          name: string
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          sort_order?: number
          created_at?: string
        }
      }
      faq_items: {
        Row: {
          id: string
          question: string
          answer: string
          sort_order: number
          category_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          question: string
          answer: string
          sort_order?: number
          category_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          question?: string
          answer?: string
          sort_order?: number
          category_id?: string | null
          created_at?: string
        }
      }
      tutorial_videos: {
        Row: {
          id: string
          title: string
          description: string | null
          video_url: string
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          video_url: string
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          video_url?: string
          sort_order?: number
          created_at?: string
        }
      }
      launch_checklists: {
        Row: {
          id: string
          project_id: string
          items: Json
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          items?: Json
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          items?: Json
          updated_at?: string
        }
      }
      workers: {
        Row: {
          id: string
          clickup_user_id: string
          name: string
          email: string | null
          avatar_url: string | null
          role: 'pm' | 'designer' | 'developer' | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          clickup_user_id: string
          name: string
          email?: string | null
          avatar_url?: string | null
          role?: 'pm' | 'designer' | 'developer' | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          clickup_user_id?: string
          name?: string
          email?: string | null
          avatar_url?: string | null
          role?: 'pm' | 'designer' | 'developer' | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      admins: {
        Row: {
          id: string
          auth_user_id: string
          email: string
          role: 'developer' | 'team_lead' | 'pm' | 'super_admin'
          worker_name: string | null
          team_lead_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          auth_user_id: string
          email: string
          role?: 'developer' | 'team_lead' | 'pm' | 'super_admin'
          worker_name?: string | null
          team_lead_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          auth_user_id?: string
          email?: string
          role?: 'developer' | 'team_lead' | 'pm' | 'super_admin'
          worker_name?: string | null
          team_lead_id?: string | null
          created_at?: string
        }
      }
      internal_notes: {
        Row: {
          id: string
          project_id: string
          author: string
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          author: string
          content: string
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          author?: string
          content?: string
          created_at?: string
        }
      }
      trainings: {
        Row: {
          id: string
          project_id: string
          title: string
          type: string
          url: string
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          title: string
          type?: string
          url: string
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          title?: string
          type?: string
          url?: string
          notes?: string | null
          created_at?: string
        }
      }
      stage_definitions: {
        Row: {
          stage_number: number
          name: string
          icon: string
          owner: string
          email_template_subject: string | null
          email_template_body: string | null
          teams_message_template: string | null
          checklist_items: Json
        }
        Insert: {
          stage_number: number
          name: string
          icon: string
          owner: string
          email_template_subject?: string | null
          email_template_body?: string | null
          teams_message_template?: string | null
          checklist_items?: Json
        }
        Update: {
          stage_number?: number
          name?: string
          icon?: string
          owner?: string
          email_template_subject?: string | null
          email_template_body?: string | null
          teams_message_template?: string | null
          checklist_items?: Json
        }
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
  }
}

// Convenience aliases
export type Client = Database['public']['Tables']['clients']['Row']
export type Project = Database['public']['Tables']['projects']['Row']
export type Update = Database['public']['Tables']['updates']['Row']
export type WorkJournalEntry = Database['public']['Tables']['work_journal_entries']['Row']
export type ProjectStageHistory = Database['public']['Tables']['project_stage_history']['Row']
export type ProjectLaunchApproval = Database['public']['Tables']['project_launch_approvals']['Row']
export type ClientTask = Database['public']['Tables']['client_tasks']['Row']
export type StageDefinition = Database['public']['Tables']['stage_definitions']['Row']
export type InternalNote = Database['public']['Tables']['internal_notes']['Row']
export type LaunchChecklist = Database['public']['Tables']['launch_checklists']['Row']
export type Training = Database['public']['Tables']['trainings']['Row']
export type EmailTemplate = Database['public']['Tables']['email_templates']['Row']
export type FaqCategory = Database['public']['Tables']['faq_categories']['Row']
export type FaqItem = Database['public']['Tables']['faq_items']['Row']
export type TutorialVideo = Database['public']['Tables']['tutorial_videos']['Row']

export interface ChecklistItem {
  id: string
  text: string
  topic?: string | null
  description: string | null
  template: string | null
  client_content: string | null
  checked: boolean
  type: 'info' | 'action'
  task_kind?: 'qa' | 'content' | 'personal'
  visibility?: 'client' | 'admin'
  client_can_complete?: boolean
  automation_key?: string | null
  automation_status?: 'idle' | 'running' | 'done' | 'error'
  automation_note?: string | null
  automation_updated_at?: string | null
}
