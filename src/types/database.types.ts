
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
            "account_movements": {
                  Row: {
                    "amount": number,"created_at": string,"description": string,"doctor_id": string,"evolution_id": string | null,"id": string,"movement_date": string,"notes": string | null,"patient_id": string,"payment_method": Database["public"]['Enums']["payment_method"] | null,"registered_by": string,"type": Database["public"]['Enums']["movement_type"],"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"description": string,"doctor_id": string,"evolution_id"?: string | null,"id"?: string,"movement_date"?: string,"notes"?: string | null,"patient_id": string,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"registered_by": string,"type": Database["public"]['Enums']["movement_type"],"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"description"?: string,"doctor_id"?: string,"evolution_id"?: string | null,"id"?: string,"movement_date"?: string,"notes"?: string | null,"patient_id"?: string,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"registered_by"?: string,"type"?: Database["public"]['Enums']["movement_type"],"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_movements_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_movements_evolution_id_fkey"
      columns: ["evolution_id"]
isOneToOne: false
      referencedRelation: "clinical_evolutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_movements_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_movements_registered_by_fkey"
      columns: ["registered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_movements_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"appointments": {
                  Row: {
                    "created_at": string,"created_by": string,"doctor_id": string,"duration_minutes": number,"end_time": string | null,"id": string,"notes": string | null,"patient_id": string,"start_time": string,"status": Database["public"]['Enums']["appointment_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"doctor_id": string,"duration_minutes"?: number,"end_time"?: never,"id"?: string,"notes"?: string | null,"patient_id": string,"start_time": string,"status"?: Database["public"]['Enums']["appointment_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"doctor_id"?: string,"duration_minutes"?: number,"end_time"?: never,"id"?: string,"notes"?: string | null,"patient_id"?: string,"start_time"?: string,"status"?: Database["public"]['Enums']["appointment_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"clinical_evolutions": {
                  Row: {
                    "appointment_id": string | null,"created_at": string,"doctor_id": string,"evolution_date": string,"id": string,"lesion_location": string | null,"observations": string | null,"patient_id": string,"rx_notes": string | null,"tooth_number": string | null,"treatment": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id"?: string | null,"created_at"?: string,"doctor_id": string,"evolution_date"?: string,"id"?: string,"lesion_location"?: string | null,"observations"?: string | null,"patient_id": string,"rx_notes"?: string | null,"tooth_number"?: string | null,"treatment": string,"updated_at"?: string
                  }
                  Update: {
                    "appointment_id"?: string | null,"created_at"?: string,"doctor_id"?: string,"evolution_date"?: string,"id"?: string,"lesion_location"?: string | null,"observations"?: string | null,"patient_id"?: string,"rx_notes"?: string | null,"tooth_number"?: string | null,"treatment"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinical_evolutions_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinical_evolutions_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinical_evolutions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"odontograms": {
                  Row: {
                    "id": string,"patient_id": string,"teeth_data": NonNullable<Json>,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"patient_id": string,"teeth_data"?: NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "id"?: string,"patient_id"?: string,"teeth_data"?: NonNullable<Json>,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "odontograms_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: true
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "odontograms_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_files": {
                  Row: {
                    "created_at": string,"evolution_id": string | null,"file_name": string,"file_path": string,"id": string,"imagekit_file_id": string,"mime_type": string,"patient_id": string,"size_bytes": number,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"evolution_id"?: string | null,"file_name": string,"file_path": string,"id"?: string,"imagekit_file_id": string,"mime_type": string,"patient_id": string,"size_bytes": number,"uploaded_by": string
                  }
                  Update: {
                    "created_at"?: string,"evolution_id"?: string | null,"file_name"?: string,"file_path"?: string,"id"?: string,"imagekit_file_id"?: string,"mime_type"?: string,"patient_id"?: string,"size_bytes"?: number,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_files_evolution_id_fkey"
      columns: ["evolution_id"]
isOneToOne: false
      referencedRelation: "clinical_evolutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_files_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_files_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patients": {
                  Row: {
                    "address": string | null,"alt_phone": string | null,"anamnesis": NonNullable<Json>,"birth_date": string | null,"city": string | null,"created_at": string,"dni": string | null,"first_name": string,"general_notes": string | null,"health_insurance": string | null,"health_insurance_number": string | null,"id": string,"last_name": string,"medical_alerts": (string)[],"phone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"alt_phone"?: string | null,"anamnesis"?: NonNullable<Json>,"birth_date"?: string | null,"city"?: string | null,"created_at"?: string,"dni"?: string | null,"first_name": string,"general_notes"?: string | null,"health_insurance"?: string | null,"health_insurance_number"?: string | null,"id"?: string,"last_name": string,"medical_alerts"?: (string)[],"phone": string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"alt_phone"?: string | null,"anamnesis"?: NonNullable<Json>,"birth_date"?: string | null,"city"?: string | null,"created_at"?: string,"dni"?: string | null,"first_name"?: string,"general_notes"?: string | null,"health_insurance"?: string | null,"health_insurance_number"?: string | null,"id"?: string,"last_name"?: string,"medical_alerts"?: (string)[],"phone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"calendar_color": string,"created_at": string,"first_name": string,"full_name": string,"id": string,"is_active": boolean,"last_name": string,"must_change_password": boolean,"phone": string | null,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"calendar_color"?: string,"created_at"?: string,"first_name": string,"full_name"?: never,"id": string,"is_active"?: boolean,"last_name": string,"must_change_password"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "avatar_url"?: string | null,"calendar_color"?: string,"created_at"?: string,"first_name"?: string,"full_name"?: never,"id"?: string,"is_active"?: boolean,"last_name"?: string,"must_change_password"?: boolean,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                },"working_hours": {
                  Row: {
                    "end_time": string,"id": string,"profile_id": string,"start_time": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "end_time": string,"id"?: string,"profile_id": string,"start_time": string,"weekday": number
                  }
                  Update: {
                    "end_time"?: string,"id"?: string,"profile_id"?: string,"start_time"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "working_hours_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "patient_balances": {
                  Row: {
                    "balance": number | null,"doctor_id": string,"patient_id": string,"total_charges": number | null,"total_payments": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "account_movements_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_movements_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_last_visits": {
                  Row: {
                    "has_future_appointment": boolean | null,"last_doctor_id": string,"last_visit_at": string,"patient_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "appointments_doctor_id_fkey"
      columns: ["last_doctor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "correct_account_movement":
{ Args: { "p_amount": number,"p_description": string,"p_movement_date": string,"p_movement_id": string,"p_notes": string,"p_payment_method": Database["public"]['Enums']["payment_method"] }; Returns: {
              "amount": number,
"created_at": string,
"description": string,
"doctor_id": string,
"evolution_id": string | null,
"id": string,
"movement_date": string,
"notes": string | null,
"patient_id": string,
"payment_method": Database["public"]['Enums']["payment_method"] | null,
"registered_by": string,
"type": Database["public"]['Enums']["movement_type"],
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "account_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_evolution_with_charge":
{ Args: { "p_appointment_id"?: string,"p_evolution_date": string,"p_fee": number,"p_lesion_location": string,"p_observations": string,"p_patient_id": string,"p_rx_notes": string,"p_tooth_number": string,"p_treatment": string }; Returns: {
              "appointment_id": string | null,
"created_at": string,
"doctor_id": string,
"evolution_date": string,
"id": string,
"lesion_location": string | null,
"observations": string | null,
"patient_id": string,
"rx_notes": string | null,
"tooth_number": string | null,
"treatment": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "clinical_evolutions"
        isOneToOne: true
        isSetofReturn: false
      } },
"get_my_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"is_clinical_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"replace_my_working_hours":
{ Args: { "p_slots": Json }; Returns: undefined
                           },
"void_account_movement":
{ Args: { "p_movement_id": string,"p_reason": string }; Returns: {
              "amount": number,
"created_at": string,
"description": string,
"doctor_id": string,
"evolution_id": string | null,
"id": string,
"movement_date": string,
"notes": string | null,
"patient_id": string,
"payment_method": Database["public"]['Enums']["payment_method"] | null,
"registered_by": string,
"type": Database["public"]['Enums']["movement_type"],
"void_reason": string | null,
"voided_at": string | null,
"voided_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "account_movements"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "appointment_status": "pendiente"|"confirmado"|"atendido"|"ausente"|"cancelado","movement_type": "cargo"|"pago","payment_method": "efectivo"|"transferencia","user_role": "odontologa"|"secretaria"|"administrador"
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
            "appointment_status": ["pendiente", "confirmado", "atendido", "ausente", "cancelado"],"movement_type": ["cargo", "pago"],"payment_method": ["efectivo", "transferencia"],"user_role": ["odontologa", "secretaria", "administrador"]
          }
        }
} as const
