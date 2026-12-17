export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      abc_events: {
        Row: {
          antecedent: string | null
          behavior: string
          consequence: string | null
          created_at: string
          created_by: string
          environment: Database["public"]["Enums"]["log_environment"]
          id: string
          inferred_function: Database["public"]["Enums"]["behavior_function"]
          intensity: number | null
          latitude: number | null
          longitude: number | null
          menstruation: boolean | null
          patient_id: string
          raw_audio_transcription: string | null
          regulation: string | null
          timestamp: string
          triggers: string | null
        }
        ComputedFields: never
        Insert: {
          antecedent?: string | null
          behavior: string
          consequence?: string | null
          created_at?: string
          created_by?: string
          environment?: Database["public"]["Enums"]["log_environment"]
          id?: string
          inferred_function?: Database["public"]["Enums"]["behavior_function"]
          intensity?: number | null
          latitude?: number | null
          longitude?: number | null
          menstruation?: boolean | null
          patient_id: string
          raw_audio_transcription?: string | null
          regulation?: string | null
          timestamp?: string
          triggers?: string | null
        }
        Update: {
          antecedent?: string | null
          behavior?: string
          consequence?: string | null
          created_at?: string
          created_by?: string
          environment?: Database["public"]["Enums"]["log_environment"]
          id?: string
          inferred_function?: Database["public"]["Enums"]["behavior_function"]
          intensity?: number | null
          latitude?: number | null
          longitude?: number | null
          menstruation?: boolean | null
          patient_id?: string
          raw_audio_transcription?: string | null
          regulation?: string | null
          timestamp?: string
          triggers?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "abc_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      health_logs: {
        Row: {
          created_at: string
          created_by: string
          fever: number | null
          id: string
          latitude: number | null
          longitude: number | null
          medication: string | null
          notes: string | null
          patient_id: string
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          fever?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          medication?: string | null
          notes?: string | null
          patient_id: string
          timestamp?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          fever?: number | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          medication?: string | null
          notes?: string | null
          patient_id?: string
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      illness_logs: {
        Row: {
          created_at: string
          created_by: string
          fever: number | null
          id: string
          illness: string
          illness_end: string | null
          illness_start: string
          latitude: number | null
          longitude: number | null
          medication: string | null
          notes: string | null
          patient_id: string
          phase: string | null
          symptoms: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          fever?: number | null
          id?: string
          illness: string
          illness_end?: string | null
          illness_start: string
          latitude?: number | null
          longitude?: number | null
          medication?: string | null
          notes?: string | null
          patient_id: string
          phase?: string | null
          symptoms?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          fever?: number | null
          id?: string
          illness?: string
          illness_end?: string | null
          illness_start?: string
          latitude?: number | null
          longitude?: number | null
          medication?: string | null
          notes?: string | null
          patient_id?: string
          phase?: string | null
          symptoms?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "illness_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      invitation_verifications: {
        Row: {
          activation_started_at: string | null
          attempts: number
          code_hash: string
          proof_hash: string | null
          token: string
          verified_until: string | null
        }
        ComputedFields: never
        Insert: {
          activation_started_at?: string | null
          attempts?: number
          code_hash: string
          proof_hash?: string | null
          token: string
          verified_until?: string | null
        }
        Update: {
          activation_started_at?: string | null
          attempts?: number
          code_hash?: string
          proof_hash?: string | null
          token?: string
          verified_until?: string | null
        }
        Relationships: []
      }
      meal_logs: {
        Row: {
          amount_eaten_percentage: number | null
          created_at: string
          created_by: string
          food_description: string | null
          id: string
          latitude: number | null
          longitude: number | null
          meal_type: string | null
          patient_id: string
          raw_audio_transcription: string | null
          sensory_rejection: string | null
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          amount_eaten_percentage?: number | null
          created_at?: string
          created_by?: string
          food_description?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          meal_type?: string | null
          patient_id: string
          raw_audio_transcription?: string | null
          sensory_rejection?: string | null
          timestamp?: string
        }
        Update: {
          amount_eaten_percentage?: number | null
          created_at?: string
          created_by?: string
          food_description?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          meal_type?: string | null
          patient_id?: string
          raw_audio_transcription?: string | null
          sensory_rejection?: string | null
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_logs: {
        Row: {
          administered_time: string
          created_at: string
          created_by: string
          dose: string | null
          id: string
          latitude: number | null
          longitude: number | null
          medication_name: string
          patient_id: string
          raw_audio_transcription: string | null
          scheduled_time: string | null
          side_effects: string | null
        }
        ComputedFields: never
        Insert: {
          administered_time?: string
          created_at?: string
          created_by?: string
          dose?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          medication_name: string
          patient_id: string
          raw_audio_transcription?: string | null
          scheduled_time?: string | null
          side_effects?: string | null
        }
        Update: {
          administered_time?: string
          created_at?: string
          created_by?: string
          dose?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          medication_name?: string
          patient_id?: string
          raw_audio_transcription?: string | null
          scheduled_time?: string | null
          side_effects?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medication_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_plan: {
        Row: {
          administration_route: string | null
          created_at: string
          created_by: string
          dose: string | null
          end_date: string | null
          id: string
          medication_name: string
          notes: string | null
          patient_id: string
          schedule_time: string | null
          side_effects: string | null
          start_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          administration_route?: string | null
          created_at?: string
          created_by?: string
          dose?: string | null
          end_date?: string | null
          id?: string
          medication_name: string
          notes?: string | null
          patient_id: string
          schedule_time?: string | null
          side_effects?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Update: {
          administration_route?: string | null
          created_at?: string
          created_by?: string
          dose?: string | null
          end_date?: string | null
          id?: string
          medication_name?: string
          notes?: string | null
          patient_id?: string
          schedule_time?: string | null
          side_effects?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_plan_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      password_history: {
        Row: {
          created_at: string
          hash: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hash: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          hash?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_access: {
        Row: {
          can_read: boolean
          can_view_analytics: boolean
          can_write: boolean
          created_at: string
          id: string
          patient_id: string
          relation: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_read?: boolean
          can_view_analytics?: boolean
          can_write?: boolean
          created_at?: string
          id?: string
          patient_id: string
          relation?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          can_read?: boolean
          can_view_analytics?: boolean
          can_write?: boolean
          created_at?: string
          id?: string
          patient_id?: string
          relation?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_access_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          can_read: boolean
          can_view_analytics: boolean
          can_write: boolean
          code: string
          created_at: string
          created_by: string
          email: string | null
          expires_at: string
          full_name: string | null
          id: string
          patient_id: string
          relation: string | null
          role: Database["public"]["Enums"]["app_role"]
          surname: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          can_read?: boolean
          can_view_analytics?: boolean
          can_write?: boolean
          code: string
          created_at?: string
          created_by?: string
          email?: string | null
          expires_at?: string
          full_name?: string | null
          id?: string
          patient_id: string
          relation?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          surname?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          can_read?: boolean
          can_view_analytics?: boolean
          can_write?: boolean
          code?: string
          created_at?: string
          created_by?: string
          email?: string | null
          expires_at?: string
          full_name?: string | null
          id?: string
          patient_id?: string
          relation?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          surname?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_invites_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_pictograms: {
        Row: {
          arasaac_id: number | null
          created_at: string
          created_by: string
          id: string
          image_path: string | null
          label: string
          patient_id: string
          phrase: string
          position: number
          symbol_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arasaac_id?: number | null
          created_at?: string
          created_by?: string
          id?: string
          image_path?: string | null
          label: string
          patient_id: string
          phrase: string
          position?: number
          symbol_id?: number | null
          updated_at?: string
        }
        Update: {
          arasaac_id?: number | null
          created_at?: string
          created_by?: string
          id?: string
          image_path?: string | null
          label?: string
          patient_id?: string
          phrase?: string
          position?: number
          symbol_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_pictograms_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          behaviors: NonNullable<Json>
          birth_date: string | null
          created_at: string
          created_by: string
          enabled_kinds: string[] | null
          first_name: string
          id: string
          photo_path: string | null
          sensory_difficulties: NonNullable<Json>
          sensory_notes: string | null
          sex: string | null
        }
        ComputedFields: never
        Insert: {
          behaviors?: NonNullable<Json>
          birth_date?: string | null
          created_at?: string
          created_by?: string
          enabled_kinds?: string[] | null
          first_name: string
          id?: string
          photo_path?: string | null
          sensory_difficulties?: NonNullable<Json>
          sensory_notes?: string | null
          sex?: string | null
        }
        Update: {
          behaviors?: NonNullable<Json>
          birth_date?: string | null
          created_at?: string
          created_by?: string
          enabled_kinds?: string[] | null
          first_name?: string
          id?: string
          photo_path?: string | null
          sensory_difficulties?: NonNullable<Json>
          sensory_notes?: string | null
          sex?: string | null
        }
        Relationships: []
      }
      period_logs: {
        Row: {
          created_at: string
          created_by: string
          flow: string | null
          id: string
          latitude: number | null
          longitude: number | null
          mood: string | null
          notes: string | null
          pain: number | null
          pain_medication: string | null
          patient_id: string
          period_end: string | null
          period_start: string
          phase: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          flow?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          mood?: string | null
          notes?: string | null
          pain?: number | null
          pain_medication?: string | null
          patient_id: string
          period_end?: string | null
          period_start?: string
          phase?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          flow?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          mood?: string | null
          notes?: string | null
          pain?: number | null
          pain_medication?: string | null
          patient_id?: string
          period_end?: string | null
          period_start?: string
          phase?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "period_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      pictogram_logs: {
        Row: {
          arasaac_id: number | null
          created_at: string
          created_by: string
          id: string
          label: string
          patient_id: string
          phrase: string
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          arasaac_id?: number | null
          created_at?: string
          created_by?: string
          id?: string
          label: string
          patient_id: string
          phrase: string
          timestamp?: string
        }
        Update: {
          arasaac_id?: number | null
          created_at?: string
          created_by?: string
          id?: string
          label?: string
          patient_id?: string
          phrase?: string
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "pictogram_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activated_at: string | null
          avatar_path: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          relation: string | null
          role: Database["public"]["Enums"]["app_role"]
          surname: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          avatar_path?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          relation?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          surname?: string | null
        }
        Update: {
          activated_at?: string | null
          avatar_path?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          relation?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          surname?: string | null
        }
        Relationships: []
      }
      reminders: {
        Row: {
          created_at: string
          created_by: string
          duration_minutes: number
          enabled: boolean
          id: string
          kind: string
          note: string | null
          patient_id: string
          repeat: string | null
          scheduled_date: string | null
          time_of_day: string
          title: string
          updated_at: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          duration_minutes?: number
          enabled?: boolean
          id?: string
          kind?: string
          note?: string | null
          patient_id: string
          repeat?: string | null
          scheduled_date?: string | null
          time_of_day: string
          title: string
          updated_at?: string
          weekdays?: number[]
        }
        Update: {
          created_at?: string
          created_by?: string
          duration_minutes?: number
          enabled?: boolean
          id?: string
          kind?: string
          note?: string | null
          patient_id?: string
          repeat?: string | null
          scheduled_date?: string | null
          time_of_day?: string
          title?: string
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "reminders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      sleep_logs: {
        Row: {
          awakenings: number
          created_at: string
          created_by: string
          id: string
          latitude: number | null
          longitude: number | null
          notes: string | null
          patient_id: string
          quality: number | null
          raw_audio_transcription: string | null
          sleep_end: string | null
          sleep_start: string
        }
        ComputedFields: never
        Insert: {
          awakenings?: number
          created_at?: string
          created_by?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          patient_id: string
          quality?: number | null
          raw_audio_transcription?: string | null
          sleep_end?: string | null
          sleep_start?: string
        }
        Update: {
          awakenings?: number
          created_at?: string
          created_by?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          patient_id?: string
          quality?: number | null
          raw_audio_transcription?: string | null
          sleep_end?: string | null
          sleep_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "sleep_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      sphincter_logs: {
        Row: {
          bristol_scale: number | null
          created_at: string
          created_by: string
          id: string
          initiative: Database["public"]["Enums"]["sphincter_initiative"]
          latitude: number | null
          location: Database["public"]["Enums"]["sphincter_location"]
          longitude: number | null
          notes: string | null
          patient_id: string
          raw_audio_transcription: string | null
          timestamp: string
          type: Database["public"]["Enums"]["sphincter_type"]
        }
        ComputedFields: never
        Insert: {
          bristol_scale?: number | null
          created_at?: string
          created_by?: string
          id?: string
          initiative?: Database["public"]["Enums"]["sphincter_initiative"]
          latitude?: number | null
          location?: Database["public"]["Enums"]["sphincter_location"]
          longitude?: number | null
          notes?: string | null
          patient_id: string
          raw_audio_transcription?: string | null
          timestamp?: string
          type: Database["public"]["Enums"]["sphincter_type"]
        }
        Update: {
          bristol_scale?: number | null
          created_at?: string
          created_by?: string
          id?: string
          initiative?: Database["public"]["Enums"]["sphincter_initiative"]
          latitude?: number | null
          location?: Database["public"]["Enums"]["sphincter_location"]
          longitude?: number | null
          notes?: string | null
          patient_id?: string
          raw_audio_transcription?: string | null
          timestamp?: string
          type?: Database["public"]["Enums"]["sphincter_type"]
        }
        Relationships: [
          {
            foreignKeyName: "sphincter_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: []
      }
      visual_supports: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          patient_id: string
          steps: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          kind: string
          patient_id: string
          steps?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          patient_id?: string
          steps?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "visual_supports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_logs: {
        Row: {
          created_at: string
          created_by: string
          id: string
          mood: string | null
          patient_id: string
          support_request: string | null
          timestamp: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          mood?: string | null
          patient_id: string
          support_request?: string | null
          timestamp?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          mood?: string | null
          patient_id?: string
          support_request?: string | null
          timestamp?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_verified_invitation: {
        Args: { p_token: string; p_user_id: string }
        Returns: number
      }
      consume_invitation_verification: {
        Args: { p_proof_hash: string; p_token: string }
        Returns: boolean
      }
      is_parent_profile: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_therapist_profile: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      verify_invitation_code: {
        Args: {
          p_code_hash: string
          p_email: string
          p_proof_hash: string
          p_token: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "FAMILY"
        | "THERAPIST"
        | "EDUCATOR"
        | "PATIENT_TEA"
        | "ADMIN"
        | "SUPPORT"
      behavior_function:
        | "ESCAPE"
        | "TANGIBLE"
        | "SENSORY"
        | "ATTENTION"
        | "UNKNOWN"
      log_environment: "HOME" | "SCHOOL" | "OTHER"
      platform_role: "ADMIN" | "MEMBER" | "ADMIN_LIMITED"
      sphincter_initiative: "INDEPENDENT" | "PROMPTED" | "ACCIDENT"
      sphincter_location: "TOILET" | "POTTY" | "DIAPER" | "ACCIDENT"
      sphincter_type: "URINE" | "FECES"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: [
        "FAMILY",
        "THERAPIST",
        "EDUCATOR",
        "PATIENT_TEA",
        "ADMIN",
        "SUPPORT",
      ],
      behavior_function: [
        "ESCAPE",
        "TANGIBLE",
        "SENSORY",
        "ATTENTION",
        "UNKNOWN",
      ],
      log_environment: ["HOME", "SCHOOL", "OTHER"],
      platform_role: ["ADMIN", "MEMBER", "ADMIN_LIMITED"],
      sphincter_initiative: ["INDEPENDENT", "PROMPTED", "ACCIDENT"],
      sphincter_location: ["TOILET", "POTTY", "DIAPER", "ACCIDENT"],
      sphincter_type: ["URINE", "FECES"],
    },
  },
} as const
