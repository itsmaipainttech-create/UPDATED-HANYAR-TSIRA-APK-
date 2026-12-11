# HANYAR TSIRA — Supabase Database & Storage Setup Guide

This guide explains how to initialize your Supabase PostgreSQL database, Row Level Security (RLS) policies, triggers, RPC functions, Storage buckets, and Realtime channels using **`HANYAR_TSIRA_SUPABASE_DATABASE.sql`**.

---

## Step 1: Open Supabase

1. Go to [https://supabase.com](https://supabase.com) and sign in to your account.
2. Open your **HANYAR TSIRA** project from the Supabase Dashboard (or click **New Project** if you have not created it yet, select your preferred region, and wait ~2 minutes for provisioning to finish).

---

## Step 2: Open SQL Editor

1. In the left-hand navigation sidebar of your Supabase project, click **SQL Editor** (the terminal/code icon).
2. Click **+ New query** to open a blank SQL editor tab.

---

## Step 3: Paste or Upload the SQL File

You can load `HANYAR_TSIRA_SUPABASE_DATABASE.sql` using either method:

- **Option A — Upload SQL File:**
  1. Click the **Import** / **Upload `.sql` file** option in the SQL Editor toolbar (or drag and drop `HANYAR_TSIRA_SUPABASE_DATABASE.sql` directly into the SQL Editor window).
- **Option B — Copy & Paste:**
  1. Open `HANYAR_TSIRA_SUPABASE_DATABASE.sql` in a text editor (or download it from the Hanyar Tsira setup preview).
  2. Select the entire contents (`Ctrl+A` / `Cmd+A`) and copy (`Ctrl+C` / `Cmd+C`).
  3. Paste the entire script into the blank query window in Supabase SQL Editor.

---

## Step 4: Execute the Script

1. Click the green **Run** button (or press `Ctrl+Enter` / `Cmd+Enter`).
2. Wait a few seconds for PostgreSQL to execute the transaction (`BEGIN; ... COMMIT;`).
3. Confirm the results panel displays **`Success. No rows returned`** (or a clean completion notice with zero errors).

---

## Step 5: Verify Tables, Policies, Buckets, and Triggers

Run the verification checks below in **SQL Editor** or inspect the Supabase UI:

### A. Verify via Supabase Dashboard UI
1. **Database Tables:** Open **Table Editor** in the left sidebar and confirm all tables exist under the `public` schema (including `profiles`, `usernames`, `user_roles`, `user_permissions`, `user_privacy_settings`, `user_security_settings`, `blocked_users`, `suspended_users`, `scholars`, `scholar_profiles`, `audios`, `videos`, `categories`, `playlists`, `playlist_items`, `homepage_banners`, `announcements`, `reels`, `reel_likes`, `reel_comments`, `comment_replies`, `bookmarks`, `hashtags`, `reel_views`, `reel_reports`, `reel_drafts`, `followers`, `scholar_followers`, `notifications`, `user_activity`, `conversations`, `conversation_participants`, `direct_messages`, `message_attachments`, `message_read_status`, `admin_roles`, `admin_permissions`, `admin_users`, `admin_activity_logs`, `moderation_reports`, `maintenance_settings`, `application_settings`, `notification_broadcasts`).
2. **RLS Policies:** Open **Authentication → Policies** (or **Database → Policies**) and confirm every table shows **RLS Enabled** with active policies.
3. **Storage Buckets:** Open **Storage** in the left sidebar and verify all 8 buckets exist:
   - `avatars` (Public)
   - `scholar-images` (Public)
   - `audio-files` (Public)
   - `video-files` (Public)
   - `reel-videos` (Public)
   - `reel-thumbnails` (Public)
   - `chat-attachments` (Private — participant-only RLS)
   - `homepage-banners` (Public)

### B. Quick SQL Verification Query
Paste and run this read-only check in a new SQL Editor tab:

```sql
-- 1. Count public tables & views created
SELECT table_type, count(*)
FROM information_schema.tables
WHERE table_schema = 'public'
GROUP BY table_type;

-- 2. Verify all public tables have RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 3. Verify all 8 Storage buckets
SELECT id, public, file_size_limit
FROM storage.buckets
WHERE id IN (
  'avatars', 'scholar-images', 'audio-files', 'video-files',
  'reel-videos', 'reel-thumbnails', 'chat-attachments', 'homepage-banners'
)
ORDER BY id;
```

---

## Step 6: Promote Your First Super Admin (After Signing In With Google)

Once the website is connected and you sign in with Google for the first time, run this in SQL Editor using your account email to grant yourself `super_admin` access:

```sql
INSERT INTO public.admin_users (user_id, admin_role_id, is_active)
SELECT
  u.id,
  (SELECT id FROM public.admin_roles WHERE name = 'super_admin' LIMIT 1),
  true
FROM auth.users u
WHERE u.email = 'YOUR_ADMIN_EMAIL@gmail.com'
ON CONFLICT (user_id) DO UPDATE SET
  admin_role_id = EXCLUDED.admin_role_id,
  is_active = true;
```

---

## Next Step: Reply With Your Project Credentials & App Details

Once you have executed `HANYAR_TSIRA_SUPABASE_DATABASE.sql`, please reply with:
1. **Supabase Project URL** (`https://<project-ref>.supabase.co`)
2. **Supabase Publishable / Anon Key** (`sb_publishable_...` or `eyJ...` — never send your `service_role` key)
3. **Existing Application URL** (if available for inspection)
4. **Target Website URL / Domain** (for Google OAuth redirect allow-listing)
5. **Google OAuth Configuration Confirmation** (confirming your Google Cloud OAuth Client ID & Secret are configured in Supabase Dashboard → Authentication → Providers → Google, or let us know if you need the exact Authorized Redirect URI)
6. **Any Remaining Specification Sections** (your previous message ended mid-sentence at Section 14: *"Playback speeds: 1.0x, 1.25x, 1.5x and."*)
