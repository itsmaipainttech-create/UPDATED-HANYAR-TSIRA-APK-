import { supabase } from './supabase';

export type CmsEntity =
  | 'scholars'
  | 'audios'
  | 'videos'
  | 'categories'
  | 'playlists'
  | 'banners'
  | 'announcements'
  | 'quiz'
  | 'reminders';

export type AdminTabKey =
  | 'dashboard'
  | 'content'
  | 'prayer'
  | 'users'
  | 'admins'
  | 'moderation'
  | 'broadcasts'
  | 'settings'
  | 'logs';

export type AdminPermissionKey =
  | 'dashboard'
  | 'cms_scholars'
  | 'cms_audios'
  | 'cms_videos'
  | 'cms_categories'
  | 'cms_playlists'
  | 'cms_banners'
  | 'cms_announcements'
  | 'cms_quiz'
  | 'cms_reminders'
  | 'prayer_times'
  | 'users'
  | 'moderation'
  | 'broadcasts'
  | 'settings'
  | 'logs'
  | 'admins';

export type AdminUserPermissionsMap = Record<string, AdminPermissionKey[]>;

export const ADMIN_USER_PERMISSIONS_SETTINGS_KEY = 'admin_user_permissions';

export interface AdminPermissionMeta {
  key: AdminPermissionKey;
  group: 'cms' | 'operations';
  label: string;
  shortLabel: string;
  description: string;
}

export const ALL_CMS_PERMISSIONS: AdminPermissionKey[] = [
  'cms_scholars',
  'cms_audios',
  'cms_videos',
  'cms_categories',
  'cms_playlists',
  'cms_banners',
  'cms_announcements',
  'cms_quiz',
  'cms_reminders',
];

export const ALL_OPS_PERMISSIONS: AdminPermissionKey[] = [
  'dashboard',
  'prayer_times',
  'users',
  'moderation',
  'broadcasts',
  'settings',
  'logs',
];

export const ALL_STANDARD_ADMIN_PERMISSIONS: AdminPermissionKey[] = [
  ...ALL_OPS_PERMISSIONS,
  ...ALL_CMS_PERMISSIONS,
];

export const ALL_SUPER_ADMIN_PERMISSIONS: AdminPermissionKey[] = [
  ...ALL_STANDARD_ADMIN_PERMISSIONS,
  'admins',
];

export const ADMIN_PERMISSION_META: AdminPermissionMeta[] = [
  // Content Library Sections (CMS)
  {
    key: 'cms_audios',
    group: 'cms',
    label: 'Audios & Books Upload',
    shortLabel: 'Audios',
    description: 'Publish single or numbered batch audio lessons',
  },
  {
    key: 'cms_videos',
    group: 'cms',
    label: 'Videos Upload',
    shortLabel: 'Videos',
    description: 'Publish single or numbered batch lecture videos',
  },
  {
    key: 'cms_scholars',
    group: 'cms',
    label: 'Scholars Profiles',
    shortLabel: 'Scholars',
    description: 'Create, edit photos/bios, and remove scholars',
  },
  {
    key: 'cms_playlists',
    group: 'cms',
    label: 'Books / Playlists',
    shortLabel: 'Books',
    description: 'Create and organize official scholar books',
  },
  {
    key: 'cms_categories',
    group: 'cms',
    label: 'Categories',
    shortLabel: 'Categories',
    description: 'Manage audio & video topic categories',
  },
  {
    key: 'cms_banners',
    group: 'cms',
    label: 'Hero Banners',
    shortLabel: 'Hero Banners',
    description: 'Manage Home slideshow photos & slide timing',
  },
  {
    key: 'cms_announcements',
    group: 'cms',
    label: 'Announcements',
    shortLabel: 'Announcements',
    description: 'Post pinned community announcements',
  },
  {
    key: 'cms_quiz',
    group: 'cms',
    label: 'Islamic Quiz',
    shortLabel: 'Quiz',
    description: 'Add and manage Tambayoyin Ilimi questions',
  },
  {
    key: 'cms_reminders',
    group: 'cms',
    label: 'Daily Reminders',
    shortLabel: 'Reminders',
    description: 'Publish and pin daily Quran & Hadith reminders',
  },

  // Platform Operations
  {
    key: 'dashboard',
    group: 'operations',
    label: 'Dashboard Overview',
    shortLabel: 'Dashboard',
    description: 'View platform totals and summary metrics',
  },
  {
    key: 'prayer_times',
    group: 'operations',
    label: 'Prayer Times & Calendar',
    shortLabel: 'Prayer Times',
    description: 'Edit calculation method, prayer offsets, fixed times, and Hijri adjustment',
  },
  {
    key: 'users',
    group: 'operations',
    label: 'Manage Users',
    shortLabel: 'Users',
    description: 'Search members, verify badges, and suspend accounts',
  },
  {
    key: 'moderation',
    group: 'operations',
    label: 'Moderation Reports',
    shortLabel: 'Moderation',
    description: 'Review and resolve flagged reels or reports',
  },
  {
    key: 'broadcasts',
    group: 'operations',
    label: 'Notification Broadcasts',
    shortLabel: 'Broadcasts',
    description: 'Send global push/in-app alerts to all members',
  },
  {
    key: 'settings',
    group: 'operations',
    label: 'Platform Settings',
    shortLabel: 'Settings',
    description: 'Edit About info, links, and Maintenance Mode',
  },
  {
    key: 'logs',
    group: 'operations',
    label: 'Activity Logs',
    shortLabel: 'Logs',
    description: 'Inspect administrator audit trail',
  },
];

