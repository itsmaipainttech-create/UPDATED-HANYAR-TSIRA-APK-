import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Bell,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Film,
  Flag,
  Globe,
  Headphones,
  Heart,
  LayoutDashboard,
  Link2,
  Loader2,
  Menu,
  PlaySquare,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { POST_AUTH_VIEW_KEY, useAuth } from '../context/AuthContext';
import {
  ADMIN_PERMISSION_META,
  type AdminPermissionKey,
  type AdminTabKey,
  type AdminUserPermissionsMap,
  ALL_CMS_PERMISSIONS,
  formatPermissionSummary,
  getAllowedAdminTabs,
  getAllowedCmsEntities,
  getDefaultPermissionsForRole,
  loadAllAdminPermissionOverrides,
  removeAdminPermissionOverride,
  resolvePermissionsForAdmin,
  saveAdminPermissionOverride,
} from '../lib/adminPermissions';
import { CURRENT_APP_VERSION } from '../lib/appVersion';
import {
  formatBroadcastBodyWithLink,
  isApkDownloadUrl,
  isDirectApkFileUrl,
  normalizeHttpUrl,
  parseNotificationContent,
} from '../lib/notificationLinks';
import { normalizeMediaUrl } from '../lib/offlineAudio';
import { formatCompactCount, isSafeHttpUrl, supabase } from '../lib/supabase';
import type {
  AdminRole,
  AdminUserRecord,
  PlatformIdentitySettings,
  Profile,
} from '../types/database';
import { AdminCmsTab } from './admin/AdminCmsTab';
import { AdminPrayerTab } from './admin/AdminPrayerTab';
import { AdminTaskPermissionsPicker } from './admin/AdminTaskPermissionsPicker';

interface DashboardStats {
  total_users: number;
  total_scholars: number;
  total_audios: number;
  total_videos: number;
  total_reels: number;
  total_likes: number;
  pending_reports: number;
  suspended_users: number;
}

interface ModerationReportRow {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  created_at: string;
}

interface AdminLogRow {
  id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  created_at: string;
}

interface NotificationBroadcastRow {
  id: string;
  title_en: string;
  body_en: string;
  action_url: string | null;
  sent_count: number;
  status: string;
  sent_at: string | null;
  created_at: string;
}

const INPUT_CLS =
  'w-full max-w-full min-w-0 box-border rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] placeholder:text-[#64748B] dark:placeholder:text-[#737373] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none transition-colors';

const SURFACE_CLS =
  'rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717]';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;

