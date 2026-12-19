import React, { useCallback, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  ChevronRight,
  Compass,
  Download,
  Eye,
  EyeOff,
  Film,
  Headphones,
  HelpCircle,
  Home,
  Info,
  KeyRound,
  ListPlus,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  PlaySquare,
  Plus,
  Settings,
  Shield,
  Sparkles,
  User,
  Users,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { POST_AUTH_VIEW_KEY, useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { triggerHaptic } from '../lib/native';
import { PersistentAudioPlayer } from './MediaPlayers';
import { PWAInstallButton } from './PWAInstallButton';
import { AdMobBottomBanner } from './AdMobBottomBanner';
import { SupportBottomBanner } from './SupportBottomBanner';

export type AppRoute =
  | 'home'
  | 'quran'
  | 'scholars'
  | 'audios'
  | 'videos'
  | 'reels'
  | 'explore'
  | 'adhkar'
  | 'bookmarks'
  | 'downloads'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'help'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'admin';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;

export function Layout({
  route,
  onNavigate,
  onOpenUploadReel,
  onOpenCreatePlaylist,
  onOpenAdhkarTab,
  onOpenInvite,
  onSelectScholar,
  children,
}: {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
  onOpenUploadReel: () => void;
  onOpenCreatePlaylist: () => void;
  onOpenAdhkarTab?: (
    tab: 'tasbih' | 'duas' | 'prayer' | 'calendar' | 'tools' | 'quiz' | 'asma'
  ) => void;
  onOpenInvite?: () => void;
  onSelectScholar?: (scholarId: string) => void;
  children: React.ReactNode;
}) {
  const {
    user,
    profile,
    isAdmin,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    updateAccountPassword,
    isPasswordRecovery,
    clearPasswordRecovery,
    signOut,
    showAuthModal,
    setShowAuthModal,
    requireAuth,
    lang,
    t,
    pinRequired,
    pinUnlocked,
    unlockWithPin,
    recoverPinWithGoogle,
    maintenance,
    isOnline,
    unreadNotifications,
  } = useAuth();

  const { currentAudio } = usePlayer();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [supportBannerVisible, setSupportBannerVisible] = useState(false);
  const [adMobHeight, setAdMobHeight] = useState(0);
  const handleSupportBannerVisibility = useCallback((visible: boolean) => {
    setSupportBannerVisible(visible);
  }, []);
  const handleAdMobHeightChange = useCallback((heightDp: number) => {
    setAdMobHeight(heightDp);
  }, []);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Dual Email/Gmail + Password Auth Modal state
  const [authTab, setAuthTab] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authFormError, setAuthFormError] = useState<string | null>(null);
  const [authFormSuccess, setAuthFormSuccess] = useState<string | null>(null);

  // Password recovery modal state (after clicking reset link in Gmail)
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');
  const [recoverySaving, setRecoverySaving] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const resetAuthModalFields = () => {
    setAuthFormError(null);
    setAuthFormSuccess(null);
    clearAuthError();
  };

  const closeAuthModal = () => {
    setSigningIn(false);
    setAuthSubmitting(false);
    resetAuthModalFields();
    setShowAuthModal(false);
  };

  const handleGoogleLogin = async (intendedView?: string) => {
    resetAuthModalFields();
    setSigningIn(true);
    const resetTimer = window.setTimeout(() => setSigningIn(false), 8000);
    const res = await signInWithGoogle(intendedView || (route === 'admin' ? 'admin' : undefined));
    if (res.error) {
      window.clearTimeout(resetTimer);
      setSigningIn(false);
      setAuthFormError(res.error);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAuthModalFields();

    const cleanEmail = authEmail.trim().toLowerCase();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail);
    if (!emailValid) {
      setAuthFormError(t.auth.invalidEmail);
      return;
    }

    const intended = route === 'admin' ? 'admin' : undefined;

    if (authTab === 'reset') {
      setAuthSubmitting(true);
      const res = await sendPasswordReset(cleanEmail);
      setAuthSubmitting(false);
      if (res.error) {
        setAuthFormError(res.error);
      } else {
        setAuthFormSuccess(t.auth.resetSentMsg);
      }
      return;
    }

    if (authPassword.length < 6) {
      setAuthFormError(t.auth.passwordTooShort);
      return;
    }

    if (authTab === 'signup') {
      if (!authFullName.trim()) {
        setAuthFormError(t.auth.fullNameRequired);
        return;
      }
      if (authPassword !== authConfirmPassword) {
        setAuthFormError(t.auth.passwordMismatch);
        return;
      }

      setAuthSubmitting(true);
      const res = await signUpWithEmail({
        fullName: authFullName,
        email: cleanEmail,
        password: authPassword,
        intendedView: intended,
      });
      setAuthSubmitting(false);

      if (res.error) {
        setAuthFormError(res.error);
        return;
      }
      if (res.needsEmailVerification) {
        setAuthFormSuccess(t.auth.verifyEmailNotice);
        setAuthPassword('');
        setAuthConfirmPassword('');
      } else {
        closeAuthModal();
      }
      return;
    }

    setAuthSubmitting(true);
    const res = await signInWithEmail(cleanEmail, authPassword, intended);
    setAuthSubmitting(false);
    if (res.error) {
      setAuthFormError(res.error);
    } else {
      closeAuthModal();
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryFeedback(null);
    if (recoveryPassword.length < 6) {
      setRecoveryFeedback({ type: 'err', text: t.auth.passwordTooShort });
      return;
    }
    if (recoveryPassword !== recoveryConfirm) {
      setRecoveryFeedback({ type: 'err', text: t.auth.passwordMismatch });
      return;
    }
    setRecoverySaving(true);
    const res = await updateAccountPassword(recoveryPassword);
    setRecoverySaving(false);
    if (res.error) {
      setRecoveryFeedback({ type: 'err', text: res.error });
    } else {
      setRecoveryFeedback({ type: 'ok', text: t.auth.passwordUpdatedMsg });
      setRecoveryPassword('');
      setRecoveryConfirm('');
      window.setTimeout(() => {
        clearPasswordRecovery();
        setRecoveryFeedback(null);
      }, 1400);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const res = await unlockWithPin(pinInput);
    if (!res.valid) {
      setPinError(
        res.locked
          ? 'Too many failed attempts. Wait 15 minutes or disable PIN lock.'
          : t.auth.pinInvalid
      );
    } else {
      setPinInput('');
    }
  };

  const authModalNode = showAuthModal ? (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 ht-fade-in">
      <div onClick={closeAuthModal} className="fixed inset-0" aria-hidden="true" />
      <div className="relative z-10 ht-sheet-up sm:ht-modal-in w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4 shadow-md">
        <div className="mx-auto h-1.5 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#333333] sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={LOGO_SRC} alt={t.brandName} className="h-11 w-11 rounded-xl object-contain shrink-0" />
            <div className="min-w-0 text-start">
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF] leading-tight">
                {t.auth.signInRequiredTitle}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD] line-clamp-2 mt-0.5">
                {t.auth.signInRequiredDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label={t.auth.cancel}
            className="min-h-[44px] min-w-[44px] -mt-1 -me-1 flex items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Option 1: Continue with Google */}
        <button
          type="button"
          disabled={signingIn || authSubmitting}
          onClick={() => void handleGoogleLogin()}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] hover:bg-[#DBEAFE] dark:bg-[#0B0B0B] dark:hover:bg-[#1F1F1F] text-[#0F172A] dark:text-[#FFFFFF] px-4 py-2.5 text-sm font-bold disabled:opacity-60 transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.05 21.21 7.21 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.03 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.18l4.01-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.79 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
            />
          </svg>
          <span>{signingIn ? t.auth.continuingWithGoogle : t.auth.signInWithGoogle}</span>
        </button>

        {/* Divider */}
        <div className="flex items-center gap-3 py-0.5">
          <div className="h-px flex-1 bg-[#DBEAFE] dark:bg-[#2E2E2E]" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#9E9E9E]">
            {t.auth.orContinueWith}
          </span>
          <div className="h-px flex-1 bg-[#DBEAFE] dark:bg-[#2E2E2E]" />
        </div>

        {/* Option 2: Manual Email / Gmail & Password */}
        {authTab !== 'reset' && (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1F5F9] dark:bg-[#0B0B0B] p-1 border border-[#DBEAFE] dark:border-[#2E2E2E]">
            <button
              type="button"
              onClick={() => {
                setAuthTab('signin');
                resetAuthModalFields();
              }}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                authTab === 'signin'
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B] shadow-sm'
                  : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
              }`}
            >
              {t.auth.tabSignIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('signup');
                resetAuthModalFields();
              }}
              className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                authTab === 'signup'
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B] shadow-sm'
                  : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
              }`}
            >
              {t.auth.tabCreateAccount}
            </button>
          </div>
        )}

        <form onSubmit={handleEmailAuthSubmit} className="space-y-3 text-start">
          {authTab === 'signup' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                {t.auth.fullNameLabel}
              </span>
              <input
                type="text"
                required
                autoComplete="name"
                value={authFullName}
                onChange={(e) => setAuthFullName(e.target.value)}
                placeholder={t.auth.fullNamePlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              {t.auth.emailLabel}
            </span>
            <div className="relative">
              <Mail className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#9E9E9E]" />
              <input
                type="email"
                required
                autoComplete="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] ps-10 pe-3.5 py-2.5 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
              />
            </div>
          </label>

          {authTab !== 'reset' && (
            <label className="block space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  {t.auth.passwordLabel}
                </span>
                {authTab === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('reset');
                      resetAuthModalFields();
                    }}
                    className="text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
                  >
                    {t.auth.forgotPassword}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#9E9E9E]" />
                <input
                  type={showAuthPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] ps-10 pe-12 py-2.5 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAuthPassword((p) => !p)}
                  aria-label={showAuthPassword ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute end-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                >
                  {showAuthPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
          )}

          {authTab === 'signup' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                {t.auth.confirmPasswordLabel}
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#9E9E9E]" />
                <input
                  type={showAuthPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={authConfirmPassword}
                  onChange={(e) => setAuthConfirmPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] ps-10 pe-3.5 py-2.5 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                />
              </div>
            </label>
          )}

          {(authFormError || authError) && (
            <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
              {authFormError || authError}
            </div>
          )}

          {authFormSuccess && (
            <div className="rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 px-3.5 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FFA500]">
              {authFormSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={authSubmitting || signingIn}
            className="w-full min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-3 text-sm font-bold disabled:opacity-60 cursor-pointer"
          >
            {authTab === 'reset'
              ? authSubmitting
                ? '...'
                : t.auth.sendResetBtn
              : authTab === 'signup'
                ? authSubmitting
                  ? t.auth.creatingAccount
                  : t.auth.createAccountBtn
                : authSubmitting
                  ? t.auth.signingInEmail
                  : t.auth.signInWithEmailBtn}
          </button>

          {authTab === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setAuthTab('signin');
                resetAuthModalFields();
              }}
              className="w-full min-h-[40px] rounded-xl border border-[#DBEAFE] dark:border-[#333333] py-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.auth.backToSignIn}
            </button>
          )}
        </form>
      </div>
    </div>
  ) : null;

  const recoveryModalNode = isPasswordRecovery ? (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 ht-fade-in">
      <form
        onSubmit={handleRecoverySubmit}
        className="ht-modal-in w-full max-w-md rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 space-y-4 shadow-md"
      >
        <div className="flex items-center gap-2.5">
          <span className="h-10 w-10 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500]">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.auth.recoveryTitle}
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{t.auth.recoveryDesc}</p>
          </div>
        </div>
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          value={recoveryPassword}
          onChange={(e) => setRecoveryPassword(e.target.value)}
          placeholder={t.auth.passwordPlaceholder}
          className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
        />
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          value={recoveryConfirm}
          onChange={(e) => setRecoveryConfirm(e.target.value)}
          placeholder={t.auth.confirmPasswordLabel}
          className="w-full min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-base sm:text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
        />
        {recoveryFeedback && (
          <p
            className={`text-xs font-semibold ${
              recoveryFeedback.type === 'err'
                ? 'text-red-600 dark:text-red-400'
                : 'text-[#2563EB] dark:text-[#FFA500]'
            }`}
          >
            {recoveryFeedback.text}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={recoverySaving}
            className="flex-1 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] py-2.5 text-sm font-bold disabled:opacity-60 cursor-pointer"
          >
            {recoverySaving ? '...' : t.auth.saveNewPasswordBtn}
          </button>
          <button
            type="button"
            onClick={() => clearPasswordRecovery()}
            className="min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-[#333333] px-4 py-2.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] cursor-pointer"
          >
            {t.auth.cancel}
          </button>
        </div>
      </form>
    </div>
  ) : null;

  // 1. Suspended Account Gate
  if (profile?.is_suspended) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B0B0B] dark:text-[#FFFFFF] px-6 text-center">
        <img src={LOGO_SRC} alt={t.brandName} className="h-24 w-auto object-contain mb-6" />
        <div className="max-w-md w-full rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-8 space-y-4 shadow-sm">
          <Shield className="h-10 w-10 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
          <h1 className="font-display text-2xl font-bold">{t.auth.suspendedTitle}</h1>
          {profile.suspended_reason && (
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">
              <strong className="text-[#0F172A] dark:text-[#FFFFFF]">
                {t.auth.suspendedReasonLabel}:
              </strong>{' '}
              {profile.suspended_reason}
            </p>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-3 text-sm font-bold cursor-pointer"
          >
            {t.nav.signOut}
          </button>
        </div>
      </div>
    );
  }

  // 2. Maintenance Mode Gate (Admins retain full access)
  if (maintenance?.is_maintenance_mode && !isAdmin) {
    const mTitle =
      (lang === 'ha'
        ? maintenance.title_ha
        : lang === 'ar'
          ? maintenance.title_ar
          : maintenance.title_en) || maintenance.title_en;
    const mBody =
      (lang === 'ha'
        ? maintenance.message_ha
        : lang === 'ar'
          ? maintenance.message_ar
          : maintenance.message_en) || maintenance.message_en;

    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B0B0B] dark:text-[#FFFFFF] px-6 text-center">
        <img src={LOGO_SRC} alt={t.brandName} className="h-24 w-auto object-contain mb-6" />
        <div className="max-w-lg w-full rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-8 space-y-4 shadow-sm">
          <Wrench className="h-10 w-10 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
          <h1 className="font-display text-2xl font-bold">
            {mTitle || t.auth.maintenanceTitle}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">{mBody}</p>
          {!user && (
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
              className="mt-2 inline-flex items-center justify-center rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-5 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
            >
              {t.auth.adminAccessBtn}
            </button>
          )}
        </div>
        {authModalNode}
        {recoveryModalNode}
      </div>
    );
  }

  // 3. Application PIN Lock Gate
  if (user && pinRequired && !pinUnlocked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B0B0B] dark:text-[#FFFFFF] px-6">
        <img src={LOGO_SRC} alt={t.brandName} className="h-20 w-auto object-contain mb-6" />
        <form
          onSubmit={handlePinSubmit}
          className="max-w-sm w-full rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 space-y-4 text-center shadow-sm"
        >
          <Lock className="h-8 w-8 text-[#2563EB] dark:text-[#FFA500] mx-auto" />
          <h1 className="font-display text-xl font-bold">{t.auth.pinLockTitle}</h1>
          <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{t.auth.pinLockDesc}</p>
          <input
            type="password"
            inputMode="numeric"
            pattern="\d{4,8}"
            maxLength={8}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder="••••"
            className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-4 py-3 text-center text-lg font-mono tracking-[0.4em] text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
          />
          {pinError && (
            <p className="text-xs text-[#2563EB] dark:text-[#FFA500] font-semibold">{pinError}</p>
          )}
          <button
            type="submit"
            disabled={pinInput.length < 4}
            className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] py-3 text-sm font-bold disabled:opacity-50 cursor-pointer"
          >
            {t.auth.pinUnlockBtn}
          </button>
          <button
            type="button"
            onClick={() => void recoverPinWithGoogle()}
            className="w-full text-xs text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer py-1"
          >
            {t.auth.pinForgotBtn}
          </button>
        </form>
      </div>
    );
  }

  const primaryNav: { id: AppRoute; label: string }[] = [
    { id: 'home', label: t.nav.home },
    { id: 'quran', label: t.nav.quran },
    { id: 'scholars', label: t.nav.scholars },
    { id: 'audios', label: t.nav.audios },
    { id: 'videos', label: t.nav.videos },
    { id: 'reels', label: t.nav.reels },
    { id: 'adhkar', label: t.nav.adhkar },
  ];

  const drawerLinks: {
    id: AppRoute;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    protected?: boolean;
    adminOnly?: boolean;
  }[] = [
    { id: 'home', label: t.nav.home, Icon: Home },
    { id: 'quran', label: t.nav.quran, Icon: BookOpen },
    { id: 'scholars', label: t.nav.scholars, Icon: Users },
    { id: 'audios', label: t.nav.audios, Icon: Headphones },
    { id: 'videos', label: t.nav.videos, Icon: PlaySquare },
    { id: 'reels', label: t.nav.reels, Icon: Film },
    { id: 'explore', label: t.nav.explore, Icon: Compass },
    { id: 'adhkar', label: t.nav.adhkar, Icon: Sparkles },
    { id: 'downloads', label: t.nav.downloads, Icon: Download },
    { id: 'bookmarks', label: t.nav.bookmarks, Icon: Bookmark, protected: true },
    { id: 'messages', label: t.nav.messages, Icon: MessageCircle, protected: true },
    {
      id: 'notifications',
      label: t.nav.notifications,
      Icon: Bell,
      badge: unreadNotifications,
      protected: true,
    },
    { id: 'settings', label: t.nav.settings, Icon: Settings },
    { id: 'help', label: t.nav.help, Icon: HelpCircle },
    { id: 'about', label: t.nav.about, Icon: Info },
    { id: 'admin', label: t.nav.admin, Icon: Shield, adminOnly: true },
  ];

  const handleNavClick = (target: AppRoute, isProtected?: boolean) => {
    setDrawerOpen(false);
    if (isProtected && !requireAuth(() => onNavigate(target))) {
      return;
    }
    onNavigate(target);
  };

  return (
    <div
      className={`min-h-[100dvh] w-full overflow-x-clip flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B0B0B] dark:text-[#FFFFFF] ${
        route === 'reels'
          ? 'pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pb-0'
          : adMobHeight > 0
            ? currentAudio
              ? 'pb-[calc(9.5rem+env(safe-area-inset-bottom)+var(--ht-admob-height,0px))] lg:pb-0'
              : 'pb-[calc(4.75rem+env(safe-area-inset-bottom)+var(--ht-admob-height,0px))] lg:pb-0'
            : supportBannerVisible
              ? currentAudio
                ? 'pb-[calc(14.25rem+env(safe-area-inset-bottom))] lg:pb-24'
                : 'pb-[calc(9.5rem+env(safe-area-inset-bottom))] lg:pb-24'
              : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0'
      }`}
    >

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DBEAFE] bg-[#FFFFFF] dark:border-[#333333] dark:bg-[#0B0B0B] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-13 sm:h-14">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('light');
                setDrawerOpen(true);
              }}
              aria-label="Open menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#0F172A] dark:text-[#FFFFFF] hover:text-[#2563EB] dark:hover:text-[#FFA500] shrink-0 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight min-w-0 cursor-pointer"
            >
              <img src={LOGO_SRC} alt={t.brandName} className="h-8 w-auto object-contain shrink-0" />
              <span className="font-display text-[#0F172A] dark:text-[#FFFFFF] truncate">
                {t.brandName}
              </span>
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-xs xl:text-sm font-medium text-[#475569] dark:text-[#BDBDBD]">
            {primaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  route === item.id
                    ? 'text-[#2563EB] dark:text-[#FFA500] font-semibold border-b-2 border-[#2563EB] dark:border-[#FFA500]'
                    : 'hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('medium');
                setQuickMenuOpen(true);
              }}
              aria-label={t.nav.upload}
              className="hidden lg:inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717] px-3 py-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className={`h-3.5 w-3.5 transition-transform duration-200 ${quickMenuOpen ? 'rotate-45' : ''}`} />
              <span>{t.nav.upload}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                aria-label={t.nav.admin}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'admin'
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                    : 'border-[#DBEAFE] dark:border-[#333333] text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                }`}
              >
                <Shield className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                <span className="hidden sm:inline">{t.nav.admin}</span>
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3 sm:px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[84px] sm:max-w-none truncate">
                  {profile?.full_name?.split(' ')[0] || t.nav.profile}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 sm:px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Non-Blocking Offline PWA Banner */}
      {!isOnline && (
        <div className="border-b border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#1E3A8A] dark:text-[#FFA500] font-semibold">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>{t.auth.offlineModeBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adhkar')}
              className="rounded-lg bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] px-3 py-1 font-bold cursor-pointer"
            >
              {t.nav.adhkar}
            </button>
          </div>
        </div>
      )}

      {/* Auth Error Banner */}
      {authError && (
        <div className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#171717] px-4 py-3 text-xs text-[#0F172A] dark:text-[#FFFFFF]">
            <span>
              <strong className="text-[#2563EB] dark:text-[#FFA500]">
                {t.auth.authErrorTitle}:
              </strong>{' '}
              {authError}
            </span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`mx-auto w-full max-w-7xl flex-1 min-w-0 ${
          route === 'reels' ? 'px-0 pt-2 pb-1 sm:px-6 sm:py-4' : 'px-3.5 sm:px-6 py-4 sm:py-6'
        }`}
      >
        <div key={route} className="ht-page-enter">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="hidden lg:block border-t border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-transparent mt-12">
        <div className="mx-auto max-w-7xl px-6 py-8 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src={LOGO_SRC} alt={t.brandName} className="h-9 w-auto object-contain" />
            <div>
              <p className="text-sm font-bold font-display text-[#0F172A] dark:text-[#FFFFFF]">
                {t.brandName}
              </p>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{t.tagline}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#475569] dark:text-[#BDBDBD]">
            <button
              type="button"
              onClick={() => onNavigate('quran')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.quran}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scholars')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.scholars}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('audios')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.audios}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('videos')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.videos}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reels')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.reels}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('adhkar')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.adhkar}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.help}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {t.nav.about}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              Terms
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden border-t border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0B0B0B] pb-[env(safe-area-inset-bottom)] select-none">
        <div className="grid grid-cols-5 items-center h-14 px-1">
          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              onNavigate('home');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-0 px-0.5 cursor-pointer ${
              route === 'home'
                ? 'text-[#2563EB] dark:text-[#FFA500]'
                : 'text-[#475569] dark:text-[#BDBDBD]'
            }`}
          >
            <Home className="h-5 w-5 shrink-0" />
            <span className="truncate max-w-full">{t.nav.home}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              onNavigate('reels');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-0 px-0.5 cursor-pointer ${
              route === 'reels'
                ? 'text-[#2563EB] dark:text-[#FFA500]'
                : 'text-[#475569] dark:text-[#BDBDBD]'
            }`}
          >
            <Film className="h-5 w-5 shrink-0" />
            <span className="truncate max-w-full">{t.nav.reels}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic('medium');
              setQuickMenuOpen((prev) => !prev);
            }}
            aria-label={t.nav.upload}
            aria-expanded={quickMenuOpen}
            className="min-h-[44px] flex items-center justify-center cursor-pointer"
          >
            <span className="ht-fab-btn h-10 w-10 rounded-full bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] flex items-center justify-center shadow-md">
              <Plus className={`h-5 w-5 transition-transform duration-200 ${quickMenuOpen ? 'rotate-45' : ''}`} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              handleNavClick('messages', true);
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-0 px-0.5 cursor-pointer ${
              route === 'messages'
                ? 'text-[#2563EB] dark:text-[#FFA500]'
                : 'text-[#475569] dark:text-[#BDBDBD]'
            }`}
          >
            <MessageCircle className="h-5 w-5 shrink-0" />
            <span className="truncate max-w-full">{t.nav.messages}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              handleNavClick('profile', true);
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-w-0 px-0.5 cursor-pointer ${
              route === 'profile'
                ? 'text-[#2563EB] dark:text-[#FFA500]'
                : 'text-[#475569] dark:text-[#BDBDBD]'
            }`}
          >
            <User className="h-5 w-5 shrink-0" />
            <span className="truncate max-w-full">{t.nav.profile}</span>
          </button>
        </div>
      </nav>

      {/* Slide-out Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/70 ht-fade-in"
            aria-hidden="true"
          />
          <aside className="ht-drawer-in relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#FFFFFF] dark:bg-[#0B0B0B] border-e border-[#DBEAFE] dark:border-[#333333] p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#DBEAFE] dark:border-[#333333]">
              <div className="flex items-center gap-2.5">
                <img src={LOGO_SRC} alt={t.brandName} className="h-9 w-auto object-contain" />
                <div>
                  <p className="text-sm font-bold font-display text-[#0F172A] dark:text-[#FFFFFF]">
                    {t.brandName}
                  </p>
                  <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">{t.tagline}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-1">
              {drawerLinks
                .filter((item) => !item.adminOnly || isAdmin)
                .map(({ id, label, Icon, badge, protected: isProtected }) => {
                  const active = route === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleNavClick(id, isProtected)}
                      className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] font-bold'
                          : 'text-[#0F172A] dark:text-[#FFFFFF] hover:bg-[#EFF6FF] dark:hover:bg-[#171717]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </span>
                      {typeof badge === 'number' && badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-mono font-bold tabular-nums ${
                            active
                              ? 'bg-[#FFFFFF] text-[#2563EB] dark:bg-[#0B0B0B] dark:text-[#FFA500]'
                              : 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>

            <div className="pt-4 mt-4 border-t border-[#DBEAFE] dark:border-[#333333] space-y-2.5">
              {onOpenInvite && (
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setDrawerOpen(false);
                    onOpenInvite();
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 py-2.5 text-sm font-bold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <Users className="h-4 w-4 shrink-0" />
                  <span>
                    {lang === 'ha'
                      ? 'Gayyaci Abokai'
                      : lang === 'ar'
                        ? 'دعوة الأصدقاء'
                        : 'Invite Friends'}
                  </span>
                </button>
              )}

              <PWAInstallButton />

              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    void signOut();
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#171717] py-2.5 text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <LogOut className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>{t.nav.signOut}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setShowAuthModal(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] py-2.5 text-sm font-bold cursor-pointer"
                >
                  {t.nav.signIn}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {authModalNode}
      {recoveryModalNode}

      {/* Quick Create Action Sheet (+ Button Menu) */}
      {quickMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 ht-fade-in">
          <div
            onClick={() => setQuickMenuOpen(false)}
            className="fixed inset-0"
            aria-hidden="true"
          />
          <div className="relative z-10 ht-sheet-up sm:ht-modal-in w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-md">
            <div className="mx-auto h-1.5 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#333333] sm:hidden" />

            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {lang === 'ha'
                    ? 'Ayyukan Sauri'
                    : lang === 'ar'
                      ? 'إجراءات سريعة'
                      : 'Quick Create & Actions'}
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  {lang === 'ha'
                    ? 'Ɗora Reel, ƙirƙiri playlist, ko buɗe ibadar yau'
                    : lang === 'ar'
                      ? 'ارفع مقطعاً أو أنشئ قائمة تشغيل أو ابدأ الذكر'
                      : 'Upload a reel, create a playlist, or start daily ibadah'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickMenuOpen(false)}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  void triggerHaptic('medium');
                  setQuickMenuOpen(false);
                  if (requireAuth(onOpenUploadReel, 'open_upload_reel')) {
                    onOpenUploadReel();
                  }
                }}
                className="ht-card-interactive ht-stagger-1 w-full min-h-[56px] flex items-center justify-between gap-3 rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-4 py-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]">
                    <Film className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {t.reels.uploadReel}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] truncate">
                      {lang === 'ha'
                        ? 'Ɗora bidiyo ko link na TikTok, YouTube, IG, Dropbox'
                        : lang === 'ar'
                          ? 'ارفع فيديو أو الصق رابطاً من وسائل التواصل'
                          : 'Upload video or paste TikTok, YouTube, IG, Dropbox link'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#475569] dark:text-[#BDBDBD]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  void triggerHaptic('light');
                  setQuickMenuOpen(false);
                  if (requireAuth(onOpenCreatePlaylist, 'open_create_playlist')) {
                    onOpenCreatePlaylist();
                  }
                }}
                className="ht-card-interactive ht-stagger-2 w-full min-h-[56px] flex items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-4 py-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] dark:bg-[#171717] text-[#2563EB] dark:text-[#FFA500] border border-[#BFDBFE] dark:border-[#333333]">
                    <ListPlus className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {t.media.createPlaylist}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] truncate">
                      {lang === 'ha'
                        ? 'Haɗa karatuttukan sauti ko bidiyo a wuri guda'
                        : lang === 'ar'
                          ? 'اجمع الدروس الصوتية والمرئية في قائمة خاصة'
                          : 'Organize audio or video lessons in one collection'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#475569] dark:text-[#BDBDBD]" />
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 ht-stagger-3">
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setQuickMenuOpen(false);
                    onNavigate('quran');
                  }}
                  className="ht-card-interactive col-span-2 sm:col-span-1 min-h-[54px] flex items-center gap-2.5 rounded-2xl border border-[#BFDBFE] dark:border-[#FFA500]/30 bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                  <span className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                    {t.nav.quran}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setQuickMenuOpen(false);
                    if (onOpenAdhkarTab) onOpenAdhkarTab('tasbih');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[54px] flex items-center gap-2.5 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                  <span className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                    {t.adhkar.tasbihTitle}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setQuickMenuOpen(false);
                    if (onOpenAdhkarTab) onOpenAdhkarTab('quiz');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[54px] flex items-center gap-2.5 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <HelpCircle className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                  <span className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                    {lang === 'ha'
                      ? 'Tambayoyin Ilimi'
                      : lang === 'ar'
                        ? 'اختبار إسلامي'
                        : 'Islamic Quiz'}
                  </span>
                </button>
              </div>

              {onOpenInvite && (
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setQuickMenuOpen(false);
                    onOpenInvite();
                  }}
                  className="ht-card-interactive ht-stagger-4 w-full min-h-[48px] flex items-center justify-between rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-4 py-2.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    <Users className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>
                      {lang === 'ha'
                        ? 'Gayyaci Abokai (Invite & QR)'
                        : lang === 'ar'
                          ? 'دعوة الأصدقاء (QR)'
                          : 'Invite Friends (Share & QR)'}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#475569] dark:text-[#BDBDBD]" />
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setQuickMenuOpen(false);
                    onNavigate('admin');
                  }}
                  className="ht-card-interactive ht-stagger-4 w-full min-h-[48px] flex items-center justify-between rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-4 py-2.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    <Shield className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>{t.nav.admin}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#475569] dark:text-[#BDBDBD]" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Native Google AdMob Adaptive Bottom Banner (Android/iOS only) */}
      <AdMobBottomBanner
        route={route}
        isBlockedByOverlay={drawerOpen || quickMenuOpen || showAuthModal || isPasswordRecovery}
        onActiveHeightChange={handleAdMobHeightChange}
      />

      {/* Non-Intrusive Bottom Voluntary Support Banner (shown on Web/PWA or when AdMob isn't showing) */}
      <SupportBottomBanner
        route={route}
        isBlockedByOverlay={
          drawerOpen || quickMenuOpen || showAuthModal || isPasswordRecovery || adMobHeight > 0
        }
        onVisibilityChange={handleSupportBannerVisibility}
      />

      {/* Persistent Global Audio Player */}
      <PersistentAudioPlayer onSelectScholar={onSelectScholar} />
    </div>
  );
}
