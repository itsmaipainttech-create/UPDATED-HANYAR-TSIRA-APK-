-- ============================================================================
-- HANYAR TSIRA — Guidance for a Better Life
-- Complete Supabase PostgreSQL Database, RLS, Functions, Triggers & Storage
-- File: HANYAR_TSIRA_SUPABASE_DATABASE.sql
-- ============================================================================
-- Target Platform : Supabase (PostgreSQL 15+ with Auth, Storage, Realtime)
-- Execution Mode  : Run as a single script in Supabase SQL Editor (postgres role)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 0. EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA extensions;

-- ============================================================================
-- 1. CORE UTILITY FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. USER MANAGEMENT TABLES
-- ============================================================================

-- 2.1 Public User Profiles (1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  full_name text,
  avatar_url text,
  cover_url text,
  bio text,
  location text,
  website_url text,
  is_verified boolean NOT NULL DEFAULT false,
  preferred_language text NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en', 'ha', 'ar')),
  theme_preference text NOT NULL DEFAULT 'system'
    CHECK (theme_preference IN ('dark', 'light', 'system')),
  followers_count integer NOT NULL DEFAULT 0 CHECK (followers_count >= 0),
  following_count integer NOT NULL DEFAULT 0 CHECK (following_count >= 0),
  likes_count bigint NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  reels_count integer NOT NULL DEFAULT 0 CHECK (reels_count >= 0),
  is_suspended boolean NOT NULL DEFAULT false,
  suspended_reason text,
  suspended_until timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format_chk
    CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,30}$')
);

CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm
  ON public.profiles USING gin (username extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm
  ON public.profiles USING gin (full_name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_profiles_is_suspended
  ON public.profiles (is_suspended);

-- 2.2 Usernames Registry
CREATE TABLE IF NOT EXISTS public.usernames (
  username text PRIMARY KEY
    CHECK (username ~ '^[a-z0-9_]{3,30}$'),
  user_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_reserved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.3 User Roles & Assignments
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  display_name text NOT NULL,
  description text,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.user_roles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_user_role_assignments_user
  ON public.user_role_assignments (user_id);

-- 2.4 User Permissions & Overrides
CREATE TABLE IF NOT EXISTS public.user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_role_permissions (
  role_id uuid NOT NULL REFERENCES public.user_roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.user_permissions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_permission_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.user_permissions(id) ON DELETE CASCADE,
  is_granted boolean NOT NULL DEFAULT true,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, permission_id)
);

-- 2.5 User Privacy Settings
CREATE TABLE IF NOT EXISTS public.user_privacy_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_private_account boolean NOT NULL DEFAULT false,
  allow_direct_messages text NOT NULL DEFAULT 'everyone'
    CHECK (allow_direct_messages IN ('everyone', 'followers', 'nobody')),
  allow_comments_on_reels text NOT NULL DEFAULT 'everyone'
    CHECK (allow_comments_on_reels IN ('everyone', 'followers', 'nobody')),
  show_liked_reels boolean NOT NULL DEFAULT true,
  show_following_list boolean NOT NULL DEFAULT true,
  show_activity_status boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.6 User Security Settings (Optional 4-8 Digit Application PIN Lock)
CREATE TABLE IF NOT EXISTS public.user_security_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  pin_enabled boolean NOT NULL DEFAULT false,
  pin_hash text,
  pin_length smallint CHECK (pin_length IS NULL OR (pin_length BETWEEN 4 AND 8)),
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until timestamptz,
  pin_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.7 Blocked Users
CREATE TABLE IF NOT EXISTS public.blocked_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id),
  CONSTRAINT blocked_users_no_self_chk CHECK (blocker_id <> blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_blocked_users_blocker ON public.blocked_users (blocker_id);
CREATE INDEX IF NOT EXISTS idx_blocked_users_blocked ON public.blocked_users (blocked_id);

-- 2.8 Suspended Users
CREATE TABLE IF NOT EXISTS public.suspended_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  suspended_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text NOT NULL,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_suspended_users_active
  ON public.suspended_users (user_id, is_active);

-- ============================================================================
-- 3. ADMINISTRATION TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  display_name text NOT NULL,
  description text,
  rank integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_role_permissions (
  admin_role_id uuid NOT NULL REFERENCES public.admin_roles(id) ON DELETE CASCADE,
  admin_permission_id uuid NOT NULL REFERENCES public.admin_permissions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (admin_role_id, admin_permission_id)
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_role_id uuid NOT NULL REFERENCES public.admin_roles(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_users_active
  ON public.admin_users (user_id, is_active);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text,
  target_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_admin
  ON public.admin_activity_logs (admin_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created
  ON public.admin_activity_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.moderation_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL
    CHECK (target_type IN ('reel', 'comment', 'reply', 'user', 'message', 'video', 'audio')),
  target_id uuid NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_review', 'action_taken', 'dismissed')),
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_moderation_reports_status
  ON public.moderation_reports (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.maintenance_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  is_maintenance_mode boolean NOT NULL DEFAULT false,
  title_en text NOT NULL DEFAULT 'Scheduled Maintenance',
  title_ha text DEFAULT 'Gyaran Tsari',
  title_ar text DEFAULT 'صيانة مجدولة',
  message_en text NOT NULL DEFAULT 'Hanyar Tsira is currently undergoing maintenance. Please check back shortly.',
  message_ha text DEFAULT 'Hanyar Tsira tana cikin gyara a halin yanzu. Da fatan za a sake dubawa nan ba da jimawa ba.',
  message_ar text DEFAULT 'منصة هانير تسيرا قيد الصيانة حالياً. يرجى المحاولة مرة أخرى قريباً.',
  estimated_return_at timestamptz,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  is_public boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en text NOT NULL,
  title_ha text,
  title_ar text,
  body_en text NOT NULL,
  body_ha text,
  body_ar text,
  target_audience text NOT NULL DEFAULT 'all'
    CHECK (target_audience IN ('all', 'verified', 'language_en', 'language_ha', 'language_ar')),
  action_url text,
  sent_count integer NOT NULL DEFAULT 0 CHECK (sent_count >= 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'sent', 'failed')),
  scheduled_for timestamptz,
  sent_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. ISLAMIC CMS TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ha text,
  name_ar text,
  description_en text,
  description_ha text,
  description_ar text,
  icon_name text,
  cover_image_url text,
  content_scope text NOT NULL DEFAULT 'all'
    CHECK (content_scope IN ('all', 'audio', 'video', 'reel', 'scholar')),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_categories_active_sort
  ON public.categories (is_active, sort_order);

CREATE TABLE IF NOT EXISTS public.scholars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title_prefix text,
  full_name text NOT NULL,
  profile_image_url text,
  banner_image_url text,
  short_description text,
  biography text,
  biography_ha text,
  biography_ar text,
  country text,
  languages text[] NOT NULL DEFAULT ARRAY['ha', 'en']::text[],
  is_verified boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  audios_count integer NOT NULL DEFAULT 0 CHECK (audios_count >= 0),
  videos_count integer NOT NULL DEFAULT 0 CHECK (videos_count >= 0),
  followers_count integer NOT NULL DEFAULT 0 CHECK (followers_count >= 0),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scholars_full_name_trgm
  ON public.scholars USING gin (full_name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_scholars_featured
  ON public.scholars (is_published, is_featured, created_at DESC);

CREATE TABLE IF NOT EXISTS public.scholar_profiles (
  scholar_id uuid PRIMARY KEY REFERENCES public.scholars(id) ON DELETE CASCADE,
  specializations text[] NOT NULL DEFAULT '{}'::text[],
  institution text,
  website_url text,
  youtube_url text,
  facebook_url text,
  x_url text,
  contact_email text,
  featured_quote text,
  featured_quote_ha text,
  featured_quote_ar text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scholar_id uuid REFERENCES public.scholars(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  title text NOT NULL,
  title_ha text,
  title_ar text,
  description text,
  audio_url text NOT NULL,
  cover_image_url text,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  file_size_bytes bigint CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  language text NOT NULL DEFAULT 'ha'
    CHECK (language IN ('en', 'ha', 'ar', 'other')),
  is_featured boolean NOT NULL DEFAULT false,
  is_downloadable boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT true,
  plays_count bigint NOT NULL DEFAULT 0 CHECK (plays_count >= 0),
  likes_count bigint NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  bookmarks_count bigint NOT NULL DEFAULT 0 CHECK (bookmarks_count >= 0),
  published_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audios_scholar ON public.audios (scholar_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_audios_category ON public.audios (category_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_audios_featured ON public.audios (is_published, is_featured, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_audios_title_trgm ON public.audios USING gin (title extensions.gin_trgm_ops);

CREATE TABLE IF NOT EXISTS public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scholar_id uuid REFERENCES public.scholars(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  title text NOT NULL,
  title_ha text,
  title_ar text,
  description text,
  video_url text NOT NULL,
  thumbnail_url text,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  resolution text DEFAULT 'HD',
  file_size_bytes bigint CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  language text NOT NULL DEFAULT 'ha'
    CHECK (language IN ('en', 'ha', 'ar', 'other')),
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  views_count bigint NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  likes_count bigint NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count bigint NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  bookmarks_count bigint NOT NULL DEFAULT 0 CHECK (bookmarks_count >= 0),
  published_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_videos_scholar ON public.videos (scholar_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_category ON public.videos (category_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_featured ON public.videos (is_published, is_featured, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_title_trgm ON public.videos USING gin (title extensions.gin_trgm_ops);

CREATE TABLE IF NOT EXISTS public.playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  scholar_id uuid REFERENCES public.scholars(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  title text NOT NULL,
  title_ha text,
  title_ar text,
  description text,
  cover_image_url text,
  media_type text NOT NULL DEFAULT 'audio'
    CHECK (media_type IN ('audio', 'video', 'mixed')),
  is_official boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  items_count integer NOT NULL DEFAULT 0 CHECK (items_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_playlists_owner ON public.playlists (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_playlists_public ON public.playlists (is_public, is_featured, created_at DESC);

CREATE TABLE IF NOT EXISTS public.playlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id uuid NOT NULL REFERENCES public.playlists(id) ON DELETE CASCADE,
  audio_id uuid REFERENCES public.audios(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT playlist_items_single_media_chk CHECK (
    (audio_id IS NOT NULL AND video_id IS NULL) OR
    (audio_id IS NULL AND video_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_playlist_items_unique_audio
  ON public.playlist_items (playlist_id, audio_id) WHERE audio_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_playlist_items_unique_video
  ON public.playlist_items (playlist_id, video_id) WHERE video_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_playlist_items_order
  ON public.playlist_items (playlist_id, position);

CREATE TABLE IF NOT EXISTS public.homepage_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en text NOT NULL,
  title_ha text,
  title_ar text,
  subtitle_en text,
  subtitle_ha text,
  subtitle_ar text,
  cta_label_en text,
  cta_label_ha text,
  cta_label_ar text,
  cta_url text,
  image_url text NOT NULL,
  target_type text CHECK (target_type IN ('url', 'audio', 'video', 'reel', 'scholar', 'playlist')),
  target_id uuid,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_homepage_banners_active
  ON public.homepage_banners (is_active, sort_order);

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en text NOT NULL,
  title_ha text,
  title_ar text,
  body_en text NOT NULL,
  body_ha text,
  body_ar text,
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  action_url text,
  is_pinned boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active
  ON public.announcements (is_active, is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.media_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('audio', 'video')),
  audio_id uuid REFERENCES public.audios(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_favorites_single_target_chk CHECK (
    (media_type = 'audio' AND audio_id IS NOT NULL AND video_id IS NULL) OR
    (media_type = 'video' AND video_id IS NOT NULL AND audio_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_media_favorites_audio
  ON public.media_favorites (user_id, audio_id) WHERE audio_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_media_favorites_video
  ON public.media_favorites (user_id, video_id) WHERE video_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.media_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_type text NOT NULL CHECK (media_type IN ('audio', 'video')),
  audio_id uuid REFERENCES public.audios(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_comment_id uuid REFERENCES public.media_comments(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_comments_single_target_chk CHECK (
    (media_type = 'audio' AND audio_id IS NOT NULL AND video_id IS NULL) OR
    (media_type = 'video' AND video_id IS NOT NULL AND audio_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.recently_played (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('audio', 'video')),
  audio_id uuid REFERENCES public.audios(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  progress_seconds integer NOT NULL DEFAULT 0 CHECK (progress_seconds >= 0),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  last_played_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recently_played_single_target_chk CHECK (
    (media_type = 'audio' AND audio_id IS NOT NULL AND video_id IS NULL) OR
    (media_type = 'video' AND video_id IS NOT NULL AND audio_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_recently_played_audio
  ON public.recently_played (user_id, audio_id) WHERE audio_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_recently_played_video
  ON public.recently_played (user_id, video_id) WHERE video_id IS NOT NULL;

-- ============================================================================
-- 5. REELS SYSTEM TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scholar_id uuid REFERENCES public.scholars(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  caption text,
  video_url text NOT NULL,
  thumbnail_url text,
  audio_title text DEFAULT 'Original Audio',
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  aspect_ratio text DEFAULT '9:16',
  visibility text NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'followers', 'private')),
  status text NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'hidden', 'removed', 'under_review')),
  allow_comments boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  views_count bigint NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  likes_count bigint NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count bigint NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  bookmarks_count bigint NOT NULL DEFAULT 0 CHECK (bookmarks_count >= 0),
  shares_count bigint NOT NULL DEFAULT 0 CHECK (shares_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reels_feed ON public.reels (status, visibility, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reels_author ON public.reels (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reels_trending ON public.reels (status, visibility, likes_count DESC, views_count DESC);
CREATE INDEX IF NOT EXISTS idx_reels_caption_trgm ON public.reels USING gin (caption extensions.gin_trgm_ops);

CREATE TABLE IF NOT EXISTS public.reel_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reel_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_reel_likes_user ON public.reel_likes (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reel_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  likes_count integer NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  replies_count integer NOT NULL DEFAULT 0 CHECK (replies_count >= 0),
  is_pinned boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reel_comments_reel ON public.reel_comments (reel_id, is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.comment_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.reel_comments(id) ON DELETE CASCADE,
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reply_to_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  content text NOT NULL,
  likes_count integer NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comment_replies_comment ON public.comment_replies (comment_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('reel', 'audio', 'video')),
  reel_id uuid REFERENCES public.reels(id) ON DELETE CASCADE,
  audio_id uuid REFERENCES public.audios(id) ON DELETE CASCADE,
  video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookmarks_single_target_chk CHECK (
    (item_type = 'reel' AND reel_id IS NOT NULL AND audio_id IS NULL AND video_id IS NULL) OR
    (item_type = 'audio' AND audio_id IS NOT NULL AND reel_id IS NULL AND video_id IS NULL) OR
    (item_type = 'video' AND video_id IS NOT NULL AND reel_id IS NULL AND audio_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_user_reel
  ON public.bookmarks (user_id, reel_id) WHERE reel_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_user_audio
  ON public.bookmarks (user_id, audio_id) WHERE audio_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmarks_user_video
  ON public.bookmarks (user_id, video_id) WHERE video_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookmarks_user_created
  ON public.bookmarks (user_id, item_type, created_at DESC);

CREATE TABLE IF NOT EXISTS public.hashtags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tag text NOT NULL UNIQUE CHECK (tag ~ '^[a-z0-9_\u0600-\u06FF]+$'),
  usage_count bigint NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  is_trending boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reel_hashtags (
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  hashtag_id uuid NOT NULL REFERENCES public.hashtags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reel_id, hashtag_id)
);

CREATE INDEX IF NOT EXISTS idx_reel_hashtags_tag ON public.reel_hashtags (hashtag_id, reel_id);

CREATE TABLE IF NOT EXISTS public.reel_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  viewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  session_hash text,
  watch_duration_seconds integer NOT NULL DEFAULT 0 CHECK (watch_duration_seconds >= 0),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reel_views_reel ON public.reel_views (reel_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reel_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reel_id, reporter_id)
);

CREATE TABLE IF NOT EXISTS public.reel_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  caption text,
  video_url text,
  thumbnail_url text,
  audio_title text,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  hashtags text[] NOT NULL DEFAULT '{}'::text[],
  visibility text NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'followers', 'private')),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reel_drafts_user ON public.reel_drafts (user_id, updated_at DESC);

-- ============================================================================
-- 6. SOCIAL SYSTEM TABLES & VIEWS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.followers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, follower_id),
  CONSTRAINT followers_no_self_chk CHECK (user_id <> follower_id)
);

CREATE INDEX IF NOT EXISTS idx_followers_user ON public.followers (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_followers_follower ON public.followers (follower_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.scholar_followers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scholar_id uuid NOT NULL REFERENCES public.scholars(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scholar_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_scholar_followers_user ON public.scholar_followers (user_id);

CREATE OR REPLACE VIEW public.following
WITH (security_invoker = true) AS
SELECT
  id,
  follower_id AS user_id,
  user_id AS following_id,
  created_at
FROM public.followers;

CREATE OR REPLACE VIEW public.user_profiles
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.username,
  p.full_name,
  p.avatar_url,
  p.cover_url,
  p.bio,
  p.location,
  p.website_url,
  p.is_verified,
  p.followers_count,
  p.following_count,
  p.likes_count,
  p.reels_count,
  p.is_suspended,
  p.created_at,
  COALESCE(ups.is_private_account, false) AS is_private_account,
  COALESCE(ups.allow_direct_messages, 'everyone') AS allow_direct_messages,
  COALESCE(ups.show_liked_reels, true) AS show_liked_reels,
  COALESCE(ups.show_following_list, true) AS show_following_list
FROM public.profiles p
LEFT JOIN public.user_privacy_settings ups ON ups.user_id = p.id;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL
    CHECK (type IN ('like', 'comment', 'reply', 'follow', 'message', 'announcement', 'broadcast', 'moderation', 'system')),
  title text NOT NULL,
  body text,
  entity_type text,
  entity_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_type text NOT NULL,
  entity_type text,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_activity_user
  ON public.user_activity (user_id, created_at DESC);

-- ============================================================================
-- 7. MESSAGING TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_group boolean NOT NULL DEFAULT false,
  title text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_message_at timestamptz,
  last_message_preview text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversations_last_msg
  ON public.conversations (last_message_at DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS public.conversation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  is_muted boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  last_read_at timestamptz,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conv_participants_user
  ON public.conversation_participants (user_id, conversation_id);

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text,
  message_type text NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'image', 'audio', 'video', 'file', 'reel_share')),
  shared_reel_id uuid REFERENCES public.reels(id) ON DELETE SET NULL,
  reply_to_message_id uuid REFERENCES public.direct_messages(id) ON DELETE SET NULL,
  is_edited boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_direct_messages_conv
  ON public.direct_messages (conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.message_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.direct_messages(id) ON DELETE CASCADE,
  file_url text NOT NULL,
  file_name text,
  mime_type text,
  file_size_bytes bigint CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  width integer,
  height integer,
  duration_seconds integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_message_attachments_msg
  ON public.message_attachments (message_id);

CREATE TABLE IF NOT EXISTS public.message_read_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.direct_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_read_status_user
  ON public.message_read_status (user_id, message_id);

-- ============================================================================
-- 8. SECURITY & AUTHORIZATION HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = p_user_id
      AND au.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(
  p_permission text,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    JOIN public.admin_roles ar ON ar.id = au.admin_role_id
    LEFT JOIN public.admin_role_permissions arp ON arp.admin_role_id = ar.id
    LEFT JOIN public.admin_permissions ap ON ap.id = arp.admin_permission_id
    WHERE au.user_id = p_user_id
      AND au.is_active = true
      AND (ar.name = 'super_admin' OR ap.code = p_permission)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_user_suspended(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT p.is_suspended
        AND (p.suspended_until IS NULL OR p.suspended_until > now())
      FROM public.profiles p
      WHERE p.id = p_user_id
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_blocked_between(p_user_a uuid, p_user_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blocked_users b
    WHERE (b.blocker_id = p_user_a AND b.blocked_id = p_user_b)
       OR (b.blocker_id = p_user_b AND b.blocked_id = p_user_a)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_participants cp
    WHERE cp.conversation_id = p_conversation_id
      AND cp.user_id = p_user_id
  );
$$;

-- ============================================================================
-- 9. AUTHENTICATION & COUNTER AUTOMATION TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_name text;
  v_base_username text;
  v_candidate text;
  v_suffix integer := 0;
  v_default_role_id uuid;
BEGIN
  v_raw_name := COALESCE(
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'name',
    split_part(COALESCE(NEW.email, 'user'), '@', 1),
    'user'
  );

  v_base_username := regexp_replace(lower(v_raw_name), '[^a-z0-9_]+', '_', 'g');
  v_base_username := trim(both '_' from v_base_username);
  IF length(v_base_username) < 3 THEN
    v_base_username := 'user_' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  END IF;
  v_base_username := left(v_base_username, 22);

  v_candidate := v_base_username;
  WHILE EXISTS (SELECT 1 FROM public.usernames u WHERE u.username = v_candidate)
     OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.username = v_candidate) LOOP
    v_suffix := v_suffix + 1;
    v_candidate := left(v_base_username, 22) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 4) || CASE WHEN v_suffix > 1 THEN v_suffix::text ELSE '' END;
  END LOOP;

  INSERT INTO public.profiles (
    id, username, full_name, avatar_url
  )
  VALUES (
    NEW.id,
    v_candidate,
    v_raw_name,
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.usernames (username, user_id)
  VALUES (v_candidate, NEW.id)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.user_privacy_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_security_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO v_default_role_id FROM public.user_roles WHERE name = 'user' LIMIT 1;
  IF v_default_role_id IS NOT NULL THEN
    INSERT INTO public.user_role_assignments (user_id, role_id)
    VALUES (NEW.id, v_default_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.sync_profile_username()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.username IS DISTINCT FROM OLD.username THEN
    IF OLD.username IS NOT NULL THEN
      DELETE FROM public.usernames WHERE user_id = NEW.id AND username = OLD.username;
    END IF;
    IF NEW.username IS NOT NULL THEN
      INSERT INTO public.usernames (username, user_id)
      VALUES (NEW.username, NEW.id)
      ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username, updated_at = now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_sync_username ON public.profiles;
CREATE TRIGGER trg_profiles_sync_username
  AFTER UPDATE OF username ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_username();

CREATE OR REPLACE FUNCTION public.sync_user_suspension()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_active THEN
    UPDATE public.profiles
    SET is_suspended = true,
        suspended_reason = NEW.reason,
        suspended_until = NEW.expires_at,
        updated_at = now()
    WHERE id = NEW.user_id;
  ELSE
    UPDATE public.profiles
    SET is_suspended = EXISTS (
          SELECT 1 FROM public.suspended_users s
          WHERE s.user_id = NEW.user_id AND s.is_active = true AND s.id <> NEW.id
        ),
        suspended_reason = NULL,
        suspended_until = NULL,
        updated_at = now()
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_suspended_users_sync ON public.suspended_users;
CREATE TRIGGER trg_suspended_users_sync
  AFTER INSERT OR UPDATE ON public.suspended_users
  FOR EACH ROW EXECUTE FUNCTION public.sync_user_suspension();

CREATE OR REPLACE FUNCTION public.trg_fn_reels_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET reels_count = reels_count + 1 WHERE id = NEW.author_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles SET reels_count = GREATEST(0, reels_count - 1) WHERE id = OLD.author_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_reels_count ON public.reels;
CREATE TRIGGER trg_reels_count
  AFTER INSERT OR DELETE ON public.reels
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_reels_count();

CREATE OR REPLACE FUNCTION public.trg_fn_reel_likes_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_author_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.reels SET likes_count = likes_count + 1 WHERE id = NEW.reel_id RETURNING author_id INTO v_author_id;
    IF v_author_id IS NOT NULL THEN
      UPDATE public.profiles SET likes_count = likes_count + 1 WHERE id = v_author_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.reels SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.reel_id RETURNING author_id INTO v_author_id;
    IF v_author_id IS NOT NULL THEN
      UPDATE public.profiles SET likes_count = GREATEST(0, likes_count - 1) WHERE id = v_author_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_reel_likes_count ON public.reel_likes;
CREATE TRIGGER trg_reel_likes_count
  AFTER INSERT OR DELETE ON public.reel_likes
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_reel_likes_count();

CREATE OR REPLACE FUNCTION public.trg_fn_reel_comments_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.reels SET comments_count = comments_count + 1 WHERE id = NEW.reel_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.reels SET comments_count = GREATEST(0, comments_count - 1) WHERE id = OLD.reel_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_reel_comments_count ON public.reel_comments;
CREATE TRIGGER trg_reel_comments_count
  AFTER INSERT OR DELETE ON public.reel_comments
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_reel_comments_count();

CREATE OR REPLACE FUNCTION public.trg_fn_comment_replies_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.reel_comments SET replies_count = replies_count + 1 WHERE id = NEW.comment_id;
    UPDATE public.reels SET comments_count = comments_count + 1 WHERE id = NEW.reel_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.reel_comments SET replies_count = GREATEST(0, replies_count - 1) WHERE id = OLD.comment_id;
    UPDATE public.reels SET comments_count = GREATEST(0, comments_count - 1) WHERE id = OLD.reel_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_comment_replies_count ON public.comment_replies;
CREATE TRIGGER trg_comment_replies_count
  AFTER INSERT OR DELETE ON public.comment_replies
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_comment_replies_count();

CREATE OR REPLACE FUNCTION public.trg_fn_bookmarks_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.reel_id IS NOT NULL THEN UPDATE public.reels SET bookmarks_count = bookmarks_count + 1 WHERE id = NEW.reel_id; END IF;
    IF NEW.audio_id IS NOT NULL THEN UPDATE public.audios SET bookmarks_count = bookmarks_count + 1 WHERE id = NEW.audio_id; END IF;
    IF NEW.video_id IS NOT NULL THEN UPDATE public.videos SET bookmarks_count = bookmarks_count + 1 WHERE id = NEW.video_id; END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.reel_id IS NOT NULL THEN UPDATE public.reels SET bookmarks_count = GREATEST(0, bookmarks_count - 1) WHERE id = OLD.reel_id; END IF;
    IF OLD.audio_id IS NOT NULL THEN UPDATE public.audios SET bookmarks_count = GREATEST(0, bookmarks_count - 1) WHERE id = OLD.audio_id; END IF;
    IF OLD.video_id IS NOT NULL THEN UPDATE public.videos SET bookmarks_count = GREATEST(0, bookmarks_count - 1) WHERE id = OLD.video_id; END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_bookmarks_count ON public.bookmarks;
CREATE TRIGGER trg_bookmarks_count
  AFTER INSERT OR DELETE ON public.bookmarks
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_bookmarks_count();

CREATE OR REPLACE FUNCTION public.trg_fn_followers_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET followers_count = followers_count + 1 WHERE id = NEW.user_id;
    UPDATE public.profiles SET following_count = following_count + 1 WHERE id = NEW.follower_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles SET followers_count = GREATEST(0, followers_count - 1) WHERE id = OLD.user_id;
    UPDATE public.profiles SET following_count = GREATEST(0, following_count - 1) WHERE id = OLD.follower_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_followers_count ON public.followers;
CREATE TRIGGER trg_followers_count
  AFTER INSERT OR DELETE ON public.followers
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_followers_count();

CREATE OR REPLACE FUNCTION public.trg_fn_scholar_followers_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.scholars SET followers_count = followers_count + 1 WHERE id = NEW.scholar_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.scholars SET followers_count = GREATEST(0, followers_count - 1) WHERE id = OLD.scholar_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_scholar_followers_count ON public.scholar_followers;
CREATE TRIGGER trg_scholar_followers_count
  AFTER INSERT OR DELETE ON public.scholar_followers
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_scholar_followers_count();

CREATE OR REPLACE FUNCTION public.trg_fn_scholar_media_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'audios' THEN
    IF TG_OP = 'INSERT' AND NEW.scholar_id IS NOT NULL THEN
      UPDATE public.scholars SET audios_count = audios_count + 1 WHERE id = NEW.scholar_id;
    ELSIF TG_OP = 'DELETE' AND OLD.scholar_id IS NOT NULL THEN
      UPDATE public.scholars SET audios_count = GREATEST(0, audios_count - 1) WHERE id = OLD.scholar_id;
    END IF;
  ELSIF TG_TABLE_NAME = 'videos' THEN
    IF TG_OP = 'INSERT' AND NEW.scholar_id IS NOT NULL THEN
      UPDATE public.scholars SET videos_count = videos_count + 1 WHERE id = NEW.scholar_id;
    ELSIF TG_OP = 'DELETE' AND OLD.scholar_id IS NOT NULL THEN
      UPDATE public.scholars SET videos_count = GREATEST(0, videos_count - 1) WHERE id = OLD.scholar_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_scholar_audios_count ON public.audios;
CREATE TRIGGER trg_scholar_audios_count
  AFTER INSERT OR DELETE ON public.audios
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_scholar_media_count();

DROP TRIGGER IF EXISTS trg_scholar_videos_count ON public.videos;
CREATE TRIGGER trg_scholar_videos_count
  AFTER INSERT OR DELETE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_scholar_media_count();

CREATE OR REPLACE FUNCTION public.trg_fn_playlist_items_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.playlists SET items_count = items_count + 1 WHERE id = NEW.playlist_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.playlists SET items_count = GREATEST(0, items_count - 1) WHERE id = OLD.playlist_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_playlist_items_count ON public.playlist_items;
CREATE TRIGGER trg_playlist_items_count
  AFTER INSERT OR DELETE ON public.playlist_items
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_playlist_items_count();

CREATE OR REPLACE FUNCTION public.trg_fn_hashtag_usage_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.hashtags SET usage_count = usage_count + 1 WHERE id = NEW.hashtag_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.hashtags SET usage_count = GREATEST(0, usage_count - 1) WHERE id = OLD.hashtag_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_hashtag_usage_count ON public.reel_hashtags;
CREATE TRIGGER trg_hashtag_usage_count
  AFTER INSERT OR DELETE ON public.reel_hashtags
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_hashtag_usage_count();

CREATE OR REPLACE FUNCTION public.trg_fn_conversation_last_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at,
      last_message_preview = CASE
        WHEN NEW.is_deleted THEN '[Message deleted]'
        WHEN NEW.message_type <> 'text' AND COALESCE(NEW.body, '') = '' THEN '[' || initcap(NEW.message_type) || ']'
        ELSE left(COALESCE(NEW.body, ''), 120)
      END,
      updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_direct_messages_conv_preview ON public.direct_messages;
CREATE TRIGGER trg_direct_messages_conv_preview
  AFTER INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_conversation_last_message();

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'usernames', 'user_roles', 'user_permission_overrides',
    'user_privacy_settings', 'user_security_settings', 'suspended_users',
    'admin_roles', 'admin_users', 'moderation_reports', 'maintenance_settings',
    'application_settings', 'notification_broadcasts', 'categories', 'scholars',
    'scholar_profiles', 'audios', 'videos', 'playlists', 'homepage_banners',
    'announcements', 'media_comments', 'reels', 'reel_comments', 'comment_replies',
    'hashtags', 'reel_reports', 'reel_drafts', 'conversations', 'direct_messages'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- 10. APPLICATION RPC FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_application_pin(p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_pin IS NULL OR p_pin !~ '^\d{4,8}$' THEN
    RAISE EXCEPTION 'PIN must be 4 to 8 digits';
  END IF;

  INSERT INTO public.user_security_settings (
    user_id, pin_enabled, pin_hash, pin_length, failed_attempts, locked_until, pin_updated_at
  )
  VALUES (
    v_uid,
    true,
    extensions.crypt(p_pin, extensions.gen_salt('bf', 10)),
    length(p_pin)::smallint,
    0,
    NULL,
    now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    pin_enabled = true,
    pin_hash = EXCLUDED.pin_hash,
    pin_length = EXCLUDED.pin_length,
    failed_attempts = 0,
    locked_until = NULL,
    pin_updated_at = now(),
    updated_at = now();

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_application_pin(p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_rec public.user_security_settings%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_rec FROM public.user_security_settings WHERE user_id = v_uid;

  IF NOT FOUND OR NOT v_rec.pin_enabled OR v_rec.pin_hash IS NULL THEN
    RETURN jsonb_build_object('valid', true, 'pin_enabled', false);
  END IF;

  IF v_rec.locked_until IS NOT NULL AND v_rec.locked_until > now() THEN
    RETURN jsonb_build_object('valid', false, 'locked', true, 'locked_until', v_rec.locked_until);
  END IF;

  IF extensions.crypt(COALESCE(p_pin, ''), v_rec.pin_hash) = v_rec.pin_hash THEN
    UPDATE public.user_security_settings
    SET failed_attempts = 0, locked_until = NULL, updated_at = now()
    WHERE user_id = v_uid;
    RETURN jsonb_build_object('valid', true, 'locked', false);
  ELSE
    UPDATE public.user_security_settings
    SET failed_attempts = failed_attempts + 1,
        locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '15 minutes' ELSE NULL END,
        updated_at = now()
    WHERE user_id = v_uid
    RETURNING * INTO v_rec;

    RETURN jsonb_build_object(
      'valid', false,
      'locked', (v_rec.locked_until IS NOT NULL AND v_rec.locked_until > now()),
      'locked_until', v_rec.locked_until,
      'attempts_remaining', GREATEST(0, 5 - v_rec.failed_attempts)
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.disable_application_pin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.user_security_settings
  SET pin_enabled = false,
      pin_hash = NULL,
      pin_length = NULL,
      failed_attempts = 0,
      locked_until = NULL,
      pin_updated_at = now(),
      updated_at = now()
  WHERE user_id = v_uid;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_media_counter(
  p_entity_type text,
  p_entity_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_entity_type = 'audio' THEN
    UPDATE public.audios SET plays_count = plays_count + 1 WHERE id = p_entity_id;
  ELSIF p_entity_type = 'video' THEN
    UPDATE public.videos SET views_count = views_count + 1 WHERE id = p_entity_id;
  ELSIF p_entity_type = 'reel' THEN
    UPDATE public.reels SET views_count = views_count + 1 WHERE id = p_entity_id;
  ELSIF p_entity_type = 'reel_share' THEN
    UPDATE public.reels SET shares_count = shares_count + 1 WHERE id = p_entity_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  RETURN jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'total_scholars', (SELECT count(*) FROM public.scholars),
    'total_videos', (SELECT count(*) FROM public.videos),
    'total_audios', (SELECT count(*) FROM public.audios),
    'total_reels', (SELECT count(*) FROM public.reels),
    'total_likes', (
      COALESCE((SELECT sum(likes_count) FROM public.reels), 0) +
      COALESCE((SELECT sum(likes_count) FROM public.videos), 0) +
      COALESCE((SELECT sum(likes_count) FROM public.audios), 0)
    ),
    'pending_reports', (
      (SELECT count(*) FROM public.moderation_reports WHERE status = 'pending') +
      (SELECT count(*) FROM public.reel_reports WHERE status = 'pending')
    ),
    'suspended_users', (SELECT count(*) FROM public.profiles WHERE is_suspended = true)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.send_notification_broadcast(p_broadcast_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_b public.notification_broadcasts%ROWTYPE;
  v_inserted integer := 0;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT * INTO v_b FROM public.notification_broadcasts WHERE id = p_broadcast_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Broadcast not found';
  END IF;

  INSERT INTO public.notifications (user_id, actor_id, type, title, body, entity_type, entity_id)
  SELECT
    p.id,
    auth.uid(),
    'broadcast',
    CASE
      WHEN p.preferred_language = 'ha' AND COALESCE(v_b.title_ha, '') <> '' THEN v_b.title_ha
      WHEN p.preferred_language = 'ar' AND COALESCE(v_b.title_ar, '') <> '' THEN v_b.title_ar
      ELSE v_b.title_en
    END,
    CASE
      WHEN p.preferred_language = 'ha' AND COALESCE(v_b.body_ha, '') <> '' THEN v_b.body_ha
      WHEN p.preferred_language = 'ar' AND COALESCE(v_b.body_ar, '') <> '' THEN v_b.body_ar
      ELSE v_b.body_en
    END,
    'broadcast',
    v_b.id
  FROM public.profiles p
  WHERE p.is_suspended = false
    AND (
      v_b.target_audience = 'all'
      OR (v_b.target_audience = 'verified' AND p.is_verified = true)
      OR (v_b.target_audience = 'language_en' AND p.preferred_language = 'en')
      OR (v_b.target_audience = 'language_ha' AND p.preferred_language = 'ha')
      OR (v_b.target_audience = 'language_ar' AND p.preferred_language = 'ar')
    );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  UPDATE public.notification_broadcasts
  SET status = 'sent', sent_count = v_inserted, sent_at = now(), updated_at = now()
  WHERE id = p_broadcast_id;

  INSERT INTO public.admin_activity_logs (admin_id, action, target_type, target_id, details)
  VALUES (
    auth.uid(),
    'send_notification_broadcast',
    'notification_broadcast',
    p_broadcast_id,
    jsonb_build_object('sent_count', v_inserted)
  );

  RETURN v_inserted;
END;
$$;

-- ============================================================================
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usernames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permission_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_security_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suspended_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scholars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scholar_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_played ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hashtags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_hashtags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scholar_followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_read_status ENABLE ROW LEVEL SECURITY;

-- 11.1 User Management Policies
CREATE POLICY "profiles_public_select" ON public.profiles
  FOR SELECT USING (true);
CREATE POLICY "profiles_self_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_self_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin(auth.uid()))
  WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      auth.uid() = id
      AND is_suspended = (SELECT p.is_suspended FROM public.profiles p WHERE p.id = auth.uid())
      AND is_verified = (SELECT p.is_verified FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

CREATE POLICY "usernames_public_select" ON public.usernames
  FOR SELECT USING (true);
CREATE POLICY "usernames_owner_or_admin_write" ON public.usernames
  FOR ALL USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "user_roles_select" ON public.user_roles
  FOR SELECT USING (true);
CREATE POLICY "user_roles_admin_write" ON public.user_roles
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "user_role_assignments_select" ON public.user_role_assignments
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "user_role_assignments_admin_write" ON public.user_role_assignments
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "user_permissions_select" ON public.user_permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "user_permissions_admin_write" ON public.user_permissions
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "user_role_permissions_select" ON public.user_role_permissions
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "user_role_permissions_admin_write" ON public.user_role_permissions
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "user_permission_overrides_select" ON public.user_permission_overrides
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "user_permission_overrides_admin_write" ON public.user_permission_overrides
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "user_privacy_settings_read" ON public.user_privacy_settings
  FOR SELECT USING (true);
CREATE POLICY "user_privacy_settings_write" ON public.user_privacy_settings
  FOR ALL USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "user_security_settings_owner_select" ON public.user_security_settings
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "user_security_settings_owner_insert" ON public.user_security_settings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "blocked_users_owner_rw" ON public.blocked_users
  FOR ALL USING (auth.uid() = blocker_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = blocker_id AND NOT public.is_user_suspended(auth.uid()));

CREATE POLICY "suspended_users_select" ON public.suspended_users
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "suspended_users_admin_write" ON public.suspended_users
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 11.2 Administration Policies
CREATE POLICY "admin_roles_select" ON public.admin_roles
  FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "admin_roles_write" ON public.admin_roles
  FOR ALL USING (public.has_admin_permission('manage_admins')) WITH CHECK (public.has_admin_permission('manage_admins'));

CREATE POLICY "admin_permissions_select" ON public.admin_permissions
  FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "admin_permissions_write" ON public.admin_permissions
  FOR ALL USING (public.has_admin_permission('manage_admins')) WITH CHECK (public.has_admin_permission('manage_admins'));

CREATE POLICY "admin_role_permissions_select" ON public.admin_role_permissions
  FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "admin_role_permissions_write" ON public.admin_role_permissions
  FOR ALL USING (public.has_admin_permission('manage_admins')) WITH CHECK (public.has_admin_permission('manage_admins'));

CREATE POLICY "admin_users_select" ON public.admin_users
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "admin_users_write" ON public.admin_users
  FOR ALL USING (public.has_admin_permission('manage_admins')) WITH CHECK (public.has_admin_permission('manage_admins'));

CREATE POLICY "admin_activity_logs_select" ON public.admin_activity_logs
  FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "admin_activity_logs_insert" ON public.admin_activity_logs
  FOR INSERT WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "moderation_reports_select" ON public.moderation_reports
  FOR SELECT USING (auth.uid() = reporter_id OR public.is_admin(auth.uid()));
CREATE POLICY "moderation_reports_insert" ON public.moderation_reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "moderation_reports_admin_update" ON public.moderation_reports
  FOR UPDATE USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "maintenance_settings_public_select" ON public.maintenance_settings
  FOR SELECT USING (true);
CREATE POLICY "maintenance_settings_admin_write" ON public.maintenance_settings
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "application_settings_select" ON public.application_settings
  FOR SELECT USING (is_public = true OR public.is_admin(auth.uid()));
CREATE POLICY "application_settings_admin_write" ON public.application_settings
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "notification_broadcasts_admin_rw" ON public.notification_broadcasts
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 11.3 Islamic CMS Policies
CREATE POLICY "categories_public_select" ON public.categories
  FOR SELECT USING (is_active = true OR public.is_admin(auth.uid()));
CREATE POLICY "categories_admin_write" ON public.categories
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "scholars_public_select" ON public.scholars
  FOR SELECT USING (is_published = true OR public.is_admin(auth.uid()));
CREATE POLICY "scholars_admin_write" ON public.scholars
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "scholar_profiles_public_select" ON public.scholar_profiles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.scholars s WHERE s.id = scholar_id AND s.is_published = true)
    OR public.is_admin(auth.uid())
  );
CREATE POLICY "scholar_profiles_admin_write" ON public.scholar_profiles
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "audios_public_select" ON public.audios
  FOR SELECT USING (is_published = true OR public.is_admin(auth.uid()));
CREATE POLICY "audios_admin_write" ON public.audios
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "videos_public_select" ON public.videos
  FOR SELECT USING (is_published = true OR public.is_admin(auth.uid()));
CREATE POLICY "videos_admin_write" ON public.videos
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "playlists_select" ON public.playlists
  FOR SELECT USING (is_public = true OR auth.uid() = owner_id OR public.is_admin(auth.uid()));
CREATE POLICY "playlists_insert" ON public.playlists
  FOR INSERT WITH CHECK (
    (auth.uid() = owner_id AND NOT public.is_user_suspended(auth.uid()) AND is_official = false)
    OR public.is_admin(auth.uid())
  );
CREATE POLICY "playlists_update" ON public.playlists
  FOR UPDATE USING (auth.uid() = owner_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = owner_id OR public.is_admin(auth.uid()));
CREATE POLICY "playlists_delete" ON public.playlists
  FOR DELETE USING (auth.uid() = owner_id OR public.is_admin(auth.uid()));

CREATE POLICY "playlist_items_select" ON public.playlist_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.playlists pl
      WHERE pl.id = playlist_id AND (pl.is_public = true OR pl.owner_id = auth.uid() OR public.is_admin(auth.uid()))
    )
  );
CREATE POLICY "playlist_items_write" ON public.playlist_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.playlists pl
      WHERE pl.id = playlist_id AND (pl.owner_id = auth.uid() OR public.is_admin(auth.uid()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.playlists pl
      WHERE pl.id = playlist_id AND (pl.owner_id = auth.uid() OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "homepage_banners_public_select" ON public.homepage_banners
  FOR SELECT USING (is_active = true OR public.is_admin(auth.uid()));
CREATE POLICY "homepage_banners_admin_write" ON public.homepage_banners
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "announcements_public_select" ON public.announcements
  FOR SELECT USING (is_active = true OR public.is_admin(auth.uid()));
CREATE POLICY "announcements_admin_write" ON public.announcements
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "media_favorites_owner_rw" ON public.media_favorites
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));

CREATE POLICY "media_comments_public_select" ON public.media_comments
  FOR SELECT USING (is_deleted = false OR auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "media_comments_auth_insert" ON public.media_comments
  FOR INSERT WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "media_comments_owner_update" ON public.media_comments
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "media_comments_owner_delete" ON public.media_comments
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "recently_played_owner_rw" ON public.recently_played
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 11.4 Reels System Policies
CREATE POLICY "reels_select" ON public.reels
  FOR SELECT USING (
    (
      status = 'published'
      AND NOT public.is_blocked_between(auth.uid(), author_id)
      AND (
        visibility = 'public'
        OR auth.uid() = author_id
        OR (
          visibility = 'followers'
          AND EXISTS (SELECT 1 FROM public.followers f WHERE f.user_id = author_id AND f.follower_id = auth.uid())
        )
      )
    )
    OR auth.uid() = author_id
    OR public.is_admin(auth.uid())
  );
CREATE POLICY "reels_auth_insert" ON public.reels
  FOR INSERT WITH CHECK (auth.uid() = author_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "reels_owner_or_admin_update" ON public.reels
  FOR UPDATE USING (auth.uid() = author_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = author_id OR public.is_admin(auth.uid()));
CREATE POLICY "reels_owner_or_admin_delete" ON public.reels
  FOR DELETE USING (auth.uid() = author_id OR public.is_admin(auth.uid()));

CREATE POLICY "reel_likes_public_select" ON public.reel_likes
  FOR SELECT USING (true);
CREATE POLICY "reel_likes_auth_insert" ON public.reel_likes
  FOR INSERT WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "reel_likes_owner_delete" ON public.reel_likes
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "reel_comments_public_select" ON public.reel_comments
  FOR SELECT USING (
    (is_deleted = false AND NOT public.is_blocked_between(auth.uid(), user_id))
    OR auth.uid() = user_id OR public.is_admin(auth.uid())
  );
CREATE POLICY "reel_comments_auth_insert" ON public.reel_comments
  FOR INSERT WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "reel_comments_owner_update" ON public.reel_comments
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "reel_comments_owner_delete" ON public.reel_comments
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "comment_replies_public_select" ON public.comment_replies
  FOR SELECT USING (
    (is_deleted = false AND NOT public.is_blocked_between(auth.uid(), user_id))
    OR auth.uid() = user_id OR public.is_admin(auth.uid())
  );
CREATE POLICY "comment_replies_auth_insert" ON public.comment_replies
  FOR INSERT WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "comment_replies_owner_update" ON public.comment_replies
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "comment_replies_owner_delete" ON public.comment_replies
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "bookmarks_owner_rw" ON public.bookmarks
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));

CREATE POLICY "hashtags_public_select" ON public.hashtags
  FOR SELECT USING (true);
CREATE POLICY "hashtags_auth_insert" ON public.hashtags
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "hashtags_admin_update" ON public.hashtags
  FOR UPDATE USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "reel_hashtags_public_select" ON public.reel_hashtags
  FOR SELECT USING (true);
CREATE POLICY "reel_hashtags_owner_write" ON public.reel_hashtags
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.reels r WHERE r.id = reel_id AND (r.author_id = auth.uid() OR public.is_admin(auth.uid())))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.reels r WHERE r.id = reel_id AND (r.author_id = auth.uid() OR public.is_admin(auth.uid())))
  );

CREATE POLICY "reel_views_insert" ON public.reel_views
  FOR INSERT WITH CHECK (viewer_id IS NULL OR auth.uid() = viewer_id);
CREATE POLICY "reel_views_owner_or_admin_select" ON public.reel_views
  FOR SELECT USING (
    auth.uid() = viewer_id OR public.is_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.reels r WHERE r.id = reel_id AND r.author_id = auth.uid())
  );

CREATE POLICY "reel_reports_select" ON public.reel_reports
  FOR SELECT USING (auth.uid() = reporter_id OR public.is_admin(auth.uid()));
CREATE POLICY "reel_reports_insert" ON public.reel_reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "reel_reports_admin_update" ON public.reel_reports
  FOR UPDATE USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "reel_drafts_owner_rw" ON public.reel_drafts
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));

-- 11.5 Social System Policies
CREATE POLICY "followers_public_select" ON public.followers
  FOR SELECT USING (true);
CREATE POLICY "followers_auth_insert" ON public.followers
  FOR INSERT WITH CHECK (
    auth.uid() = follower_id AND NOT public.is_user_suspended(auth.uid())
    AND NOT public.is_blocked_between(auth.uid(), user_id)
  );
CREATE POLICY "followers_owner_delete" ON public.followers
  FOR DELETE USING (auth.uid() = follower_id OR auth.uid() = user_id);

CREATE POLICY "scholar_followers_public_select" ON public.scholar_followers
  FOR SELECT USING (true);
CREATE POLICY "scholar_followers_owner_rw" ON public.scholar_followers
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));

CREATE POLICY "notifications_owner_select" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "notifications_owner_update" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notifications_insert" ON public.notifications
  FOR INSERT WITH CHECK (
    public.is_admin(auth.uid()) OR (auth.uid() = actor_id AND NOT public.is_user_suspended(auth.uid()))
  );
CREATE POLICY "notifications_owner_delete" ON public.notifications
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "user_activity_owner_select" ON public.user_activity
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "user_activity_owner_insert" ON public.user_activity
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 11.6 Messaging Policies
CREATE POLICY "conversations_member_select" ON public.conversations
  FOR SELECT USING (public.is_conversation_member(id, auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "conversations_auth_insert" ON public.conversations
  FOR INSERT WITH CHECK (auth.uid() = created_by AND NOT public.is_user_suspended(auth.uid()));
CREATE POLICY "conversations_member_update" ON public.conversations
  FOR UPDATE USING (public.is_conversation_member(id, auth.uid()));

CREATE POLICY "conv_participants_select" ON public.conversation_participants
  FOR SELECT USING (public.is_conversation_member(conversation_id, auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "conv_participants_insert" ON public.conversation_participants
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND NOT public.is_user_suspended(auth.uid())
    AND (
      auth.uid() = user_id
      OR EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND c.created_by = auth.uid())
      OR public.is_conversation_member(conversation_id, auth.uid())
    )
  );
CREATE POLICY "conv_participants_self_update" ON public.conversation_participants
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "conv_participants_self_delete" ON public.conversation_participants
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "direct_messages_member_select" ON public.direct_messages
  FOR SELECT USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "direct_messages_member_insert" ON public.direct_messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND NOT public.is_user_suspended(auth.uid())
    AND public.is_conversation_member(conversation_id, auth.uid())
  );
CREATE POLICY "direct_messages_sender_update" ON public.direct_messages
  FOR UPDATE USING (auth.uid() = sender_id) WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "message_attachments_member_select" ON public.message_attachments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.direct_messages dm
      WHERE dm.id = message_id AND public.is_conversation_member(dm.conversation_id, auth.uid())
    )
  );
CREATE POLICY "message_attachments_sender_insert" ON public.message_attachments
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.direct_messages dm WHERE dm.id = message_id AND dm.sender_id = auth.uid())
  );

CREATE POLICY "message_read_status_member_select" ON public.message_read_status
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.direct_messages dm
      WHERE dm.id = message_id AND public.is_conversation_member(dm.conversation_id, auth.uid())
    )
  );
CREATE POLICY "message_read_status_self_write" ON public.message_read_status
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.direct_messages dm
      WHERE dm.id = message_id AND public.is_conversation_member(dm.conversation_id, auth.uid())
    )
  );

-- ============================================================================
-- 12. STORAGE BUCKETS & POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, NULL, NULL),
  ('scholar-images', 'scholar-images', true, NULL, NULL),
  ('audio-files', 'audio-files', true, NULL, NULL),
  ('video-files', 'video-files', true, NULL, NULL),
  ('reel-videos', 'reel-videos', true, NULL, NULL),
  ('reel-thumbnails', 'reel-thumbnails', true, NULL, NULL),
  ('chat-attachments', 'chat-attachments', false, NULL, NULL),
  ('homepage-banners', 'homepage-banners', true, NULL, NULL)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
DECLARE pol text;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE 'ht_%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects;', pol);
  END LOOP;
END;
$$;

CREATE POLICY "ht_avatars_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "ht_avatars_owner_insert" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'avatars' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "ht_avatars_owner_update" ON storage.objects FOR UPDATE USING (
  bucket_id = 'avatars' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid()))
);
CREATE POLICY "ht_avatars_owner_delete" ON storage.objects FOR DELETE USING (
  bucket_id = 'avatars' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid()))
);

CREATE POLICY "ht_scholar_images_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'scholar-images');
CREATE POLICY "ht_scholar_images_admin_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'scholar-images' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_scholar_images_admin_update" ON storage.objects FOR UPDATE USING (bucket_id = 'scholar-images' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_scholar_images_admin_delete" ON storage.objects FOR DELETE USING (bucket_id = 'scholar-images' AND public.is_admin(auth.uid()));

CREATE POLICY "ht_audio_files_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'audio-files');
CREATE POLICY "ht_audio_files_admin_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'audio-files' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_audio_files_admin_update" ON storage.objects FOR UPDATE USING (bucket_id = 'audio-files' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_audio_files_admin_delete" ON storage.objects FOR DELETE USING (bucket_id = 'audio-files' AND public.is_admin(auth.uid()));

CREATE POLICY "ht_video_files_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'video-files');
CREATE POLICY "ht_video_files_admin_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'video-files' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_video_files_admin_update" ON storage.objects FOR UPDATE USING (bucket_id = 'video-files' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_video_files_admin_delete" ON storage.objects FOR DELETE USING (bucket_id = 'video-files' AND public.is_admin(auth.uid()));

CREATE POLICY "ht_reel_videos_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'reel-videos');
CREATE POLICY "ht_reel_videos_owner_insert" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'reel-videos' AND auth.role() = 'authenticated' AND NOT public.is_user_suspended(auth.uid())
  AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "ht_reel_videos_owner_update" ON storage.objects FOR UPDATE USING (
  bucket_id = 'reel-videos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid()))
);
CREATE POLICY "ht_reel_videos_owner_delete" ON storage.objects FOR DELETE USING (
  bucket_id = 'reel-videos' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid()))
);

CREATE POLICY "ht_reel_thumbnails_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'reel-thumbnails');
CREATE POLICY "ht_reel_thumbnails_owner_insert" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'reel-thumbnails' AND auth.role() = 'authenticated' AND NOT public.is_user_suspended(auth.uid())
  AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "ht_reel_thumbnails_owner_update" ON storage.objects FOR UPDATE USING (
  bucket_id = 'reel-thumbnails' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid()))
);
CREATE POLICY "ht_reel_thumbnails_owner_delete" ON storage.objects FOR DELETE USING (
  bucket_id = 'reel-thumbnails' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid()))
);

CREATE POLICY "ht_chat_attachments_member_read" ON storage.objects FOR SELECT USING (
  bucket_id = 'chat-attachments' AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
);
CREATE POLICY "ht_chat_attachments_member_insert" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'chat-attachments' AND auth.role() = 'authenticated' AND NOT public.is_user_suspended(auth.uid())
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
  AND (storage.foldername(name))[2] = auth.uid()::text
);
CREATE POLICY "ht_chat_attachments_owner_delete" ON storage.objects FOR DELETE USING (
  bucket_id = 'chat-attachments' AND ((storage.foldername(name))[2] = auth.uid()::text OR public.is_admin(auth.uid()))
);

CREATE POLICY "ht_homepage_banners_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'homepage-banners');
CREATE POLICY "ht_homepage_banners_admin_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'homepage-banners' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_homepage_banners_admin_update" ON storage.objects FOR UPDATE USING (bucket_id = 'homepage-banners' AND public.is_admin(auth.uid()));
CREATE POLICY "ht_homepage_banners_admin_delete" ON storage.objects FOR DELETE USING (bucket_id = 'homepage-banners' AND public.is_admin(auth.uid()));

-- ============================================================================
-- 13. REALTIME PUBLICATION CONFIGURATION
-- ============================================================================

DO $$
DECLARE tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'direct_messages', 'conversations', 'message_read_status',
      'notifications', 'maintenance_settings', 'announcements'
    ]
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;

-- ============================================================================
-- 14. INITIAL SYSTEM SEED DATA
-- ============================================================================

INSERT INTO public.user_roles (name, display_name, description, is_system)
VALUES
  ('user', 'Community Member', 'Standard authenticated member of Hanyar Tsira', true),
  ('verified_creator', 'Verified Creator', 'Verified Da''awah creator and contributor', true),
  ('moderator', 'Community Moderator', 'Can review reports and moderate community content', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.user_permissions (code, name, description)
VALUES
  ('like_content', 'Like Content', 'Like reels, videos, and audios'),
  ('comment_content', 'Comment & Reply', 'Post comments and replies on reels and videos'),
  ('upload_reel', 'Upload Reels', 'Publish short Da''awah reels and manage drafts'),
  ('direct_message', 'Direct Messaging', 'Send and receive direct messages and attachments'),
  ('bookmark_content', 'Bookmark Content', 'Save reels, audios, and videos')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.user_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.user_roles r
CROSS JOIN public.user_permissions p
WHERE r.name IN ('user', 'verified_creator')
ON CONFLICT DO NOTHING;

INSERT INTO public.admin_roles (name, display_name, description, rank)
VALUES
  ('super_admin', 'Super Administrator', 'Full platform, security, maintenance, and admin delegation access', 1),
  ('admin', 'Platform Administrator', 'Manage scholars, media library, banners, users, and broadcasts', 10),
  ('moderator', 'Content Moderator', 'Review moderation reports, hide violating reels, and manage suspensions', 20),
  ('content_editor', 'Content Editor', 'Upload and curate scholars, audios, videos, playlists, and banners', 30)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.admin_permissions (code, name, description)
VALUES
  ('manage_admins', 'Manage Administrators', 'Assign or revoke admin roles'),
  ('manage_users', 'Manage Users', 'Verify, suspend, or reinstate user accounts'),
  ('manage_cms', 'Manage Islamic CMS', 'Create, edit, and delete scholars, audios, videos, playlists, and banners'),
  ('moderate_content', 'Moderate Content', 'Review reports and remove or restore reels and comments'),
  ('send_broadcasts', 'Send Broadcasts', 'Publish platform-wide announcements and notification broadcasts'),
  ('manage_settings', 'Manage Settings', 'Toggle maintenance mode and edit application settings'),
  ('view_logs', 'View Audit Logs', 'Inspect admin activity logs')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.admin_role_permissions (admin_role_id, admin_permission_id)
SELECT ar.id, ap.id
FROM public.admin_roles ar
JOIN public.admin_permissions ap ON (
  ar.name = 'super_admin'
  OR (ar.name = 'admin' AND ap.code <> 'manage_admins')
  OR (ar.name = 'moderator' AND ap.code IN ('moderate_content', 'manage_users', 'view_logs'))
  OR (ar.name = 'content_editor' AND ap.code IN ('manage_cms'))
)
ON CONFLICT DO NOTHING;

INSERT INTO public.maintenance_settings (id, is_maintenance_mode)
VALUES (1, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.application_settings (key, value, description, is_public)
VALUES
  ('brand_name', '"HANYAR TSIRA"'::jsonb, 'Official platform name', true),
  ('brand_tagline', '"Guidance for a Better Life"'::jsonb, 'Official platform tagline', true),
  ('default_language', '"en"'::jsonb, 'Default UI language (en, ha, ar)', true),
  ('supported_languages', '["en", "ha", "ar"]'::jsonb, 'Enabled interface languages', true),
  ('playback_speeds', '[1.0, 1.25, 1.5, 2.0]'::jsonb, 'Supported audio and video playback speeds', true),
  ('allow_public_browsing', 'true'::jsonb, 'Allow guests to browse Home, Scholars, Audios, Videos, Reels, and Explore', true),
  ('max_reel_duration_seconds', '180'::jsonb, 'Maximum duration in seconds for uploaded reels', true)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.categories (slug, name_en, name_ha, name_ar, content_scope, sort_order)
VALUES
  ('tafsir', 'Tafsirul Qur''an', 'Tafsirin Alqur''ani', 'تفسير القرآن', 'all', 1),
  ('hadith', 'Hadith & Sunnah', 'Hadisi da Sunnah', 'الحديث والسنة', 'all', 2),
  ('aqeedah', 'Aqeedah & Tawheed', 'Aqida da Tauhidi', 'العقيدة والتوحيد', 'all', 3),
  ('fiqh', 'Fiqh & Worship', 'Fiqhu da Ibada', 'الفقه والعبادات', 'all', 4),
  ('seerah', 'Seerah & History', 'Sirah da Tarihi', 'السيرة والتاريخ', 'all', 5),
  ('akhlaq', 'Character & Tazkiyah', 'Kyawawan Halaye', 'الأخلاق والتزكية', 'all', 6),
  ('quran-recitation', 'Qur''an Recitation', 'Karatun Alqur''ani', 'تلاوة القرآن', 'audio', 7),
  ('family-youth', 'Family & Youth', 'Iyali da Matasa', 'الأسرة والشباب', 'all', 8)
ON CONFLICT (slug) DO NOTHING;

COMMIT;
