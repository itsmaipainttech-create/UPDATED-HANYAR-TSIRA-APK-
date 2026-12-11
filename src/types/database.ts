export type LanguageCode = 'en' | 'ha' | 'ar';
export type ThemePreference = 'dark' | 'light' | 'system';

export interface Profile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
  location: string | null;
  website_url: string | null;
  is_verified: boolean;
  preferred_language: LanguageCode;
  theme_preference: ThemePreference;
  followers_count: number;
  following_count: number;
  likes_count: number;
  reels_count: number;
  is_suspended: boolean;
  suspended_reason: string | null;
  suspended_until: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPrivacySettings {
  user_id: string;
  is_private_account: boolean;
  allow_direct_messages: 'everyone' | 'followers' | 'nobody';
  allow_comments_on_reels: 'everyone' | 'followers' | 'nobody';
  show_liked_reels: boolean;
  show_following_list: boolean;
  show_activity_status: boolean;
}

export interface UserSecuritySettings {
  user_id: string;
  pin_enabled: boolean;
  pin_length: number | null;
  failed_attempts: number;
  locked_until: string | null;
}

export interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_ha: string | null;
  name_ar: string | null;
  description_en: string | null;
  description_ha: string | null;
  description_ar: string | null;
  icon_name: string | null;
  cover_image_url: string | null;
  content_scope: 'all' | 'audio' | 'video' | 'reel' | 'scholar';
  sort_order: number;
  is_active: boolean;
}

export interface Scholar {
  id: string;
  slug: string;
  title_prefix: string | null;
  full_name: string;
  profile_image_url: string | null;
  banner_image_url: string | null;
  short_description: string | null;
  biography: string | null;
  biography_ha: string | null;
  biography_ar: string | null;
  country: string | null;
  languages: string[];
  is_verified: boolean;
  is_featured: boolean;
  is_published: boolean;
  audios_count: number;
  videos_count: number;
  followers_count: number;
  created_at: string;
}

export interface ScholarProfile {
  scholar_id: string;
  specializations: string[];
  institution: string | null;
  website_url: string | null;
  youtube_url: string | null;
  facebook_url: string | null;
  x_url: string | null;
  contact_email: string | null;
  featured_quote: string | null;
  featured_quote_ha: string | null;
  featured_quote_ar: string | null;
}

export interface AudioItem {
  id: string;
  scholar_id: string | null;
  category_id: string | null;
  title: string;
  title_ha: string | null;
  title_ar: string | null;
  description: string | null;
  audio_url: string;
  cover_image_url: string | null;
  duration_seconds: number;
  file_size_bytes: number | null;
  language: 'en' | 'ha' | 'ar' | 'other';
  is_featured: boolean;
  is_downloadable: boolean;
  is_published: boolean;
  plays_count: number;
  likes_count: number;
  bookmarks_count: number;
  published_at: string;
  scholar?: Scholar | null;
  category?: Category | null;
}

export interface VideoItem {
  id: string;
  scholar_id: string | null;
  category_id: string | null;
  title: string;
  title_ha: string | null;
  title_ar: string | null;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  duration_seconds: number;
  resolution: string | null;
  file_size_bytes: number | null;
  language: 'en' | 'ha' | 'ar' | 'other';
  is_featured: boolean;
  is_published: boolean;
  views_count: number;
  likes_count: number;
  comments_count: number;
  bookmarks_count: number;
  published_at: string;
  scholar?: Scholar | null;
  category?: Category | null;
}

export interface Playlist {
  id: string;
  owner_id: string | null;
  scholar_id: string | null;
  category_id: string | null;
  title: string;
  title_ha: string | null;
  title_ar: string | null;
  description: string | null;
  cover_image_url: string | null;
  media_type: 'audio' | 'video' | 'mixed';
  is_official: boolean;
  is_public: boolean;
  is_featured: boolean;
  items_count: number;
  created_at: string;
  scholar?: Scholar | null;
}

export interface HomepageBanner {
  id: string;
  title_en: string;
  title_ha: string | null;
  title_ar: string | null;
  subtitle_en: string | null;
  subtitle_ha: string | null;
  subtitle_ar: string | null;
  cta_label_en: string | null;
  cta_label_ha: string | null;
  cta_label_ar: string | null;
  cta_url: string | null;
  image_url: string;
  target_type: 'url' | 'audio' | 'video' | 'reel' | 'scholar' | 'playlist' | null;
  target_id: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Announcement {
  id: string;
  title_en: string;
  title_ha: string | null;
  title_ar: string | null;
  body_en: string;
  body_ha: string | null;
  body_ar: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  action_url: string | null;
  is_pinned: boolean;
  is_active: boolean;
  starts_at: string;
  expires_at: string | null;
}

export interface ReelItem {
  id: string;
  author_id: string;
  scholar_id: string | null;
  category_id: string | null;
  caption: string | null;
  video_url: string;
  thumbnail_url: string | null;
  audio_title: string | null;
  duration_seconds: number;
  aspect_ratio: string | null;
  visibility: 'public' | 'followers' | 'private';
  status: 'published' | 'hidden' | 'removed' | 'under_review';
  allow_comments: boolean;
  is_featured: boolean;
  views_count: number;
  likes_count: number;
  comments_count: number;
  bookmarks_count: number;
  shares_count: number;
  created_at: string;
  author?: Profile | null;
  scholar?: Scholar | null;
}

export interface ReelComment {
  id: string;
  reel_id: string;
  user_id: string;
  content: string;
  likes_count: number;
  replies_count: number;
  is_pinned: boolean;
  created_at: string;
  author?: Profile | null;
}

export interface CommentReply {
  id: string;
  comment_id: string;
  reel_id: string;
  user_id: string;
  reply_to_user_id: string | null;
  content: string;
  created_at: string;
  author?: Profile | null;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: 'like' | 'comment' | 'reply' | 'follow' | 'message' | 'announcement' | 'broadcast' | 'moderation' | 'system';
  title: string;
  body: string | null;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
  actor?: Profile | null;
}

export interface Conversation {
  id: string;
  is_group: boolean;
  title: string | null;
  created_by: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  created_at: string;
  other_participant?: Profile | null;
}

export interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  message_type: 'text' | 'image' | 'audio' | 'video' | 'file' | 'reel_share';
  shared_reel_id: string | null;
  is_deleted: boolean;
  created_at: string;
  attachments?: MessageAttachment[];
  sender?: Profile | null;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  file_url: string;
  file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
}

export interface MaintenanceSettings {
  id: number;
  is_maintenance_mode: boolean;
  title_en: string;
  title_ha: string | null;
  title_ar: string | null;
  message_en: string;
  message_ha: string | null;
  message_ar: string | null;
  estimated_return_at: string | null;
}

export interface AdminRole {
  id: string;
  name: string;
  display_name: string;
  description: string | null;
  rank: number;
}

export interface AdminUserRecord {
  id: string;
  user_id: string;
  admin_role_id: string;
  is_active: boolean;
  assigned_by: string | null;
  created_at: string;
  profile?: Profile | null;
  role?: AdminRole | null;
}

export interface PlatformIdentitySettings {
  app_name: string;
  tagline: string;
  description: string;
  contact_email: string;
  contact_phone: string;
  website_url: string;
  youtube_url: string;
  telegram_url: string;
  android_apk_url?: string;
  latest_app_version?: string;
  update_notes?: string;
}