export function AdminPage() {
  const {
    user,
    isAdmin,
    adminRoleName,
    adminPermissions,
    hasAdminPermission,
    loadingAuth,
    checkingAdmin,
    setShowAuthModal,
    refreshProfile,
    t,
    maintenance,
    refreshMaintenance,
  } = useAuth();

  const isSuperAdmin = adminRoleName === 'super_admin';

  const allowedTabs = useMemo(
    () => getAllowedAdminTabs(adminPermissions, isSuperAdmin),
    [adminPermissions, isSuperAdmin]
  );

  const allowedCmsEntities = useMemo(
    () =>
      isSuperAdmin
        ? getAllowedCmsEntities(ALL_CMS_PERMISSIONS)
        : getAllowedCmsEntities(adminPermissions),
    [adminPermissions, isSuperAdmin]
  );

  const [tab, setTab] = useState<AdminTabKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [retryingAdmin, setRetryingAdmin] = useState(false);

  // Dashboard & Operational Lists
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [users, setUsers] = useState<Profile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'verified' | 'suspended' | 'admins'>('all');
  const [reports, setReports] = useState<ModerationReportRow[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | 'pending' | 'resolved'>('pending');
  const [logs, setLogs] = useState<AdminLogRow[]>([]);
  const [logSearch, setLogSearch] = useState('');

  // Admins Management & Per-Admin Permissions State
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [permissionsMap, setPermissionsMap] = useState<AdminUserPermissionsMap>({});
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateResults, setCandidateResults] = useState<Profile[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<Profile | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<AdminPermissionKey[]>([
    'cms_audios',
    'cms_videos',
  ]);
  const [editingTasksUserId, setEditingTasksUserId] = useState<string | null>(null);
  const [editingTasksDraft, setEditingTasksDraft] = useState<AdminPermissionKey[]>([]);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Broadcast state
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcLinkUrl, setBcLinkUrl] = useState('');
  const [bcLinkLabel, setBcLinkLabel] = useState('');
  const [bcFeedback, setBcFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [bcSending, setBcSending] = useState(false);
  const [broadcastsList, setBroadcastsList] = useState<NotificationBroadcastRow[]>([]);
  const [loadingBroadcasts, setLoadingBroadcasts] = useState(false);
  const [confirmDeleteBroadcastId, setConfirmDeleteBroadcastId] = useState<string | null>(null);
  const [deletingBroadcastId, setDeletingBroadcastId] = useState<string | null>(null);

  // Maintenance / App Settings
  const [mTitleEn, setMTitleEn] = useState(maintenance?.title_en || '');
  const [mMessageEn, setMMessageEn] = useState(maintenance?.message_en || '');
  const [mEnabled, setMEnabled] = useState(Boolean(maintenance?.is_maintenance_mode));
  const [settingsSaved, setSettingsSaved] = useState<string | null>(null);

  // Platform Identity & Links
  const [identity, setIdentity] = useState<PlatformIdentitySettings>({
    app_name: 'HANYAR TSIRA',
    tagline: 'Guidance for a Better Life',
    description: '',
    contact_email: '',
    contact_phone: '',
    website_url: '',
    youtube_url: '',
    telegram_url: '',
    android_apk_url: '',
    latest_app_version: '',
    update_notes: '',
  });
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [identityFeedback, setIdentityFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Auto-redirect to first permitted tab if current tab isn't allowed for this admin
  useEffect(() => {
    if (!isAdmin || allowedTabs.length === 0) return;
    if (!allowedTabs.includes(tab)) {
      setTab(allowedTabs[0]);
    }
  }, [isAdmin, allowedTabs, tab]);

  useEffect(() => {
    if (maintenance) {
      setMTitleEn(maintenance.title_en);
      setMMessageEn(maintenance.message_en);
      setMEnabled(maintenance.is_maintenance_mode);
    }
  }, [maintenance]);

  const logAction = useCallback(
    async (action: string, targetType: string, targetId?: string) => {
      if (!user) return;
      await supabase.from('admin_activity_logs').insert({
        admin_id: user.id,
        action,
        target_type: targetType,
        target_id: targetId || null,
      });
    },
    [user]
  );

  const loadDashboard = useCallback(async () => {
    setLoadingStats(true);
    try {
      const { data } = await supabase.rpc('get_admin_dashboard_stats');
      if (data) setStats(data as DashboardStats);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(80);
      if (userSearch.trim()) {
        const term = `%${userSearch.trim()}%`;
        q = q.or(`full_name.ilike.${term},username.ilike.${term}`);
      }
      const { data } = await q;
      setUsers((data as Profile[]) || []);
    } finally {
      setLoadingUsers(false);
    }
  }, [userSearch]);

  const loadAdmins = useCallback(async () => {
    const [rolesRes, adminsRes, loadedPermsMap] = await Promise.all([
      supabase.from('admin_roles').select('*').order('rank', { ascending: true }),
      supabase.from('admin_users').select('*').order('created_at', { ascending: false }),
      loadAllAdminPermissionOverrides(),
    ]);

    const roles = (rolesRes.data as AdminRole[]) || [];
    setAdminRoles(roles);
    setPermissionsMap(loadedPermsMap);

    if (!selectedRoleId && roles.length > 0) {
      const defaultRole =
        roles.find((r) => r.name === 'content_editor') ||
        roles.find((r) => r.name === 'admin') ||
        roles[0];
      setSelectedRoleId(defaultRole.id);
    }

    const rawAdmins = (adminsRes.data as AdminUserRecord[]) || [];
    const userIds = Array.from(new Set(rawAdmins.map((a) => a.user_id).filter(Boolean)));
    const profileMap = new Map<string, Profile>();
    if (userIds.length > 0) {
      const { data: profRows } = await supabase.from('profiles').select('*').in('id', userIds);
      for (const p of (profRows as Profile[]) || []) {
        profileMap.set(p.id, p);
      }
    }
    const roleMap = new Map<string, AdminRole>(roles.map((r) => [r.id, r]));

    setAdminUsers(
      rawAdmins.map((a) => ({
        ...a,
        profile: profileMap.get(a.user_id) || null,
        role: roleMap.get(a.admin_role_id) || null,
      }))
    );
  }, [selectedRoleId]);

  const searchCandidates = useCallback(async (queryText: string) => {
    let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(14);
    const trimmed = queryText.trim().replace(/^@/, '');
    if (trimmed) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trimmed
      );
      if (isUuid) {
        q = q.eq('id', trimmed);
      } else {
        const term = `%${trimmed}%`;
        q = q.or(`full_name.ilike.${term},username.ilike.${term}`);
      }
    }
    const { data } = await q;
    setCandidateResults((data as Profile[]) || []);
  }, []);

  const loadReports = useCallback(async () => {
    const { data } = await supabase
      .from('moderation_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(60);
    setReports((data as ModerationReportRow[]) || []);
  }, []);

  const loadLogs = useCallback(async () => {
    const { data } = await supabase
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(80);
    setLogs((data as AdminLogRow[]) || []);
  }, []);

  const loadPlatformIdentity = useCallback(async () => {
    const { data } = await supabase
      .from('application_settings')
      .select('value')
      .eq('key', 'platform_identity')
      .maybeSingle();
    if (data?.value && typeof data.value === 'object') {
      const val = data.value as Partial<PlatformIdentitySettings>;
      setIdentity({
        app_name: val.app_name || 'HANYAR TSIRA',
        tagline: val.tagline || 'Guidance for a Better Life',
        description: val.description || '',
        contact_email: val.contact_email || '',
        contact_phone: val.contact_phone || '',
        website_url: val.website_url || '',
        youtube_url: val.youtube_url || '',
        telegram_url: val.telegram_url || '',
        android_apk_url: val.android_apk_url || '',
        latest_app_version: val.latest_app_version || '',
        update_notes: val.update_notes || '',
      });
    }
  }, []);

  const loadBroadcasts = useCallback(async () => {
    setLoadingBroadcasts(true);
    const { data } = await supabase
      .from('notification_broadcasts')
      .select('id, title_en, body_en, action_url, sent_count, status, sent_at, created_at')
      .order('created_at', { ascending: false })
      .limit(30);
    setBroadcastsList((data as NotificationBroadcastRow[]) || []);
    setLoadingBroadcasts(false);
  }, []);

  useEffect(() => {
    if (!isAdmin || !allowedTabs.includes(tab)) return;
    if (tab === 'dashboard') void loadDashboard();
    if (tab === 'users') {
      void loadUsers();
      if (isSuperAdmin) void loadAdmins();
    }
    if (tab === 'admins' && isSuperAdmin) {
      void loadAdmins();
    }
    if (tab === 'moderation') void loadReports();
    if (tab === 'broadcasts') {
      void loadBroadcasts();
      void loadPlatformIdentity();
    }
    if (tab === 'settings') void loadPlatformIdentity();
    if (tab === 'logs') void loadLogs();
  }, [
    isAdmin,
    isSuperAdmin,
    allowedTabs,
    tab,
    loadDashboard,
    loadUsers,
    loadAdmins,
    loadReports,
    loadBroadcasts,
    loadPlatformIdentity,
    loadLogs,
  ]);

  useEffect(() => {
    if (!isAdmin || !isSuperAdmin || tab !== 'admins') return;
    const timer = window.setTimeout(() => {
      void searchCandidates(candidateSearch);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isAdmin, isSuperAdmin, tab, candidateSearch, searchCandidates]);

  const activeAdminUserIds = useMemo(
    () => new Set(adminUsers.filter((a) => a.is_active).map((a) => a.user_id)),
    [adminUsers]
  );

  const selectedRoleRecord = useMemo(
    () => adminRoles.find((r) => r.id === selectedRoleId) || null,
    [adminRoles, selectedRoleId]
  );

  const selectedRoleIsSuper = selectedRoleRecord?.name === 'super_admin';

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userFilter === 'verified') return u.is_verified;
      if (userFilter === 'suspended') return u.is_suspended;
      if (userFilter === 'admins') return activeAdminUserIds.has(u.id);
      return true;
    });
  }, [users, userFilter, activeAdminUserIds]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (reportFilter === 'pending') return r.status === 'pending' || r.status === 'in_review';
      if (reportFilter === 'resolved')
        return r.status === 'action_taken' || r.status === 'dismissed';
      return true;
    });
  }, [reports, reportFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        (l.target_type && l.target_type.toLowerCase().includes(q))
    );
  }, [logs, logSearch]);

  if (loadingAuth || checkingAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] p-8 text-center space-y-3 shadow-sm">
        <Loader2 className="h-7 w-7 text-[#2563EB] dark:text-[#FFA500] mx-auto animate-spin" />
        <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
          Verifying administrator access...
        </p>
        <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
          Loading workspace permissions and security context.
        </p>
      </div>
    );
  }

  if (!isAdmin || !user) {
    const targetEmail = user?.email || 'useemaipaint@gmail.com';
    const promoSql = `INSERT INTO public.admin_users (user_id, admin_role_id, is_active)\nSELECT u.id, r.id, true\nFROM auth.users u\nJOIN public.admin_roles r ON r.name = 'super_admin'\nWHERE u.email = '${targetEmail}'\nON CONFLICT (user_id) DO UPDATE SET admin_role_id = EXCLUDED.admin_role_id, is_active = true;`;
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-8 space-y-4 shadow-sm ht-page-enter">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
            <Shield className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Administrator Access Setup
            </h1>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
              Sign in with Google or Email &amp; Password first, then ask a Super Admin to assign your account or run this one-time SQL to activate Super Admin.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user ? (
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.setItem(POST_AUTH_VIEW_KEY, 'admin');
                } catch {
                  // ignore storage errors
                }
                setShowAuthModal(true);
              }}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              {t.nav.signIn}
            </button>
          ) : (
            <button
              type="button"
              disabled={retryingAdmin}
              onClick={async () => {
                setRetryingAdmin(true);
                await refreshProfile();
                setRetryingAdmin(false);
              }}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {retryingAdmin ? 'Checking...' : 'Verify Admin Role'}
            </button>
          )}
        </div>

        <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-all sm:whitespace-pre rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-4 text-xs font-mono text-[#1D4ED8] dark:text-[#FFA500]">
          {promoSql}
        </pre>
      </div>
    );
  }

  if (allowedTabs.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] p-8 text-center space-y-3 ht-page-enter">
        <Shield className="h-9 w-9 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
        <h1 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
          No Tasks Assigned Yet
        </h1>
        <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
          Your administrator account is active, but no specific workspace permissions have been enabled yet. Contact the Super Administrator to assign your tasks.
        </p>
      </div>
    );
  }

  const toggleMaintenanceQuick = async () => {
    if (!hasAdminPermission('settings') && !isSuperAdmin) return;
    const next = !mEnabled;
    setMEnabled(next);
    await supabase
      .from('maintenance_settings')
      .update({ is_maintenance_mode: next, updated_by: user.id })
      .eq('id', 1);
    await logAction(next ? 'enable_maintenance' : 'disable_maintenance', 'maintenance_settings', '1');
    await refreshMaintenance();
  };

  const toggleVerifyUser = async (p: Profile) => {
    if (!hasAdminPermission('users') && !isSuperAdmin) return;
    const next = !p.is_verified;
    await supabase.from('profiles').update({ is_verified: next }).eq('id', p.id);
    await logAction(next ? 'verify_user' : 'unverify_user', 'profile', p.id);
    await loadUsers();
  };

  const toggleSuspendUser = async (p: Profile) => {
    if (!hasAdminPermission('users') && !isSuperAdmin) return;
    const next = !p.is_suspended;
    await supabase
      .from('profiles')
      .update({
        is_suspended: next,
        suspended_reason: next ? 'Suspended by administrator' : null,
      })
      .eq('id', p.id);
    if (next) {
      await supabase.from('suspended_users').insert({
        user_id: p.id,
        suspended_by: user.id,
        reason: 'Suspended by administrator',
        is_active: true,
      });
    } else {
      await supabase
        .from('suspended_users')
        .update({ is_active: false, lifted_at: new Date().toISOString() })
        .eq('user_id', p.id)
        .eq('is_active', true);
    }
    await logAction(next ? 'suspend_user' : 'unsuspend_user', 'profile', p.id);
    await loadUsers();
  };

  const handleSelectCandidate = (candidate: Profile) => {
    setSelectedCandidate(candidate);
    setAdminFeedback(null);
    const existingRecord = adminUsers.find((a) => a.user_id === candidate.id);
    if (existingRecord) {
      setSelectedRoleId(existingRecord.admin_role_id);
      const roleName = existingRecord.role?.name;
      setSelectedPermissions(resolvePermissionsForAdmin(roleName, permissionsMap[candidate.id]));
    }
  };

  const handleSelectRoleForNewAdmin = (nextRoleId: string) => {
    setSelectedRoleId(nextRoleId);
    const roleName = adminRoles.find((r) => r.id === nextRoleId)?.name;
    setSelectedPermissions(getDefaultPermissionsForRole(roleName));
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !selectedCandidate || !selectedRoleId) return;
    if (!selectedRoleIsSuper && selectedPermissions.length === 0) {
      setAdminFeedback({
        type: 'err',
        text: 'Select at least 1 allowed task for this administrator.',
      });
      return;
    }

    setAdminSaving(true);
    setAdminFeedback(null);

    const { error } = await supabase.from('admin_users').upsert(
      {
        user_id: selectedCandidate.id,
        admin_role_id: selectedRoleId,
        is_active: true,
        assigned_by: user.id,
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      setAdminFeedback({ type: 'err', text: error.message });
      setAdminSaving(false);
      return;
    }

    if (!selectedRoleIsSuper) {
      const permRes = await saveAdminPermissionOverride(
        selectedCandidate.id,
        selectedPermissions,
        user.id
      );
      if (permRes.error) {
        setAdminFeedback({
          type: 'err',
          text: `Admin saved, but task permissions failed: ${permRes.error}`,
        });
        setAdminSaving(false);
        return;
      }
      setPermissionsMap(permRes.map);
    }

    await logAction('assign_admin_role', 'admin_user', selectedCandidate.id);
    const summaryText = selectedRoleIsSuper
      ? 'Full Super Admin Access'
      : formatPermissionSummary(selectedRoleRecord?.name, selectedPermissions);
    setAdminFeedback({
      type: 'ok',
      text: `${selectedCandidate.full_name || selectedCandidate.username || 'Member'} is now active with: ${summaryText}.`,
    });
    setSelectedCandidate(null);
    await loadAdmins();
    setAdminSaving(false);
  };

  const handleChangeAdminRole = async (record: AdminUserRecord, nextRoleId: string) => {
    if (!isSuperAdmin) return;
    setAdminFeedback(null);
    const { error } = await supabase
      .from('admin_users')
      .update({ admin_role_id: nextRoleId })
      .eq('id', record.id);
    if (error) {
      setAdminFeedback({ type: 'err', text: error.message });
      return;
    }
    const nextRoleName = adminRoles.find((r) => r.id === nextRoleId)?.name;
    if (nextRoleName && nextRoleName !== 'super_admin' && !permissionsMap[record.user_id]) {
      const res = await saveAdminPermissionOverride(
        record.user_id,
        getDefaultPermissionsForRole(nextRoleName),
        user.id
      );
      setPermissionsMap(res.map);
    }
    await logAction('update_admin_role', 'admin_user', record.user_id);
    await loadAdmins();
  };

  const handleOpenEditTasks = (record: AdminUserRecord) => {
    if (editingTasksUserId === record.user_id) {
      setEditingTasksUserId(null);
      return;
    }
    setEditingTasksUserId(record.user_id);
    setEditingTasksDraft(
      resolvePermissionsForAdmin(record.role?.name, permissionsMap[record.user_id])
    );
  };

  const handleSaveEditedTasks = async (record: AdminUserRecord) => {
    if (!isSuperAdmin) return;
    if (record.role?.name !== 'super_admin' && editingTasksDraft.length === 0) {
      setAdminFeedback({
        type: 'err',
        text: 'Please select at least 1 task before saving permissions.',
      });
      return;
    }
    setAdminSaving(true);
    setAdminFeedback(null);
    const res = await saveAdminPermissionOverride(record.user_id, editingTasksDraft, user.id);
    setAdminSaving(false);
    if (res.error) {
      setAdminFeedback({ type: 'err', text: res.error });
      return;
    }
    setPermissionsMap(res.map);
    setEditingTasksUserId(null);
    await logAction('update_admin_task_permissions', 'admin_user', record.user_id);
    setAdminFeedback({
      type: 'ok',
      text: `Updated task permissions for ${record.profile?.full_name || 'administrator'}.`,
    });
    if (record.user_id === user.id) {
      await refreshProfile();
    }
  };

  const handleToggleAdminActive = async (record: AdminUserRecord) => {
    if (!isSuperAdmin || record.user_id === user.id) return;
    setAdminFeedback(null);
    const next = !record.is_active;
    const { error } = await supabase
      .from('admin_users')
      .update({ is_active: next })
      .eq('id', record.id);
    if (error) {
      setAdminFeedback({ type: 'err', text: error.message });
      return;
    }
    await logAction(next ? 'activate_admin' : 'deactivate_admin', 'admin_user', record.user_id);
    await loadAdmins();
  };

  const handleRemoveAdmin = async (record: AdminUserRecord) => {
    if (!isSuperAdmin || record.user_id === user.id) return;
    setAdminFeedback(null);
    const { error } = await supabase.from('admin_users').delete().eq('id', record.id);
    if (error) {
      setAdminFeedback({ type: 'err', text: error.message });
      return;
    }
    const nextMap = await removeAdminPermissionOverride(record.user_id, user.id);
    setPermissionsMap(nextMap);
    await logAction('remove_admin', 'admin_user', record.user_id);
    await loadAdmins();
  };

  const resolveReport = async (rep: ModerationReportRow, actionTaken: 'removed' | 'dismissed') => {
    if (!hasAdminPermission('moderation') && !isSuperAdmin) return;
    if (actionTaken === 'removed' && rep.target_type === 'reel') {
      await supabase.from('reels').update({ status: 'removed' }).eq('id', rep.target_id);
    }
    await supabase
      .from('moderation_reports')
      .update({
        status: actionTaken === 'removed' ? 'action_taken' : 'dismissed',
        resolved_by: user.id,
        resolved_at: new Date().toISOString(),
        resolution_note: actionTaken,
      })
      .eq('id', rep.id);
    await logAction(`moderation_${actionTaken}`, rep.target_type, rep.target_id);
    await loadReports();
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!hasAdminPermission('broadcasts') && !isSuperAdmin) || !bcTitle.trim() || !bcBody.trim()) {
      return;
    }

    let normalizedLink: string | null = null;
    if (bcLinkUrl.trim()) {
      const checkedUrl = normalizeHttpUrl(bcLinkUrl);
      if (!checkedUrl) {
        setBcFeedback({
          type: 'err',
          text: 'Please enter a valid http:// or https:// link URL (for example an APK download link).',
        });
        return;
      }
      normalizedLink = normalizeMediaUrl(checkedUrl);
    }

    const finalBody = formatBroadcastBodyWithLink(bcBody, normalizedLink, bcLinkLabel);

    setBcSending(true);
    setBcFeedback(null);
    const { data: bcRow, error } = await supabase
      .from('notification_broadcasts')
      .insert({
        title_en: bcTitle.trim(),
        title_ha: bcTitle.trim(),
        body_en: finalBody,
        body_ha: finalBody,
        action_url: normalizedLink,
        target_audience: 'all',
        created_by: user.id,
      })
      .select('id')
      .single();

    if (error || !bcRow) {
      setBcFeedback({ type: 'err', text: error?.message || 'Failed to create broadcast' });
      setBcSending(false);
      return;
    }

    const { data: sentCount, error: rpcErr } = await supabase.rpc('send_notification_broadcast', {
      p_broadcast_id: bcRow.id,
    });
    setBcSending(false);
    if (rpcErr) {
      setBcFeedback({ type: 'err', text: rpcErr.message });
    } else {
      await logAction('send_broadcast', 'notification_broadcast', bcRow.id);
      setBcTitle('');
      setBcBody('');
      setBcLinkUrl('');
      setBcLinkLabel('');
      setBcFeedback({
        type: 'ok',
        text: `Broadcast delivered cleanly to ${sentCount ?? 0} community members.`,
      });
      void loadBroadcasts();
    }
  };

  const deleteBroadcast = async (broadcastId: string) => {
    if (!hasAdminPermission('broadcasts') && !isSuperAdmin) return;
    setDeletingBroadcastId(broadcastId);
    setBcFeedback(null);

    try {
      const { error: notifErr } = await supabase
        .from('notifications')
        .delete()
        .eq('entity_type', 'broadcast')
        .eq('entity_id', broadcastId);
      if (notifErr) throw notifErr;

      const { error: bcErr } = await supabase
        .from('notification_broadcasts')
        .delete()
        .eq('id', broadcastId);
      if (bcErr) throw bcErr;

      setBroadcastsList((prev) => prev.filter((item) => item.id !== broadcastId));
      setConfirmDeleteBroadcastId(null);
      await logAction('delete_broadcast', 'notification_broadcast', broadcastId);
      setBcFeedback({
        type: 'ok',
        text: 'Notification broadcast deleted for all users.',
      });
    } catch (err) {
      setBcFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to delete notification broadcast.',
      });
    } finally {
      setDeletingBroadcastId(null);
    }
  };

  const saveMaintenanceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPermission('settings') && !isSuperAdmin) return;
    await supabase
      .from('maintenance_settings')
      .update({
        is_maintenance_mode: mEnabled,
        title_en: mTitleEn.trim() || 'Scheduled Maintenance',
        message_en: mMessageEn.trim() || 'We are improving Hanyar Tsira.',
        updated_by: user.id,
      })
      .eq('id', 1);
    await logAction('update_maintenance_settings', 'maintenance_settings', '1');
    await refreshMaintenance();
    setSettingsSaved('Maintenance settings updated.');
  };

  const savePlatformIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAdminPermission('settings') && !isSuperAdmin) return;
    setSavingIdentity(true);
    setIdentityFeedback(null);
    const cleaned: PlatformIdentitySettings = {
      app_name: identity.app_name.trim() || 'HANYAR TSIRA',
      tagline: identity.tagline.trim() || 'Guidance for a Better Life',
      description: identity.description.trim(),
      contact_email: identity.contact_email.trim(),
      contact_phone: identity.contact_phone.trim(),
      website_url: identity.website_url.trim(),
      youtube_url: identity.youtube_url.trim(),
      telegram_url: identity.telegram_url.trim(),
      android_apk_url: (identity.android_apk_url || '').trim(),
      latest_app_version: (identity.latest_app_version || '').trim(),
      update_notes: (identity.update_notes || '').trim(),
    };

    const { error } = await supabase.from('application_settings').upsert(
      {
        key: 'platform_identity',
        value: cleaned,
        description: 'Platform Identity, contact info, and social links displayed on About page',
        is_public: true,
        updated_by: user.id,
      },
      { onConflict: 'key' }
    );

    setSavingIdentity(false);
    if (error) {
      setIdentityFeedback({ type: 'err', text: error.message });
    } else {
      setIdentity(cleaned);
      await logAction('update_platform_identity', 'application_settings');
      setIdentityFeedback({
        type: 'ok',
        text: 'Platform Identity & Links saved and now live on the About page.',
      });
    }
  };

  const allNavItems: {
    id: AdminTabKey;
    group: 'Overview & Content' | 'Community' | 'Governance';
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', group: 'Overview & Content', label: t.admin.dashboard, Icon: LayoutDashboard },
    { id: 'content', group: 'Overview & Content', label: t.admin.content, Icon: Film },
    { id: 'prayer', group: 'Overview & Content', label: 'Prayer & Calendar', Icon: Clock },
    { id: 'users', group: 'Community', label: t.admin.users, Icon: Users },
    {
      id: 'moderation',
      group: 'Community',
      label: t.admin.moderation,
      Icon: Flag,
      badge: stats?.pending_reports || undefined,
    },
    { id: 'broadcasts', group: 'Community', label: t.admin.broadcasts, Icon: Bell },
    {
      id: 'admins',
      group: 'Governance',
      label: t.admin.admins,
      Icon: ShieldCheck,
      badge: adminUsers.length || undefined,
    },
    { id: 'settings', group: 'Governance', label: t.admin.settings, Icon: Settings },
    { id: 'logs', group: 'Governance', label: t.admin.logs, Icon: Activity },
  ];

  const allowedNavSet = new Set(allowedTabs);
  const visibleNavItems = allNavItems.filter((item) => allowedNavSet.has(item.id));
  const navGroups: ('Overview & Content' | 'Community' | 'Governance')[] = [
    'Overview & Content',
    'Community',
    'Governance',
  ];

  const activeNavLabel = visibleNavItems.find((i) => i.id === tab)?.label || t.admin.content;
  const canEditSettings = isSuperAdmin || hasAdminPermission('settings');
  const myScopeSummary = isSuperAdmin
    ? 'All Modules'
    : `${adminPermissions.length} assigned task${adminPermissions.length === 1 ? '' : 's'}`;

  const renderSidebarBody = (onSelectTab: (next: AdminTabKey) => void) => (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="space-y-5">
        {/* Console Brand Header */}
        <div className="flex items-center gap-3 border-b border-[#DBEAFE] dark:border-[#262626] pb-4">
          <span className="h-10 w-10 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
            <Shield className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
              {t.admin.title}
            </p>
            <p className="text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500] truncate tabular-nums">
              {adminRoleName || 'admin'} · {myScopeSummary}
            </p>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-4" aria-label="Admin navigation">
          {navGroups.map((groupName) => {
            const items = visibleNavItems.filter((i) => i.group === groupName);
            if (items.length === 0) return null;
            return (
              <div key={groupName} className="space-y-1">
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#737373]">
                  {groupName}
                </p>
                {items.map(({ id, label, Icon, badge }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectTab(id)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                          : 'text-[#475569] dark:text-[#BDBDBD] hover:bg-[#EFF6FF] dark:hover:bg-[#0B0B0B] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {typeof badge === 'number' && badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-mono tabular-nums ${
                            active
                              ? 'bg-[#FFFFFF]/20 text-[#FFFFFF] dark:bg-[#0B0B0B]/20 dark:text-[#0B0B0B]'
                              : 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#0B0B0B] dark:text-[#FFA500]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      {canEditSettings && (
        <div className="border-t border-[#DBEAFE] dark:border-[#262626] pt-4">
          <button
            type="button"
            onClick={() => void toggleMaintenanceQuick()}
            className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
              mEnabled
                ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Wrench className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.admin.maintenanceMode}</span>
            </span>
            <span className="font-mono tabular-nums shrink-0">{mEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-5 items-start ht-page-enter">
      {/* Persistent Desktop Left Navigation Sidebar (260px) */}
      <aside
        className={`hidden lg:block w-[260px] shrink-0 sticky top-20 p-4 ${SURFACE_CLS}`}
      >
        {renderSidebarBody((next) => setTab(next))}
      </aside>

      {/* Mobile Left-Sidebar Slide-Out Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-black/70 ht-fade-in"
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#FFFFFF] dark:bg-[#171717] border-e border-[#DBEAFE] dark:border-[#262626] p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] overflow-y-auto ht-drawer-in">
            <div className="flex items-center justify-end pb-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close admin menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarBody((next) => {
              setTab(next);
              setMobileNavOpen(false);
            })}
          </aside>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        {/* Top Workspace Header Bar */}
        <header
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5 ${SURFACE_CLS}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500] shrink-0 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] dark:text-[#A3A3A3]">
                <span className="truncate">{t.admin.title}</span>
                <ChevronRight className="h-3 w-3 shrink-0" />
                <span className="text-[#2563EB] dark:text-[#FFA500] truncate">{activeNavLabel}</span>
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tab === 'dashboard' && (
              <button
                type="button"
                onClick={() => void loadDashboard()}
                disabled={loadingStats}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-xs font-semibold text-[#475569] dark:text-[#E5E5E5] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            {isSuperAdmin && tab !== 'admins' && (
              <button
                type="button"
                onClick={() => setTab('admins')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors"
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span>{t.admin.addAdmin}</span>
              </button>
            )}
          </div>
        </header>

        {/* DASHBOARD OVERVIEW */}
        {tab === 'dashboard' && (
          <div className="space-y-5">
            {loadingStats && !stats ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className={`p-5 h-[98px] flex items-center justify-between ${SURFACE_CLS}`}
                  >
                    <div className="space-y-2">
                      <div className="h-3 w-24 rounded bg-[#EFF6FF] dark:bg-[#262626]" />
                      <div className="h-7 w-16 rounded bg-[#EFF6FF] dark:bg-[#262626]" />
                    </div>
                    <div className="h-11 w-11 rounded-xl bg-[#EFF6FF] dark:bg-[#262626]" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  { label: t.admin.totalUsers, value: stats?.total_users ?? 0, Icon: Users },
                  { label: t.admin.totalVideos, value: stats?.total_videos ?? 0, Icon: PlaySquare },
                  { label: t.admin.totalAudios, value: stats?.total_audios ?? 0, Icon: Headphones },
                  { label: t.admin.totalLikes, value: stats?.total_likes ?? 0, Icon: Heart },
                  { label: t.admin.totalReels, value: stats?.total_reels ?? 0, Icon: Film },
                  { label: t.admin.pendingReports, value: stats?.pending_reports ?? 0, Icon: Flag },
                ].map(({ label, value, Icon }, idx) => (
                  <div
                    key={label}
                    className={`p-5 flex items-center justify-between ht-card-interactive ht-stagger-${Math.min(idx + 1, 6)} ${SURFACE_CLS}`}
                  >
                    <div>
                      <p className="text-xs font-medium text-[#475569] dark:text-[#BDBDBD]">
                        {label}
                      </p>
                      <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
                        {formatCompactCount(value)}
                      </p>
                    </div>
                    <span className="h-11 w-11 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Workspace Shortcuts (strictly filtered to permitted tabs) */}
            {visibleNavItems.filter((item) => item.id !== 'dashboard').length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#A3A3A3]">
                  Quick Workspace Access
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {visibleNavItems
                    .filter((item) => item.id !== 'dashboard')
                    .slice(0, 4)
                    .map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`flex items-center justify-between gap-3 p-3.5 text-left text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] ht-card-interactive cursor-pointer ${SURFACE_CLS}`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="h-9 w-9 rounded-lg bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#DBEAFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="truncate">{label}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#94A3B8] shrink-0" />
                      </button>
                    ))}
                </div>
              </section>
            )}

            {/* Assigned Access Summary */}
            <section className={`p-4 sm:p-5 space-y-2 ${SURFACE_CLS}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Your Active Workspace Scope
                </span>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#2563EB] dark:text-[#FFA500]">
                  {isSuperAdmin ? 'Super Admin (Unrestricted)' : `${adminPermissions.length} permitted tasks`}
                </span>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                {isSuperAdmin
                  ? 'You have full governance over all Content CMS sections, User accounts, Moderation, Broadcasts, Settings, and Team Permissions.'
                  : adminPermissions
                      .map((k) => ADMIN_PERMISSION_META.find((m) => m.key === k)?.label || k)
                      .join(' · ')}
              </p>
            </section>
          </div>
        )}

        {/* CONTENT CMS WORKSPACE (Strictly gated by allowedCmsEntities) */}
        {tab === 'content' && (
          <AdminCmsTab
            adminUserId={user.id}
            allowedEntities={allowedCmsEntities}
            onLogAction={logAction}
          />
        )}

        {/* PRAYER TIMES & HIJRI CALENDAR EDITOR */}
        {tab === 'prayer' && (
          <AdminPrayerTab adminUserId={user.id} onLogAction={logAction} />
        )}

        {/* USERS MANAGEMENT */}
        {tab === 'users' && (
          <div className="space-y-4 ht-page-enter">
            <div className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${SURFACE_CLS}`}>
              <div className="relative flex-1 max-w-md min-w-0">
                <Search className="h-4 w-4 text-[#64748B] dark:text-[#737373] absolute left-3.5 top-3" />
                <input
                  type="search"
                  size={1}
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search members by name or @username..."
                  className={`${INPUT_CLS} pl-10`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'verified', label: 'Verified' },
                    { id: 'suspended', label: 'Suspended' },
                    ...(isSuperAdmin ? [{ id: 'admins' as const, label: 'Admins' }] : []),
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserFilter(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      userFilter === f.id
                        ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                        : 'border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingUsers ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={`p-4 h-[74px] ${SURFACE_CLS}`} />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className={`p-8 text-center space-y-2 ${SURFACE_CLS}`}>
                <Users className="h-7 w-7 text-[#64748B] dark:text-[#737373] mx-auto" />
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  No members match your filter
                </p>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  Try clearing the search query or switching the status filter above.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredUsers.map((u) => {
                  const alreadyAdmin = activeAdminUserIds.has(u.id);
                  return (
                    <div
                      key={u.id}
                      className={`flex flex-wrap items-center justify-between gap-3 p-4 ${SURFACE_CLS}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={u.avatar_url || LOGO_SRC}
                          alt={u.full_name || 'Member'}
                          className="h-10 w-10 rounded-full object-cover border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            <span className="truncate">{u.full_name || 'Member'}</span>
                            {u.is_verified && (
                              <BadgeCheck className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
                            )}
                          </p>
                          <p className="text-xs text-[#475569] dark:text-[#BDBDBD] truncate">
                            {u.username ? `@${u.username}` : u.id.slice(0, 8)} ·{' '}
                            <span
                              className={
                                u.is_suspended
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              }
                            >
                              {u.is_suspended ? 'Suspended' : 'Active'}
                            </span>
                            {alreadyAdmin ? ' · Admin' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isSuperAdmin && !alreadyAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectCandidate(u);
                              setTab('admins');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] px-3 py-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>Make Admin</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void toggleVerifyUser(u)}
                          className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                        >
                          {u.is_verified ? 'Unverify' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleSuspendUser(u)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            u.is_suspended
                              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                              : 'border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:text-red-600 dark:hover:text-red-400'
                          }`}
                        >
                          {u.is_suspended ? 'Unsuspend' : 'Suspend'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ADMINS & GRANULAR TASK PERMISSIONS (Super Admin Only) */}
        {tab === 'admins' && isSuperAdmin && (
          <div className="space-y-6 ht-page-enter">
            {/* Add / Configure Administrator Form */}
            <form onSubmit={handleAddAdmin} className={`p-5 sm:p-6 space-y-5 ${SURFACE_CLS}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] dark:border-[#262626] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500]">
                    <UserPlus className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {t.admin.addAdmin} &amp; Assign Specific Tasks
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                      Choose a member and lock them strictly to the exact sections they should manage (e.g. Audios &amp; Videos only).
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 min-w-0">
                {/* Step 1: Member Picker */}
                <div className="space-y-2.5 min-w-0">
                  <label className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    1. Select Member (Search by name, @username, or ID)
                  </label>
                  <div className="relative min-w-0">
                    <Search className="h-4 w-4 text-[#64748B] dark:text-[#737373] absolute left-3.5 top-3" />
                    <input
                      type="search"
                      size={1}
                      value={candidateSearch}
                      onChange={(e) => setCandidateSearch(e.target.value)}
                      placeholder="Search member..."
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>

                  {selectedCandidate ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={selectedCandidate.avatar_url || LOGO_SRC}
                          alt={selectedCandidate.full_name || 'Member'}
                          className="h-9 w-9 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                            {selectedCandidate.full_name || 'Member'}
                          </p>
                          <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD] truncate">
                            @{selectedCandidate.username || selectedCandidate.id.slice(0, 8)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCandidate(null)}
                        className="text-xs font-bold text-[#2563EB] dark:text-[#FFA500] cursor-pointer shrink-0"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <div className="max-h-52 overflow-y-auto rounded-xl border border-[#DBEAFE] dark:border-[#333333] divide-y divide-[#DBEAFE] dark:divide-[#262626]">
                      {candidateResults.length === 0 ? (
                        <p className="p-3 text-xs text-[#475569] dark:text-[#BDBDBD]">
                          No matching signed-in members found. Ask the person to sign in with Google once first.
                        </p>
                      ) : (
                        candidateResults.map((p) => {
                          const existing = activeAdminUserIds.has(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleSelectCandidate(p)}
                              className="w-full flex items-center justify-between gap-2 p-2.5 text-left hover:bg-[#EFF6FF] dark:hover:bg-[#0B0B0B] cursor-pointer"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={p.avatar_url || LOGO_SRC}
                                  alt={p.full_name || 'Member'}
                                  className="h-8 w-8 rounded-full object-cover shrink-0 bg-[#EFF6FF] dark:bg-[#0B0B0B]"
                                />
                                <span className="min-w-0">
                                  <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                                    {p.full_name || 'Member'}
                                  </span>
                                  <span className="block text-[11px] text-[#475569] dark:text-[#BDBDBD] truncate">
                                    @{p.username || p.id.slice(0, 8)}
                                  </span>
                                </span>
                              </span>
                              <span className="text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] shrink-0">
                                {existing ? 'Edit Admin' : 'Select'}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Step 2: Base Role */}
                <div className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      2. Choose Base Role
                    </span>
                    <select
                      value={selectedRoleId}
                      onChange={(e) => handleSelectRoleForNewAdmin(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {adminRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.display_name} ({r.name})
                        </option>
                      ))}
                    </select>
                  </label>

                  {selectedRoleRecord && (
                    <p className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3 text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                      {selectedRoleRecord.description ||
                        'Role base level configured in database. Customize exact allowed tasks below.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Step 3: Granular Task Permissions */}
              <div className="border-t border-[#DBEAFE] dark:border-[#262626] pt-4 space-y-3">
                <div>
                  <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    3. Select Allowed Tasks &amp; CMS Sections
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
                    Only the checked tabs and upload tools below will appear when this admin opens the Admin Panel.
                  </p>
                </div>

                <AdminTaskPermissionsPicker
                  selectedPermissions={selectedPermissions}
                  onChange={setSelectedPermissions}
                  disabled={adminSaving}
                  isTargetSuperAdmin={selectedRoleIsSuper}
                />
              </div>

              {adminFeedback && (
                <div
                  className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                    adminFeedback.type === 'err'
                      ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                      : 'border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFA500]'
                  }`}
                >
                  {adminFeedback.text}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={adminSaving || !selectedCandidate || !selectedRoleId}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {adminSaving ? 'Saving Admin & Tasks...' : 'Save Admin & Assigned Tasks'}
                  </span>
                </button>
              </div>
            </form>

            {/* Current Administrators Roster */}
            <div className={`p-5 sm:p-6 space-y-4 ${SURFACE_CLS}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF] tabular-nums">
                  {t.admin.admins} ({adminUsers.length})
                </h2>
                <span className="text-xs text-[#64748B] dark:text-[#A3A3A3]">
                  Click &ldquo;Edit Tasks&rdquo; on any sub-admin to adjust their allowed sections anytime.
                </span>
              </div>

              {adminUsers.length === 0 ? (
                <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">No administrators found.</p>
              ) : (
                <div className="space-y-3">
                  {adminUsers.map((record) => {
                    const isSelf = record.user_id === user.id;
                    const isRecordSuper = record.role?.name === 'super_admin';
                    const isEditingThis = editingTasksUserId === record.user_id;
                    const summary = formatPermissionSummary(
                      record.role?.name,
                      permissionsMap[record.user_id]
                    );

                    return (
                      <div
                        key={record.id}
                        className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <img
                              src={record.profile?.avatar_url || LOGO_SRC}
                              alt={record.profile?.full_name || 'Admin'}
                              className="h-10 w-10 rounded-full object-cover border border-[#2563EB] dark:border-[#FFA500] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                                <span className="truncate">
                                  {record.profile?.full_name || 'Administrator'}
                                </span>
                                {isSelf && (
                                  <span className="text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] shrink-0">
                                    (You)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#475569] dark:text-[#BDBDBD] truncate">
                                @{record.profile?.username || record.user_id.slice(0, 8)} ·{' '}
                                <span
                                  className={
                                    record.is_active
                                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                      : 'text-slate-500 dark:text-neutral-500 font-semibold'
                                  }
                                >
                                  {record.is_active ? 'Active' : 'Inactive'}
                                </span>
                              </p>
                              <p className="mt-1 text-xs font-medium text-[#2563EB] dark:text-[#FFA500] truncate">
                                Tasks: {summary}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              aria-label="Admin role"
                              disabled={isSelf}
                              value={record.admin_role_id}
                              onChange={(e) => void handleChangeAdminRole(record, e.target.value)}
                              className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF] disabled:opacity-60"
                            >
                              {adminRoles.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.display_name}
                                </option>
                              ))}
                            </select>

                            {!isRecordSuper && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditTasks(record)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                                  isEditingThis
                                    ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                                    : 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                                }`}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span>{isEditingThis ? 'Close Editor' : 'Edit Tasks'}</span>
                              </button>
                            )}

                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleAdminActive(record)}
                                  className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                                >
                                  {record.is_active ? 'Deactivate' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveAdmin(record)}
                                  aria-label="Remove admin"
                                  className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-2 text-[#475569] dark:text-[#BDBDBD] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Expandable Per-Admin Task Permissions Editor */}
                        {isEditingThis && !isRecordSuper && (
                          <div className="border-t border-[#DBEAFE] dark:border-[#262626] pt-4 space-y-3 ht-fade-in">
                            <AdminTaskPermissionsPicker
                              selectedPermissions={editingTasksDraft}
                              onChange={setEditingTasksDraft}
                              disabled={adminSaving}
                              compact
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingTasksUserId(null)}
                                className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-3.5 py-2 text-xs font-bold text-[#475569] dark:text-[#BDBDBD] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={adminSaving}
                                onClick={() => void handleSaveEditedTasks(record)}
                                className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
                              >
                                {adminSaving ? 'Saving...' : 'Save Task Permissions'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODERATION REPORTS */}
        {tab === 'moderation' && (
          <div className="space-y-4 ht-page-enter">
            <div className={`p-4 flex flex-wrap items-center justify-between gap-3 ${SURFACE_CLS}`}>
              <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] tabular-nums">
                Reports Queue ({filteredReports.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'pending', label: 'Pending' },
                    { id: 'resolved', label: 'Resolved' },
                    { id: 'all', label: 'All' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReportFilter(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                      reportFilter === f.id
                        ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                        : 'border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredReports.length === 0 ? (
              <div className={`p-8 text-center space-y-2 ${SURFACE_CLS}`}>
                <Flag className="h-7 w-7 text-[#64748B] dark:text-[#737373] mx-auto" />
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Clean Moderation Queue
                </p>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No reports found in this filter view.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredReports.map((r) => (
                  <div
                    key={r.id}
                    className={`flex flex-wrap items-center justify-between gap-3 p-4 ${SURFACE_CLS}`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {r.target_type} ·{' '}
                        <span className="text-[#2563EB] dark:text-[#FFA500]">{r.status}</span>
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#BDBDBD] break-words">
                        {r.reason}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#737373]">
                        {new Date(r.created_at).toLocaleString()}
                      </p>
                    </div>
                    {r.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void resolveReport(r, 'removed')}
                          className="rounded-lg bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] px-3 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          Remove Target
                        </button>
                        <button
                          type="button"
                          onClick={() => void resolveReport(r, 'dismissed')}
                          className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-3 py-1.5 text-xs font-bold text-[#475569] dark:text-[#BDBDBD] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BROADCASTS */}
        {tab === 'broadcasts' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start min-w-0 ht-page-enter">
            <form
              onSubmit={sendBroadcast}
              className={`w-full max-w-full min-w-0 p-5 sm:p-6 space-y-4 ${SURFACE_CLS}`}
            >
              <div className="flex items-center gap-2.5 border-b border-[#DBEAFE] dark:border-[#262626] pb-3">
                <Bell className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500]" />
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Send Global Notification Broadcast
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    Delivered immediately to all registered members inside Notifications.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Sanarwar Sabunta Asusu (Hausa)
                  </p>
                  <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
                    Load ready-made Hausa message asking all members to update their account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBcTitle('Sanarwa Mai Muhimmanci: Ku Sabunta Asusunku (Update Account)');
                    setBcBody(
                      "Assalamu Alaikum 'yan uwa masu albarka,\n\nMuna sanar da dukkan masu amfani da manhajar HANYAR TSIRA cewa an ƙara sabbin gyare-gyare da ingantattun tsare-tsare a cikin app ɗin, ciki har da damar buɗe asusu ko shiga ta hanyar Gmail da Kalmar Sirri (Password) baya ga Shiga da Google.\n\nMuna roƙon kowa ya sabunta asusunsa (Update Account) ta bin waɗannan matakan:\n1. Shiga shafin Profile (Asusu) ka danna Edit Profile domin sabunta sunanka, @username, da hotonka.\n2. Shiga shafin Settings (Saituna) -> Sabunta Asusu da Kalmar Sirri domin saita ko sabunta Password ɗinka da lambar tsaro (PIN).\n3. Tabbatar kana amfani da sabuwar manhajar Hanyar Tsira.\n\nAllah Ya sa mu dace, Amin."
                    );
                    if (identity.android_apk_url && isSafeHttpUrl(identity.android_apk_url)) {
                      setBcLinkUrl(identity.android_apk_url);
                      setBcLinkLabel('Sauke Sabon App');
                    }
                    setBcFeedback(null);
                  }}
                  className="min-h-[38px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-3 py-1.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] shrink-0 cursor-pointer"
                >
                  Cika Saƙon Hausa
                </button>
              </div>

              <input
                type="text"
                required
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder="Notification Title"
                className={INPUT_CLS}
              />
              <textarea
                rows={4}
                required
                value={bcBody}
                onChange={(e) => setBcBody(e.target.value)}
                placeholder="Broadcast message... (you can also paste a link directly)"
                className={INPUT_CLS}
              />

              <div className="rounded-xl border border-[#DBEAFE] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    <Link2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>Optional Action / APK Update Link</span>
                  </label>
                  {identity.android_apk_url && isSafeHttpUrl(identity.android_apk_url) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBcLinkUrl(identity.android_apk_url || '');
                        if (!bcLinkLabel.trim()) {
                          setBcLinkLabel('Download New Hanyar Tsira APK');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 px-2.5 py-1 text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] hover:opacity-90 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      <span>Use App APK Link</span>
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={bcLinkUrl}
                  onChange={(e) => setBcLinkUrl(e.target.value)}
                  placeholder="https://github.com/.../releases/latest/download/Hanyar-Tsira.apk"
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  value={bcLinkLabel}
                  onChange={(e) => setBcLinkLabel(e.target.value)}
                  placeholder="Button text (e.g. Sauke Sabon App)"
                  className={INPUT_CLS}
                />
              </div>

              {bcFeedback && (
                <p
                  className={`text-xs font-semibold ${
                    bcFeedback.type === 'err'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[#2563EB] dark:text-[#FFA500]'
                  }`}
                >
                  {bcFeedback.text}
                </p>
              )}
              <button
                type="submit"
                disabled={bcSending}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span>{bcSending ? 'Sending...' : 'Send Broadcast'}</span>
              </button>
            </form>

            {/* Sent Broadcasts History & Delete Management */}
            <div className={`w-full max-w-full min-w-0 p-5 sm:p-6 space-y-4 ${SURFACE_CLS}`}>
              <div className="flex items-center justify-between gap-2 border-b border-[#DBEAFE] dark:border-[#262626] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Sent Notifications ({broadcastsList.length})
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    Deleting a broadcast removes it from every user&apos;s Notifications inbox.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadBroadcasts()}
                  aria-label="Refresh broadcasts"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-2.5 py-1.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingBroadcasts ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {loadingBroadcasts ? (
                <p className="py-6 text-center text-xs text-[#475569] dark:text-[#BDBDBD]">
                  Loading sent notifications...
                </p>
              ) : broadcastsList.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No broadcast notifications sent yet.
                </p>
              ) : (
                <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                  {broadcastsList.map((b) => {
                    const parsed = parseNotificationContent(b.body_en);
                    const rawPrimary =
                      b.action_url && isSafeHttpUrl(b.action_url)
                        ? b.action_url
                        : parsed.actionLinks[0]?.url || null;
                    const primaryLink = rawPrimary ? normalizeMediaUrl(rawPrimary) : null;
                    const isPrimaryApk = primaryLink ? isApkDownloadUrl(primaryLink) : false;
                    const isPrimaryDirectFile = primaryLink ? isDirectApkFileUrl(primaryLink) : false;
                    const primaryLabel =
                      parsed.actionLinks[0]?.label && parsed.actionLinks[0].label !== 'Open Link'
                        ? parsed.actionLinks[0].label
                        : isPrimaryApk
                          ? 'Sauke Sabon App'
                          : 'Open Link';
                    const isConfirming = confirmDeleteBroadcastId === b.id;
                    const isDeleting = deletingBroadcastId === b.id;

                    return (
                      <div
                        key={b.id}
                        className="rounded-xl border border-[#DBEAFE] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
                              {b.title_en}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#9E9E9E]">
                              Sent to {b.sent_count} users ·{' '}
                              {new Date(b.sent_at || b.created_at).toLocaleString()}
                            </p>
                          </div>

                          {!isConfirming ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBroadcastId(b.id)}
                              aria-label="Delete broadcast notification"
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-[11px] font-bold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void deleteBroadcast(b.id)}
                                className="rounded-lg bg-red-600 hover:bg-red-700 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer"
                              >
                                {isDeleting ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteBroadcastId(null)}
                                className="rounded-lg border border-[#CBD5E1] dark:border-[#333333] px-2.5 py-1 text-[11px] font-semibold text-[#475569] dark:text-[#BDBDBD] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>

                        {parsed.cleanText && (
                          <p className="text-xs text-[#475569] dark:text-[#BDBDBD] whitespace-pre-line break-words">
                            {parsed.cleanText}
                          </p>
                        )}

                        {primaryLink && (
                          <a
                            href={primaryLink}
                            download={isPrimaryDirectFile ? 'Hanyar-Tsira.apk' : undefined}
                            target={isPrimaryDirectFile ? undefined : '_blank'}
                            rel={isPrimaryDirectFile ? undefined : 'noopener noreferrer'}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] dark:bg-[#171717] border border-[#BFDBFE] dark:border-[#333333] px-3 py-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:opacity-90 break-all"
                          >
                            {isPrimaryApk ? (
                              <Download className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{primaryLabel}</span>
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PLATFORM SETTINGS */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start min-w-0 ht-page-enter">
            <form
              onSubmit={savePlatformIdentity}
              className={`w-full max-w-full min-w-0 p-5 sm:p-6 space-y-4 ${SURFACE_CLS}`}
            >
              <div className="flex items-center gap-2 border-b border-[#DBEAFE] dark:border-[#262626] pb-3">
                <Globe className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500]" />
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Platform Identity &amp; Links
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    Displayed publicly on the About page.
                  </p>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  App Name
                </span>
                <input
                  type="text"
                  size={1}
                  value={identity.app_name}
                  onChange={(e) => setIdentity((p) => ({ ...p, app_name: e.target.value }))}
                  placeholder="HANYAR TSIRA"
                  className={INPUT_CLS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  Tagline
                </span>
                <input
                  type="text"
                  size={1}
                  value={identity.tagline}
                  onChange={(e) => setIdentity((p) => ({ ...p, tagline: e.target.value }))}
                  placeholder="Guidance for a Better Life"
                  className={INPUT_CLS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  Description
                </span>
                <textarea
                  rows={3}
                  value={identity.description}
                  onChange={(e) => setIdentity((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe Hanyar Tsira mission, scholars, and Da'awah services..."
                  className={INPUT_CLS}
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 min-w-0">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                    Contact Email
                  </span>
                  <input
                    type="email"
                    value={identity.contact_email}
                    onChange={(e) => setIdentity((p) => ({ ...p, contact_email: e.target.value }))}
                    placeholder="contact@example.com"
                    className={INPUT_CLS}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                    Contact Phone
                  </span>
                  <input
                    type="tel"
                    value={identity.contact_phone}
                    onChange={(e) => setIdentity((p) => ({ ...p, contact_phone: e.target.value }))}
                    placeholder="09133584293"
                    className={INPUT_CLS}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  Website URL
                </span>
                <input
                  type="url"
                  value={identity.website_url}
                  onChange={(e) => setIdentity((p) => ({ ...p, website_url: e.target.value }))}
                  placeholder="https://example.com"
                  className={INPUT_CLS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  YouTube URL
                </span>
                <input
                  type="url"
                  value={identity.youtube_url}
                  onChange={(e) => setIdentity((p) => ({ ...p, youtube_url: e.target.value }))}
                  placeholder="https://youtube.com/@..."
                  className={INPUT_CLS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  Telegram URL
                </span>
                <input
                  type="url"
                  value={identity.telegram_url}
                  onChange={(e) => setIdentity((p) => ({ ...p, telegram_url: e.target.value }))}
                  placeholder="https://t.me/..."
                  className={INPUT_CLS}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  Direct Android APK Download URL (used in Invite Friends & Update Banner)
                </span>
                <input
                  type="url"
                  value={identity.android_apk_url || ''}
                  onChange={(e) => setIdentity((p) => ({ ...p, android_apk_url: e.target.value }))}
                  placeholder="https://github.com/USER/REPO/releases/latest/download/Hanyar-Tsira.apk"
                  className={INPUT_CLS}
                />
              </label>

              <div className="rounded-xl border border-[#DBEAFE] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Notify Downloaded APK Users of New Update
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                      Current build running here: v{CURRENT_APP_VERSION}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setIdentity((p) => ({
                        ...p,
                        latest_app_version: CURRENT_APP_VERSION,
                        update_notes:
                          p.update_notes ||
                          'Sabon update mai gyaran Al-Kur’ani, sanarwa da sauran gyare-gyare ya fito. Ku sauke sabon APK.',
                      }))
                    }
                    className="rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-2.5 py-1 text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                  >
                    Publish v{CURRENT_APP_VERSION}
                  </button>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                    Latest Published App Version (e.g. 2.1.0)
                  </span>
                  <input
                    type="text"
                    value={identity.latest_app_version || ''}
                    onChange={(e) =>
                      setIdentity((p) => ({ ...p, latest_app_version: e.target.value }))
                    }
                    placeholder={CURRENT_APP_VERSION}
                    className={INPUT_CLS}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                    Update Release Notes (shown on older APKs)
                  </span>
                  <textarea
                    rows={2}
                    value={identity.update_notes || ''}
                    onChange={(e) => setIdentity((p) => ({ ...p, update_notes: e.target.value }))}
                    placeholder="What changed in this update..."
                    className={INPUT_CLS}
                  />
                </label>
              </div>

              {identityFeedback && (
                <p
                  className={`text-xs font-semibold ${
                    identityFeedback.type === 'err'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[#2563EB] dark:text-[#FFA500]'
                  }`}
                >
                  {identityFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={savingIdentity}
                className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {savingIdentity ? 'Saving...' : 'Save Platform Identity & Links'}
              </button>
            </form>

            <form onSubmit={saveMaintenanceSettings} className={`p-5 sm:p-6 space-y-4 ${SURFACE_CLS}`}>
              <div className="flex items-center gap-2 border-b border-[#DBEAFE] dark:border-[#262626] pb-3">
                <Wrench className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500]" />
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Maintenance Mode Configuration
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    Temporarily pause access for regular users during updates.
                  </p>
                </div>
              </div>
              <label className="flex items-center justify-between text-sm font-medium text-[#0F172A] dark:text-[#FFFFFF] cursor-pointer">
                <span>Enable Maintenance Gate for Non-Admins</span>
                <input
                  type="checkbox"
                  checked={mEnabled}
                  onChange={(e) => setMEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB] dark:accent-[#FFA500]"
                />
              </label>
              <input
                type="text"
                value={mTitleEn}
                onChange={(e) => setMTitleEn(e.target.value)}
                placeholder="Maintenance Title"
                className={INPUT_CLS}
              />
              <textarea
                rows={3}
                value={mMessageEn}
                onChange={(e) => setMMessageEn(e.target.value)}
                placeholder="Maintenance Message"
                className={INPUT_CLS}
              />
              {settingsSaved && (
                <p className="text-xs font-semibold text-[#2563EB] dark:text-[#FFA500]">
                  {settingsSaved}
                </p>
              )}
              <button
                type="submit"
                className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold cursor-pointer"
              >
                Save Maintenance Settings
              </button>
            </form>
          </div>
        )}

        {/* ACTIVITY LOGS */}
        {tab === 'logs' && (
          <div className="space-y-4 ht-page-enter">
            <div className={`p-4 flex flex-wrap items-center justify-between gap-3 ${SURFACE_CLS}`}>
              <div className="relative flex-1 max-w-md min-w-0">
                <Search className="h-4 w-4 text-[#64748B] dark:text-[#737373] absolute left-3.5 top-3" />
                <input
                  type="search"
                  size={1}
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filter activity logs by action or target..."
                  className={`${INPUT_CLS} pl-10`}
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#A3A3A3]">
                {filteredLogs.length} events
              </span>
            </div>

            {filteredLogs.length === 0 ? (
              <div className={`p-8 text-center space-y-2 ${SURFACE_CLS}`}>
                <Activity className="h-7 w-7 text-[#64748B] dark:text-[#737373] mx-auto" />
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  No Activity Logs Found
                </p>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  Administrator actions will appear here automatically.
                </p>
              </div>
            ) : (
              <div className={`divide-y divide-[#DBEAFE] dark:divide-[#262626] overflow-hidden ${SURFACE_CLS}`}>
                {filteredLogs.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs hover:bg-[#F8FAFC] dark:hover:bg-[#1F1F1F] transition-colors"
                  >
                    <span className="font-mono font-bold text-[#2563EB] dark:text-[#FFA500] break-all">
                      {l.action}
                    </span>
                    <span className="font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                      {l.target_type || '-'} · {new Date(l.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
