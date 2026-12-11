import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { BismillahSplash } from './components/BismillahSplash';
import { InviteFriendsModal } from './components/InviteFriendsModal';
import { type AppRoute, Layout } from './components/Layout';
import { LiveNotificationBanner } from './components/LiveNotificationBanner';
import { QuickPlaylistModal } from './components/QuickPlaylistModal';
import { UploadReelModal } from './components/UploadReelModal';
import { AuthProvider, POST_AUTH_ACTION_KEY, POST_AUTH_VIEW_KEY, useAuth } from './context/AuthContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { REFERRED_BY_KEY } from './lib/communityTools';
import { isNativeMobileApp } from './lib/native';
import {
  emitLiveAlert,
  startPeriodicIslamicNotifications,
  startUploadRealtimeWatcher,
} from './lib/pushNotifications';
import { HomePage } from './pages/HomePage';

const QuranReaderPage = lazy(() =>
  import('./pages/QuranReaderPage').then((m) => ({ default: m.QuranReaderPage }))
);
const ScholarsPage = lazy(() =>
  import('./pages/ScholarsPage').then((m) => ({ default: m.ScholarsPage }))
);
const MediaLibraryPage = lazy(() =>
  import('./pages/MediaLibraryPage').then((m) => ({ default: m.MediaLibraryPage }))
);
const ReelsPage = lazy(() =>
  import('./pages/ReelsPage').then((m) => ({ default: m.ReelsPage }))
);
const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const AdhkarPage = lazy(() =>
  import('./pages/AdhkarPage').then((m) => ({ default: m.AdhkarPage }))
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const BookmarksAndDownloadsPage = lazy(() =>
  import('./pages/SettingsAndInfoPages').then((m) => ({ default: m.BookmarksAndDownloadsPage }))
);
const HelpAndAboutPages = lazy(() =>
  import('./pages/SettingsAndInfoPages').then((m) => ({ default: m.HelpAndAboutPages }))
);
const NotificationsPage = lazy(() =>
  import('./pages/SettingsAndInfoPages').then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsAndInfoPages').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="space-y-4 py-6">
      <div className="h-8 w-44 rounded-xl bg-[#E2E8F0] dark:bg-[#1F1F1F] animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="h-36 rounded-2xl bg-[#E2E8F0] dark:bg-[#1F1F1F] animate-pulse" />
        <div className="h-36 rounded-2xl bg-[#E2E8F0] dark:bg-[#1F1F1F] animate-pulse" />
      </div>
    </div>
  );
}

interface NavSnapshot {
  htRoute: AppRoute;
  scholarId: string | null;
  videoId: string | null;
  profileId: string | null;
  conversationId: string | null;
}

const VALID_VIEWS = new Set<AppRoute>([
  'home',
  'quran',
  'scholars',
  'audios',
  'videos',
  'reels',
  'explore',
  'adhkar',
  'bookmarks',
  'downloads',
  'messages',
  'notifications',
  'profile',
  'settings',
  'help',
  'about',
  'privacy',
  'terms',
  'admin',
]);

function getInitialRouteFromQuery(): {
  route: AppRoute;
  scholarId: string | null;
  videoId: string | null;
} {
  if (typeof window === 'undefined') {
    return { route: 'home', scholarId: null, videoId: null };
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('code') || params.get('error')) {
    return { route: 'home', scholarId: null, videoId: null };
  }
  const vid = params.get('video');
  if (vid) return { route: 'videos', scholarId: null, videoId: vid };
  const sch = params.get('scholar');
  if (sch) return { route: 'scholars', scholarId: sch, videoId: null };
  if (params.get('reel')) return { route: 'reels', scholarId: null, videoId: null };
  const view = params.get('view') as AppRoute | null;
  if (view && VALID_VIEWS.has(view)) {
    return { route: view, scholarId: null, videoId: null };
  }
  return { route: 'home', scholarId: null, videoId: null };
}

function HanyarTsiraApp() {
  const initial = getInitialRouteFromQuery();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [selectedScholarId, setSelectedScholarId] = useState<string | null>(initial.scholarId);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(initial.videoId);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadReelOpen, setUploadReelOpen] = useState(false);
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [reelsRefreshKey, setReelsRefreshKey] = useState(0);
  const [adhkarTab, setAdhkarTab] = useState<
    'tasbih' | 'duas' | 'prayer' | 'calendar' | 'tools' | 'quiz' | 'asma'
  >('tasbih');
  const { isFullPlayerOpen, setIsFullPlayerOpen, currentAudio, togglePlay } = usePlayer();
  const { user, lang, loadingAuth, checkingAdmin } = useAuth();

  useEffect(() => {
    if (!user || loadingAuth || checkingAdmin) return;
    try {
      const pending = sessionStorage.getItem(POST_AUTH_VIEW_KEY) as AppRoute | null;
      if (pending && VALID_VIEWS.has(pending)) {
        sessionStorage.removeItem(POST_AUTH_VIEW_KEY);
        setRoute(pending);
      }
      const pendingAction = sessionStorage.getItem(POST_AUTH_ACTION_KEY);
      if (pendingAction === 'open_upload_reel') {
        sessionStorage.removeItem(POST_AUTH_ACTION_KEY);
        setUploadReelOpen(true);
      } else if (pendingAction === 'open_create_playlist') {
        sessionStorage.removeItem(POST_AUTH_ACTION_KEY);
        setCreatePlaylistOpen(true);
      }
    } catch {
      // Ignore storage error
    }
  }, [user, loadingAuth, checkingAdmin]);

  const historyDepthRef = useRef(0);
  const stateRef = useRef<NavSnapshot>({
    htRoute: initial.route,
    scholarId: initial.scholarId,
    videoId: initial.videoId,
    profileId: null,
    conversationId: null,
  });
  stateRef.current = {
    htRoute: route,
    scholarId: selectedScholarId,
    videoId: selectedVideoId,
    profileId: selectedProfileId,
    conversationId: selectedConversationId,
  };

  const commitNavigation = useCallback((next: NavSnapshot, push = true) => {
    setSelectedScholarId(next.scholarId);
    setSelectedVideoId(next.videoId);
    setSelectedProfileId(next.profileId);
    setSelectedConversationId(next.conversationId);
    setRoute(next.htRoute);
    if (push) {
      historyDepthRef.current += 1;
      window.history.pushState(next, '');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!window.history.state?.htRoute) {
      window.history.replaceState(stateRef.current, '');
    }

    const onPopState = (e: PopStateEvent) => {
      const snap = e.state as NavSnapshot | null;
      if (snap && snap.htRoute) {
        historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);
        setSelectedScholarId(snap.scholarId ?? null);
        setSelectedVideoId(snap.videoId ?? null);
        setSelectedProfileId(snap.profileId ?? null);
        setSelectedConversationId(snap.conversationId ?? null);
        setRoute(snap.htRoute);
      } else {
        setSelectedScholarId(null);
        setSelectedVideoId(null);
        setSelectedProfileId(null);
        setRoute('home');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isNativeMobileApp()) return;
    const listenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (uploadReelOpen) {
        setUploadReelOpen(false);
        return;
      }
      if (createPlaylistOpen) {
        setCreatePlaylistOpen(false);
        return;
      }
      if (isFullPlayerOpen) {
        setIsFullPlayerOpen(false);
        return;
      }
      if (historyDepthRef.current > 0 || canGoBack) {
        window.history.back();
        return;
      }
      if (stateRef.current.htRoute !== 'home') {
        commitNavigation(
          {
            htRoute: 'home',
            scholarId: null,
            videoId: null,
            profileId: null,
            conversationId: null,
          },
          false
        );
        return;
      }
      void CapApp.exitApp();
    });
    return () => {
      void listenerPromise.then((h) => h.remove());
    };
  }, [uploadReelOpen, createPlaylistOpen, isFullPlayerOpen, setIsFullPlayerOpen, commitNavigation]);

  const navigate = (next: AppRoute) => {
    commitNavigation({
      htRoute: next,
      scholarId: next === 'scholars' ? selectedScholarId : null,
      videoId: next === 'videos' ? selectedVideoId : null,
      profileId: next === 'profile' ? selectedProfileId : null,
      conversationId: selectedConversationId,
    });
  };

  const openScholar = (scholarId: string) => {
    commitNavigation({
      htRoute: 'scholars',
      scholarId,
      videoId: null,
      profileId: null,
      conversationId: selectedConversationId,
    });
  };

  const openVideo = (videoId: string | null) => {
    commitNavigation({
      htRoute: 'videos',
      scholarId: null,
      videoId,
      profileId: null,
      conversationId: selectedConversationId,
    });
  };

  const openProfile = (userId: string) => {
    commitNavigation({
      htRoute: 'profile',
      scholarId: null,
      videoId: null,
      profileId: userId,
      conversationId: selectedConversationId,
    });
  };

  const openConversation = (conversationId: string) => {
    commitNavigation({
      htRoute: 'messages',
      scholarId: null,
      videoId: null,
      profileId: null,
      conversationId,
    });
  };

  const handleGlobalSearch = (q: string) => {
    setSearchQuery(q);
    commitNavigation({
      htRoute: 'explore',
      scholarId: null,
      videoId: null,
      profileId: null,
      conversationId: selectedConversationId,
    });
  };

  // Start live upload watcher + calm periodic prayer/sunnah notifications
  useEffect(() => {
    const stopRealtime = startUploadRealtimeWatcher({ userId: user?.id || null, lang });
    const stopPeriodic = startPeriodicIslamicNotifications({ lang });
    return () => {
      stopRealtime();
      stopPeriodic();
    };
  }, [user?.id, lang]);

  // Capture ?ref= referral arrival & welcome guest softly after splash
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref && /^[a-zA-Z0-9_.-]{2,40}$/.test(ref)) {
      try {
        localStorage.setItem(REFERRED_BY_KEY, ref);
      } catch {
        // ignore
      }
      const welcomeTimer = window.setTimeout(() => {
        emitLiveAlert(
          {
            id: `ref-welcome-${Date.now()}`,
            kind: 'notification',
            title:
              lang === 'ha'
                ? 'Barka da zuwa Hanyar Tsira!'
                : lang === 'ar'
                  ? 'مرحباً بك في طريق النجاة'
                  : 'Welcome to Hanyar Tsira!',
            body:
              lang === 'ha'
                ? `@${ref} ya gayyace ka domin sauraron karatuttuka da alheri.`
                : `@${ref} invited you to explore lectures, Quran & daily Adhkar.`,
          },
          false
        );
      }, 2800);
      return () => window.clearTimeout(welcomeTimer);
    }
  }, [lang]);

  // Global keyboard shortcuts: '/' search, 'Space' play/pause audio, 'Escape' close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (inviteOpen) setInviteOpen(false);
        else if (uploadReelOpen) setUploadReelOpen(false);
        else if (createPlaylistOpen) setCreatePlaylistOpen(false);
        else if (isFullPlayerOpen) setIsFullPlayerOpen(false);
        return;
      }

      if (isEditable) return;

      if (e.key === '/') {
        const searchInput = document.querySelector<HTMLInputElement>('input[type="search"]');
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
        } else {
          e.preventDefault();
          navigate('explore');
        }
      } else if (e.key === ' ' && currentAudio) {
        e.preventDefault();
        togglePlay();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inviteOpen, uploadReelOpen, createPlaylistOpen, isFullPlayerOpen, currentAudio, togglePlay]);

  return (
    <>
      <BismillahSplash />
      <AppUpdateBanner onOpenInvite={() => setInviteOpen(true)} />
      <LiveNotificationBanner
        onNavigate={navigate}
        onOpenVideo={(vid) => openVideo(vid)}
        onOpenAdhkarTab={(tab) => {
          setAdhkarTab(tab);
          navigate('adhkar');
        }}
      />
      <Layout
        route={route}
        onNavigate={navigate}
        onOpenUploadReel={() => setUploadReelOpen(true)}
        onOpenCreatePlaylist={() => setCreatePlaylistOpen(true)}
        onOpenAdhkarTab={(tab) => {
          setAdhkarTab(tab);
          navigate('adhkar');
        }}
        onOpenInvite={() => setInviteOpen(true)}
        onSelectScholar={openScholar}
      >
        <Suspense fallback={<RouteLoadingFallback />}>
          {route === 'home' && (
            <HomePage
              onNavigate={navigate}
              onOpenAdhkarTab={(tab) => {
                setAdhkarTab(tab);
                navigate('adhkar');
              }}
              onOpenInvite={() => setInviteOpen(true)}
              onSelectScholar={openScholar}
              onSelectVideo={openVideo}
              onGlobalSearch={handleGlobalSearch}
            />
          )}

          {route === 'quran' && <QuranReaderPage />}

        {route === 'scholars' && (
          <ScholarsPage
            selectedScholarId={selectedScholarId}
            onSelectScholar={(id) => setSelectedScholarId(id)}
            onSelectVideo={openVideo}
          />
        )}

        {route === 'audios' && (
          <MediaLibraryPage
            mode="audios"
            selectedVideoId={null}
            onSelectVideo={openVideo}
            onSelectScholar={openScholar}
          />
        )}

        {route === 'videos' && (
          <MediaLibraryPage
            mode="videos"
            selectedVideoId={selectedVideoId}
            onSelectVideo={(id) => setSelectedVideoId(id)}
            onSelectScholar={openScholar}
          />
        )}

        {route === 'reels' && (
          <ReelsPage
            key={reelsRefreshKey}
            onSelectProfile={openProfile}
            onOpenUploadReel={() => setUploadReelOpen(true)}
          />
        )}

        {route === 'explore' && (
          <ExplorePage
            initialQuery={searchQuery}
            onNavigate={navigate}
            onSelectScholar={openScholar}
            onSelectVideo={openVideo}
            onSelectProfile={openProfile}
          />
        )}

        {route === 'adhkar' && (
          <AdhkarPage activeMode={adhkarTab} onModeChange={setAdhkarTab} />
        )}

        {route === 'messages' && (
          <MessagesPage initialConversationId={selectedConversationId} />
        )}

        {route === 'notifications' && <NotificationsPage />}

        {route === 'profile' && (
          <ProfilePage
            viewedUserId={selectedProfileId}
            onNavigate={navigate}
            onOpenInvite={() => setInviteOpen(true)}
            onOpenConversation={openConversation}
            onSelectProfile={openProfile}
            onSelectScholar={openScholar}
          />
        )}

        {route === 'bookmarks' && (
          <BookmarksAndDownloadsPage mode="bookmarks" onSelectVideo={openVideo} />
        )}

        {route === 'downloads' && (
          <BookmarksAndDownloadsPage mode="downloads" onSelectVideo={openVideo} />
        )}

        {route === 'settings' && <SettingsPage onNavigate={navigate} />}
        {route === 'help' && <HelpAndAboutPages mode="help" />}
        {route === 'about' && <HelpAndAboutPages mode="about" />}
        {route === 'privacy' && <HelpAndAboutPages mode="privacy" />}
        {route === 'terms' && <HelpAndAboutPages mode="terms" />}
        {route === 'admin' && <AdminPage />}
      </Suspense>
    </Layout>

    {uploadReelOpen && (
      <UploadReelModal
        onClose={() => setUploadReelOpen(false)}
        onUploaded={() => {
          setReelsRefreshKey((k) => k + 1);
          setRoute('reels');
        }}
      />
    )}

    {createPlaylistOpen && (
      <QuickPlaylistModal
        onClose={() => setCreatePlaylistOpen(false)}
        onCreated={(mediaType) => {
          navigate(mediaType === 'video' ? 'videos' : 'audios');
        }}
      />
    )}

    {inviteOpen && <InviteFriendsModal onClose={() => setInviteOpen(false)} />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PlayerProvider>
        <HanyarTsiraApp />
      </PlayerProvider>
    </AuthProvider>
  );
}
