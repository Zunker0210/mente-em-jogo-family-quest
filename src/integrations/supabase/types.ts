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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          description: string
          duration_minutes: number | null
          extra_challenge: string
          has_digital_mode: boolean
          has_physical_mode: boolean
          id: string
          instructions: string[]
          is_premium: boolean
          materials: string[]
          objectives: string
          pedagogical_notes: string
          position: number
          practical_tips: string[]
          preparation: string
          recommended_development_stage: string
          safety_notes: string
          simplified_variant: string
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          text_example: string
          title: string
          updated_at: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          duration_minutes?: number | null
          extra_challenge?: string
          has_digital_mode?: boolean
          has_physical_mode?: boolean
          id?: string
          instructions?: string[]
          is_premium?: boolean
          materials?: string[]
          objectives?: string
          pedagogical_notes?: string
          position: number
          practical_tips?: string[]
          preparation?: string
          recommended_development_stage?: string
          safety_notes?: string
          simplified_variant?: string
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          text_example?: string
          title: string
          updated_at?: string
          week_id: string
        }
        Update: {
          created_at?: string
          description?: string
          duration_minutes?: number | null
          extra_challenge?: string
          has_digital_mode?: boolean
          has_physical_mode?: boolean
          id?: string
          instructions?: string[]
          is_premium?: boolean
          materials?: string[]
          objectives?: string
          pedagogical_notes?: string
          position?: number
          practical_tips?: string[]
          preparation?: string
          recommended_development_stage?: string
          safety_notes?: string
          simplified_variant?: string
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          text_example?: string
          title?: string
          updated_at?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_media: {
        Row: {
          activity_id: string
          alt_text: string
          caption: string
          created_at: string
          external_url: string | null
          id: string
          is_cover: boolean
          media_type: string
          rights_note: string
          sort_order: number
          step_index: number | null
          storage_path: string | null
          video_id: string | null
          video_provider: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          alt_text?: string
          caption?: string
          created_at?: string
          external_url?: string | null
          id?: string
          is_cover?: boolean
          media_type: string
          rights_note?: string
          sort_order?: number
          step_index?: number | null
          storage_path?: string | null
          video_id?: string | null
          video_provider?: string | null
        }
        Update: {
          activity_id?: string
          alt_text?: string
          caption?: string
          created_at?: string
          external_url?: string | null
          id?: string
          is_cover?: boolean
          media_type?: string
          rights_note?: string
          sort_order?: number
          step_index?: number | null
          storage_path?: string | null
          video_id?: string | null
          video_provider?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_media_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_sessions: {
        Row: {
          activity_id: string
          child_id: string
          completed_at: string
          completion_status: Database["public"]["Enums"]["completion_status"]
          created_at: string
          id: string
          interest_observation: string | null
          mode: string
          notes: string | null
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          child_id: string
          completed_at?: string
          completion_status: Database["public"]["Enums"]["completion_status"]
          created_at?: string
          id?: string
          interest_observation?: string | null
          mode?: string
          notes?: string | null
          started_at?: string | null
        }
        Update: {
          activity_id?: string
          child_id?: string
          completed_at?: string
          completion_status?: Database["public"]["Enums"]["completion_status"]
          created_at?: string
          id?: string
          interest_observation?: string | null
          mode?: string
          notes?: string | null
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_sessions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_sessions_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_skills: {
        Row: {
          activity_id: string
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          skill_id: string
        }
        Update: {
          activity_id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_skills_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      children: {
        Row: {
          avatar_key: string
          birth_month: number | null
          birth_year: number | null
          created_at: string
          current_level_number: number
          id: string
          interests: string[]
          nickname: string
          owner_user_id: string
          preferences: string[]
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_key?: string
          birth_month?: number | null
          birth_year?: number | null
          created_at?: string
          current_level_number?: number
          id?: string
          interests?: string[]
          nickname: string
          owner_user_id: string
          preferences?: string[]
          start_date?: string
          updated_at?: string
        }
        Update: {
          avatar_key?: string
          birth_month?: number | null
          birth_year?: number | null
          created_at?: string
          current_level_number?: number
          id?: string
          interests?: string[]
          nickname?: string
          owner_user_id?: string
          preferences?: string[]
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "children_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          activity_id: string
          child_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          child_id: string
          created_at?: string
          id?: string
        }
        Update: {
          activity_id?: string
          child_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      game_configs: {
        Row: {
          activity_id: string
          config_json: NonNullable<Json>
          config_version: number
          engine_id: string
          id: string
          status: Database["public"]["Enums"]["content_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          config_json?: NonNullable<Json>
          config_version?: number
          engine_id: string
          id?: string
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
        }
        Update: {
          activity_id?: string
          config_json?: NonNullable<Json>
          config_version?: number
          engine_id?: string
          id?: string
          status?: Database["public"]["Enums"]["content_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_configs_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_configs_engine_id_fkey"
            columns: ["engine_id"]
            isOneToOne: false
            referencedRelation: "game_engines"
            referencedColumns: ["id"]
          },
        ]
      }
      game_engines: {
        Row: {
          description: string
          enabled: boolean
          id: string
          key: string
          name: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          enabled?: boolean
          id?: string
          key: string
          name: string
        }
        Update: {
          description?: string
          enabled?: boolean
          id?: string
          key?: string
          name?: string
        }
        Relationships: []
      }
      levels: {
        Row: {
          description: string
          id: string
          number: number
          objectives: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          id?: string
          number: number
          objectives?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
        }
        Update: {
          description?: string
          id?: string
          number?: number
          objectives?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          active: boolean
          annual_price: number | null
          code: string
          features_json: NonNullable<Json>
          id: string
          max_children: number
          monthly_price: number | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_price?: number | null
          code: string
          features_json?: NonNullable<Json>
          id?: string
          max_children?: number
          monthly_price?: number | null
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          annual_price?: number | null
          code?: string
          features_json?: NonNullable<Json>
          id?: string
          max_children?: number
          monthly_price?: number | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value_json?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value_json?: NonNullable<Json>
        }
        Relationships: []
      }
      skills: {
        Row: {
          description: string
          id: string
          key: string
          name: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          id?: string
          key: string
          name: string
        }
        Update: {
          description?: string
          id?: string
          key?: string
          name?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          granted_by_admin: string | null
          id: string
          plan_code: string
          provider: string | null
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          granted_by_admin?: string | null
          id?: string
          plan_code: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          granted_by_admin?: string | null
          id?: string
          plan_code?: string
          provider?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_terms_acceptance: {
        Row: {
          accepted_at: string
          id: string
          privacy_version: string | null
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          privacy_version?: string | null
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          privacy_version?: string | null
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      weeks: {
        Row: {
          id: string
          level_id: string
          objectives: string
          sort_order: number
          status: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          level_id: string
          objectives?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          updated_at?: string
          week_number: number
        }
        Update: {
          id?: string
          level_id?: string
          objectives?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          updated_at?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "weeks_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_current_terms: {
        Args: { p_privacy_version?: string; p_version: string }
        Returns: Json
      }
      admin_reorder_media: {
        Args: { p_activity_id: string; p_ids: string[] }
        Returns: undefined
      }
      admin_save_activity: {
        Args: {
          p_data: Json
          p_expected_updated_at?: string
          p_id: string
          p_skill_ids: string[]
        }
        Returns: string
      }
      admin_set_media_cover: {
        Args: { p_is_cover: boolean; p_media_id: string }
        Returns: undefined
      }
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      can_access_week: { Args: { _week_id: string }; Returns: boolean }
      current_privacy_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_terms_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_accepted_current_terms: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_premium: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_child_owner: { Args: { _child_id: string }; Returns: boolean }
      level_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          level_id: string
          published_count: number
        }[]
      }
      max_children_for: { Args: { _user_id: string }; Returns: number }
      my_session_activity_titles: {
        Args: Record<PropertyKey, never>
        Returns: {
          activity_id: string
          title: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "responsavel"
      completion_status:
        | "autonomia"
        | "com_ajuda"
        | "explorando"
        | "sem_interesse"
      content_status: "draft" | "review" | "published" | "archived"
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
      app_role: ["admin", "responsavel"],
      completion_status: [
        "autonomia",
        "com_ajuda",
        "explorando",
        "sem_interesse",
      ],
      content_status: ["draft", "review", "published", "archived"],
    },
  },
} as const
