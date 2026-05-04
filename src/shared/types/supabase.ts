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
      admin_audit_log: {
        Row: {
          action: Database["public"]["Enums"]["admin_audit_action"]
          actor_id: string
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_type: string | null
          wasal_id: string
        }
        Insert: {
          action: Database["public"]["Enums"]["admin_audit_action"]
          actor_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
          wasal_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["admin_audit_action"]
          actor_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_conversation_pairs: {
        Row: {
          conversation_id: string
          u_a: string
          u_b: string
        }
        Insert: {
          conversation_id: string
          u_a: string
          u_b: string
        }
        Update: {
          conversation_id?: string
          u_a?: string
          u_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_conversation_pairs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "direct_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_conversation_participants: {
        Row: {
          conversation_id: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "direct_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_conversations: {
        Row: {
          created_at: string
          id: string
          wasal_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          wasal_id: string
        }
        Update: {
          created_at?: string
          id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_conversations_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "direct_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey2"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_audiences: {
        Row: {
          audience_type: Database["public"]["Enums"]["event_audience_type"]
          created_at: string
          event_id: string
          id: string
          target_user_id: string | null
        }
        Insert: {
          audience_type: Database["public"]["Enums"]["event_audience_type"]
          created_at?: string
          event_id: string
          id?: string
          target_user_id?: string | null
        }
        Update: {
          audience_type?: Database["public"]["Enums"]["event_audience_type"]
          created_at?: string
          event_id?: string
          id?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_audiences_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_audiences_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvps: {
        Row: {
          event_id: string
          responded_at: string
          response_status: Database["public"]["Enums"]["event_rsvp_status"]
          user_id: string
        }
        Insert: {
          event_id: string
          responded_at?: string
          response_status: Database["public"]["Enums"]["event_rsvp_status"]
          user_id: string
        }
        Update: {
          event_id?: string
          responded_at?: string
          response_status?: Database["public"]["Enums"]["event_rsvp_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          event_type: Database["public"]["Enums"]["event_type"]
          feed_post_id: string | null
          id: string
          is_pinned: boolean
          location_label: string | null
          starts_at: string
          title: string
          updated_at: string
          wasal_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          ends_at?: string | null
          event_type?: Database["public"]["Enums"]["event_type"]
          feed_post_id?: string | null
          id?: string
          is_pinned?: boolean
          location_label?: string | null
          starts_at: string
          title: string
          updated_at?: string
          wasal_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          event_type?: Database["public"]["Enums"]["event_type"]
          feed_post_id?: string | null
          id?: string
          is_pinned?: boolean
          location_label?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_feed_post_id_fkey"
            columns: ["feed_post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          post_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          pinned: boolean
          pinned_until: string | null
          title: string | null
          type: Database["public"]["Enums"]["feed_post_type"]
          wasal_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          pinned?: boolean
          pinned_until?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["feed_post_type"]
          wasal_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
          pinned_until?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["feed_post_type"]
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      group_conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_locked: boolean
          locked_at: string | null
          locked_by: string | null
          title: string
          topic: string | null
          wasal_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          title: string
          topic?: string | null
          wasal_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          title?: string
          topic?: string | null
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_conversations_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      group_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          sender_id: string
          status: Database["public"]["Enums"]["group_message_status"]
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          sender_id: string
          status?: Database["public"]["Enums"]["group_message_status"]
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          sender_id?: string
          status?: Database["public"]["Enums"]["group_message_status"]
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "group_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      iftar_signups: {
        Row: {
          created_at: string
          response: Database["public"]["Enums"]["iftar_response"]
          schedule_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          response?: Database["public"]["Enums"]["iftar_response"]
          schedule_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          response?: Database["public"]["Enums"]["iftar_response"]
          schedule_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iftar_signups_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "mosque_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iftar_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_images: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          ord: number
          storage_path: string
        }
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          ord?: number
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          ord?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_images_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listings: {
        Row: {
          category: Database["public"]["Enums"]["marketplace_category"]
          created_at: string
          currency: string
          description: string | null
          id: string
          location_text: string | null
          negotiable: boolean
          price_cents: number
          seller_id: string
          status: Database["public"]["Enums"]["marketplace_status"]
          title: string
          updated_at: string
          wasal_id: string
        }
        Insert: {
          category: Database["public"]["Enums"]["marketplace_category"]
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          location_text?: string | null
          negotiable?: boolean
          price_cents: number
          seller_id: string
          status?: Database["public"]["Enums"]["marketplace_status"]
          title: string
          updated_at?: string
          wasal_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["marketplace_category"]
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          location_text?: string | null
          negotiable?: boolean
          price_cents?: number
          seller_id?: string
          status?: Database["public"]["Enums"]["marketplace_status"]
          title?: string
          updated_at?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_listings_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      media_items: {
        Row: {
          caption: string | null
          created_at: string
          file_type: Database["public"]["Enums"]["media_kind"]
          id: string
          mime_type: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["media_status"]
          storage_path: string
          updated_at: string
          uploaded_by: string
          wasal_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          file_type: Database["public"]["Enums"]["media_kind"]
          id?: string
          mime_type?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["media_status"]
          storage_path: string
          updated_at?: string
          uploaded_by: string
          wasal_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          file_type?: Database["public"]["Enums"]["media_kind"]
          id?: string
          mime_type?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["media_status"]
          storage_path?: string
          updated_at?: string
          uploaded_by?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_items_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_items_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_items_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reports: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          message_id: string
          reason: string | null
          reported_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["message_report_status"]
          wasal_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          message_id: string
          reason?: string | null
          reported_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["message_report_status"]
          wasal_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          message_id?: string
          reason?: string | null
          reported_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["message_report_status"]
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reports_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "group_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "group_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reports_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          alert_type: Database["public"]["Enums"]["moderation_alert_type"]
          conversation_id: string | null
          created_at: string
          details: Json | null
          id: string
          related_message_id: string | null
          related_report_id: string | null
          status: Database["public"]["Enums"]["moderation_alert_status"]
          wasal_id: string
        }
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type: Database["public"]["Enums"]["moderation_alert_type"]
          conversation_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          related_message_id?: string | null
          related_report_id?: string | null
          status?: Database["public"]["Enums"]["moderation_alert_status"]
          wasal_id: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type?: Database["public"]["Enums"]["moderation_alert_type"]
          conversation_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          related_message_id?: string | null
          related_report_id?: string | null
          status?: Database["public"]["Enums"]["moderation_alert_status"]
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_alerts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "group_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_alerts_related_message_id_fkey"
            columns: ["related_message_id"]
            isOneToOne: false
            referencedRelation: "group_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_alerts_related_report_id_fkey"
            columns: ["related_report_id"]
            isOneToOne: false
            referencedRelation: "message_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_alerts_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_schedules: {
        Row: {
          category: Database["public"]["Enums"]["mosque_schedule_category"]
          created_at: string
          created_by: string | null
          day_time: string | null
          description: string | null
          end_at: string | null
          id: string
          location: string | null
          start_at: string | null
          title: string
          updated_at: string
          wasal_id: string
          weekday_mask: number | null
        }
        Insert: {
          category: Database["public"]["Enums"]["mosque_schedule_category"]
          created_at?: string
          created_by?: string | null
          day_time?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          location?: string | null
          start_at?: string | null
          title: string
          updated_at?: string
          wasal_id: string
          weekday_mask?: number | null
        }
        Update: {
          category?: Database["public"]["Enums"]["mosque_schedule_category"]
          created_at?: string
          created_by?: string | null
          day_time?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          location?: string | null
          start_at?: string | null
          title?: string
          updated_at?: string
          wasal_id?: string
          weekday_mask?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mosque_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mosque_schedules_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_settings: {
        Row: {
          asr_method: string
          calc_method: string
          created_at: string
          imam_user_id: string | null
          timezone: string | null
          updated_at: string
          wasal_id: string
        }
        Insert: {
          asr_method?: string
          calc_method?: string
          created_at?: string
          imam_user_id?: string | null
          timezone?: string | null
          updated_at?: string
          wasal_id: string
        }
        Update: {
          asr_method?: string
          calc_method?: string
          created_at?: string
          imam_user_id?: string | null
          timezone?: string | null
          updated_at?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mosque_settings_imam_user_id_fkey"
            columns: ["imam_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mosque_settings_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: true
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          id: string
          label: string
          poll_id: string
          position: number
        }
        Insert: {
          id?: string
          label: string
          poll_id: string
          position?: number
        }
        Update: {
          id?: string
          label?: string
          poll_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          option_id: string
          poll_id: string
          user_id: string
          voted_at: string
        }
        Insert: {
          option_id: string
          poll_id: string
          user_id: string
          voted_at?: string
        }
        Update: {
          option_id?: string
          poll_id?: string
          user_id?: string
          voted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          closes_at: string | null
          created_at: string
          created_by: string
          id: string
          question: string
          status: Database["public"]["Enums"]["poll_status"]
          wasal_id: string
        }
        Insert: {
          closes_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          question: string
          status?: Database["public"]["Enums"]["poll_status"]
          wasal_id: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          question?: string
          status?: Database["public"]["Enums"]["poll_status"]
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_notification_prefs: {
        Row: {
          asr_enabled: boolean
          dhuhr_enabled: boolean
          fajr_enabled: boolean
          isha_enabled: boolean
          maghrib_enabled: boolean
          prayer_reminders_enabled: boolean
          updated_at: string
          user_id: string
          wasal_id: string
        }
        Insert: {
          asr_enabled?: boolean
          dhuhr_enabled?: boolean
          fajr_enabled?: boolean
          isha_enabled?: boolean
          maghrib_enabled?: boolean
          prayer_reminders_enabled?: boolean
          updated_at?: string
          user_id: string
          wasal_id: string
        }
        Update: {
          asr_enabled?: boolean
          dhuhr_enabled?: boolean
          fajr_enabled?: boolean
          isha_enabled?: boolean
          maghrib_enabled?: boolean
          prayer_reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_notification_prefs_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          approx_lat: number | null
          approx_lng: number | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          is_avatar_visible: boolean
          is_location_visible: boolean
          is_name_visible: boolean
          skills: string[]
          street_label: string | null
          updated_at: string
          zone_label: string | null
        }
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          approx_lat?: number | null
          approx_lng?: number | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          id: string
          is_avatar_visible?: boolean
          is_location_visible?: boolean
          is_name_visible?: boolean
          skills?: string[]
          street_label?: string | null
          updated_at?: string
          zone_label?: string | null
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          approx_lat?: number | null
          approx_lng?: number | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_avatar_visible?: boolean
          is_location_visible?: boolean
          is_name_visible?: boolean
          skills?: string[]
          street_label?: string | null
          updated_at?: string
          zone_label?: string | null
        }
        Relationships: []
      }
      service_posts: {
        Row: {
          category: string | null
          created_at: string
          created_by: string
          description: string | null
          fulfilled_by_user_id: string | null
          id: string
          location_note: string | null
          status: Database["public"]["Enums"]["service_post_status"]
          title: string
          type: Database["public"]["Enums"]["service_post_type"]
          updated_at: string
          urgency: string | null
          wasal_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          fulfilled_by_user_id?: string | null
          id?: string
          location_note?: string | null
          status?: Database["public"]["Enums"]["service_post_status"]
          title: string
          type: Database["public"]["Enums"]["service_post_type"]
          updated_at?: string
          urgency?: string | null
          wasal_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          fulfilled_by_user_id?: string | null
          id?: string
          location_note?: string | null
          status?: Database["public"]["Enums"]["service_post_status"]
          title?: string
          type?: Database["public"]["Enums"]["service_post_type"]
          updated_at?: string
          urgency?: string | null
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_posts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_posts_fulfilled_by_user_id_fkey"
            columns: ["fulfilled_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_posts_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      skills_catalog: {
        Row: {
          category: string | null
          created_at: string
          id: string
          name: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      wasal_join_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["membership_status"]
          user_id: string
          wasal_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          user_id: string
          wasal_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          user_id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wasal_join_requests_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      wasal_memberships: {
        Row: {
          created_at: string
          expert_title: string | null
          farewell_message: string | null
          id: string
          is_expert: boolean
          joined_at: string | null
          left_at: string | null
          role: Database["public"]["Enums"]["wasal_role"]
          status: Database["public"]["Enums"]["membership_status"]
          user_id: string
          wasal_id: string
        }
        Insert: {
          created_at?: string
          expert_title?: string | null
          farewell_message?: string | null
          id?: string
          is_expert?: boolean
          joined_at?: string | null
          left_at?: string | null
          role?: Database["public"]["Enums"]["wasal_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          user_id: string
          wasal_id: string
        }
        Update: {
          created_at?: string
          expert_title?: string | null
          farewell_message?: string | null
          id?: string
          is_expert?: boolean
          joined_at?: string | null
          left_at?: string | null
          role?: Database["public"]["Enums"]["wasal_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          user_id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wasal_memberships_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      wasals: {
        Row: {
          address: string | null
          admin_contact_email: string | null
          admin_contact_phone: string | null
          boundary_geojson: Json | null
          center_lat: number | null
          center_lng: number | null
          created_at: string
          created_by: string
          gathering_point_type: Database["public"]["Enums"]["gathering_point_type"]
          id: string
          media_preapproval_enabled: boolean
          membership_policy: Database["public"]["Enums"]["membership_policy"]
          name: string
          radius_meters: number | null
          updated_at: string
          zone_data: Json | null
          zone_label: string | null
        }
        Insert: {
          address?: string | null
          admin_contact_email?: string | null
          admin_contact_phone?: string | null
          boundary_geojson?: Json | null
          center_lat?: number | null
          center_lng?: number | null
          created_at?: string
          created_by: string
          gathering_point_type: Database["public"]["Enums"]["gathering_point_type"]
          id?: string
          media_preapproval_enabled?: boolean
          membership_policy?: Database["public"]["Enums"]["membership_policy"]
          name: string
          radius_meters?: number | null
          updated_at?: string
          zone_data?: Json | null
          zone_label?: string | null
        }
        Update: {
          address?: string | null
          admin_contact_email?: string | null
          admin_contact_phone?: string | null
          boundary_geojson?: Json | null
          center_lat?: number | null
          center_lng?: number | null
          created_at?: string
          created_by?: string
          gathering_point_type?: Database["public"]["Enums"]["gathering_point_type"]
          id?: string
          media_preapproval_enabled?: boolean
          membership_policy?: Database["public"]["Enums"]["membership_policy"]
          name?: string
          radius_meters?: number | null
          updated_at?: string
          zone_data?: Json | null
          zone_label?: string | null
        }
        Relationships: []
      }
      welfare_actions: {
        Row: {
          action_by_user_id: string
          action_type: Database["public"]["Enums"]["welfare_action_type"]
          created_at: string
          id: string
          notes: string | null
          welfare_alert_id: string
        }
        Insert: {
          action_by_user_id: string
          action_type: Database["public"]["Enums"]["welfare_action_type"]
          created_at?: string
          id?: string
          notes?: string | null
          welfare_alert_id: string
        }
        Update: {
          action_by_user_id?: string
          action_type?: Database["public"]["Enums"]["welfare_action_type"]
          created_at?: string
          id?: string
          notes?: string | null
          welfare_alert_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welfare_actions_action_by_user_id_fkey"
            columns: ["action_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welfare_actions_welfare_alert_id_fkey"
            columns: ["welfare_alert_id"]
            isOneToOne: false
            referencedRelation: "welfare_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      welfare_alerts: {
        Row: {
          acknowledged_at: string | null
          assigned_to_user_id: string | null
          created_at: string
          days_inactive: number
          id: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["welfare_alert_status"]
          user_id: string
          wasal_id: string
        }
        Insert: {
          acknowledged_at?: string | null
          assigned_to_user_id?: string | null
          created_at?: string
          days_inactive?: number
          id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["welfare_alert_status"]
          user_id: string
          wasal_id: string
        }
        Update: {
          acknowledged_at?: string | null
          assigned_to_user_id?: string | null
          created_at?: string
          days_inactive?: number
          id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["welfare_alert_status"]
          user_id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welfare_alerts_assigned_to_user_id_fkey"
            columns: ["assigned_to_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welfare_alerts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welfare_alerts_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      welfare_checkins: {
        Row: {
          checked_in_at: string
          checkin_type: Database["public"]["Enums"]["welfare_checkin_type"]
          created_at: string
          id: string
          user_id: string
          wasal_id: string
        }
        Insert: {
          checked_in_at?: string
          checkin_type?: Database["public"]["Enums"]["welfare_checkin_type"]
          created_at?: string
          id?: string
          user_id: string
          wasal_id: string
        }
        Update: {
          checked_in_at?: string
          checkin_type?: Database["public"]["Enums"]["welfare_checkin_type"]
          created_at?: string
          id?: string
          user_id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welfare_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welfare_checkins_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
      welfare_profiles: {
        Row: {
          created_at: string
          id: string
          inactivity_threshold_days: number
          is_monitored: boolean
          monitoring_reason: string | null
          nearest_neighbor_user_id: string | null
          notes: string | null
          updated_at: string
          user_id: string
          wasal_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          inactivity_threshold_days?: number
          is_monitored?: boolean
          monitoring_reason?: string | null
          nearest_neighbor_user_id?: string | null
          notes?: string | null
          updated_at?: string
          user_id: string
          wasal_id: string
        }
        Update: {
          created_at?: string
          id?: string
          inactivity_threshold_days?: number
          is_monitored?: boolean
          monitoring_reason?: string | null
          nearest_neighbor_user_id?: string | null
          notes?: string | null
          updated_at?: string
          user_id?: string
          wasal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welfare_profiles_nearest_neighbor_user_id_fkey"
            columns: ["nearest_neighbor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welfare_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welfare_profiles_wasal_id_fkey"
            columns: ["wasal_id"]
            isOneToOne: false
            referencedRelation: "wasals"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ask_imam: { Args: { _wasal_id: string }; Returns: string }
      close_poll: { Args: { _poll_id: string }; Returns: undefined }
      create_poll: {
        Args: {
          _closes_at?: string
          _options: string[]
          _question: string
          _wasal_id: string
        }
        Returns: string
      }
      cross_post_to_feed: { Args: { p_listing_id: string }; Returns: string }
      delete_group_message: {
        Args: { _message_id: string; _reason?: string }
        Returns: undefined
      }
      demote_to_member: {
        Args: { _user_id: string; _wasal_id: string }
        Returns: undefined
      }
      get_event_stats: {
        Args: { _event_id: string }
        Returns: {
          attending_count: number
          is_invited: boolean
          my_response: Database["public"]["Enums"]["event_rsvp_status"]
          regrets_count: number
        }[]
      }
      get_event_stats_batch: {
        Args: { _event_ids: string[] }
        Returns: {
          event_id: string
          attending_count: number
          regrets_count: number
          my_response: Database["public"]["Enums"]["event_rsvp_status"]
          is_invited: boolean
        }[]
      }
      get_or_create_dm: {
        Args: { _other_user: string; _wasal_id: string }
        Returns: string
      }
      get_poll_results: {
        Args: { _poll_id: string }
        Returns: {
          option_id: string
          option_label: string
          option_pos: number
          vote_count: number
        }[]
      }
      get_welfare_status: {
        Args: { _wasal_id: string }
        Returns: {
          avatar_url: string
          days_inactive: number
          display_name: string
          inactivity_threshold_days: number
          is_monitored: boolean
          last_checkin_at: string
          monitoring_reason: string
          nearest_neighbor_user_id: string
          open_alert_id: string
          user_id: string
        }[]
      }
      is_dm_participant: {
        Args: { _conv_id: string; _user_id: string }
        Returns: boolean
      }
      is_wasal_admin: {
        Args: { _user_id: string; _wasal_id: string }
        Returns: boolean
      }
      is_wasal_main_admin: {
        Args: { _user_id: string; _wasal_id: string }
        Returns: boolean
      }
      is_wasal_member: {
        Args: { _user_id: string; _wasal_id: string }
        Returns: boolean
      }
      leave_wasal: {
        Args: { _farewell?: string; _wasal_id: string }
        Returns: undefined
      }
      list_wasal_experts: {
        Args: { _wasal_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          expert_title: string
          role: Database["public"]["Enums"]["wasal_role"]
          skills: string[]
          user_id: string
        }[]
      }
      log_admin_action: {
        Args: {
          _action: Database["public"]["Enums"]["admin_audit_action"]
          _details?: Json
          _target_id?: string
          _target_type?: string
          _wasal_id: string
        }
        Returns: undefined
      }
      promote_to_deputy: {
        Args: { _user_id: string; _wasal_id: string }
        Returns: undefined
      }
      set_alert_status: {
        Args: {
          _alert_id: string
          _status: Database["public"]["Enums"]["moderation_alert_status"]
        }
        Returns: undefined
      }
      set_group_lock: {
        Args: { _conv_id: string; _locked: boolean }
        Returns: undefined
      }
      sync_welfare_alerts: { Args: { _wasal_id: string }; Returns: number }
      transfer_main_admin: {
        Args: { _to_user_id: string; _wasal_id: string }
        Returns: undefined
      }
    }
    Enums: {
      account_type: "individual" | "family"
      admin_audit_action:
        | "promote_to_deputy"
        | "demote_to_member"
        | "transfer_main_admin"
        | "delete_group_message"
        | "lock_group_chat"
        | "unlock_group_chat"
        | "set_alert_status"
        | "approve_join_request"
        | "decline_join_request"
        | "media_approve"
        | "media_reject"
        | "media_delete"
        | "pin_post"
        | "unpin_post"
        | "delete_post"
        | "create_poll"
        | "close_poll"
      event_audience_type:
        | "all_members"
        | "selected_families"
        | "selected_members"
      event_rsvp_status: "attending" | "regrets"
      event_type:
        | "wedding"
        | "birth"
        | "aqiqa"
        | "graduation"
        | "condolences"
        | "religious"
        | "gathering"
        | "other"
      feed_post_type:
        | "announcement"
        | "welcome"
        | "system"
        | "question"
        | "update"
      gathering_point_type:
        | "mosque"
        | "majlis"
        | "social_center"
        | "residential"
      group_message_status: "visible" | "deleted_by_admin" | "deleted_by_author"
      iftar_response: "attending" | "interested" | "volunteering"
      marketplace_category:
        | "vehicles"
        | "real_estate"
        | "land"
        | "furniture"
        | "electronics"
        | "other"
      marketplace_status: "active" | "sold" | "deleted"
      media_kind: "image" | "video"
      media_status: "pending" | "approved" | "rejected"
      membership_policy: "open" | "approval" | "invite_only"
      membership_status: "pending" | "approved" | "declined" | "removed"
      message_report_status: "pending" | "reviewed" | "dismissed"
      moderation_alert_status: "open" | "acknowledged" | "dismissed"
      moderation_alert_type: "volume_spike" | "message_report"
      mosque_schedule_category:
        | "daily_prayer"
        | "ramadan_special"
        | "class"
        | "event"
        | "iftar"
      poll_status: "open" | "closed"
      service_post_status: "open" | "fulfilled" | "closed"
      service_post_type: "help_request" | "giveaway" | "lend" | "borrow"
      wasal_role: "member" | "main_admin" | "deputy_admin"
      welfare_action_type:
        | "contacted_member"
        | "alerted_neighbor"
        | "acknowledged"
        | "resolved"
        | "note"
      welfare_alert_status: "open" | "acknowledged" | "resolved"
      welfare_checkin_type: "im_ok" | "admin_manual"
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
      account_type: ["individual", "family"],
      admin_audit_action: [
        "promote_to_deputy",
        "demote_to_member",
        "transfer_main_admin",
        "delete_group_message",
        "lock_group_chat",
        "unlock_group_chat",
        "set_alert_status",
        "approve_join_request",
        "decline_join_request",
        "media_approve",
        "media_reject",
        "media_delete",
        "pin_post",
        "unpin_post",
        "delete_post",
        "create_poll",
        "close_poll",
      ],
      event_audience_type: [
        "all_members",
        "selected_families",
        "selected_members",
      ],
      event_rsvp_status: ["attending", "regrets"],
      event_type: [
        "wedding",
        "birth",
        "aqiqa",
        "graduation",
        "condolences",
        "religious",
        "gathering",
        "other",
      ],
      feed_post_type: [
        "announcement",
        "welcome",
        "system",
        "question",
        "update",
      ],
      gathering_point_type: [
        "mosque",
        "majlis",
        "social_center",
        "residential",
      ],
      group_message_status: [
        "visible",
        "deleted_by_admin",
        "deleted_by_author",
      ],
      iftar_response: ["attending", "interested", "volunteering"],
      marketplace_category: [
        "vehicles",
        "real_estate",
        "land",
        "furniture",
        "electronics",
        "other",
      ],
      marketplace_status: ["active", "sold", "deleted"],
      media_kind: ["image", "video"],
      media_status: ["pending", "approved", "rejected"],
      membership_policy: ["open", "approval", "invite_only"],
      membership_status: ["pending", "approved", "declined", "removed"],
      message_report_status: ["pending", "reviewed", "dismissed"],
      moderation_alert_status: ["open", "acknowledged", "dismissed"],
      moderation_alert_type: ["volume_spike", "message_report"],
      mosque_schedule_category: [
        "daily_prayer",
        "ramadan_special",
        "class",
        "event",
        "iftar",
      ],
      poll_status: ["open", "closed"],
      service_post_status: ["open", "fulfilled", "closed"],
      service_post_type: ["help_request", "giveaway", "lend", "borrow"],
      wasal_role: ["member", "main_admin", "deputy_admin"],
      welfare_action_type: [
        "contacted_member",
        "alerted_neighbor",
        "acknowledged",
        "resolved",
        "note",
      ],
      welfare_alert_status: ["open", "acknowledged", "resolved"],
      welfare_checkin_type: ["im_ok", "admin_manual"],
    },
  },
} as const
