import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Ban,
  Edit3,
  ExternalLink,
  Loader2,
  MessageCircle,
  Play,
  Search,
  Settings,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AppRoute } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { getEarnedBadges, localizeBadge } from '../lib/communityTools';
import { resolveSocialVideoUrl } from '../lib/socialMedia';
import {
  deleteStorageFileByPublicUrl,
  formatCompactCount,
  isSafeHttpUrl,
  supabase,
  uploadStorageFile,
} from '../lib/supabase';
import type { Playlist, Profile, ReelItem, Scholar } from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;

type ProfileTab = 'reels' | 'following' | 'followers' | 'discover' | 'saved' | 'playlists';

export function ProfilePage({
  viewedUserId,
  onNavigate,
  onOpenInvite,
  onOpenConversation,
  onSelectProfile,
  onSelectScholar,
}: {
  viewedUserId: string | null;
  onNavigate: (route: AppRoute) => void;
  onOpenInvite?: () => void;
  onOpenConversation: (conversationId: string) => void;
  onSelectProfile?: (userId: string) => void;
  onSelectScholar?: (scholarId: string) => void;
}) {
  const { user, isAdmin, profile: myProfile, refreshProfile, lang, t, requireAuth } = useAuth();
  const targetId = viewedUserId || user?.id || null;
  const isOwn = Boolean(user && targetId === user.id);

  const [viewedProfile, setViewedProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<ProfileTab>('reels');
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [savedReels, setSavedReels] = useState<ReelItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [draftsCount, setDraftsCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Delete Reel modal state
  const [deleteConfirmReel, setDeleteConfirmReel] = useState<ReelItem | null>(null);
  const [deletingReel, setDeletingReel] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // TikTok-style Followers / Following / Find People state
  const [followersList, setFollowersList] = useState<Profile[]>([]);
  const [followingList, setFollowingList] = useState<Profile[]>([]);
  const [followedScholars, setFollowedScholars] = useState<Scholar[]>([]);
  const [suggestedPeople, setSuggestedPeople] = useState<Profile[]>([]);
  const [peopleSearch, setPeopleSearch] = useState('');
  const [myFollowingIds, setMyFollowingIds] = useState<Set<string>>(new Set());
  const [myFollowedScholarIds, setMyFollowedScholarIds] = useState<Set<string>>(new Set());
  const [followBusyId, setFollowBusyId] = useState<string | null>(null);

  // Edit profile state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadSocialLists = useCallback(async (profileTargetId: string) => {
    const [followersRes, followingRes, scholarsFolRes, myFolRes, myScholFolRes, discoverRes] =
      await Promise.all([
        supabase
          .from('followers')
          .select('follower_id')
          .eq('user_id', profileTargetId)
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('followers')
          .select('user_id')
          .eq('follower_id', profileTargetId)
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('scholar_followers')
          .select('scholar:scholars(*)')
          .eq('user_id', profileTargetId)
          .order('created_at', { ascending: false })
          .limit(40),
        user
          ? supabase.from('followers').select('user_id').eq('follower_id', user.id)
          : Promise.resolve({ data: [] }),
        user
          ? supabase.from('scholar_followers').select('scholar_id').eq('user_id', user.id)
          : Promise.resolve({ data: [] }),
        supabase
          .from('profiles')
          .select('*')
          .eq('is_suspended', false)
          .order('followers_count', { ascending: false })
          .limit(30),
      ]);

    const followerIds = ((followersRes.data || []) as { follower_id: string }[]).map(
      (r) => r.follower_id
    );
    const followingIds = ((followingRes.data || []) as { user_id: string }[]).map(
      (r) => r.user_id
    );

    const [followerProfsRes, followingProfsRes] = await Promise.all([
      followerIds.length > 0
        ? supabase.from('profiles').select('*').in('id', followerIds)
        : Promise.resolve({ data: [] }),
      followingIds.length > 0
        ? supabase.from('profiles').select('*').in('id', followingIds)
        : Promise.resolve({ data: [] }),
    ]);

    const myFolSet = new Set(
      ((myFolRes.data || []) as { user_id: string }[]).map((r) => r.user_id)
    );
    const myScholSet = new Set(
      ((myScholFolRes.data || []) as { scholar_id: string }[]).map((r) => r.scholar_id)
    );

    setFollowersList((followerProfsRes.data as Profile[]) || []);
    setFollowingList((followingProfsRes.data as Profile[]) || []);
    setFollowedScholars(
      ((scholarsFolRes.data || []) as unknown as { scholar: Scholar | null }[])
        .map((r) => r.scholar)
        .filter(Boolean) as Scholar[]
    );
    setMyFollowingIds(myFolSet);
    setMyFollowedScholarIds(myScholSet);
    setSuggestedPeople(
      ((discoverRes.data as Profile[]) || []).filter((p) => !user || p.id !== user.id)
    );
  }, [user]);

  useEffect(() => {
    if (!targetId) return;
    let active = true;
    setTab('reels');

    async function load() {
      const currentTarget = targetId as string;
      const [profRes, reelRes, plRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', currentTarget).maybeSingle(),
        supabase
          .from('reels')
          .select('*')
          .eq('author_id', currentTarget)
          .eq('status', 'published')
          .order('created_at', { ascending: false }),
        supabase
          .from('playlists')
          .select('*')
          .eq('owner_id', currentTarget)
          .order('created_at', { ascending: false }),
      ]);
      if (!active) return;
      const p = (profRes.data as Profile) || (isOwn ? myProfile : null);
      setViewedProfile(p);
      setReels((reelRes.data as ReelItem[]) || []);
      setPlaylists((plRes.data as Playlist[]) || []);

      if (p) {
        setFullName(p.full_name || '');
        setUsername(p.username || '');
        setBio(p.bio || '');
        setLocation(p.location || '');
      }

      if (isOwn && user) {
        const [bmRes, drRes] = await Promise.all([
          supabase
            .from('bookmarks')
            .select('reel:reels(*)')
            .eq('user_id', user.id)
            .not('reel_id', 'is', null),
          supabase
            .from('reel_drafts')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', user.id),
        ]);
        if (active) {
          const list = ((bmRes.data || []) as unknown as { reel: ReelItem | null }[])
            .map((r) => r.reel)
            .filter(Boolean) as ReelItem[];
          setSavedReels(list);
          setDraftsCount(drRes.count || 0);
        }
      } else if (user && currentTarget) {
        const [folRes, blkRes] = await Promise.all([
          supabase
            .from('followers')
            .select('id')
            .eq('follower_id', user.id)
            .eq('user_id', currentTarget)
            .maybeSingle(),
          supabase
            .from('blocked_users')
            .select('id')
            .eq('blocker_id', user.id)
            .eq('blocked_id', currentTarget)
            .maybeSingle(),
        ]);
        if (active) {
          setIsFollowing(Boolean(folRes.data));
          setIsBlocked(Boolean(blkRes.data));
        }
      }

      if (active) {
        await loadSocialLists(currentTarget);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [targetId, isOwn, myProfile, user, loadSocialLists]);

  useEffect(() => {
    if (tab !== 'discover') return;
    let active = true;
    const timer = window.setTimeout(async () => {
      let query = supabase
        .from('profiles')
        .select('*')
        .eq('is_suspended', false)
        .order('followers_count', { ascending: false })
        .limit(30);

      if (peopleSearch.trim()) {
        const term = `%${peopleSearch.trim()}%`;
        query = query.or(`full_name.ilike.${term},username.ilike.${term}`);
      }

      const { data } = await query;
      if (!active) return;
      setSuggestedPeople(
        ((data as Profile[]) || []).filter((p) => !user || p.id !== user.id)
      );
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [tab, peopleSearch, user]);

  if (!targetId) {
    return (
      <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center space-y-4">
        <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.auth.signInRequiredDesc}</p>
        <button
          type="button"
          onClick={() => requireAuth()}
          className="rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-6 py-2.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
        >
          {t.nav.signIn}
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setEditError(null);
    try {
      const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (cleanUsername && (cleanUsername.length < 3 || cleanUsername.length > 30)) {
        throw new Error('Username must be 3 to 30 characters (letters, numbers, underscores).');
      }

      if (cleanUsername) {
        const { data: existingOwner } = await supabase
          .from('usernames')
          .select('user_id')
          .eq('username', cleanUsername)
          .neq('user_id', user.id)
          .maybeSingle();
        if (existingOwner) {
          throw new Error('This @username is already taken. Please choose another one.');
        }
      }

      let nextAvatar = viewedProfile?.avatar_url || null;
      if (avatarFile) {
        const clean = avatarFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const up = await uploadStorageFile('avatars', `${user.id}/${Date.now()}_${clean}`, avatarFile);
        if (up.error || !up.publicUrl) throw new Error(up.error || 'Avatar upload failed');
        nextAvatar = up.publicUrl;
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim() || null,
          username: cleanUsername || null,
          bio: bio.trim() || null,
          location: location.trim() || null,
          avatar_url: nextAvatar,
        })
        .eq('id', user.id);
      if (error) throw error;

      await refreshProfile();
      setEditOpen(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  const toggleFollow = async () => {
    if (!requireAuth() || !user || !viewedProfile) return;
    if (isFollowing) {
      await supabase
        .from('followers')
        .delete()
        .eq('follower_id', user.id)
        .eq('user_id', viewedProfile.id);
      setIsFollowing(false);
      setMyFollowingIds((prev) => {
        const next = new Set(prev);
        next.delete(viewedProfile.id);
        return next;
      });
      setViewedProfile((prev) =>
        prev ? { ...prev, followers_count: Math.max(0, prev.followers_count - 1) } : prev
      );
    } else {
      await supabase.from('followers').insert({
        follower_id: user.id,
        user_id: viewedProfile.id,
      });
      setIsFollowing(true);
      setMyFollowingIds((prev) => new Set(prev).add(viewedProfile.id));
      setViewedProfile((prev) =>
        prev ? { ...prev, followers_count: prev.followers_count + 1 } : prev
      );
    }
    void refreshProfile();
    void loadSocialLists(viewedProfile.id);
  };

  const toggleFollowMember = async (member: Profile) => {
    if (!requireAuth() || !user || member.id === user.id) return;
    setFollowBusyId(member.id);
    const currentlyFollowing = myFollowingIds.has(member.id);

    if (currentlyFollowing) {
      await supabase
        .from('followers')
        .delete()
        .eq('follower_id', user.id)
        .eq('user_id', member.id);
      setMyFollowingIds((prev) => {
        const next = new Set(prev);
        next.delete(member.id);
        return next;
      });
      if (isOwn) {
        setFollowingList((prev) => prev.filter((p) => p.id !== member.id));
        setViewedProfile((prev) =>
          prev ? { ...prev, following_count: Math.max(0, prev.following_count - 1) } : prev
        );
      }
    } else {
      await supabase.from('followers').insert({
        follower_id: user.id,
        user_id: member.id,
      });
      setMyFollowingIds((prev) => new Set(prev).add(member.id));
      if (isOwn) {
        setFollowingList((prev) =>
          prev.some((p) => p.id === member.id) ? prev : [member, ...prev]
        );
        setViewedProfile((prev) =>
          prev ? { ...prev, following_count: prev.following_count + 1 } : prev
        );
      }
    }
    setFollowBusyId(null);
    void refreshProfile();
  };

  const toggleFollowScholarInList = async (scholar: Scholar) => {
    if (!requireAuth() || !user) return;
    setFollowBusyId(scholar.id);
    const currentlyFollowing = myFollowedScholarIds.has(scholar.id);
    if (currentlyFollowing) {
      await supabase
        .from('scholar_followers')
        .delete()
        .eq('scholar_id', scholar.id)
        .eq('user_id', user.id);
      setMyFollowedScholarIds((prev) => {
        const next = new Set(prev);
        next.delete(scholar.id);
        return next;
      });
      if (isOwn) {
        setFollowedScholars((prev) => prev.filter((s) => s.id !== scholar.id));
      }
    } else {
      await supabase.from('scholar_followers').insert({
        scholar_id: scholar.id,
        user_id: user.id,
      });
      setMyFollowedScholarIds((prev) => new Set(prev).add(scholar.id));
    }
    setFollowBusyId(null);
  };

  const toggleBlock = async () => {
    if (!requireAuth() || !user || !viewedProfile) return;
    if (isBlocked) {
      await supabase
        .from('blocked_users')
        .delete()
        .eq('blocker_id', user.id)
        .eq('blocked_id', viewedProfile.id);
      setIsBlocked(false);
    } else {
      await supabase.from('blocked_users').insert({ blocker_id: user.id, blocked_id: viewedProfile.id });
      setIsBlocked(true);
    }
  };

  const startDm = async () => {
    if (!requireAuth() || !user || !viewedProfile) return;
    const { data: created } = await supabase
      .from('conversations')
      .insert({ is_group: false, created_by: user.id })
      .select('id')
      .single();
    if (created) {
      await supabase.from('conversation_participants').insert([
        { conversation_id: created.id, user_id: user.id },
        { conversation_id: created.id, user_id: viewedProfile.id },
      ]);
      onOpenConversation(created.id);
    }
  };

  const handleConfirmDeleteReel = async () => {
    if (!deleteConfirmReel || !user) return;
    if (deleteConfirmReel.author_id !== user.id && !isAdmin) return;
    setDeletingReel(true);
    setDeleteError(null);
    const target = deleteConfirmReel;

    try {
      const { error } = await supabase.from('reels').delete().eq('id', target.id);
      if (error) throw error;

      await Promise.all([
        deleteStorageFileByPublicUrl('reel-videos', target.video_url),
        deleteStorageFileByPublicUrl('reel-thumbnails', target.thumbnail_url),
      ]);

      setReels((prev) => prev.filter((r) => r.id !== target.id));
      setSavedReels((prev) => prev.filter((r) => r.id !== target.id));
      setViewedProfile((prev) =>
        prev ? { ...prev, reels_count: Math.max(0, (prev.reels_count || 1) - 1) } : prev
      );
      setDeleteConfirmReel(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete reel.');
    } finally {
      setDeletingReel(false);
    }
  };

  const renderReelCard = (r: ReelItem, allowDelete: boolean) => {
    const resolved = resolveSocialVideoUrl(r.video_url);
    const poster =
      r.thumbnail_url || ('thumbnailUrl' in resolved ? resolved.thumbnailUrl : undefined);
    return (
      <div
        key={r.id}
        className="relative aspect-[9/16] overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#0B0B0B]"
      >
        {resolved.kind === 'direct' ? (
          <video
            src={resolved.src}
            poster={poster || undefined}
            controls
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        ) : resolved.kind === 'iframe' ? (
          <>
            <iframe
              src={resolved.embedUrl}
              title={r.caption || `${resolved.platform} Reel`}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; encrypted-media; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              className="h-full w-full border-0 bg-transparent"
            />
            {isSafeHttpUrl(resolved.originalUrl) && (
              <a
                href={resolved.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute top-2 start-2 z-10 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[10px] font-bold text-white hover:bg-black/90"
              >
                <ExternalLink className="h-3 w-3 text-[#FFA500]" />
                <span>{resolved.platform}</span>
              </a>
            )}
          </>
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 p-3 text-center">
            {poster && (
              <img
                src={poster}
                alt={r.caption || 'Reel'}
                className="absolute inset-0 h-full w-full object-cover opacity-35"
              />
            )}
            <div className="relative z-10 flex flex-col items-center gap-2">
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {resolved.platform}
              </span>
              {r.caption && (
                <p className="text-xs font-semibold text-white line-clamp-2">{r.caption}</p>
              )}
              {isSafeHttpUrl(resolved.originalUrl) && (
                <a
                  href={resolved.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-[#0B0B0B]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Watch</span>
                </a>
              )}
            </div>
          </div>
        )}

        {allowDelete && (
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteConfirmReel(r);
            }}
            aria-label={t.reels.deleteReel}
            title={t.reels.deleteReel}
            className="absolute top-2 end-2 z-10 min-h-[34px] min-w-[34px] rounded-full bg-black/75 border border-red-400/50 flex items-center justify-center text-red-300 hover:bg-red-600 hover:text-white cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  const renderMemberRow = (member: Profile) => {
    const isSelf = Boolean(user && member.id === user.id);
    const isMemberFollowed = myFollowingIds.has(member.id);
    return (
      <div
        key={member.id}
        className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 shadow-sm min-w-0"
      >
        <button
          type="button"
          onClick={() => onSelectProfile?.(member.id)}
          className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
        >
          <img
            src={member.avatar_url || LOGO_SRC}
            alt={member.full_name || 'Member'}
            className="h-11 w-11 rounded-full border border-[#DBEAFE] dark:border-[#333333] object-cover shrink-0 bg-[#EFF6FF] dark:bg-[#0B0B0B]"
          />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              <span className="truncate">{member.full_name || 'Hanyar Tsira Member'}</span>
              {member.is_verified && (
                <BadgeCheck className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
              )}
            </p>
            <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
              {member.username ? `@${member.username} · ` : ''}
              {formatCompactCount(member.followers_count || 0)} {t.social.followers}
            </p>
          </div>
        </button>

        {!isSelf && (
          <button
            type="button"
            disabled={followBusyId === member.id}
            onClick={() => void toggleFollowMember(member)}
            className={`min-h-[40px] shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
              isMemberFollowed
                ? 'border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFFFFF]'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B]'
            }`}
          >
            {isMemberFollowed ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            <span>{isMemberFollowed ? t.scholars.following : t.scholars.follow}</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717]">
        <div className="h-32 sm:h-40 w-full bg-[#1D4ED8] dark:bg-[#141414] relative">
          {viewedProfile?.cover_url && (
            <img src={viewedProfile.cover_url} alt="Cover" className="h-full w-full object-cover opacity-80" />
          )}
        </div>
        <div className="px-4 sm:px-6 pb-5 sm:pb-6">
          <div className="-mt-10 sm:-mt-12 flex flex-wrap items-end justify-between gap-4">
            <img
              src={viewedProfile?.avatar_url || LOGO_SRC}
              alt={viewedProfile?.full_name || 'Member'}
              className="h-20 w-20 sm:h-24 sm:w-24 rounded-full border-4 border-[#FFFFFF] dark:border-[#171717] bg-[#EFF6FF] dark:bg-[#0B0B0B] object-cover relative z-10 shadow-sm"
            />
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isOwn ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] whitespace-nowrap cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{t.social.editProfile}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('discover')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-bold text-[#1D4ED8] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{t.social.discoverPeople}</span>
                  </button>
                  {onOpenInvite && (
                    <button
                      type="button"
                      onClick={onOpenInvite}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 px-3.5 py-2 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] whitespace-nowrap cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{lang === 'ha' ? 'Gayyaci' : lang === 'ar' ? 'دعوة' : 'Invite'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    aria-label={t.nav.settings}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#BFDBFE] dark:border-[#333333] p-2 text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void toggleFollow()}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      isFollowing
                        ? 'border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFFFFF]'
                        : 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    <span>{isFollowing ? t.scholars.following : t.scholars.follow}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void startDm()}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-4 py-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] whitespace-nowrap cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>{t.social.messageUser}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleBlock()}
                    className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-3 py-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] whitespace-nowrap cursor-pointer"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>{isBlocked ? t.social.unblockUser : t.social.blockUser}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <h1 className="flex items-center gap-1.5 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              <span>{viewedProfile?.full_name || 'Hanyar Tsira Member'}</span>
              {viewedProfile?.is_verified && <BadgeCheck className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500]" />}
            </h1>
            {viewedProfile?.username && (
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">@{viewedProfile.username}</p>
            )}
            {viewedProfile?.bio && (
              <p className="text-sm text-[#475569] dark:text-[#BDBDBD] max-w-2xl">{viewedProfile.bio}</p>
            )}

            {/* TikTok-style Interactive Followers / Following / Likes counters */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs tabular-nums">
              <button
                type="button"
                onClick={() => setTab('followers')}
                className="inline-flex items-baseline gap-1 hover:underline cursor-pointer"
              >
                <strong className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {formatCompactCount(
                    Math.max(viewedProfile?.followers_count || 0, followersList.length)
                  )}
                </strong>
                <span className="text-[#475569] dark:text-[#BDBDBD]">{t.social.followers}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('following')}
                className="inline-flex items-baseline gap-1 hover:underline cursor-pointer"
              >
                <strong className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {formatCompactCount(
                    Math.max(viewedProfile?.following_count || 0, followingList.length)
                  )}
                </strong>
                <span className="text-[#475569] dark:text-[#BDBDBD]">{t.social.following}</span>
              </button>
              <span className="inline-flex items-baseline gap-1">
                <strong className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {formatCompactCount(viewedProfile?.likes_count || 0)}
                </strong>
                <span className="text-[#475569] dark:text-[#BDBDBD]">{t.social.likes}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Achievement Badges & Spiritual Progress (Own Profile) */}
      {isOwn && (() => {
        const badges = getEarnedBadges();
        const unlockedCount = badges.filter((b) => b.unlocked).length;
        return (
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                <h2 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                  {lang === 'ha'
                    ? 'Lambobin Girmamawa & Ibada'
                    : lang === 'ar'
                      ? 'أوسمة الإنجاز والعبادة'
                      : 'Achievement Badges'}
                </h2>
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                {unlockedCount}/{badges.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {badges.map((b) => {
                const loc = localizeBadge(b, lang);
                return (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3 space-y-1 transition ${
                      b.unlocked
                        ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/10'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <Award
                        className={`h-4 w-4 ${
                          b.unlocked
                            ? 'text-[#2563EB] dark:text-[#FFA500]'
                            : 'text-[#64748B] dark:text-[#BDBDBD]'
                        }`}
                      />
                      <span className="text-[10px] font-mono font-bold tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                        {b.progressLabel}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#0F172A] dark:text-white line-clamp-1">
                      {loc.title}
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD] line-clamp-2 leading-snug">
                      {loc.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Tabs */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 border-b border-[#DBEAFE] dark:border-[#333333] pb-3">
        <button
          type="button"
          onClick={() => setTab('reels')}
          className={`shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
            tab === 'reels'
              ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
              : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
          }`}
        >
          {t.nav.reels} ({reels.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('following')}
          className={`shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
            tab === 'following'
              ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
              : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
          }`}
        >
          {t.social.following} ({followingList.length + followedScholars.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('followers')}
          className={`shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
            tab === 'followers'
              ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
              : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
          }`}
        >
          {t.social.followers} ({followersList.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('discover')}
          className={`shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
            tab === 'discover'
              ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
              : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>{t.social.discoverPeople}</span>
        </button>
        {isOwn && (
          <>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                tab === 'saved'
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
                  : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
              }`}
            >
              {t.social.saved} ({savedReels.length})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reels')}
              className="shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] whitespace-nowrap cursor-pointer"
            >
              {t.reels.drafts} ({draftsCount})
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setTab('playlists')}
          className={`shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
            tab === 'playlists'
              ? 'bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B]'
              : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
          }`}
        >
          {t.home.playlists} ({playlists.length})
        </button>
      </div>

      {tab === 'reels' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {reels.length === 0 ? (
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.reels.noReels}</p>
          ) : (
            reels.map((r) => renderReelCard(r, Boolean(user && (isOwn || isAdmin || r.author_id === user.id))))
          )}
        </div>
      )}

      {tab === 'following' && (
        <div className="space-y-5">
          {/* Community Members Followed */}
          <div className="space-y-2.5">
            {followingList.length === 0 && followedScholars.length === 0 ? (
              <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 text-center space-y-3">
                <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.social.noFollowingYet}</p>
                <button
                  type="button"
                  onClick={() => setTab('discover')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{t.social.discoverPeople}</span>
                </button>
              </div>
            ) : (
              followingList.map(renderMemberRow)
            )}
          </div>

          {/* Followed Scholars */}
          {followedScholars.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                {t.social.scholarsFollowing} ({followedScholars.length})
              </p>
              {followedScholars.map((sc) => {
                const isSchFollowed = myFollowedScholarIds.has(sc.id);
                return (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 shadow-sm min-w-0"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectScholar?.(sc.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <img
                        src={sc.profile_image_url || LOGO_SRC}
                        alt={sc.full_name}
                        className="h-11 w-11 rounded-xl border border-[#DBEAFE] dark:border-[#333333] object-cover shrink-0 bg-[#EFF6FF] dark:bg-[#0B0B0B]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          <span className="truncate">
                            {sc.title_prefix ? `${sc.title_prefix} ` : ''}
                            {sc.full_name}
                          </span>
                          {sc.is_verified && (
                            <BadgeCheck className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                          )}
                        </p>
                        <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                          {formatCompactCount(sc.followers_count)} {t.scholars.followers}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={followBusyId === sc.id}
                      onClick={() => void toggleFollowScholarInList(sc)}
                      className={`min-h-[40px] shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                        isSchFollowed
                          ? 'border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFFFFF]'
                          : 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                      }`}
                    >
                      {isSchFollowed ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                      <span>{isSchFollowed ? t.scholars.following : t.scholars.follow}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'followers' && (
        <div className="space-y-2.5">
          {followersList.length === 0 ? (
            <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 text-center">
              <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.social.noFollowersYet}</p>
            </div>
          ) : (
            followersList.map(renderMemberRow)
          )}
        </div>
      )}

      {tab === 'discover' && (
        <div className="space-y-4">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#BDBDBD]" />
            <input
              type="search"
              size={1}
              value={peopleSearch}
              onChange={(e) => setPeopleSearch(e.target.value)}
              placeholder={t.social.searchUsersPlaceholder}
              className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] py-2.5 ps-10 pe-4 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
            />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
            {t.social.suggestedUsers}
          </p>
          <div className="space-y-2.5">
            {suggestedPeople.length === 0 ? (
              <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">No members found.</p>
            ) : (
              suggestedPeople.map(renderMemberRow)
            )}
          </div>
        </div>
      )}

      {tab === 'saved' && isOwn && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {savedReels.length === 0 ? (
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">No saved reels yet.</p>
          ) : (
            savedReels.map((r) => renderReelCard(r, false))
          )}
        </div>
      )}

      {tab === 'playlists' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {playlists.length === 0 ? (
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">No playlists created yet.</p>
          ) : (
            playlists.map((pl) => (
              <div
                key={pl.id}
                className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4"
              >
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">{pl.title}</p>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                  {pl.items_count} items
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md min-w-0 max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-6 space-y-4 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.social.editProfile}
              </h2>
              <button type="button" onClick={() => setEditOpen(false)} className="text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                Profile Photo
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                className="block w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#BDBDBD]"
              />
            </label>
            <input
              type="text"
              size={1}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
            <input
              type="text"
              size={1}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              className="w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Bio"
              className="w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
            <input
              type="text"
              size={1}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
            {editError && <p className="text-xs font-medium text-[#2563EB] dark:text-[#FFA500]">{editError}</p>}
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#2563EB] dark:bg-[#FFA500] py-2.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
            >
              {saving ? 'Saving...' : t.social.saveChanges}
            </button>
          </form>
        </div>
      )}
      {deleteConfirmReel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4 shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {t.reels.deleteReelConfirmTitle}
                </h3>
                <p className="mt-1 text-xs text-[#475569] dark:text-[#BDBDBD]">
                  {t.reels.deleteReelConfirmDesc}
                </p>
              </div>
              <button
                type="button"
                disabled={deletingReel}
                onClick={() => setDeleteConfirmReel(null)}
                aria-label="Close"
                className="text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {deleteConfirmReel.caption && (
              <p className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-2.5 text-xs text-[#475569] dark:text-[#BDBDBD] line-clamp-2">
                {deleteConfirmReel.caption}
              </p>
            )}
            {deleteError && <p className="text-xs font-medium text-red-500">{deleteError}</p>}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingReel}
                onClick={() => setDeleteConfirmReel(null)}
                className="rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-4 py-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] cursor-pointer"
              >
                {t.auth.cancel}
              </button>
              <button
                type="button"
                disabled={deletingReel}
                onClick={() => void handleConfirmDeleteReel()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {deletingReel ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>{deletingReel ? t.reels.deleting : t.reels.deleteReel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
