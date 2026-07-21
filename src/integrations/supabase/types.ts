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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ad_inquiries: {
        Row: {
          admin_note: string | null
          company_name: string
          contact_name: string
          created_at: string
          email: string
          id: string
          message: string
          phone: string | null
          status: Database["public"]["Enums"]["ad_inquiry_status"]
          submitted_by: string | null
          updated_at: string
        }
        Insert: {
          admin_note?: string | null
          company_name: string
          contact_name: string
          created_at?: string
          email: string
          id?: string
          message: string
          phone?: string | null
          status?: Database["public"]["Enums"]["ad_inquiry_status"]
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          company_name?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["ad_inquiry_status"]
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      boost_payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          environment: string
          id: string
          listing_id: string
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          environment?: string
          id?: string
          listing_id: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          environment?: string
          id?: string
          listing_id?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_payments_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          buyer_id: string
          created_at: string
          id: string
          last_message_at: string
          listing_id: string
          seller_id: string
          updated_at: string
        }
        Insert: {
          buyer_id: string
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id: string
          seller_id: string
          updated_at?: string
        }
        Update: {
          buyer_id?: string
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string
          seller_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          listing_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          listing_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_categories: {
        Row: {
          icon: string | null
          id: string
          label: string
          sort_order: number
        }
        Insert: {
          icon?: string | null
          id: string
          label: string
          sort_order?: number
        }
        Update: {
          icon?: string | null
          id?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      listings: {
        Row: {
          category_id: string
          created_at: string
          description: string
          id: string
          images: string[]
          is_demo: boolean
          is_urgent: boolean
          lat: number | null
          lat_fuzzy: number | null
          lng: number | null
          lng_fuzzy: number | null
          neighborhood: string | null
          owner_id: string | null
          postcode: string
          postcode_area: string | null
          price_cents: number | null
          price_unit: Database["public"]["Enums"]["price_unit"]
          status: Database["public"]["Enums"]["listing_status"]
          title: string
          type: Database["public"]["Enums"]["listing_type"]
          updated_at: string
          urgent_paid_at: string | null
          urgent_until: string | null
        }
        Insert: {
          category_id: string
          created_at?: string
          description: string
          id?: string
          images?: string[]
          is_demo?: boolean
          is_urgent?: boolean
          lat?: number | null
          lat_fuzzy?: number | null
          lng?: number | null
          lng_fuzzy?: number | null
          neighborhood?: string | null
          owner_id?: string | null
          postcode: string
          postcode_area?: string | null
          price_cents?: number | null
          price_unit?: Database["public"]["Enums"]["price_unit"]
          status?: Database["public"]["Enums"]["listing_status"]
          title: string
          type: Database["public"]["Enums"]["listing_type"]
          updated_at?: string
          urgent_paid_at?: string | null
          urgent_until?: string | null
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string
          id?: string
          images?: string[]
          is_demo?: boolean
          is_urgent?: boolean
          lat?: number | null
          lat_fuzzy?: number | null
          lng?: number | null
          lng_fuzzy?: number | null
          neighborhood?: string | null
          owner_id?: string | null
          postcode?: string
          postcode_area?: string | null
          price_cents?: number | null
          price_unit?: Database["public"]["Enums"]["price_unit"]
          status?: Database["public"]["Enums"]["listing_status"]
          title?: string
          type?: Database["public"]["Enums"]["listing_type"]
          updated_at?: string
          urgent_paid_at?: string | null
          urgent_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "listing_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          data: Json
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          data?: Json
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          data?: Json
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      phone_verification_codes: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          phone_number: string
          user_id: string
        }
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          phone_number: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          phone_number?: string
          user_id?: string
        }
        Relationships: []
      }
      processed_stripe_events: {
        Row: {
          created_at: string
          environment: string
          event_type: string
          id: string
        }
        Insert: {
          created_at?: string
          environment: string
          event_type: string
          id: string
        }
        Update: {
          created_at?: string
          environment?: string
          event_type?: string
          id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          buurt: string | null
          created_at: string
          display_name: string
          id: string
          id_verified: boolean
          ideal_verification_customer_id: string | null
          ideal_verified_at: string | null
          phone_number: string | null
          phone_verified: boolean
          phone_verified_at: string | null
          postcode: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          buurt?: string | null
          created_at?: string
          display_name: string
          id: string
          id_verified?: boolean
          ideal_verification_customer_id?: string | null
          ideal_verified_at?: string | null
          phone_number?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          postcode?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          buurt?: string | null
          created_at?: string
          display_name?: string
          id?: string
          id_verified?: boolean
          ideal_verification_customer_id?: string | null
          ideal_verified_at?: string | null
          phone_number?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          postcode?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rental_bookings: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          created_at: string
          currency: string
          days: number
          deposit_cents: number
          deposit_refund_id: string | null
          deposit_refunded_at: string | null
          dispute_reason: string | null
          disputed_at: string | null
          end_date: string
          environment: string
          id: string
          listing_id: string
          owner_confirmed_pickup_at: string | null
          owner_confirmed_return_at: string | null
          owner_id: string
          paid_at: string | null
          payout_status: string
          pickup_code: string
          rental_cents: number
          renter_confirmed_pickup_at: string | null
          renter_confirmed_return_at: string | null
          renter_id: string
          service_fee_cents: number
          start_date: string
          status: string
          stripe_charge_id: string | null
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          total_cents: number
          updated_at: string
        }
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          currency?: string
          days: number
          deposit_cents?: number
          deposit_refund_id?: string | null
          deposit_refunded_at?: string | null
          dispute_reason?: string | null
          disputed_at?: string | null
          end_date: string
          environment?: string
          id?: string
          listing_id: string
          owner_confirmed_pickup_at?: string | null
          owner_confirmed_return_at?: string | null
          owner_id: string
          paid_at?: string | null
          payout_status?: string
          pickup_code: string
          rental_cents: number
          renter_confirmed_pickup_at?: string | null
          renter_confirmed_return_at?: string | null
          renter_id: string
          service_fee_cents?: number
          start_date: string
          status?: string
          stripe_charge_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          total_cents: number
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          currency?: string
          days?: number
          deposit_cents?: number
          deposit_refund_id?: string | null
          deposit_refunded_at?: string | null
          dispute_reason?: string | null
          disputed_at?: string | null
          end_date?: string
          environment?: string
          id?: string
          listing_id?: string
          owner_confirmed_pickup_at?: string | null
          owner_confirmed_return_at?: string | null
          owner_id?: string
          paid_at?: string | null
          payout_status?: string
          pickup_code?: string
          rental_cents?: number
          renter_confirmed_pickup_at?: string | null
          renter_confirmed_return_at?: string | null
          renter_id?: string
          service_fee_cents?: number
          start_date?: string
          status?: string
          stripe_charge_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          total_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_bookings_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          admin_note: string | null
          created_at: string
          details: string | null
          id: string
          listing_id: string | null
          reason: string
          reported_user_id: string | null
          reporter_id: string
          status: Database["public"]["Enums"]["report_status"]
          target_type: Database["public"]["Enums"]["report_target_type"]
          updated_at: string
        }
        Insert: {
          admin_note?: string | null
          created_at?: string
          details?: string | null
          id?: string
          listing_id?: string | null
          reason: string
          reported_user_id?: string | null
          reporter_id: string
          status?: Database["public"]["Enums"]["report_status"]
          target_type: Database["public"]["Enums"]["report_target_type"]
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          details?: string | null
          id?: string
          listing_id?: string | null
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
          target_type?: Database["public"]["Enums"]["report_target_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          body: string | null
          conversation_id: string
          created_at: string
          id: string
          listing_id: string
          rating: number
          reviewee_id: string
          reviewer_id: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          listing_id: string
          rating: number
          reviewee_id: string
          reviewer_id: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          listing_id?: string
          rating?: number
          reviewee_id?: string
          reviewer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
          postcode: string | null
          role: Database["public"]["Enums"]["waitlist_role"]
          source: string | null
          terms_accepted_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          postcode?: string | null
          role?: Database["public"]["Enums"]["waitlist_role"]
          source?: string | null
          terms_accepted_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          postcode?: string | null
          role?: Database["public"]["Enums"]["waitlist_role"]
          source?: string | null
          terms_accepted_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_my_profile: {
        Args: never
        Returns: {
          avatar_url: string | null
          bio: string | null
          buurt: string | null
          created_at: string
          display_name: string
          id: string
          id_verified: boolean
          ideal_verification_customer_id: string | null
          ideal_verified_at: string | null
          phone_number: string | null
          phone_verified: boolean
          phone_verified_at: string | null
          postcode: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_fully_verified: { Args: { _user_id: string }; Returns: boolean }
      verification_level: {
        Args: { pr: Database["public"]["Tables"]["profiles"]["Row"] }
        Returns: string
      }
    }
    Enums: {
      ad_inquiry_status: "nieuw" | "in_behandeling" | "afgerond" | "afgewezen"
      app_role: "admin" | "moderator" | "user"
      listing_status: "actief" | "gepauzeerd" | "vervuld" | "verwijderd"
      listing_type: "klus" | "verhuur"
      price_unit: "vast" | "per_uur" | "per_dag" | "per_week" | "bieden"
      report_status: "open" | "in_behandeling" | "afgehandeld" | "afgewezen"
      report_target_type: "listing" | "user"
      waitlist_role: "buur" | "klusser" | "bedrijf"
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
      ad_inquiry_status: ["nieuw", "in_behandeling", "afgerond", "afgewezen"],
      app_role: ["admin", "moderator", "user"],
      listing_status: ["actief", "gepauzeerd", "vervuld", "verwijderd"],
      listing_type: ["klus", "verhuur"],
      price_unit: ["vast", "per_uur", "per_dag", "per_week", "bieden"],
      report_status: ["open", "in_behandeling", "afgehandeld", "afgewezen"],
      report_target_type: ["listing", "user"],
      waitlist_role: ["buur", "klusser", "bedrijf"],
    },
  },
} as const