export const CMS_ENTITY_PERMISSION_MAP: Record<CmsEntity, AdminPermissionKey> = {
  scholars: 'cms_scholars',
  audios: 'cms_audios',
  videos: 'cms_videos',
  categories: 'cms_categories',
  playlists: 'cms_playlists',
  banners: 'cms_banners',
  announcements: 'cms_announcements',
  quiz: 'cms_quiz',
  reminders: 'cms_reminders',
};

export interface AdminPermissionPreset {
  id: string;
  label: string;
  subtitle: string;
  permissions: AdminPermissionKey[];
}

export const ADMIN_PERMISSION_PRESETS: AdminPermissionPreset[] = [
  {
    id: 'audio_video',
    label: 'Audio & Video Only',
    subtitle: 'Can upload & manage Audios and Videos only',
    permissions: ['cms_audios', 'cms_videos'],
  },
  {
    id: 'media_books',
    label: 'Media & Books',
    subtitle: 'Scholars, Audios, Videos, Books & Categories',
    permissions: [
      'cms_scholars',
      'cms_audios',
      'cms_videos',
      'cms_playlists',
      'cms_categories',
    ],
  },
  {
    id: 'content_manager',
    label: 'Full Content Manager',
    subtitle: 'All 9 CMS modules + Dashboard overview',
    permissions: ['dashboard', ...ALL_CMS_PERMISSIONS],
  },
  {
    id: 'moderator',
    label: 'Moderator',
    subtitle: 'Dashboard, Users, Reports & Activity Logs',
    permissions: ['dashboard', 'users', 'moderation', 'logs'],
  },
  {
    id: 'full_admin',
    label: 'Full Admin Tasks',
    subtitle: 'All CMS modules and platform operations',
    permissions: [...ALL_STANDARD_ADMIN_PERMISSIONS],
  },
];

const VALID_PERMISSION_SET = new Set<string>(ALL_SUPER_ADMIN_PERMISSIONS);

export function sanitizePermissionList(
  raw: unknown,
  allowManageAdmins = false
): AdminPermissionKey[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<AdminPermissionKey>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_PERMISSION_SET.has(item)) {
      if (item === 'admins' && !allowManageAdmins) continue;
      seen.add(item as AdminPermissionKey);
    }
  }
  return Array.from(seen);
}

export function getDefaultPermissionsForRole(roleName?: string | null): AdminPermissionKey[] {
  switch (roleName) {
    case 'super_admin':
      return [...ALL_SUPER_ADMIN_PERMISSIONS];
    case 'moderator':
      return ['dashboard', 'users', 'moderation', 'logs'];
    case 'content_editor':
      return ['dashboard', ...ALL_CMS_PERMISSIONS];
    case 'admin':
    default:
      return [...ALL_STANDARD_ADMIN_PERMISSIONS];
  }
}

export function resolvePermissionsForAdmin(
  roleName?: string | null,
  customList?: AdminPermissionKey[] | null
): AdminPermissionKey[] {
  if (roleName === 'super_admin') {
    return [...ALL_SUPER_ADMIN_PERMISSIONS];
  }
  if (Array.isArray(customList) && customList.length > 0) {
    return sanitizePermissionList(customList, false);
  }
  return getDefaultPermissionsForRole(roleName);
}

