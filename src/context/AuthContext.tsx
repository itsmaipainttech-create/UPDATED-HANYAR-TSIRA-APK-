import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import type { Session, User } from '@supabase/supabase-js';
import { isNativeMobileApp, syncNativeStatusBar } from '../lib/native';
import {
  ADMIN_USER_PERMISSIONS_SETTINGS_KEY,
  type AdminPermissionKey,
  normalizePermissionsMap,
  resolvePermissionsForAdmin,
} from '../lib/adminPermissions';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { TRANSLATIONS, type Translations } from '../i18n/translations';
import type {
  LanguageCode,
  MaintenanceSettings,
  Profile,
  ThemePreference,
} from '../types/database';

export const POST_AUTH_VIEW_KEY = 'ht_post_auth_view';
export const POST_AUTH_ACTION_KEY = 'ht_post_auth_action';

function safeGetLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function safeGetSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function safeRemoveSession(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function getAuthRedirectUrl(): string {
  const cleanPath = window.location.pathname.replace(/index\.html$/, '');
  return isNativeMobileApp()
    ? 'com.hanyartsira.app://auth/callback'
    : `${window.location.origin}${cleanPath}`;
}

function withTimeout<T>(promise: PromiseLike<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${label} timed out`));
    }, ms);
    Promise.resolve(promise)
      .then((val) => {
        window.clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

function cleanOAuthQueryParams() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of ['code', 'state', 'error', 'error_description', 'error_code']) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) {
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, document.title, nextUrl || './');
  }
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  adminRoleName: string | null;
  adminPermissions: AdminPermissionKey[];
  hasAdminPermission: (permission: AdminPermissionKey) => boolean;
  loadingAuth: boolean;
  checkingAdmin: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (intendedView?: string) => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string, intendedView?: string) => Promise<{ error?: string }>;
  signUpWithEmail: (params: {
    fullName: string;
    email: string;
    password: string;
    intendedView?: string;
  }) => Promise<{ error?: string; needsEmailVerification?: boolean }>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  updateAccountPassword: (newPassword: string) => Promise<{ error?: string }>;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  showAuthModal: boolean;
  setShowAuthModal: (open: boolean) => void;
  requireAuth: (onAuthed?: () => void, postAuthAction?: string) => boolean;
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: Translations;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  pinRequired: boolean;
  pinUnlocked: boolean;
  unlockWithPin: (pin: string) => Promise<{ valid: boolean; locked?: boolean; attemptsRemaining?: number }>;
  recoverPinWithGoogle: () => Promise<void>;
  refreshSecurityState: () => Promise<void>;
  maintenance: MaintenanceSettings | null;
  refreshMaintenance: () => Promise<void>;
  isOnline: boolean;
  unreadNotifications: number;
  refreshCounts: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRoleName, setAdminRoleName] = useState<string | null>(null);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissionKey[]>([]);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [pinRequired, setPinRequired] = useState(false);
  const [pinUnlocked, setPinUnlocked] = useState(true);
  const [maintenance, setMaintenance] = useState<MaintenanceSettings | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const [lang, setLangState] = useState<LanguageCode>(() => {
    const saved = safeGetLocal('ht_lang');
    return saved === 'ha' || saved === 'ar' ? saved : 'en';
  });

  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const saved = safeGetLocal('ht_theme');
    return saved === 'light' || saved === 'system' ? saved : 'dark';
  });

  const applyLanguage = useCallback((nextLang: LanguageCode) => {
    setLangState(nextLang);
    safeSetLocal('ht_lang', nextLang);
    document.documentElement.lang = nextLang;
    document.documentElement.dir = nextLang === 'ar' ? 'rtl' : 'ltr';
  }, []);

  const syncThemeMeta = useCallback((isDark: boolean) => {
    void syncNativeStatusBar(isDark);
  }, []);

  const applyTheme = useCallback(
    (nextTheme: ThemePreference) => {
      setThemeState(nextTheme);
      safeSetLocal('ht_theme', nextTheme);
      const root = document.documentElement;
      let isDark = true;
      if (nextTheme === 'dark') {
        root.classList.add('dark');
        isDark = true;
      } else if (nextTheme === 'light') {
        root.classList.remove('dark');
        isDark = false;
      } else {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.toggle('dark', isDark);
      }
      syncThemeMeta(isDark);
    },
    [syncThemeMeta]
  );

  useEffect(() => {
    applyLanguage(lang);
    applyTheme(theme);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (theme === 'system') {
        document.documentElement.classList.toggle('dark', media.matches);
        syncThemeMeta(media.matches);
      }
    };
    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, [lang, theme, applyLanguage, applyTheme, syncThemeMeta]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshMaintenance = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data } = await withTimeout(
        supabase.from('maintenance_settings').select('*').eq('id', 1).maybeSingle(),
        8000,
        'Maintenance check'
      );
      if (data) {
        setMaintenance(data as MaintenanceSettings);
      }
    } catch {
      // Non-fatal when offline or slow
    }
  }, []);

  const refreshCounts = useCallback(async () => {
    if (!user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      setUnreadNotifications(count || 0);
    } catch {
      // Ignore transient count failure
    }
  }, [user]);

  const refreshSecurityState = useCallback(async () => {
    if (!user) {
      setPinRequired(false);
      setPinUnlocked(true);
      return;
    }
    try {
      const { data } = await supabase
        .from('user_security_settings')
        .select('pin_enabled')
        .eq('user_id', user.id)
        .maybeSingle();
      const enabled = Boolean(data?.pin_enabled);
      setPinRequired(enabled);
      if (!enabled) {
        setPinUnlocked(true);
      }
    } catch {
      // Keep current pin state on transient error
    }
  }, [user]);

  const loadUserContext = useCallback(
    async (activeUser: User | null) => {
      if (!activeUser) {
        setProfile(null);
        setIsAdmin(false);
        setAdminRoleName(null);
        setAdminPermissions([]);
        setPinRequired(false);
        setPinUnlocked(true);
        setUnreadNotifications(0);
        setCheckingAdmin(false);
        return;
      }

      setCheckingAdmin(true);
      try {
        const [profileRes, adminRes, secRes, notifRes] = await withTimeout(
          Promise.all([
            supabase.from('profiles').select('*').eq('id', activeUser.id).maybeSingle(),
            supabase
              .from('admin_users')
              .select('is_active, admin_roles(name)')
              .eq('user_id', activeUser.id)
              .eq('is_active', true)
              .maybeSingle(),
            supabase
              .from('user_security_settings')
              .select('pin_enabled')
              .eq('user_id', activeUser.id)
              .maybeSingle(),
            supabase
              .from('notifications')
              .select('id', { count: 'exact', head: true })
              .eq('user_id', activeUser.id)
              .eq('is_read', false),
          ]),
          10000,
          'Profile & role check'
        );

        if (profileRes.data) {
          const p = profileRes.data as Profile;
          setProfile(p);
          if (p.preferred_language && !safeGetLocal('ht_lang_manual')) {
            applyLanguage(p.preferred_language);
          }
        } else {
          // Fallback if profile trigger wasn't yet visible
          const { data: created } = await supabase
            .from('profiles')
            .upsert(
              {
                id: activeUser.id,
                full_name:
                  (activeUser.user_metadata?.full_name as string | undefined) ||
                  (activeUser.user_metadata?.name as string | undefined) ||
                  activeUser.email?.split('@')[0] ||
                  'Member',
                avatar_url:
                  (activeUser.user_metadata?.avatar_url as string | undefined) ||
                  (activeUser.user_metadata?.picture as string | undefined) ||
                  null,
              },
              { onConflict: 'id' }
            )
            .select('*')
            .maybeSingle();
          if (created) setProfile(created as Profile);
        }

        const adminActive = Boolean(adminRes.data?.is_active);
        setIsAdmin(adminActive);
        const roleObj = adminRes.data?.admin_roles as unknown as { name?: string } | null;
        const resolvedRoleName = roleObj?.name || null;
        setAdminRoleName(resolvedRoleName);

        if (adminActive) {
          let customPerms: AdminPermissionKey[] | undefined;
          try {
            const { data: permRow } = await withTimeout(
              supabase
                .from('application_settings')
                .select('value')
                .eq('key', ADMIN_USER_PERMISSIONS_SETTINGS_KEY)
                .maybeSingle(),
              5000,
              'Admin permissions check'
            );
            const permMap = normalizePermissionsMap(permRow?.value);
            customPerms = permMap[activeUser.id];
          } catch {
            // Fall back cleanly to role defaults on transient fetch failure
          }
          setAdminPermissions(resolvePermissionsForAdmin(resolvedRoleName, customPerms));
        } else {
          setAdminPermissions([]);
        }

        const hasPin = Boolean(secRes.data?.pin_enabled);
        setPinRequired(hasPin);
        if (hasPin) {
          const sessionPinKey = `ht_pin_ok_${activeUser.id}`;
          setPinUnlocked(safeGetSession(sessionPinKey) === '1');
        } else {
          setPinUnlocked(true);
        }

        setUnreadNotifications(notifRes.count || 0);
      } catch {
        // Prevent hanging on transient network errors during sign-in
      } finally {
        setCheckingAdmin(false);
      }
    },
    [applyLanguage]
  );

  const refreshProfile = useCallback(async () => {
    await loadUserContext(user);
  }, [loadUserContext, user]);

  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured) {
      setLoadingAuth(false);
      return;
    }

    async function init() {
      try {
        const params = new URLSearchParams(window.location.search);
        const oauthErr = params.get('error_description') || params.get('error');
        const hasOAuthCode = params.has('code');
        if (oauthErr) {
          setAuthError(decodeURIComponent(oauthErr));
          cleanOAuthQueryParams();
        }

        const [sessionResult] = await Promise.allSettled([
          withTimeout(supabase.auth.getSession(), 10000, 'Authentication check'),
          refreshMaintenance(),
        ]);

        if (!mounted) return;
        const currentSession =
          sessionResult.status === 'fulfilled' ? sessionResult.value.data.session : null;

        if (hasOAuthCode) {
          cleanOAuthQueryParams();
        }

        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        await loadUserContext(currentSession?.user ?? null);
      } catch (err) {
        if (mounted) {
          setAuthError(err instanceof Error ? err.message : 'Failed to initialize session');
        }
      } finally {
        if (mounted) setLoadingAuth(false);
      }
    }

    void init();

    const { data: authSub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_IN') {
        cleanOAuthQueryParams();
      }
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      void loadUserContext(nextSession?.user ?? null);
      if (nextSession) {
        setShowAuthModal(false);
        setAuthError(null);
      }
    });

    const maintenanceSub = supabase
      .channel('ht_maintenance_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'maintenance_settings' },
        (payload) => {
          if (payload.new) {
            setMaintenance(payload.new as MaintenanceSettings);
          }
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
      void supabase.removeChannel(maintenanceSub);
    };
  }, [loadUserContext, refreshMaintenance]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    const notifSub = supabase
      .channel(`ht_notif_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void refreshCounts();
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(notifSub);
    };
  }, [user, refreshCounts]);

  useEffect(() => {
    if (!isNativeMobileApp()) return;
    const handlePromise = CapApp.addListener('appUrlOpen', async ({ url }) => {
      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        if (code) {
          await supabase.auth.exchangeCodeForSession(code);
        }
      } catch {
        // Ignore malformed deep link
      }
    });
    return () => {
      void handlePromise.then((h) => h.remove());
    };
  }, []);

  const signInWithGoogle = useCallback(async (intendedView?: string): Promise<{ error?: string }> => {
    setAuthError(null);
    if (!isSupabaseConfigured) {
      const msg = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.';
      setAuthError(msg);
      return { error: msg };
    }
    if (intendedView) {
      safeSetSession(POST_AUTH_VIEW_KEY, intendedView);
    }

    const redirectUrl = getAuthRedirectUrl();

    try {
      const { error } = await withTimeout(
        supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: redirectUrl,
            queryParams: {
              access_type: 'offline',
              prompt: 'select_account',
            },
          },
        }),
        10000,
        'Google Sign-In'
      );
      if (error) {
        setAuthError(error.message);
        return { error: error.message };
      }
      return {};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to Google Sign-In.';
      setAuthError(msg);
      return { error: msg };
    }
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string, intendedView?: string): Promise<{ error?: string }> => {
      setAuthError(null);
      if (!isSupabaseConfigured) {
        const msg = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.';
        setAuthError(msg);
        return { error: msg };
      }
      if (intendedView) {
        safeSetSession(POST_AUTH_VIEW_KEY, intendedView);
      }
      try {
        const { error } = await withTimeout(
          supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
          }),
          12000,
          'Email Sign-In'
        );
        if (error) {
          setAuthError(error.message);
          return { error: error.message };
        }
        return {};
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sign in with email.';
        setAuthError(msg);
        return { error: msg };
      }
    },
    []
  );

  const signUpWithEmail = useCallback(
    async ({
      fullName,
      email,
      password,
      intendedView,
    }: {
      fullName: string;
      email: string;
      password: string;
      intendedView?: string;
    }): Promise<{ error?: string; needsEmailVerification?: boolean }> => {
      setAuthError(null);
      if (!isSupabaseConfigured) {
        const msg = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.';
        setAuthError(msg);
        return { error: msg };
      }
      if (intendedView) {
        safeSetSession(POST_AUTH_VIEW_KEY, intendedView);
      }

      const redirectUrl = getAuthRedirectUrl();
      try {
        const { data, error } = await withTimeout(
          supabase.auth.signUp({
            email: email.trim().toLowerCase(),
            password,
            options: {
              data: {
                full_name: fullName.trim(),
              },
              emailRedirectTo: redirectUrl,
            },
          }),
          12000,
          'Create Account'
        );
        if (error) {
          setAuthError(error.message);
          return { error: error.message };
        }
        // Supabase returns user with empty identities array when email already exists and confirmation is enabled
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          const existsMsg = 'An account with this email already exists. Please sign in instead.';
          setAuthError(existsMsg);
          return { error: existsMsg };
        }
        if (data.session) {
          return { needsEmailVerification: false };
        }
        return { needsEmailVerification: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to create account right now.';
        setAuthError(msg);
        return { error: msg };
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<{ error?: string }> => {
    setAuthError(null);
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured.' };
    }
    try {
      const { error } = await withTimeout(
        supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: getAuthRedirectUrl(),
        }),
        12000,
        'Password Reset'
      );
      if (error) {
        return { error: error.message };
      }
      return {};
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unable to send password reset link.',
      };
    }
  }, []);

  const updateAccountPassword = useCallback(
    async (newPassword: string): Promise<{ error?: string }> => {
      if (!isSupabaseConfigured) {
        return { error: 'Supabase is not configured.' };
      }
      try {
        const { error } = await withTimeout(
          supabase.auth.updateUser({ password: newPassword }),
          12000,
          'Update Password'
        );
        if (error) {
          return { error: error.message };
        }
        setIsPasswordRecovery(false);
        return {};
      } catch (err) {
        return {
          error: err instanceof Error ? err.message : 'Unable to update password.',
        };
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    if (user) {
      safeRemoveSession(`ht_pin_ok_${user.id}`);
    }
    safeRemoveSession(POST_AUTH_VIEW_KEY);
    safeRemoveSession(POST_AUTH_ACTION_KEY);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
    setAdminRoleName(null);
    setAdminPermissions([]);
    setPinRequired(false);
    setPinUnlocked(true);
    setIsPasswordRecovery(false);
    setCheckingAdmin(false);
  }, [user]);

  const requireAuth = useCallback(
    (onAuthed?: () => void, postAuthAction?: string) => {
      if (user && !profile?.is_suspended) {
        onAuthed?.();
        return true;
      }
      if (postAuthAction) {
        safeSetSession(POST_AUTH_ACTION_KEY, postAuthAction);
      }
      setShowAuthModal(true);
      return false;
    },
    [user, profile]
  );

  const setLang = useCallback(
    (nextLang: LanguageCode) => {
      safeSetLocal('ht_lang_manual', '1');
      applyLanguage(nextLang);
      if (user && isSupabaseConfigured) {
        void supabase
          .from('profiles')
          .update({ preferred_language: nextLang })
          .eq('id', user.id);
      }
    },
    [applyLanguage, user]
  );

  const setTheme = useCallback(
    (nextTheme: ThemePreference) => {
      applyTheme(nextTheme);
      if (user && isSupabaseConfigured) {
        void supabase
          .from('profiles')
          .update({ theme_preference: nextTheme })
          .eq('id', user.id);
      }
    },
    [applyTheme, user]
  );

  const unlockWithPin = useCallback(
    async (pin: string) => {
      const { data, error } = await supabase.rpc('verify_application_pin', { p_pin: pin });
      if (error || !data) {
        return { valid: false };
      }
      const res = data as { valid: boolean; locked?: boolean; attempts_remaining?: number };
      if (res.valid && user) {
        safeSetSession(`ht_pin_ok_${user.id}`, '1');
        setPinUnlocked(true);
      }
      return {
        valid: Boolean(res.valid),
        locked: res.locked,
        attemptsRemaining: res.attempts_remaining,
      };
    },
    [user]
  );

  const recoverPinWithGoogle = useCallback(async () => {
    if (isSupabaseConfigured) {
      await supabase.rpc('disable_application_pin');
    }
    if (user) {
      safeRemoveSession(`ht_pin_ok_${user.id}`);
    }
    setPinRequired(false);
    setPinUnlocked(true);
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        isAdmin,
        adminRoleName,
        adminPermissions,
        hasAdminPermission: (permission: AdminPermissionKey) =>
          adminRoleName === 'super_admin' || adminPermissions.includes(permission),
        loadingAuth,
        checkingAdmin,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        updateAccountPassword,
        isPasswordRecovery,
        clearPasswordRecovery: () => setIsPasswordRecovery(false),
        signOut,
        refreshProfile,
        showAuthModal,
        setShowAuthModal,
        requireAuth,
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        theme,
        setTheme,
        pinRequired,
        pinUnlocked,
        unlockWithPin,
        recoverPinWithGoogle,
        refreshSecurityState,
        maintenance,
        refreshMaintenance,
        isOnline,
        unreadNotifications,
        refreshCounts,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
