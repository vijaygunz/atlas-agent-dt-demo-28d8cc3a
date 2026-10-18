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
      allocations: {
        Row: {
          end_week: number
          engagement_id: string
          hold_expires_at: string | null
          id: string
          percent: number
          practitioner_id: string
          start_week: number
          status: string
        }
        Insert: {
          end_week: number
          engagement_id: string
          hold_expires_at?: string | null
          id: string
          percent: number
          practitioner_id: string
          start_week: number
          status: string
        }
        Update: {
          end_week?: number
          engagement_id?: string
          hold_expires_at?: string | null
          id?: string
          percent?: number
          practitioner_id?: string
          start_week?: number
          status?: string
        }
        Relationships: []
      }
      approvals: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_rationale: string | null
          id: string
          proposed_by: string
          rationale: string
          status: string
          subject: string
          type: string
        }
        Insert: {
          created_at: string
          decided_at?: string | null
          decided_by?: string | null
          decision_rationale?: string | null
          id: string
          proposed_by: string
          rationale: string
          status: string
          subject: string
          type: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_rationale?: string | null
          id?: string
          proposed_by?: string
          rationale?: string
          status?: string
          subject?: string
          type?: string
        }
        Relationships: []
      }
      audit_events: {
        Row: {
          action: string
          agent: string
          data_accessed: string[]
          human_override: boolean
          id: string
          outcome: string
          timestamp: string
        }
        Insert: {
          action: string
          agent: string
          data_accessed?: string[]
          human_override?: boolean
          id: string
          outcome: string
          timestamp: string
        }
        Update: {
          action?: string
          agent?: string
          data_accessed?: string[]
          human_override?: boolean
          id?: string
          outcome?: string
          timestamp?: string
        }
        Relationships: []
      }
      cross_border_secondments: {
        Row: {
          end_week: number
          from_country: string
          id: string
          practitioner_id: string
          start_week: number
          status: string
          to_country: string
        }
        Insert: {
          end_week: number
          from_country: string
          id: string
          practitioner_id: string
          start_week: number
          status: string
          to_country: string
        }
        Update: {
          end_week?: number
          from_country?: string
          id?: string
          practitioner_id?: string
          start_week?: number
          status?: string
          to_country?: string
        }
        Relationships: []
      }
      demo_records: {
        Row: {
          created_at: string
          id: string
          kind: string
          payload: Json
        }
        Insert: {
          created_at?: string
          id: string
          kind: string
          payload?: Json
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          payload?: Json
        }
        Relationships: []
      }
      engagements: {
        Row: {
          capability: string
          client: string
          client_constraints: Json
          country: string
          end_date: string
          id: string
          industry: string
          margin_floor_pct: number
          name: string
          partner: string
          project_manager: string
          sold_margin_pct: number
          start_date: string
        }
        Insert: {
          capability: string
          client: string
          client_constraints?: Json
          country?: string
          end_date: string
          id: string
          industry: string
          margin_floor_pct: number
          name: string
          partner: string
          project_manager: string
          sold_margin_pct: number
          start_date: string
        }
        Update: {
          capability?: string
          client?: string
          client_constraints?: Json
          country?: string
          end_date?: string
          id?: string
          industry?: string
          margin_floor_pct?: number
          name?: string
          partner?: string
          project_manager?: string
          sold_margin_pct?: number
          start_date?: string
        }
        Relationships: []
      }
      independence_flags: {
        Row: {
          client: string
          id: string
          practitioner_id: string
          reason: string
          status: string
        }
        Insert: {
          client: string
          id: string
          practitioner_id: string
          reason: string
          status: string
        }
        Update: {
          client?: string
          id?: string
          practitioner_id?: string
          reason?: string
          status?: string
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          capability: string
          client: string
          country: string
          duration_weeks: number
          estimated_value_sgd: number
          expected_start_week: number
          id: string
          industry: string
          name: string
          partner: string
          probability_pct: number
          required_roles: Json
        }
        Insert: {
          capability: string
          client: string
          country?: string
          duration_weeks: number
          estimated_value_sgd: number
          expected_start_week: number
          id: string
          industry: string
          name: string
          partner: string
          probability_pct: number
          required_roles?: Json
        }
        Update: {
          capability?: string
          client?: string
          country?: string
          duration_weeks?: number
          estimated_value_sgd?: number
          expected_start_week?: number
          id?: string
          industry?: string
          name?: string
          partner?: string
          probability_pct?: number
          required_roles?: Json
        }
        Relationships: []
      }
      practitioner_cvs: {
        Row: {
          content_type: string
          filename: string
          practitioner_id: string
          size_bytes: number
          storage_path: string
          uploaded_at: string
        }
        Insert: {
          content_type: string
          filename: string
          practitioner_id: string
          size_bytes: number
          storage_path: string
          uploaded_at?: string
        }
        Update: {
          content_type?: string
          filename?: string
          practitioner_id?: string
          size_bytes?: number
          storage_path?: string
          uploaded_at?: string
        }
        Relationships: []
      }
      practitioners: {
        Row: {
          capability: string
          career_coach: string
          clearance: string
          country: string
          grade: string
          id: string
          industry: string
          location: string
          name: string
          notice_period: boolean
          on_leave: Json
          practice_manager: string
          product: string
          skill_set: string
          skills: string[]
        }
        Insert: {
          capability: string
          career_coach: string
          clearance: string
          country?: string
          grade: string
          id: string
          industry: string
          location: string
          name: string
          notice_period?: boolean
          on_leave?: Json
          practice_manager: string
          product?: string
          skill_set?: string
          skills?: string[]
        }
        Update: {
          capability?: string
          career_coach?: string
          clearance?: string
          country?: string
          grade?: string
          id?: string
          industry?: string
          location?: string
          name?: string
          notice_period?: boolean
          on_leave?: Json
          practice_manager?: string
          product?: string
          skill_set?: string
          skills?: string[]
        }
        Relationships: []
      }
      weekly_snapshots: {
        Row: {
          approvals: Json
          approvals_count: number
          avg_projected_margin_pct: number
          avg_time_to_staff_days: number
          bench_days_total: number
          chargeability_pct: number
          country: string
          forecast: boolean
          independence_breaches: number
          iso_week_label: string
          month: number
          month_label: string
          pyramid_deviation_pct: number
          quarter: number
          utilisation_pct: number
          week_start: string
          year: number
        }
        Insert: {
          approvals?: Json
          approvals_count?: number
          avg_projected_margin_pct: number
          avg_time_to_staff_days: number
          bench_days_total: number
          chargeability_pct: number
          country?: string
          forecast?: boolean
          independence_breaches?: number
          iso_week_label: string
          month: number
          month_label: string
          pyramid_deviation_pct: number
          quarter: number
          utilisation_pct: number
          week_start: string
          year: number
        }
        Update: {
          approvals?: Json
          approvals_count?: number
          avg_projected_margin_pct?: number
          avg_time_to_staff_days?: number
          bench_days_total?: number
          chargeability_pct?: number
          country?: string
          forecast?: boolean
          independence_breaches?: number
          iso_week_label?: string
          month?: number
          month_label?: string
          pyramid_deviation_pct?: number
          quarter?: number
          utilisation_pct?: number
          week_start?: string
          year?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
