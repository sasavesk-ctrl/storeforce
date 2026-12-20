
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
                    "created_at": string,"hours_deviation_pct": number,"id": string,"logo_path": string | null,"max_consecutive_days": number,"max_weekly_hours": number,"name": string,"rest_hours": number,"status": Database["public"]['Enums']["company_status"],"updated_at": string,"weekly_hours": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hours_deviation_pct"?: number,"id"?: string,"logo_path"?: string | null,"max_consecutive_days"?: number,"max_weekly_hours"?: number,"name": string,"rest_hours"?: number,"status"?: Database["public"]['Enums']["company_status"],"updated_at"?: string,"weekly_hours"?: number
                  }
                  Update: {
                    "created_at"?: string,"hours_deviation_pct"?: number,"id"?: string,"logo_path"?: string | null,"max_consecutive_days"?: number,"max_weekly_hours"?: number,"name"?: string,"rest_hours"?: number,"status"?: Database["public"]['Enums']["company_status"],"updated_at"?: string,"weekly_hours"?: number
                  }
                  Relationships: [
                    
                  ]
                },"employees": {
                  Row: {
                    "active": boolean,"company_id": string,"created_at": string,"email": string | null,"entry_date": string,"exit_date": string | null,"first_name": string,"id": string,"last_name": string,"location_id": string | null,"org_unit_id": string | null,"personnel_number": string | null,"phone": string | null,"profile_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"company_id": string,"created_at"?: string,"email"?: string | null,"entry_date": string,"exit_date"?: string | null,"first_name": string,"id"?: string,"last_name": string,"location_id"?: string | null,"org_unit_id"?: string | null,"personnel_number"?: string | null,"phone"?: string | null,"profile_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"company_id"?: string,"created_at"?: string,"email"?: string | null,"entry_date"?: string,"exit_date"?: string | null,"first_name"?: string,"id"?: string,"last_name"?: string,"location_id"?: string | null,"org_unit_id"?: string | null,"personnel_number"?: string | null,"phone"?: string | null,"profile_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "employees_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employees_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employees_org_unit_id_fkey"
      columns: ["org_unit_id"]
isOneToOne: false
      referencedRelation: "org_units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employees_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"employment_terms": {
                  Row: {
                    "company_id": string,"created_at": string,"employee_id": string,"id": string,"kind": Database["public"]['Enums']["employment_kind"],"max_hours_month": number | null,"min_hours_month": number | null,"pensum_pct": number | null,"updated_at": string,"valid_from": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"employee_id": string,"id"?: string,"kind": Database["public"]['Enums']["employment_kind"],"max_hours_month"?: number | null,"min_hours_month"?: number | null,"pensum_pct"?: number | null,"updated_at"?: string,"valid_from": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["employment_kind"],"max_hours_month"?: number | null,"min_hours_month"?: number | null,"pensum_pct"?: number | null,"updated_at"?: string,"valid_from"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "employment_terms_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employment_terms_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    }
                  ]
                },"holiday_rules": {
                  Row: {
                    "cantons": (string)[],"day": number | null,"easter_offset": number | null,"key": string,"month": number | null,"name": string,"rule": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cantons": (string)[],"day"?: number | null,"easter_offset"?: number | null,"key": string,"month"?: number | null,"name": string,"rule": string,"sort"?: number
                  }
                  Update: {
                    "cantons"?: (string)[],"day"?: number | null,"easter_offset"?: number | null,"key"?: string,"month"?: number | null,"name"?: string,"rule"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"level_types": {
                  Row: {
                    "active": boolean,"company_id": string,"created_at": string,"id": string,"name": string,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"company_id": string,"created_at"?: string,"id"?: string,"name": string,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"company_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "level_types_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"location_exception_hours": {
                  Row: {
                    "company_id": string,"ends": string,"exception_id": string,"id": string,"starts": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"ends": string,"exception_id": string,"id"?: string,"starts": string
                  }
                  Update: {
                    "company_id"?: string,"ends"?: string,"exception_id"?: string,"id"?: string,"starts"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "location_exception_hours_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "location_exception_hours_exception_id_fkey"
      columns: ["exception_id"]
isOneToOne: false
      referencedRelation: "location_exceptions"
      referencedColumns: ["id"]
    }
                  ]
                },"location_exceptions": {
                  Row: {
                    "company_id": string,"created_at": string,"date_from": string,"date_to": string,"holiday_key": string | null,"id": string,"is_holiday": boolean,"kind": Database["public"]['Enums']["exception_kind"],"label": string,"location_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"date_from": string,"date_to": string,"holiday_key"?: string | null,"id"?: string,"is_holiday"?: boolean,"kind": Database["public"]['Enums']["exception_kind"],"label": string,"location_id": string,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"date_from"?: string,"date_to"?: string,"holiday_key"?: string | null,"id"?: string,"is_holiday"?: boolean,"kind"?: Database["public"]['Enums']["exception_kind"],"label"?: string,"location_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "location_exceptions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "location_exceptions_holiday_key_fkey"
      columns: ["holiday_key"]
isOneToOne: false
      referencedRelation: "holiday_rules"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "location_exceptions_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "active": boolean,"canton": string,"city": string | null,"company_id": string,"created_at": string,"id": string,"lead_minutes": number,"name": string,"org_unit_id": string,"postal_code": string | null,"short_code": string,"street": string | null,"trail_minutes": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"canton": string,"city"?: string | null,"company_id": string,"created_at"?: string,"id"?: string,"lead_minutes"?: number,"name": string,"org_unit_id": string,"postal_code"?: string | null,"short_code": string,"street"?: string | null,"trail_minutes"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"canton"?: string,"city"?: string | null,"company_id"?: string,"created_at"?: string,"id"?: string,"lead_minutes"?: number,"name"?: string,"org_unit_id"?: string,"postal_code"?: string | null,"short_code"?: string,"street"?: string | null,"trail_minutes"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_org_unit_id_fkey"
      columns: ["org_unit_id"]
isOneToOne: false
      referencedRelation: "org_units"
      referencedColumns: ["id"]
    }
                  ]
                },"opening_hour_sets": {
                  Row: {
                    "company_id": string,"created_at": string,"id": string,"location_id": string,"updated_at": string,"valid_from": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"id"?: string,"location_id": string,"updated_at"?: string,"valid_from": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"id"?: string,"location_id"?: string,"updated_at"?: string,"valid_from"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "opening_hour_sets_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "opening_hour_sets_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"opening_hours": {
                  Row: {
                    "company_id": string,"ends": string,"id": string,"set_id": string,"starts": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"ends": string,"id"?: string,"set_id": string,"starts": string,"weekday": number
                  }
                  Update: {
                    "company_id"?: string,"ends"?: string,"id"?: string,"set_id"?: string,"starts"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "opening_hours_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "opening_hours_set_id_fkey"
      columns: ["set_id"]
isOneToOne: false
      referencedRelation: "opening_hour_sets"
      referencedColumns: ["id"]
    }
                  ]
                },"org_units": {
                  Row: {
                    "active": boolean,"company_id": string,"created_at": string,"id": string,"level_type_id": string | null,"name": string,"parent_id": string | null,"path": unknown,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"company_id": string,"created_at"?: string,"id"?: string,"level_type_id"?: string | null,"name": string,"parent_id"?: string | null,"path": unknown,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"company_id"?: string,"created_at"?: string,"id"?: string,"level_type_id"?: string | null,"name"?: string,"parent_id"?: string | null,"path"?: unknown,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_units_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "org_units_level_type_id_fkey"
      columns: ["level_type_id"]
isOneToOne: false
      referencedRelation: "level_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "org_units_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "org_units"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_weeks": {
                  Row: {
                    "company_id": string,"created_at": string,"id": string,"location_id": string,"status": Database["public"]['Enums']["plan_status"],"updated_at": string,"version": number,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"id"?: string,"location_id": string,"status"?: Database["public"]['Enums']["plan_status"],"updated_at"?: string,"version"?: number,"week_start": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"id"?: string,"location_id"?: string,"status"?: Database["public"]['Enums']["plan_status"],"updated_at"?: string,"version"?: number,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_weeks_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_weeks_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "company_id": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"invited_at": string | null,"is_platform_admin": boolean,"locale": string,"must_change_password": boolean,"scope_location_id": string | null,"scope_unit_id": string | null,"status": Database["public"]['Enums']["account_status"],"temp_password_expires_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id"?: string | null,"created_at"?: string,"email": string,"full_name": string,"id": string,"invited_at"?: string | null,"is_platform_admin"?: boolean,"locale"?: string,"must_change_password"?: boolean,"scope_location_id"?: string | null,"scope_unit_id"?: string | null,"status"?: Database["public"]['Enums']["account_status"],"temp_password_expires_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"invited_at"?: string | null,"is_platform_admin"?: boolean,"locale"?: string,"must_change_password"?: boolean,"scope_location_id"?: string | null,"scope_unit_id"?: string | null,"status"?: Database["public"]['Enums']["account_status"],"temp_password_expires_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_scope_location_id_fkey"
      columns: ["scope_location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_scope_unit_id_fkey"
      columns: ["scope_unit_id"]
isOneToOne: false
      referencedRelation: "org_units"
      referencedColumns: ["id"]
    }
                  ]
                },"role_assignments": {
                  Row: {
                    "company_id": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"location_id": string | null,"org_unit_id": string | null,"profile_id": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string,"valid_from": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"location_id"?: string | null,"org_unit_id"?: string | null,"profile_id": string,"role": Database["public"]['Enums']["app_role"],"updated_at"?: string,"valid_from"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"location_id"?: string | null,"org_unit_id"?: string | null,"profile_id"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string,"valid_from"?: string,"valid_until"?: string | null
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
      foreignKeyName: "role_assignments_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_assignments_org_unit_id_fkey"
      columns: ["org_unit_id"]
isOneToOne: false
      referencedRelation: "org_units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_assignments_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"role_labels": {
                  Row: {
                    "company_id": string,"label": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"label": string,"role": Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"label"?: string,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_labels_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"shift_templates": {
                  Row: {
                    "active": boolean,"break_minutes": number,"company_id": string,"created_at": string,"ends": string,"id": string,"location_id": string | null,"name": string,"sort": number,"starts": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"break_minutes"?: number,"company_id": string,"created_at"?: string,"ends": string,"id"?: string,"location_id"?: string | null,"name": string,"sort"?: number,"starts": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"break_minutes"?: number,"company_id"?: string,"created_at"?: string,"ends"?: string,"id"?: string,"location_id"?: string | null,"name"?: string,"sort"?: number,"starts"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shift_templates_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_templates_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"shifts": {
                  Row: {
                    "break_minutes": number,"company_id": string,"created_at": string,"created_by": string | null,"day": string,"employee_id": string | null,"ends": string,"id": string,"location_id": string,"plan_week_id": string,"starts": string,"template_id": string | null,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "break_minutes"?: number,"company_id": string,"created_at"?: string,"created_by"?: string | null,"day": string,"employee_id"?: string | null,"ends": string,"id"?: string,"location_id": string,"plan_week_id": string,"starts": string,"template_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "break_minutes"?: number,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"day"?: string,"employee_id"?: string | null,"ends"?: string,"id"?: string,"location_id"?: string,"plan_week_id"?: string,"starts"?: string,"template_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "shifts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_plan_week_id_fkey"
      columns: ["plan_week_id"]
isOneToOne: false
      referencedRelation: "plan_weeks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "shift_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_updated_by_fkey"
      columns: ["updated_by"]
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
            "add_employment_term":
{ Args: { "p_employee": string,"p_kind": Database["public"]['Enums']["employment_kind"],"p_max_hours": number,"p_min_hours": number,"p_pensum": number,"p_valid_from": string }; Returns: {
              "company_id": string,
"created_at": string,
"employee_id": string,
"id": string,
"kind": Database["public"]['Enums']["employment_kind"],
"max_hours_month": number | null,
"min_hours_month": number | null,
"pensum_pct": number | null,
"updated_at": string,
"valid_from": string
            }
                          SetofOptions: {
        from: "*"
        to: "employment_terms"
        isOneToOne: true
        isSetofReturn: false
      } },
"assign_role":
{ Args: { "p_location"?: string,"p_profile": string,"p_role": Database["public"]['Enums']["app_role"],"p_unit"?: string }; Returns: {
              "company_id": string,
"created_at": string,
"created_by": string | null,
"deleted_at": string | null,
"id": string,
"location_id": string | null,
"org_unit_id": string | null,
"profile_id": string,
"role": Database["public"]['Enums']["app_role"],
"updated_at": string,
"valid_from": string,
"valid_until": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "role_assignments"
        isOneToOne: true
        isSetofReturn: false
      } },
"canton_holidays":
{ Args: { "p_canton": string,"p_year": number }; Returns: {
              "day": string,"holiday_key": string,"name": string
            }[]
                           },
"check_account_create":
{ Args: { "p_employee": string,"p_location": string,"p_role": Database["public"]['Enums']["app_role"],"p_unit": string }; Returns: undefined
                           },
"check_account_manage":
{ Args: { "p_profile": string }; Returns: undefined
                           },
"check_shift":
{ Args: { "p_break": number,"p_day": string,"p_employee"?: string,"p_ends": string,"p_location": string,"p_shift"?: string,"p_starts": string }; Returns: {
              "code": string,"detail": Json,"severity": string
            }[]
                           },
"create_employee":
{ Args: { "p_email": string,"p_entry_date": string,"p_exit_date": string,"p_first_name": string,"p_kind": Database["public"]['Enums']["employment_kind"],"p_last_name": string,"p_location": string,"p_max_hours": number,"p_min_hours": number,"p_pensum": number,"p_personnel_number": string,"p_phone": string,"p_unit": string }; Returns: {
              "active": boolean,
"company_id": string,
"created_at": string,
"email": string | null,
"entry_date": string,
"exit_date": string | null,
"first_name": string,
"id": string,
"last_name": string,
"location_id": string | null,
"org_unit_id": string | null,
"personnel_number": string | null,
"phone": string | null,
"profile_id": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "employees"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_location":
{ Args: { "p_canton": string,"p_name": string,"p_short_code": string,"p_unit": string }; Returns: {
              "active": boolean,
"canton": string,
"city": string | null,
"company_id": string,
"created_at": string,
"id": string,
"lead_minutes": number,
"name": string,
"org_unit_id": string,
"postal_code": string | null,
"short_code": string,
"street": string | null,
"trail_minutes": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "locations"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_org_unit":
{ Args: { "p_level_type"?: string,"p_name": string,"p_parent": string }; Returns: {
              "active": boolean,
"company_id": string,
"created_at": string,
"id": string,
"level_type_id": string | null,
"name": string,
"parent_id": string | null,
"path": unknown,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "org_units"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_employment_term":
{ Args: { "p_term": string }; Returns: undefined
                           },
"delete_location_exception":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_opening_hours":
{ Args: { "p_set": string }; Returns: undefined
                           },
"delete_shift":
{ Args: { "p_id": string,"p_version": number }; Returns: undefined
                           },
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
"location_days":
{ Args: { "p_from": string,"p_location": string,"p_to": string }; Returns: {
              "day": string,"exception_id": string,"holiday_key": string,"is_open": boolean,"label": string,"source": string,"spans": Json
            }[]
                           },
"move_location":
{ Args: { "p_location": string,"p_new_unit": string }; Returns: undefined
                           },
"move_org_unit":
{ Args: { "p_new_parent": string,"p_unit": string }; Returns: undefined
                           },
"my_role_nodes":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"kind": string,"node_id": string,"node_name": string,"path": string,"role": Database["public"]['Enums']["app_role"]
            }[]
                           },
"people_overview":
{ Args: { "p_company": string }; Returns: {
              "account_status": string,"anchor_path": string,"display_name": string,"email": string,"employee_active": boolean,"employee_id": string,"entry_date": string,"exit_date": string,"first_name": string,"last_name": string,"location_id": string,"org_unit_id": string,"pensum_pct": number,"personnel_number": string,"profile_id": string,"term_kind": Database["public"]['Enums']["employment_kind"]
            }[]
                           },
"plan_hours":
{ Args: { "p_location": string,"p_week_start": string }; Returns: {
              "employee_id": string,"first_name": string,"home": boolean,"kind": Database["public"]['Enums']["employment_kind"],"last_name": string,"max_hours_month": number,"min_hours_month": number,"month_planned": number,"month_start": string,"month_target": number,"pensum_pct": number,"week_planned": number,"week_target": number
            }[]
                           },
"revoke_role":
{ Args: { "p_assignment": string }; Returns: undefined
                           },
"revoke_support_grant":
{ Args: { "p_grant": string }; Returns: undefined
                           },
"save_location_exception":
{ Args: { "p_date_from": string,"p_date_to": string,"p_id": string,"p_is_holiday": boolean,"p_kind": Database["public"]['Enums']["exception_kind"],"p_label": string,"p_location": string,"p_spans": Json }; Returns: string
                           },
"save_opening_hours":
{ Args: { "p_location": string,"p_set": string,"p_valid_from": string,"p_week": Json }; Returns: string
                           },
"save_shift":
{ Args: { "p_break": number,"p_day": string,"p_employee": string,"p_ends": string,"p_id": string,"p_location": string,"p_starts": string,"p_template": string,"p_version": number }; Returns: {
              "break_minutes": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"day": string,
"employee_id": string | null,
"ends": string,
"id": string,
"location_id": string,
"plan_week_id": string,
"starts": string,
"template_id": string | null,
"updated_at": string,
"updated_by": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "shifts"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_shift_template":
{ Args: { "p_active": boolean,"p_break": number,"p_ends": string,"p_id": string,"p_location": string,"p_name": string,"p_starts": string }; Returns: {
              "active": boolean,
"break_minutes": number,
"company_id": string,
"created_at": string,
"ends": string,
"id": string,
"location_id": string | null,
"name": string,
"sort": number,
"starts": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "shift_templates"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_employee_active":
{ Args: { "p_active": boolean,"p_employee": string }; Returns: undefined
                           },
"set_holiday_choice":
{ Args: { "p_choice": string,"p_day": string,"p_holiday_key": string,"p_location": string,"p_spans": Json }; Returns: undefined
                           },
"set_location_active":
{ Args: { "p_active": boolean,"p_location": string }; Returns: undefined
                           },
"set_my_scope":
{ Args: { "p_location"?: string,"p_unit"?: string }; Returns: undefined
                           },
"set_org_unit_active":
{ Args: { "p_active": boolean,"p_unit": string }; Returns: undefined
                           },
"set_planning_rules":
{ Args: { "p_hours_deviation_pct": number,"p_max_consecutive_days": number,"p_max_weekly_hours": number,"p_rest_hours": number }; Returns: undefined
                           },
"set_weekly_hours":
{ Args: { "p_hours": number }; Returns: undefined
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
"suggest_break":
{ Args: { "p_ends": string,"p_starts": string }; Returns: number
                           },
"svc_clear_temp_password":
{ Args: { "p_profile": string }; Returns: undefined
                           },
"svc_create_account":
{ Args: { "p_actor": string,"p_email": string,"p_employee": string,"p_full_name": string,"p_invite": boolean,"p_location": string,"p_role": Database["public"]['Enums']["app_role"],"p_unit": string,"p_user": string }; Returns: undefined
                           },
"svc_create_company":
{ Args: { "p_actor": string,"p_admin_email": string,"p_admin_id": string,"p_admin_name": string,"p_name": string }; Returns: string
                           },
"svc_issue_temp_password":
{ Args: { "p_actor": string,"p_profile": string }; Returns: undefined
                           },
"svc_mark_invited":
{ Args: { "p_actor": string,"p_profile": string }; Returns: undefined
                           },
"svc_mark_temp_password":
{ Args: { "p_actor": string,"p_profile": string }; Returns: undefined
                           },
"svc_set_account_active":
{ Args: { "p_active": boolean,"p_actor": string,"p_profile": string }; Returns: undefined
                           },
"update_employee":
{ Args: { "p_email": string,"p_employee": string,"p_entry_date": string,"p_exit_date": string,"p_first_name": string,"p_last_name": string,"p_location": string,"p_personnel_number": string,"p_phone": string,"p_unit": string }; Returns: undefined
                           },
"update_employment_term":
{ Args: { "p_kind": Database["public"]['Enums']["employment_kind"],"p_max_hours": number,"p_min_hours": number,"p_pensum": number,"p_term": string,"p_valid_from": string }; Returns: undefined
                           },
"update_location":
{ Args: { "p_location": string,"p_name": string,"p_short_code": string }; Returns: undefined
                           },
"update_location_details":
{ Args: { "p_canton": string,"p_city": string,"p_lead_minutes": number,"p_location": string,"p_name": string,"p_postal_code": string,"p_short_code": string,"p_street": string,"p_trail_minutes": number }; Returns: undefined
                           },
"update_org_unit":
{ Args: { "p_level_type"?: string,"p_name": string,"p_unit": string }; Returns: undefined
                           },
"week_conflicts":
{ Args: { "p_location": string,"p_week_start": string }; Returns: {
              "code": string,"detail": Json,"severity": string,"shift_id": string
            }[]
                           }
          }
          Enums: {
            "account_status": "active"|"deactivated","app_role": "company_admin"|"sales_manager"|"regional_manager"|"shop_manager"|"shop_employee","company_status": "active"|"suspended","employment_kind": "salaried"|"hourly","exception_kind": "closed"|"hours"|"regular","plan_status": "draft"|"published"|"changed"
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
            "account_status": ["active", "deactivated"],"app_role": ["company_admin", "sales_manager", "regional_manager", "shop_manager", "shop_employee"],"company_status": ["active", "suspended"],"employment_kind": ["salaried", "hourly"],"exception_kind": ["closed", "hours", "regular"],"plan_status": ["draft", "published", "changed"]
          }
        }
} as const
