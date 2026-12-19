
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"company_id": string | null,"id": number,"meta": Json | null,"new_data": Json | null,"occurred_at": string,"old_data": Json | null,"target_id": string | null,"target_table": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"company_id"?: string | null,"id"?: never,"meta"?: Json | null,"new_data"?: Json | null,"occurred_at"?: string,"old_data"?: Json | null,"target_id"?: string | null,"target_table"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"company_id"?: string | null,"id"?: never,"meta"?: Json | null,"new_data"?: Json | null,"occurred_at"?: string,"old_data"?: Json | null,"target_id"?: string | null,"target_table"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"companies": {
                  Row: {
                    "created_at": string,"id": string,"logo_path": string | null,"name": string,"status": Database["public"]['Enums']["company_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"logo_path"?: string | null,"name": string,"status"?: Database["public"]['Enums']["company_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"logo_path"?: string | null,"name"?: string,"status"?: Database["public"]['Enums']["company_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "company_id": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"is_platform_admin": boolean,"locale": string,"must_change_password": boolean,"status": Database["public"]['Enums']["account_status"],"temp_password_expires_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id"?: string | null,"created_at"?: string,"email": string,"full_name": string,"id": string,"is_platform_admin"?: boolean,"locale"?: string,"must_change_password"?: boolean,"status"?: Database["public"]['Enums']["account_status"],"temp_password_expires_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_platform_admin"?: boolean,"locale"?: string,"must_change_password"?: boolean,"status"?: Database["public"]['Enums']["account_status"],"temp_password_expires_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"role_assignments": {
                  Row: {
                    "company_id": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"profile_id": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string,"valid_from": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"profile_id": string,"role": Database["public"]['Enums']["app_role"],"updated_at"?: string,"valid_from"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"profile_id"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string,"valid_from"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_assignments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_assignments_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"support_grants": {
                  Row: {
                    "company_id": string,"created_at": string,"granted_by": string,"id": string,"reason": string | null,"revoked_at": string | null,"revoked_by": string | null,"valid_from": string,"valid_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"granted_by": string,"id"?: string,"reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"valid_from"?: string,"valid_until": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"granted_by"?: string,"id"?: string,"reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"valid_from"?: string,"valid_until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_grants_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_grants_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_grants_revoked_by_fkey"
      columns: ["revoked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"support_sessions": {
                  Row: {
                    "company_id": string,"ended_at": string | null,"grant_id": string,"id": string,"platform_admin_id": string,"started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"ended_at"?: string | null,"grant_id": string,"id"?: string,"platform_admin_id": string,"started_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"ended_at"?: string | null,"grant_id"?: string,"id"?: string,"platform_admin_id"?: string,"started_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_sessions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_sessions_grant_id_fkey"
      columns: ["grant_id"]
isOneToOne: false
      referencedRelation: "support_grants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_sessions_platform_admin_id_fkey"
      columns: ["platform_admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "end_support_session":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"grant_support_access":
{ Args: { "p_hours": number,"p_reason"?: string }; Returns: {
              "company_id": string,
"created_at": string,
"granted_by": string,
"id": string,
"reason": string | null,
"revoked_at": string | null,
"revoked_by": string | null,
"valid_from": string,
"valid_until": string
            }
                          SetofOptions: {
        from: "*"
        to: "support_grants"
        isOneToOne: true
        isSetofReturn: false
      } },
"revoke_support_grant":
{ Args: { "p_grant": string }; Returns: undefined
                           },
"start_support_session":
{ Args: { "p_company": string }; Returns: {
              "company_id": string,
"ended_at": string | null,
"grant_id": string,
"id": string,
"platform_admin_id": string,
"started_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "support_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"svc_clear_temp_password":
{ Args: { "p_profile": string }; Returns: undefined
                           },
"svc_create_company":
{ Args: { "p_actor": string,"p_admin_email": string,"p_admin_id": string,"p_admin_name": string,"p_name": string }; Returns: string
                           },
"svc_mark_temp_password":
{ Args: { "p_actor": string,"p_profile": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"deactivated","app_role": "company_admin","company_status": "active"|"suspended"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_status": ["active", "deactivated"],"app_role": ["company_admin"],"company_status": ["active", "suspended"]
          }
        }
} as const