export function getAllowedCmsEntities(permissions: AdminPermissionKey[]): CmsEntity[] {
  const permSet = new Set(permissions);
  return (Object.keys(CMS_ENTITY_PERMISSION_MAP) as CmsEntity[]).filter((entity) =>
    permSet.has(CMS_ENTITY_PERMISSION_MAP[entity])
  );
}

export function getAllowedAdminTabs(
  permissions: AdminPermissionKey[],
  isSuperAdmin: boolean
): AdminTabKey[] {
  const permSet = new Set(permissions);
  const hasAnyCms = ALL_CMS_PERMISSIONS.some((p) => permSet.has(p));
  const tabs: AdminTabKey[] = [];

  if (isSuperAdmin || permSet.has('dashboard')) tabs.push('dashboard');
  if (isSuperAdmin || hasAnyCms) tabs.push('content');
  if (isSuperAdmin || permSet.has('prayer_times')) tabs.push('prayer');
  if (isSuperAdmin || permSet.has('users')) tabs.push('users');
  if (isSuperAdmin) tabs.push('admins');
  if (isSuperAdmin || permSet.has('moderation')) tabs.push('moderation');
  if (isSuperAdmin || permSet.has('broadcasts')) tabs.push('broadcasts');
  if (isSuperAdmin || permSet.has('settings')) tabs.push('settings');
  if (isSuperAdmin || permSet.has('logs')) tabs.push('logs');

  return tabs;
}

export function formatPermissionSummary(
  roleName: string | null | undefined,
  customList: AdminPermissionKey[] | null | undefined
): string {
  if (roleName === 'super_admin') {
    return 'Full Super Admin Access (All Modules & Admin Control)';
  }
  const resolved = resolvePermissionsForAdmin(roleName, customList);
  if (resolved.length >= ALL_STANDARD_ADMIN_PERMISSIONS.length) {
    return 'All Content & Platform Operations';
  }
  const labels = resolved
    .map((k) => ADMIN_PERMISSION_META.find((m) => m.key === k)?.shortLabel)
    .filter((v): v is string => Boolean(v));
  if (labels.length === 0) return 'No tasks assigned';
  if (labels.length <= 5) return labels.join(' · ');
  return `${labels.slice(0, 4).join(' · ')} +${labels.length - 4} more`;
}

export function normalizePermissionsMap(raw: unknown): AdminUserPermissionsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: AdminUserPermissionsMap = {};
  for (const [userId, perms] of Object.entries(raw as Record<string, unknown>)) {
    const cleaned = sanitizePermissionList(perms, false);
    if (cleaned.length > 0) {
      result[userId] = cleaned;
    }
  }
  return result;
}

export async function loadAllAdminPermissionOverrides(): Promise<AdminUserPermissionsMap> {
  try {
    const { data } = await supabase
      .from('application_settings')
      .select('value')
      .eq('key', ADMIN_USER_PERMISSIONS_SETTINGS_KEY)
      .maybeSingle();
    return normalizePermissionsMap(data?.value);
  } catch {
    return {};
  }
}

export async function saveAdminPermissionOverride(
  targetUserId: string,
  permissions: AdminPermissionKey[],
  actingAdminUserId: string
): Promise<{ error?: string; map: AdminUserPermissionsMap }> {
  const existing = await loadAllAdminPermissionOverrides();
  const cleaned = sanitizePermissionList(permissions, false);
  const nextMap: AdminUserPermissionsMap = {
    ...existing,
    [targetUserId]: cleaned,
  };

  const { error } = await supabase.from('application_settings').upsert(
    {
      key: ADMIN_USER_PERMISSIONS_SETTINGS_KEY,
      value: nextMap,
      description: 'Granular per-admin allowed tasks and CMS section permissions',
      is_public: false,
      updated_by: actingAdminUserId,
    },
    { onConflict: 'key' }
  );

  if (error) {
    return { error: error.message, map: existing };
  }
  return { map: nextMap };
}

export async function removeAdminPermissionOverride(
  targetUserId: string,
  actingAdminUserId: string
): Promise<AdminUserPermissionsMap> {
  const existing = await loadAllAdminPermissionOverrides();
  if (!(targetUserId in existing)) return existing;
  const nextMap: AdminUserPermissionsMap = { ...existing };
  delete nextMap[targetUserId];
  await supabase.from('application_settings').upsert(
    {
      key: ADMIN_USER_PERMISSIONS_SETTINGS_KEY,
      value: nextMap,
      description: 'Granular per-admin allowed tasks and CMS section permissions',
      is_public: false,
      updated_by: actingAdminUserId,
    },
    { onConflict: 'key' }
  );
  return nextMap;
}
