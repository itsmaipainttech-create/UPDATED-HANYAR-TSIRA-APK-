import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  ImagePlus,
  Link2,
  Pencil,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CUSTOM_REMINDERS_SETTINGS_KEY,
  type DailyReminder,
  normalizeCustomRemindersList,
  writeCachedCustomReminders,
} from '../../data/dailyReminders';
import {
  CUSTOM_QUIZ_SETTINGS_KEY,
  type IslamicQuizQuestion,
  normalizeCustomQuizList,
  writeCachedCustomQuizQuestions,
} from '../../data/islamicQuiz';
import { detectLocalMediaDuration } from '../../lib/amrAudio';
import {
  buildNumberedBatchTitle,
  extractTitleFromMediaUrl,
  parseBatchMediaLinks,
} from '../../lib/offlineAudio';
import { formatFileSize, supabase, uploadStorageFile } from '../../lib/supabase';
import type { CmsEntity } from '../../lib/adminPermissions';
import type {
  Announcement,
  AudioItem,
  Category,
  HomepageBanner,
  Playlist,
  Scholar,
  VideoItem,
} from '../../types/database';

const ALL_CMS_ENTITIES: CmsEntity[] = [
  'scholars',
  'audios',
  'videos',
  'categories',
  'playlists',
  'banners',
  'announcements',
  'quiz',
  'reminders',
];

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;

const INPUT_CLS =
  'w-full max-w-full min-w-0 box-border rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] placeholder:text-[#64748B] dark:placeholder:text-[#737373] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none transition-colors';

const CARD_CLS =
  'w-full max-w-full min-w-0 box-border rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 space-y-3 h-fit';

const ROW_CLS =
  'w-full max-w-full min-w-0 box-border flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] p-3.5 transition-colors hover:border-[#93C5FD] dark:hover:border-[#404040]';

const PRIMARY_BTN_CLS =
  'w-full max-w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors';

export function AdminCmsTab({
  adminUserId,
  allowedEntities,
  onLogAction,
}: {
  adminUserId: string;
  allowedEntities?: CmsEntity[];
  onLogAction: (action: string, targetType: string, targetId?: string) => Promise<void>;
}) {
  const visibleEntities = useMemo<CmsEntity[]>(() => {
    if (!allowedEntities || allowedEntities.length === 0) return ALL_CMS_ENTITIES;
    const allowedSet = new Set(allowedEntities);
    return ALL_CMS_ENTITIES.filter((e) => allowedSet.has(e));
  }, [allowedEntities]);

  const allowedEntitySet = useMemo(() => new Set(visibleEntities), [visibleEntities]);

  const [entity, setEntity] = useState<CmsEntity>(() => visibleEntities[0] || 'audios');
  const [scholars, setScholars] = useState<Scholar[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadLabel, setUploadLabel] = useState<string | null>(null);

  // Scholar form (Create + Edit)
  const [editingScholarId, setEditingScholarId] = useState<string | null>(null);
  const [scName, setScName] = useState('');
  const [scPrefix, setScPrefix] = useState('Sheikh');
  const [scCountry, setScCountry] = useState('Nigeria');
  const [scBio, setScBio] = useState('');
  const [scBioHa, setScBioHa] = useState('');
  const [scImgUrlInput, setScImgUrlInput] = useState('');
  const [scImgFile, setScImgFile] = useState<File | null>(null);
  const [scImgPreview, setScImgPreview] = useState<string | null>(null);
  const [scBannerUrlInput, setScBannerUrlInput] = useState('');
  const [scBannerFile, setScBannerFile] = useState<File | null>(null);
  const [scBannerPreview, setScBannerPreview] = useState<string | null>(null);

  // Audio + Book (Sunan Littafi) form
  const [auTitle, setAuTitle] = useState('');
  const [auStartNum, setAuStartNum] = useState('1');
  const [auForceNumberSingle, setAuForceNumberSingle] = useState(false);
  const [auScholarId, setAuScholarId] = useState('');
  const [auBookId, setAuBookId] = useState('__new__');
  const [auNewBookTitle, setAuNewBookTitle] = useState('');
  const [auCategoryId, setAuCategoryId] = useState('');
  const [auDuration, setAuDuration] = useState('600');
  const [auDurationManual, setAuDurationManual] = useState(false);
  const [auLang, setAuLang] = useState<'ha' | 'en' | 'ar'>('ha');
  const [auUrl, setAuUrl] = useState('');
  const [auFiles, setAuFiles] = useState<File[]>([]);
  const [audioBookMap, setAudioBookMap] = useState<Record<string, string>>({});
  const [bookItemCounts, setBookItemCounts] = useState<Record<string, number>>({});
  const [bookMaxPositions, setBookMaxPositions] = useState<Record<string, number>>({});

  // Video form
  const [vidTitle, setVidTitle] = useState('');
  const [vidStartNum, setVidStartNum] = useState('1');
  const [vidForceNumberSingle, setVidForceNumberSingle] = useState(false);
  const [vidScholarId, setVidScholarId] = useState('');
  const [vidCategoryId, setVidCategoryId] = useState('');
  const [vidDuration, setVidDuration] = useState('900');
  const [vidDurationManual, setVidDurationManual] = useState(false);
  const [vidUrl, setVidUrl] = useState('');
  const [vidFile, setVidFile] = useState<File | null>(null);
  const [vidThumbFile, setVidThumbFile] = useState<File | null>(null);

  // Category form
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameHa, setCatNameHa] = useState('');
  const [catNameAr, setCatNameAr] = useState('');

  // Playlist / Book form
  const [plTitle, setPlTitle] = useState('');
  const [plScholarId, setPlScholarId] = useState('');
  const [plType, setPlType] = useState<'audio' | 'video' | 'mixed'>('audio');

  // Banner / Hero Slideshow form
  const [banTitleEn, setBanTitleEn] = useState('');
  const [banSubEn, setBanSubEn] = useState('');
  const [banFiles, setBanFiles] = useState<File[]>([]);
  const [banUrlInput, setBanUrlInput] = useState('');
  const [slideIntervalSec, setSlideIntervalSec] = useState('5');
  const [savingInterval, setSavingInterval] = useState(false);

  // Announcement form
  const [annTitleEn, setAnnTitleEn] = useState('');
  const [annBodyEn, setAnnBodyEn] = useState('');
  const [annPriority, setAnnPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');

  // Custom Islamic Quiz state
  const [customQuiz, setCustomQuiz] = useState<IslamicQuizQuestion[]>([]);
  const [qTextHa, setQTextHa] = useState('');
  const [qTextEn, setQTextEn] = useState('');
  const [qTextAr, setQTextAr] = useState('');
  const [qOpt0, setQOpt0] = useState('');
  const [qOpt1, setQOpt1] = useState('');
  const [qOpt2, setQOpt2] = useState('');
  const [qOpt3, setQOpt3] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qNoteHa, setQNoteHa] = useState('');
  const [qNoteEn, setQNoteEn] = useState('');
  const [qShowTranslations, setQShowTranslations] = useState(false);

  // Custom Daily Reminders state
  const [customReminders, setCustomReminders] = useState<DailyReminder[]>([]);
  const [remArabic, setRemArabic] = useState('');
  const [remHa, setRemHa] = useState('');
  const [remEn, setRemEn] = useState('');
  const [remSource, setRemSource] = useState('');
  const [remPinned, setRemPinned] = useState(true);

  const showFeedback = (msg: string, isError = false) => {
    setStatusMsg(msg);
    setStatusIsError(isError);
  };

  const loadAll = useCallback(async () => {
    const [
      scRes,
      catRes,
      auRes,
      vidRes,
      plRes,
      plItemsRes,
      banRes,
      intervalRes,
      annRes,
      quizRes,
      remRes,
    ] = await Promise.all([
      supabase.from('scholars').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('audios')
        .select('*, scholar:scholars(*)')
        .order('created_at', { ascending: false })
        .limit(120),
      supabase
        .from('videos')
        .select('*, scholar:scholars(*)')
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('playlists')
        .select('*, scholar:scholars(*)')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('playlist_items').select('playlist_id, audio_id, position'),
      supabase
        .from('homepage_banners')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('application_settings')
        .select('value')
        .eq('key', 'hero_slide_interval_seconds')
        .maybeSingle(),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase
        .from('application_settings')
        .select('value')
        .eq('key', CUSTOM_QUIZ_SETTINGS_KEY)
        .maybeSingle(),
      supabase
        .from('application_settings')
        .select('value')
        .eq('key', CUSTOM_REMINDERS_SETTINGS_KEY)
        .maybeSingle(),
    ]);
    const loadedPlaylists = (plRes.data as Playlist[]) || [];
    const plNameById: Record<string, string> = {};
    loadedPlaylists.forEach((p) => {
      plNameById[p.id] = p.title;
    });
    const nextAudioBookMap: Record<string, string> = {};
    const nextCounts: Record<string, number> = {};
    const nextMaxPos: Record<string, number> = {};
    ((plItemsRes.data || []) as { playlist_id: string; audio_id: string | null; position: number | null }[]).forEach(
      (row) => {
        nextCounts[row.playlist_id] = (nextCounts[row.playlist_id] || 0) + 1;
        const pos = Number(row.position || 0);
        nextMaxPos[row.playlist_id] = Math.max(nextMaxPos[row.playlist_id] || 0, pos);
        if (row.audio_id && plNameById[row.playlist_id]) {
          nextAudioBookMap[row.audio_id] = plNameById[row.playlist_id];
        }
      }
    );

    setScholars((scRes.data as Scholar[]) || []);
    setCategories((catRes.data as Category[]) || []);
    setAudios((auRes.data as AudioItem[]) || []);
    setVideos((vidRes.data as VideoItem[]) || []);
    setPlaylists(loadedPlaylists);
    setAudioBookMap(nextAudioBookMap);
    setBookItemCounts(nextCounts);
    setBookMaxPositions(nextMaxPos);
    setBanners((banRes.data as HomepageBanner[]) || []);
    const rawInterval = Number(intervalRes.data?.value);
    if (Number.isFinite(rawInterval) && rawInterval >= 2 && rawInterval <= 60) {
      setSlideIntervalSec(String(rawInterval));
    }
    setAnnouncements((annRes.data as Announcement[]) || []);

    const parsedQuiz = normalizeCustomQuizList(quizRes.data?.value);
    setCustomQuiz(parsedQuiz);
    writeCachedCustomQuizQuestions(parsedQuiz);

    const parsedReminders = normalizeCustomRemindersList(remRes.data?.value);
    setCustomReminders(parsedReminders);
    writeCachedCustomReminders(parsedReminders);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (visibleEntities.length > 0 && !allowedEntitySet.has(entity)) {
      setEntity(visibleEntities[0]);
    }
  }, [visibleEntities, allowedEntitySet, entity]);

  const canManage = (target: CmsEntity) => {
    if (allowedEntitySet.has(target)) return true;
    showFeedback(`You do not have permission to manage ${target}.`, true);
    return false;
  };

  // Clean up object URLs on unmount/change
  useEffect(() => {
    if (!scImgFile) return;
    const objUrl = URL.createObjectURL(scImgFile);
    setScImgPreview(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [scImgFile]);

  useEffect(() => {
    if (!scBannerFile) return;
    const objUrl = URL.createObjectURL(scBannerFile);
    setScBannerPreview(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [scBannerFile]);

  const slugify = (val: string) =>
    `${val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;

  const resetScholarForm = () => {
    setEditingScholarId(null);
    setScPrefix('Sheikh');
    setScName('');
    setScCountry('Nigeria');
    setScBio('');
    setScBioHa('');
    setScImgUrlInput('');
    setScImgFile(null);
    setScImgPreview(null);
    setScBannerUrlInput('');
    setScBannerFile(null);
    setScBannerPreview(null);
  };

  const startEditingScholar = (sc: Scholar) => {
    setEditingScholarId(sc.id);
    setScPrefix(sc.title_prefix || '');
    setScName(sc.full_name);
    setScCountry(sc.country || '');
    setScBio(sc.biography || '');
    setScBioHa(sc.biography_ha || '');
    setScImgUrlInput(sc.profile_image_url || '');
    setScImgFile(null);
    setScImgPreview(sc.profile_image_url || null);
    setScBannerUrlInput(sc.banner_image_url || '');
    setScBannerFile(null);
    setScBannerPreview(sc.banner_image_url || null);
    setStatusMsg(null);
  };

  const handleSaveScholar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('scholars')) return;
    if (!scName.trim()) return;
    setSaving(true);
    setStatusMsg(null);

    let imgUrl: string | null = scImgUrlInput.trim() || null;
    let bannerUrl: string | null = scBannerUrlInput.trim() || null;
    if (scImgFile || scBannerFile) {
      setUploadProgress(0);
      setUploadLabel('Uploading scholar media...');
      const [upImg, upBan] = await Promise.all([
        scImgFile
          ? uploadStorageFile(
              'scholar-images',
              `scholars/${Date.now()}_${scImgFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
              scImgFile,
              { onProgress: (pct) => setUploadProgress(pct) }
            )
          : Promise.resolve(null),
        scBannerFile
          ? uploadStorageFile(
              'scholar-images',
              `scholar-banners/${Date.now()}_${scBannerFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
              scBannerFile
            )
          : Promise.resolve(null),
      ]);
      setUploadProgress(null);
      setUploadLabel(null);
      if (upImg) {
        if (upImg.error || !upImg.publicUrl) {
          setSaving(false);
          showFeedback(upImg.error || 'Scholar profile photo upload failed.', true);
          return;
        }
        imgUrl = upImg.publicUrl;
      }
      if (upBan) {
        if (upBan.error || !upBan.publicUrl) {
          setSaving(false);
          showFeedback(upBan.error || 'Scholar banner upload failed.', true);
          return;
        }
        bannerUrl = upBan.publicUrl;
      }
    }

    const trimmedBio = scBio.trim();
    const trimmedBioHa = scBioHa.trim();
    const primaryBio = trimmedBio || trimmedBioHa || null;
    const summaryText = primaryBio
      ? primaryBio.length > 180
        ? `${primaryBio.slice(0, 177).trim()}...`
        : primaryBio
      : null;

    if (editingScholarId) {
      const { error } = await supabase
        .from('scholars')
        .update({
          title_prefix: scPrefix.trim() || null,
          full_name: scName.trim(),
          country: scCountry.trim() || null,
          short_description: summaryText,
          biography: primaryBio,
          biography_ha: trimmedBioHa || null,
          profile_image_url: imgUrl,
          banner_image_url: bannerUrl,
        })
        .eq('id', editingScholarId);
      setSaving(false);
      if (error) {
        showFeedback(error.message, true);
      } else {
        await onLogAction('update_scholar', 'scholar', editingScholarId);
        resetScholarForm();
        showFeedback('Scholar updated successfully.');
        await loadAll();
      }
      return;
    }

    const { data, error } = await supabase
      .from('scholars')
      .insert({
        slug: slugify(scName),
        title_prefix: scPrefix.trim() || null,
        full_name: scName.trim(),
        country: scCountry.trim() || null,
        short_description: summaryText,
        biography: primaryBio,
        biography_ha: trimmedBioHa || null,
        profile_image_url: imgUrl,
        banner_image_url: bannerUrl,
        is_verified: true,
        is_featured: true,
        is_published: true,
      })
      .select('id')
      .single();

    setSaving(false);
    if (error) {
      showFeedback(error.message, true);
    } else {
      await onLogAction('create_scholar', 'scholar', data?.id);
      resetScholarForm();
      showFeedback('Scholar published successfully.');
      await loadAll();
    }
  };

  const parsedAuLinks = useMemo(() => parseBatchMediaLinks(auUrl), [auUrl]);
  const parsedVidLinks = useMemo(() => parseBatchMediaLinks(vidUrl), [vidUrl]);

  const activeBookLabel = useMemo(() => {
    if (auBookId === '__new__') return auNewBookTitle.trim();
    return playlists.find((p) => p.id === auBookId)?.title || '';
  }, [auBookId, auNewBookTitle, playlists]);

  const parsedAuStartNum = Math.max(1, Math.floor(Number(auStartNum) || 1));
  const parsedVidStartNum = Math.max(1, Math.floor(Number(vidStartNum) || 1));

  const cleanFileTitle = (filename: string) =>
    filename
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const handleCreateAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('audios')) return;
    if (!auScholarId) {
      showFeedback('Please select a Scholar first.', true);
      return;
    }
    const isCreatingNewBook = auBookId === '__new__';
    if (isCreatingNewBook && !auNewBookTitle.trim()) {
      showFeedback('Please enter the Book Name (Sunan Littafi) for this scholar.', true);
      return;
    }
    if (!isCreatingNewBook && !auBookId) {
      showFeedback('Please select or create a Book (Sunan Littafi).', true);
      return;
    }
    if (auFiles.length === 0 && parsedAuLinks.length === 0) {
      showFeedback('Please select audio file(s) or paste one or more audio links.', true);
      return;
    }
    if (auFiles.length === 0 && parsedAuLinks.length > 0) {
      const badIdx = parsedAuLinks.findIndex((item) => item.error);
      if (badIdx >= 0) {
        showFeedback(`Link #${badIdx + 1}: ${parsedAuLinks[badIdx].error}`, true);
        return;
      }
      if (parsedAuLinks.length === 1 && !auTitle.trim() && !extractTitleFromMediaUrl(parsedAuLinks[0].rawUrl)) {
        showFeedback('Please enter an Audio Title.', true);
        return;
      }
    }
    if (auFiles.length === 1 && !auTitle.trim() && !auFiles[0]) {
      showFeedback('Please enter an Audio Title.', true);
      return;
    }

    setSaving(true);
    setStatusMsg(null);

    try {
      // Step 1: Resolve or create the Book (playlists row linked to scholar_id)
      let targetBookId = auBookId;
      let startPos = bookMaxPositions[targetBookId] ?? bookItemCounts[targetBookId] ?? 0;

      if (isCreatingNewBook) {
        const cleanBookName = auNewBookTitle.trim();
        const existingMatch = playlists.find(
          (p) =>
            p.scholar_id === auScholarId &&
            p.title.trim().toLowerCase() === cleanBookName.toLowerCase()
        );
        if (existingMatch) {
          targetBookId = existingMatch.id;
          startPos = bookMaxPositions[targetBookId] ?? bookItemCounts[targetBookId] ?? 0;
        } else {
          const { data: createdBook, error: bookErr } = await supabase
            .from('playlists')
            .insert({
              owner_id: adminUserId,
              scholar_id: auScholarId,
              title: cleanBookName,
              media_type: 'audio',
              is_official: true,
              is_public: true,
              is_featured: true,
            })
            .select('id')
            .single();
          if (bookErr || !createdBook) {
            throw new Error(bookErr?.message || 'Failed to create Book (Littafi).');
          }
          targetBookId = createdBook.id;
          startPos = 0;
          await onLogAction('create_book', 'playlist', targetBookId);
        }
      } else {
        const { data: maxRow } = await supabase
          .from('playlist_items')
          .select('position')
          .eq('playlist_id', targetBookId)
          .order('position', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (maxRow && typeof maxRow.position === 'number') {
          startPos = Math.max(startPos, maxRow.position);
        }
      }

      const bookSeriesPrefix =
        (isCreatingNewBook ? auNewBookTitle.trim() : activeBookLabel) || 'Lesson';

      // Step 2: Upload local audio files OR batch-insert all pasted audio links
      let publishedCount = 0;
      const succeededIndices = new Set<number>();
      const batchBaseTime = Date.now();

      if (auFiles.length > 0) {
        const totalSize = auFiles.reduce((sum, f) => sum + f.size, 0);
        const perFilePct = new Array<number>(auFiles.length).fill(0);
        const updateBatchProgress = (doneCount: number) => {
          const totalBytesDone = auFiles.reduce(
            (sum, f, i) => sum + (f.size * (perFilePct[i] || 0)) / 100,
            0
          );
          const pct =
            totalSize > 0
              ? Math.min(100, Math.round((totalBytesDone / totalSize) * 100))
              : Math.round((doneCount / auFiles.length) * 100);
          setUploadProgress(pct);
        };

        setUploadProgress(0);
        setUploadLabel(`Uploading ${auFiles.length} audio file(s) (${formatFileSize(totalSize)})`);

        let cursor = 0;
        let completed = 0;
        const workerCount = Math.min(2, auFiles.length);

        const uploadWorker = async () => {
          while (cursor < auFiles.length) {
            const idx = cursor;
            cursor += 1;
            const file = auFiles[idx];
            setUploadLabel(
              `Uploading ${idx + 1}/${auFiles.length}: ${file.name} (${formatFileSize(file.size)})`
            );

            const [detectedDur, up] = await Promise.all([
              detectLocalMediaDuration(file, 'audio'),
              uploadStorageFile(
                'audio-files',
                `audios/${Date.now()}_${idx}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
                file,
                {
                  onProgress: (pct) => {
                    perFilePct[idx] = pct;
                    updateBatchProgress(completed);
                  },
                }
              ),
            ]);

            if (up.error || !up.publicUrl) {
              throw new Error(up.error || `Audio upload failed (${file.name})`);
            }

            const derivedTitle = buildNumberedBatchTitle({
              baseTitle: auTitle,
              startNumber: parsedAuStartNum,
              index: idx,
              totalCount: auFiles.length,
              fallbackTitle: cleanFileTitle(file.name),
              fallbackSeriesPrefix: bookSeriesPrefix,
              forceNumberSingle: auForceNumberSingle,
            });

            const finalDur = detectedDur > 0 ? detectedDur : Number(auDuration) || 0;

            const { data: createdAudio, error: auErr } = await supabase
              .from('audios')
              .insert({
                title: derivedTitle,
                scholar_id: auScholarId,
                category_id: auCategoryId || null,
                audio_url: up.publicUrl,
                duration_seconds: finalDur,
                language: auLang,
                is_featured: true,
                is_downloadable: true,
                is_published: true,
                published_at: new Date(batchBaseTime + (auFiles.length - idx) * 1000).toISOString(),
                created_by: adminUserId,
              })
              .select('id')
              .single();

            if (auErr || !createdAudio) {
              throw new Error(auErr?.message || `Failed to save audio (${derivedTitle})`);
            }

            const { error: itemErr } = await supabase.from('playlist_items').insert({
              playlist_id: targetBookId,
              audio_id: createdAudio.id,
              position: startPos + idx + 1,
              added_by: adminUserId,
            });
            if (itemErr) {
              throw new Error(itemErr.message);
            }

            await onLogAction('create_audio', 'audio', createdAudio.id);
            succeededIndices.add(idx);
            completed += 1;
            publishedCount += 1;
            perFilePct[idx] = 100;
            updateBatchProgress(completed);
          }
        };

        try {
          await Promise.all(Array.from({ length: workerCount }, () => uploadWorker()));
        } catch (batchErr) {
          if (succeededIndices.size > 0) {
            setAuFiles((prev) => prev.filter((_, i) => !succeededIndices.has(i)));
            setAuBookId(targetBookId);
            await loadAll();
            throw new Error(
              `${succeededIndices.size} file(s) uploaded, remaining failed: ${
                batchErr instanceof Error ? batchErr.message : 'Upload failed'
              }`
            );
          }
          throw batchErr;
        }
      } else {
        const totalLinks = parsedAuLinks.length;
        const CHUNK_SIZE = 25;
        setUploadProgress(0);
        setUploadLabel(`Publishing ${totalLinks} audio link(s)...`);

        for (let offset = 0; offset < totalLinks; offset += CHUNK_SIZE) {
          const slice = parsedAuLinks.slice(offset, offset + CHUNK_SIZE);
          const audioRows = slice.map((item, localIdx) => {
            const globalIdx = offset + localIdx;
            const title = buildNumberedBatchTitle({
              baseTitle: auTitle,
              startNumber: parsedAuStartNum,
              index: globalIdx,
              totalCount: totalLinks,
              fallbackTitle: extractTitleFromMediaUrl(item.rawUrl),
              fallbackSeriesPrefix: bookSeriesPrefix,
              forceNumberSingle: auForceNumberSingle,
            });
            return {
              title,
              scholar_id: auScholarId,
              category_id: auCategoryId || null,
              audio_url: item.normalizedUrl,
              duration_seconds: Number(auDuration) || 0,
              language: auLang,
              is_featured: true,
              is_downloadable: true,
              is_published: true,
              published_at: new Date(batchBaseTime + (totalLinks - globalIdx) * 1000).toISOString(),
              created_by: adminUserId,
            };
          });

          const { data: insertedAudios, error: batchAuErr } = await supabase
            .from('audios')
            .insert(audioRows)
            .select('id');

          if (batchAuErr || !insertedAudios || insertedAudios.length === 0) {
            if (publishedCount > 0) {
              const remainingText = parsedAuLinks
                .slice(offset)
                .map((l) => l.rawUrl)
                .join('\n');
              setAuUrl(remainingText);
              setAuStartNum(String(parsedAuStartNum + publishedCount));
              setAuBookId(targetBookId);
              await loadAll();
              throw new Error(
                `${publishedCount} audio(s) published, remaining failed: ${
                  batchAuErr?.message || 'Save failed'
                }`
              );
            }
            throw new Error(batchAuErr?.message || 'Failed to save audio links.');
          }

          const playlistRows = insertedAudios.map((row, localIdx) => ({
            playlist_id: targetBookId,
            audio_id: row.id,
            position: startPos + offset + localIdx + 1,
            added_by: adminUserId,
          }));

          const { error: plItemsErr } = await supabase.from('playlist_items').insert(playlistRows);
          if (plItemsErr) {
            throw new Error(plItemsErr.message);
          }

          publishedCount += insertedAudios.length;
          setUploadProgress(Math.round((publishedCount / totalLinks) * 100));
        }

        await onLogAction(
          publishedCount > 1 ? 'batch_create_audios' : 'create_audio',
          'playlist',
          targetBookId
        );
      }

      setAuTitle('');
      setAuUrl('');
      setAuFiles([]);
      setAuStartNum(String(startPos + publishedCount + 1));
      setAuDuration('600');
      setAuDurationManual(false);
      setAuNewBookTitle('');
      setAuBookId(targetBookId);
      showFeedback(
        publishedCount > 1
          ? `${publishedCount} audios published under Book in numbered order.`
          : 'Audio published under Book.'
      );
      await loadAll();
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Unable to publish audio.', true);
    } finally {
      setSaving(false);
      setUploadProgress(null);
      setUploadLabel(null);
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('videos')) return;
    if (!vidFile && parsedVidLinks.length === 0) {
      showFeedback('Please select a video file or paste one or more video links.', true);
      return;
    }

    if (!vidFile && parsedVidLinks.length > 0) {
      const badIdx = parsedVidLinks.findIndex((item) => item.error);
      if (badIdx >= 0) {
        showFeedback(`Video Link #${badIdx + 1}: ${parsedVidLinks[badIdx].error}`, true);
        return;
      }
      if (
        parsedVidLinks.length === 1 &&
        !vidTitle.trim() &&
        !extractTitleFromMediaUrl(parsedVidLinks[0].rawUrl)
      ) {
        showFeedback('Please enter a Video Title.', true);
        return;
      }
    }

    setSaving(true);
    setStatusMsg(null);

    try {
      let thumbUrl: string | null = null;
      if (vidThumbFile) {
        setUploadProgress(0);
        setUploadLabel(`Uploading thumbnail (${formatFileSize(vidThumbFile.size)})`);
        const upThumb = await uploadStorageFile(
          'scholar-images',
          `video-thumbs/${Date.now()}_${vidThumbFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
          vidThumbFile,
          !vidFile ? { onProgress: (pct) => setUploadProgress(pct) } : undefined
        );
        if (upThumb.error) {
          throw new Error(upThumb.error);
        }
        thumbUrl = upThumb.publicUrl || null;
      }

      const batchBaseTime = Date.now();
      const selectedScholarName =
        scholars.find((s) => s.id === vidScholarId)?.full_name || 'Video';

      if (vidFile) {
        setUploadProgress(0);
        setUploadLabel(`${vidFile.name} (${formatFileSize(vidFile.size)})`);
        const [probeDur, upVid] = await Promise.all([
          detectLocalMediaDuration(vidFile, 'video'),
          uploadStorageFile(
            'video-files',
            `videos/${Date.now()}_${vidFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
            vidFile,
            { onProgress: (pct) => setUploadProgress(pct) }
          ),
        ]);
        if (upVid.error || !upVid.publicUrl) {
          throw new Error(upVid.error || 'Video upload failed.');
        }

        const resolvedTitle = buildNumberedBatchTitle({
          baseTitle: vidTitle,
          startNumber: parsedVidStartNum,
          index: 0,
          totalCount: 1,
          fallbackTitle: cleanFileTitle(vidFile.name),
          fallbackSeriesPrefix: selectedScholarName,
          forceNumberSingle: vidForceNumberSingle,
        });

        const finalVidDuration =
          probeDur > 0 && !vidDurationManual ? probeDur : Number(vidDuration) || 0;

        const { data, error } = await supabase
          .from('videos')
          .insert({
            title: resolvedTitle,
            scholar_id: vidScholarId || null,
            category_id: vidCategoryId || null,
            video_url: upVid.publicUrl,
            thumbnail_url: thumbUrl,
            duration_seconds: finalVidDuration,
            resolution: 'HD',
            is_featured: true,
            is_published: true,
            created_by: adminUserId,
          })
          .select('id')
          .single();

        if (error) throw new Error(error.message);
        await onLogAction('create_video', 'video', data?.id);
        showFeedback('Video published.');
      } else {
        const totalLinks = parsedVidLinks.length;
        const CHUNK_SIZE = 25;
        let publishedCount = 0;
        setUploadProgress(0);
        setUploadLabel(`Publishing ${totalLinks} video link(s)...`);

        for (let offset = 0; offset < totalLinks; offset += CHUNK_SIZE) {
          const slice = parsedVidLinks.slice(offset, offset + CHUNK_SIZE);
          const videoRows = slice.map((item, localIdx) => {
            const globalIdx = offset + localIdx;
            const resolvedTitle = buildNumberedBatchTitle({
              baseTitle: vidTitle,
              startNumber: parsedVidStartNum,
              index: globalIdx,
              totalCount: totalLinks,
              fallbackTitle: extractTitleFromMediaUrl(item.rawUrl),
              fallbackSeriesPrefix: selectedScholarName,
              forceNumberSingle: vidForceNumberSingle,
            });
            return {
              title: resolvedTitle,
              scholar_id: vidScholarId || null,
              category_id: vidCategoryId || null,
              video_url: item.normalizedUrl,
              thumbnail_url: thumbUrl,
              duration_seconds: Number(vidDuration) || 0,
              resolution: 'HD',
              is_featured: true,
              is_published: true,
              published_at: new Date(batchBaseTime + (totalLinks - globalIdx) * 1000).toISOString(),
              created_by: adminUserId,
            };
          });

          const { data: insertedVideos, error: batchVidErr } = await supabase
            .from('videos')
            .insert(videoRows)
            .select('id');

          if (batchVidErr || !insertedVideos || insertedVideos.length === 0) {
            if (publishedCount > 0) {
              const remainingText = parsedVidLinks
                .slice(offset)
                .map((l) => l.rawUrl)
                .join('\n');
              setVidUrl(remainingText);
              setVidStartNum(String(parsedVidStartNum + publishedCount));
              await loadAll();
              throw new Error(
                `${publishedCount} video(s) published, remaining failed: ${
                  batchVidErr?.message || 'Save failed'
                }`
              );
            }
            throw new Error(batchVidErr?.message || 'Failed to save video links.');
          }

          publishedCount += insertedVideos.length;
          setUploadProgress(Math.round((publishedCount / totalLinks) * 100));
        }

        await onLogAction(
          publishedCount > 1 ? 'batch_create_videos' : 'create_video',
          'video',
          undefined
        );
        setVidStartNum(String(parsedVidStartNum + publishedCount));
        showFeedback(
          publishedCount > 1
            ? `${publishedCount} videos published in numbered order.`
            : 'Video published.'
        );
      }

      setVidTitle('');
      setVidUrl('');
      setVidFile(null);
      setVidThumbFile(null);
      setVidDuration('900');
      setVidDurationManual(false);
      await loadAll();
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Unable to publish video.', true);
    } finally {
      setSaving(false);
      setUploadProgress(null);
      setUploadLabel(null);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('categories')) return;
    if (!catNameEn.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('categories')
      .insert({
        slug: slugify(catNameEn),
        name_en: catNameEn.trim(),
        name_ha: catNameHa.trim() || null,
        name_ar: catNameAr.trim() || null,
        content_scope: 'all',
        is_active: true,
      })
      .select('id')
      .single();
    setSaving(false);
    if (error) showFeedback(error.message, true);
    else {
      await onLogAction('create_category', 'category', data?.id);
      setCatNameEn('');
      setCatNameHa('');
      setCatNameAr('');
      showFeedback('Category created.');
      await loadAll();
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('playlists')) return;
    if (!plTitle.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('playlists')
      .insert({
        owner_id: adminUserId,
        scholar_id: plScholarId || null,
        title: plTitle.trim(),
        media_type: plType,
        is_official: true,
        is_public: true,
        is_featured: true,
      })
      .select('id')
      .single();
    setSaving(false);
    if (error) showFeedback(error.message, true);
    else {
      await onLogAction('create_playlist', 'playlist', data?.id);
      setPlTitle('');
      showFeedback(plScholarId ? 'Scholar Book created.' : 'Official playlist created.');
      await loadAll();
    }
  };

  const handleSaveSlideInterval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('banners')) return;
    const secs = Math.max(2, Math.min(60, Math.round(Number(slideIntervalSec) || 5)));
    setSavingInterval(true);
    const { error } = await supabase.from('application_settings').upsert(
      {
        key: 'hero_slide_interval_seconds',
        value: secs,
        description: 'Hero banner slideshow rotation interval in seconds',
        is_public: true,
        updated_by: adminUserId,
      },
      { onConflict: 'key' }
    );
    setSavingInterval(false);
    if (error) {
      showFeedback(error.message, true);
    } else {
      setSlideIntervalSec(String(secs));
      await onLogAction('update_hero_slide_interval', 'application_settings');
      showFeedback(`Hero slideshow interval saved (${secs} seconds).`);
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('banners')) return;
    if (banFiles.length === 0 && !banUrlInput.trim()) {
      showFeedback('Please select at least one photo or paste an image URL.', true);
      return;
    }
    setSaving(true);
    setStatusMsg(null);

    const headline = banTitleEn.trim() || 'Hero Slide';
    const sub = banSubEn.trim() || null;

    if (banFiles.length > 0) {
      setUploadProgress(0);
      setUploadLabel(`Uploading ${banFiles.length} banner photo(s)...`);
      try {
        const uploadedUrls = await Promise.all(
          banFiles.map(async (file, i) => {
            const up = await uploadStorageFile(
              'homepage-banners',
              `banners/${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
              file
            );
            if (up.error || !up.publicUrl) {
              throw new Error(up.error || 'Banner image upload failed');
            }
            return up.publicUrl;
          })
        );
        for (const imageUrl of uploadedUrls) {
          const { data, error } = await supabase
            .from('homepage_banners')
            .insert({
              title_en: headline,
              subtitle_en: sub,
              image_url: imageUrl,
              is_active: true,
            })
            .select('id')
            .single();
          if (error) throw new Error(error.message);
          await onLogAction('create_banner', 'homepage_banner', data?.id);
        }
      } catch (err) {
        setSaving(false);
        setUploadProgress(null);
        setUploadLabel(null);
        showFeedback(err instanceof Error ? err.message : 'Banner image upload failed', true);
        return;
      }
      setUploadProgress(null);
      setUploadLabel(null);
    } else if (banUrlInput.trim()) {
      const { data, error } = await supabase
        .from('homepage_banners')
        .insert({
          title_en: headline,
          subtitle_en: sub,
          image_url: banUrlInput.trim(),
          is_active: true,
        })
        .select('id')
        .single();
      if (error) {
        setSaving(false);
        showFeedback(error.message, true);
        return;
      }
      await onLogAction('create_banner', 'homepage_banner', data?.id);
    }

    setSaving(false);
    setBanTitleEn('');
    setBanSubEn('');
    setBanFiles([]);
    setBanUrlInput('');
    showFeedback(
      banFiles.length > 1
        ? `${banFiles.length} hero photos published.`
        : 'Hero slide photo published.'
    );
    await loadAll();
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage('announcements')) return;
    if (!annTitleEn.trim() || !annBodyEn.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('announcements')
      .insert({
        title_en: annTitleEn.trim(),
        body_en: annBodyEn.trim(),
        priority: annPriority,
        is_active: true,
        created_by: adminUserId,
      })
      .select('id')
      .single();
    setSaving(false);
    if (error) showFeedback(error.message, true);
    else {
      await onLogAction('create_announcement', 'announcement', data?.id);
      setAnnTitleEn('');
      setAnnBodyEn('');
      showFeedback('Announcement published.');
      await loadAll();
    }
  };

  const persistCustomQuiz = async (nextList: IslamicQuizQuestion[], logAction: string) => {
    if (!canManage('quiz')) return false;
    setSaving(true);
    setStatusMsg(null);
    const { error } = await supabase.from('application_settings').upsert(
      {
        key: CUSTOM_QUIZ_SETTINGS_KEY,
        value: nextList,
        description: 'Admin-managed Islamic Quiz questions',
        is_public: true,
        updated_by: adminUserId,
      },
      { onConflict: 'key' }
    );
    setSaving(false);
    if (error) {
      showFeedback(error.message, true);
      return false;
    }
    setCustomQuiz(nextList);
    writeCachedCustomQuizQuestions(nextList);
    await onLogAction(logAction, 'application_settings');
    return true;
  };

  const handleAddQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const haQ = qTextHa.trim();
    const enQ = qTextEn.trim();
    const arQ = qTextAr.trim();
    const primaryQ = haQ || enQ || arQ;
    if (!primaryQ) {
      showFeedback('Please enter the Quiz Question.', true);
      return;
    }
    const opts = [qOpt0.trim(), qOpt1.trim(), qOpt2.trim(), qOpt3.trim()];
    if (opts.some((o) => !o)) {
      showFeedback('Please fill all 4 Answer Options.', true);
      return;
    }
    const tuple: [string, string, string, string] = [opts[0], opts[1], opts[2], opts[3]];
    const noteHaClean = qNoteHa.trim();
    const noteEnClean = qNoteEn.trim();
    const primaryNote = noteHaClean || noteEnClean;

    const newItem: IslamicQuizQuestion = {
      id: `custom-q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      q_ha: haQ || primaryQ,
      q_en: enQ || primaryQ,
      q_ar: arQ || primaryQ,
      options_ha: tuple,
      options_en: tuple,
      options_ar: tuple,
      correctIndex: qCorrectIdx,
      note_ha: noteHaClean || primaryNote,
      note_en: noteEnClean || primaryNote,
      note_ar: primaryNote,
      createdAt: new Date().toISOString(),
    };

    const ok = await persistCustomQuiz([newItem, ...customQuiz], 'create_quiz_question');
    if (ok) {
      setQTextHa('');
      setQTextEn('');
      setQTextAr('');
      setQOpt0('');
      setQOpt1('');
      setQOpt2('');
      setQOpt3('');
      setQCorrectIdx(0);
      setQNoteHa('');
      setQNoteEn('');
      showFeedback('Quiz question published! Users will see it in Islamic Quiz.');
    }
  };

  const handleDeleteQuizQuestion = async (id: string) => {
    const nextList = customQuiz.filter((item) => item.id !== id);
    const ok = await persistCustomQuiz(nextList, 'delete_quiz_question');
    if (ok) {
      showFeedback('Quiz question removed.');
    }
  };

  const persistCustomReminders = async (nextList: DailyReminder[], logAction: string) => {
    if (!canManage('reminders')) return false;
    setSaving(true);
    setStatusMsg(null);
    const { error } = await supabase.from('application_settings').upsert(
      {
        key: CUSTOM_REMINDERS_SETTINGS_KEY,
        value: nextList,
        description: 'Admin-managed Daily Islamic Reminders (Faidar Yau)',
        is_public: true,
        updated_by: adminUserId,
      },
      { onConflict: 'key' }
    );
    setSaving(false);
    if (error) {
      showFeedback(error.message, true);
      return false;
    }
    setCustomReminders(nextList);
    writeCachedCustomReminders(nextList);
    await onLogAction(logAction, 'application_settings');
    return true;
  };

  const handleAddDailyReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const arabicClean = remArabic.trim();
    const haClean = remHa.trim();
    const enClean = remEn.trim();
    if (!arabicClean && !haClean && !enClean) {
      showFeedback('Please enter a Daily Reminder message (or Arabic text).', true);
      return;
    }
    const sourceClean = remSource.trim() || 'Hanyar Tsira';
    const newItem: DailyReminder = {
      id: `custom-rem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      arabic: arabicClean,
      ha: haClean || enClean,
      en: enClean || haClean,
      source_ha: sourceClean,
      source_en: sourceClean,
      source_ar: sourceClean,
      isPinned: remPinned,
      createdAt: new Date().toISOString(),
    };

    const baseList = remPinned
      ? customReminders.map((r) => ({ ...r, isPinned: false }))
      : customReminders;
    const ok = await persistCustomReminders([newItem, ...baseList], 'create_daily_reminder');
    if (ok) {
      setRemArabic('');
      setRemHa('');
      setRemEn('');
      setRemSource('');
      setRemPinned(true);
      showFeedback('Daily Reminder published to Home screen!');
    }
  };

  const handleTogglePinReminder = async (id: string) => {
    const target = customReminders.find((r) => r.id === id);
    if (!target) return;
    const nextPinnedState = !target.isPinned;
    const nextList = customReminders.map((r) => ({
      ...r,
      isPinned: r.id === id ? nextPinnedState : nextPinnedState ? false : r.isPinned,
    }));
    const ok = await persistCustomReminders(nextList, 'toggle_pin_daily_reminder');
    if (ok) {
      showFeedback(
        nextPinnedState ? 'Reminder pinned as today’s top reminder.' : 'Reminder unpinned.'
      );
    }
  };

  const handleDeleteReminder = async (id: string) => {
    const nextList = customReminders.filter((r) => r.id !== id);
    const ok = await persistCustomReminders(nextList, 'delete_daily_reminder');
    if (ok) {
      showFeedback('Daily Reminder removed.');
    }
  };

  const deleteRow = async (
    table:
      | 'scholars'
      | 'audios'
      | 'videos'
      | 'categories'
      | 'playlists'
      | 'homepage_banners'
      | 'announcements',
    id: string
  ) => {
    const tableToEntity: Record<typeof table, CmsEntity> = {
      scholars: 'scholars',
      audios: 'audios',
      videos: 'videos',
      categories: 'categories',
      playlists: 'playlists',
      homepage_banners: 'banners',
      announcements: 'announcements',
    };
    if (!canManage(tableToEntity[table])) return;
    await supabase.from(table).delete().eq('id', id);
    await onLogAction(`delete_${table}`, table, id);
    if (table === 'scholars' && editingScholarId === id) {
      resetScholarForm();
    }
    await loadAll();
  };

  const activePhotoPreview = scImgPreview || (scImgUrlInput.trim() ? scImgUrlInput.trim() : null);
  const activeBannerPreview =
    scBannerPreview || (scBannerUrlInput.trim() ? scBannerUrlInput.trim() : null);

  const entityLabels: Record<CmsEntity, string> = {
    scholars: 'Scholars',
    audios: 'Audios',
    videos: 'Videos',
    categories: 'Categories',
    playlists: 'Books / Playlists',
    banners: 'Hero Banners',
    announcements: 'Announcements',
    quiz: 'Quiz',
    reminders: 'Daily Reminders',
  };

  const entityCounts: Record<CmsEntity, number> = {
    scholars: scholars.length,
    audios: audios.length,
    videos: videos.length,
    categories: categories.length,
    playlists: playlists.length,
    banners: banners.length,
    announcements: announcements.length,
    quiz: customQuiz.length,
    reminders: customReminders.length,
  };

  return (
    <div className="space-y-5 ht-page-enter">
      <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {visibleEntities.map((item) => {
            const active = entity === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setEntity(item);
                  setStatusMsg(null);
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                    : 'text-[#475569] dark:text-[#BDBDBD] hover:bg-[#EFF6FF] dark:hover:bg-[#0B0B0B] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
                }`}
              >
                <span>{entityLabels[item]}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active
                      ? 'text-[#FFFFFF]/80 dark:text-[#0B0B0B]/75'
                      : 'text-[#64748B] dark:text-[#737373]'
                  }`}
                >
                  {entityCounts[item]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold leading-relaxed ${
            statusIsError
              ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
              : 'border-[#BFDBFE] dark:border-[#FFA500]/50 bg-[#EFF6FF] dark:bg-[#171717] text-[#1D4ED8] dark:text-[#FFA500]'
          }`}
        >
          {statusMsg}
        </div>
      )}

      {uploadProgress !== null && (
        <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3.5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="truncate text-[#0F172A] dark:text-[#FFFFFF]">
              {uploadLabel || 'Uploading...'}
            </span>
            <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#FFA500] shrink-0">
              {uploadProgress}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFF6FF] dark:bg-[#0B0B0B]">
            <div
              className="h-full bg-[#2563EB] dark:bg-[#FFA500] transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {entity === 'scholars' && allowedEntitySet.has('scholars') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[400px_1fr] min-w-0">
          <form onSubmit={handleSaveScholar} className={CARD_CLS}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {editingScholarId ? 'Edit Scholar' : 'Add Scholar'}
              </h3>
              {editingScholarId && (
                <button
                  type="button"
                  onClick={resetScholarForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-2.5 py-1 text-[11px] font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel Edit</span>
                </button>
              )}
            </div>

            {/* Scholar Profile Photo Upload Box */}
            <div className="w-full max-w-full min-w-0 rounded-xl border border-dashed border-[#93C5FD] dark:border-[#444444] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-3 sm:p-3.5 space-y-2.5">
              <div className="flex items-start gap-3 min-w-0">
                <img
                  src={activePhotoPreview || LOGO_SRC}
                  alt="Scholar preview"
                  className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
                    Scholar Profile Photo (JPG / PNG)
                  </p>
                  <p className="text-[11px] leading-snug text-[#475569] dark:text-[#BDBDBD] break-words">
                    {scImgFile ? scImgFile.name : 'Upload square photo or paste URL below'}
                  </p>
                  <label className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3 py-1.5 text-[11px] font-bold cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{activePhotoPreview ? 'Change Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setScImgFile(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
              <input
                type="url"
                size={1}
                value={scImgUrlInput}
                onChange={(e) => setScImgUrlInput(e.target.value)}
                placeholder="Or paste Scholar Photo URL (https://...)"
                className={INPUT_CLS}
              />
            </div>

            {/* Scholar Banner Upload Box */}
            <div className="w-full max-w-full min-w-0 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  Cover Banner (Optional)
                </span>
                <label className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-2.5 py-1.5 text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500] cursor-pointer">
                  <Upload className="h-3 w-3 shrink-0" />
                  <span className="truncate max-w-[140px]">{scBannerFile ? scBannerFile.name : 'Choose Banner'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setScBannerFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
              </div>
              {activeBannerPreview && (
                <img
                  src={activeBannerPreview}
                  alt="Scholar banner preview"
                  className="h-20 w-full rounded-lg object-cover border border-[#DBEAFE] dark:border-[#333333]"
                />
              )}
              <input
                type="url"
                size={1}
                value={scBannerUrlInput}
                onChange={(e) => setScBannerUrlInput(e.target.value)}
                placeholder="Or paste Banner Image URL (Optional)"
                className={INPUT_CLS}
              />
            </div>

            <input
              type="text"
              size={1}
              value={scPrefix}
              onChange={(e) => setScPrefix(e.target.value)}
              placeholder="Title prefix (Sheikh / Dr. / Ustaz)"
              className={INPUT_CLS}
            />
            <input
              type="text"
              size={1}
              required
              value={scName}
              onChange={(e) => setScName(e.target.value)}
              placeholder="Full Name"
              className={INPUT_CLS}
            />
            <input
              type="text"
              size={1}
              value={scCountry}
              onChange={(e) => setScCountry(e.target.value)}
              placeholder="Country"
              className={INPUT_CLS}
            />
            <textarea
              rows={3}
              value={scBio}
              onChange={(e) => setScBio(e.target.value)}
              placeholder="Scholar Biography (Tarihin Malami)..."
              className={INPUT_CLS}
            />
            <textarea
              rows={2}
              value={scBioHa}
              onChange={(e) => setScBioHa(e.target.value)}
              placeholder="Hausa Biography (Optional - Tarihin Malami da Hausa)"
              className={INPUT_CLS}
            />
            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              <Plus className="h-4 w-4 shrink-0" />
              <span>
                {saving
                  ? 'Saving...'
                  : editingScholarId
                    ? 'Save Scholar Changes'
                    : 'Publish Scholar'}
              </span>
            </button>
          </form>

          <div className="space-y-2.5 min-w-0">
            {scholars.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No scholars published yet. Add your first scholar on the left to begin publishing lessons.
                </p>
              </div>
            ) : (
              scholars.map((s) => (
                <div key={s.id} className={ROW_CLS}>
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={s.profile_image_url || LOGO_SRC}
                      alt={s.full_name}
                      className="h-12 w-12 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {s.title_prefix ? `${s.title_prefix} ` : ''}
                        {s.full_name}
                      </p>
                      <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                        {s.country || 'Scholar'} ·{' '}
                        {s.profile_image_url ? 'Photo ok' : 'No photo'} ·{' '}
                        {s.biography || s.biography_ha ? 'Bio ok' : 'No bio'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditingScholar(s)}
                      title="Edit scholar & photo"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit / Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteRow('scholars', s.id)}
                      aria-label="Delete scholar"
                      className="p-1.5 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {entity === 'audios' && allowedEntitySet.has('audios') && (() => {
        const scholarBooks = playlists.filter(
          (p) =>
            p.scholar_id === auScholarId &&
            (p.media_type === 'audio' || p.media_type === 'mixed')
        );
        const batchCount = auFiles.length > 0 ? auFiles.length : parsedAuLinks.length;
        const previewSeriesPrefix =
          (auBookId === '__new__' ? auNewBookTitle.trim() : activeBookLabel) || 'Lesson';

        return (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr] min-w-0">
            <form onSubmit={handleCreateAudio} className={CARD_CLS}>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Publish Single or Batch Audios Under Book
              </h3>

              {/* Step 1: Select Scholar */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  1. Select Scholar (Zaɓi Malami)
                </label>
                <select
                  required
                  value={auScholarId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAuScholarId(nextId);
                    const matching = playlists.filter(
                      (p) =>
                        p.scholar_id === nextId &&
                        (p.media_type === 'audio' || p.media_type === 'mixed')
                    );
                    const nextBook = matching[0]?.id || '__new__';
                    setAuBookId(nextBook);
                    setAuStartNum(
                      nextBook !== '__new__'
                        ? String((bookMaxPositions[nextBook] ?? bookItemCounts[nextBook] ?? 0) + 1)
                        : '1'
                    );
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">-- Select Scholar --</option>
                  {scholars.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title_prefix ? `${s.title_prefix} ` : ''}
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2: Select or Enter Book Name (Sunan Littafi) */}
              <div className="space-y-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF]/60 dark:bg-[#0B0B0B] p-3">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#FFA500]">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  <span>2. Book Name (Sunan Littafi)</span>
                </label>
                <select
                  value={auBookId}
                  onChange={(e) => {
                    const nextBook = e.target.value;
                    setAuBookId(nextBook);
                    setAuStartNum(
                      nextBook !== '__new__'
                        ? String((bookMaxPositions[nextBook] ?? bookItemCounts[nextBook] ?? 0) + 1)
                        : '1'
                    );
                  }}
                  disabled={!auScholarId}
                  className={INPUT_CLS}
                >
                  {scholarBooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({bookItemCounts[b.id] || b.items_count || 0} audios)
                    </option>
                  ))}
                  <option value="__new__">+ Add New Book (Sabon Littafi)</option>
                </select>

                {(auBookId === '__new__' || scholarBooks.length === 0) && (
                  <input
                    type="text"
                    size={1}
                    required
                    value={auNewBookTitle}
                    onChange={(e) => setAuNewBookTitle(e.target.value)}
                    placeholder="Enter Book Name (e.g. Baqara / Kitab At-Tauhid)"
                    className={INPUT_CLS}
                  />
                )}
              </div>

              {/* Step 3: Base Title + Sequential Start Number */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-[1fr_92px] gap-2 min-w-0">
                  <input
                    type="text"
                    size={1}
                    required={batchCount <= 1 && auFiles.length === 0 && parsedAuLinks.length <= 1 && !(parsedAuLinks[0] && extractTitleFromMediaUrl(parsedAuLinks[0].rawUrl))}
                    value={auTitle}
                    onChange={(e) => setAuTitle(e.target.value)}
                    placeholder="Base Title (e.g. Baqara → Baqara_1, Baqara_2)"
                    className={INPUT_CLS}
                  />
                  <input
                    type="number"
                    min={1}
                    value={auStartNum}
                    onChange={(e) => setAuStartNum(e.target.value)}
                    title="Starting lesson number (e.g. 1 for _1, _2, _3)"
                    aria-label="Starting number"
                    placeholder="Start #"
                    className={INPUT_CLS}
                  />
                </div>
                {batchCount === 1 && auTitle.trim() && (
                  <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={auForceNumberSingle}
                      onChange={(e) => setAuForceNumberSingle(e.target.checked)}
                      className="rounded border-[#93C5FD]"
                    />
                    <span>
                      Append number ({auTitle.trim().replace(/[_\-\s]+$/, '')}_{parsedAuStartNum})
                    </span>
                  </label>
                )}
              </div>

              <select
                value={auCategoryId}
                onChange={(e) => setAuCategoryId(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">Select Category (Optional)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_en}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2 min-w-0">
                <input
                  type="number"
                  size={1}
                  value={auDuration}
                  onChange={(e) => {
                    setAuDuration(e.target.value);
                    setAuDurationManual(true);
                  }}
                  placeholder="Duration (sec)"
                  className={INPUT_CLS}
                />
                <select
                  value={auLang}
                  onChange={(e) => setAuLang(e.target.value as 'ha' | 'en' | 'ar')}
                  className={INPUT_CLS}
                >
                  <option value="ha">Hausa</option>
                  <option value="en">English</option>
                  <option value="ar">Arabic</option>
                </select>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  3. Select 1 or Many Audio Files (MP3 / M4A / AMR)
                </span>
                <input
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.amr,.3gp"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setAuFiles(files);
                    if (files[0] && !auDurationManual) {
                      void detectLocalMediaDuration(files[0], 'audio').then((sec) => {
                        if (sec > 0) setAuDuration(String(sec));
                      });
                    }
                  }}
                  className="block w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#BDBDBD]"
                />
                {auFiles.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                      {auFiles.length} audio file(s) ·{' '}
                      {formatFileSize(auFiles.reduce((sum, f) => sum + f.size, 0))}
                    </p>
                    {auFiles.some((f) => f.size > 50 * 1024 * 1024) && (
                      <p className="text-[11px] text-amber-600 dark:text-[#FFA500] leading-snug">
                        Warning: File exceeds 50 MB Supabase Free Plan limit. Upload it to Dropbox or Archive.org and paste the links below instead.
                      </p>
                    )}
                  </div>
                )}
              </label>

              {/* Batch Audio Links Input */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>Or Paste 1 or MANY Audio Links (One per line)</span>
                  </span>
                  {parsedAuLinks.length > 0 && (
                    <span className="font-mono text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500]">
                      {parsedAuLinks.length} link(s)
                    </span>
                  )}
                </label>
                <textarea
                  rows={4}
                  value={auUrl}
                  onChange={(e) => setAuUrl(e.target.value)}
                  placeholder={`Paste 1 or 50+ Dropbox / Archive.org / MP3 / AMR links (one per line):\nhttps://www.dropbox.com/.../Baqara_1.amr\nhttps://www.dropbox.com/.../Baqara_2.amr`}
                  className={INPUT_CLS}
                />
              </div>

              {/* Live Numbered Preview */}
              {(parsedAuLinks.length > 0 || auFiles.length > 1) && (
                <div className="rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF]/60 dark:bg-[#0B0B0B] p-3 space-y-1.5">
                  <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#FFA500]">
                    Numbered Publish Preview ({auFiles.length > 0 ? auFiles.length : parsedAuLinks.length} tracks)
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                    {auFiles.length > 0
                      ? auFiles.map((file, idx) => {
                          const previewTitle = buildNumberedBatchTitle({
                            baseTitle: auTitle,
                            startNumber: parsedAuStartNum,
                            index: idx,
                            totalCount: auFiles.length,
                            fallbackTitle: cleanFileTitle(file.name),
                            fallbackSeriesPrefix: previewSeriesPrefix,
                            forceNumberSingle: auForceNumberSingle,
                          });
                          return (
                            <div key={`${file.name}-${idx}`} className="flex items-center gap-1.5 text-[11px] text-[#0F172A] dark:text-[#E5E5E5]">
                              <CheckCircle2 className="h-3 w-3 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                              <span className="font-bold truncate">{previewTitle}</span>
                            </div>
                          );
                        })
                      : parsedAuLinks.map((item, idx) => {
                          const previewTitle = buildNumberedBatchTitle({
                            baseTitle: auTitle,
                            startNumber: parsedAuStartNum,
                            index: idx,
                            totalCount: parsedAuLinks.length,
                            fallbackTitle: extractTitleFromMediaUrl(item.rawUrl),
                            fallbackSeriesPrefix: previewSeriesPrefix,
                            forceNumberSingle: auForceNumberSingle,
                          });
                          return (
                            <div
                              key={`${item.rawUrl}-${idx}`}
                              className={`flex items-start gap-1.5 text-[11px] ${
                                item.error
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-[#0F172A] dark:text-[#E5E5E5]'
                              }`}
                            >
                              {item.error ? (
                                <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="font-bold">{previewTitle}</span>
                                {item.error && (
                                  <span className="block text-[10px] leading-tight">{item.error}</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                  </div>
                </div>
              )}

              <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
                <Upload className="h-4 w-4 shrink-0" />
                <span>
                  {saving
                    ? 'Publishing...'
                    : batchCount > 1
                      ? `Publish ${batchCount} Numbered Audios Under Book`
                      : 'Publish Audio Under Book'}
                </span>
              </button>
            </form>

            <div className="space-y-2.5 min-w-0">
              {audios.length === 0 ? (
                <div className={ROW_CLS}>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    No audio lessons published yet. Upload files or paste batch Dropbox/MP3 links on the left.
                  </p>
                </div>
              ) : (
                audios.map((a) => (
                  <div key={a.id} className={ROW_CLS}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {a.title}
                      </p>
                      <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                        {a.scholar?.full_name || 'Unassigned'}
                        {audioBookMap[a.id] ? ` · ${audioBookMap[a.id]}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteRow('audios', a.id)}
                      aria-label="Delete audio"
                      className="shrink-0 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })()}

      {entity === 'videos' && allowedEntitySet.has('videos') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr] min-w-0">
          <form onSubmit={handleCreateVideo} className={CARD_CLS}>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Publish Single or Batch Videos
            </h3>

            <div className="space-y-1.5">
              <div className="grid grid-cols-[1fr_92px] gap-2 min-w-0">
                <input
                  type="text"
                  size={1}
                  required={
                    !vidFile &&
                    parsedVidLinks.length <= 1 &&
                    !(parsedVidLinks[0] && extractTitleFromMediaUrl(parsedVidLinks[0].rawUrl))
                  }
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  placeholder="Base Title (e.g. Baqara → Baqara_1, Baqara_2)"
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  min={1}
                  value={vidStartNum}
                  onChange={(e) => setVidStartNum(e.target.value)}
                  title="Starting video number (e.g. 1 for _1, _2, _3)"
                  aria-label="Starting video number"
                  placeholder="Start #"
                  className={INPUT_CLS}
                />
              </div>
              {!vidFile && parsedVidLinks.length === 1 && vidTitle.trim() && (
                <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidForceNumberSingle}
                    onChange={(e) => setVidForceNumberSingle(e.target.checked)}
                    className="rounded border-[#93C5FD]"
                  />
                  <span>
                    Append number ({vidTitle.trim().replace(/[_\-\s]+$/, '')}_{parsedVidStartNum})
                  </span>
                </label>
              )}
            </div>

            <select
              value={vidScholarId}
              onChange={(e) => setVidScholarId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select Scholar (Optional)</option>
              {scholars.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>
            <select
              value={vidCategoryId}
              onChange={(e) => setVidCategoryId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select Category (Optional)</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_en}
                </option>
              ))}
            </select>
            <input
              type="number"
              size={1}
              value={vidDuration}
              onChange={(e) => {
                setVidDuration(e.target.value);
                setVidDurationManual(true);
              }}
              placeholder="Duration (seconds)"
              className={INPUT_CLS}
            />

            <div className="space-y-1.5">
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                <span className="inline-flex items-center gap-1">
                  <Link2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>Paste 1 or MANY Video Links (One per line)</span>
                </span>
                {parsedVidLinks.length > 0 && (
                  <span className="font-mono text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500]">
                    {parsedVidLinks.length} link(s)
                  </span>
                )}
              </label>
              <textarea
                rows={4}
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                placeholder={`Paste 1 or many links (Dropbox, YouTube, TikTok, IG, FB, MP4):\nhttps://www.dropbox.com/.../Baqara_1.mp4\nhttps://www.dropbox.com/.../Baqara_2.mp4`}
                className={INPUT_CLS}
              />
            </div>

            {!vidFile && parsedVidLinks.length > 0 && (
              <div className="rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF]/60 dark:bg-[#0B0B0B] p-3 space-y-1.5">
                <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#FFA500]">
                  Numbered Video Preview ({parsedVidLinks.length} video{parsedVidLinks.length > 1 ? 's' : ''})
                </p>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {parsedVidLinks.map((item, idx) => {
                    const previewTitle = buildNumberedBatchTitle({
                      baseTitle: vidTitle,
                      startNumber: parsedVidStartNum,
                      index: idx,
                      totalCount: parsedVidLinks.length,
                      fallbackTitle: extractTitleFromMediaUrl(item.rawUrl),
                      fallbackSeriesPrefix:
                        scholars.find((s) => s.id === vidScholarId)?.full_name || 'Video',
                      forceNumberSingle: vidForceNumberSingle,
                    });
                    return (
                      <div
                        key={`${item.rawUrl}-${idx}`}
                        className={`flex items-start gap-1.5 text-[11px] ${
                          item.error
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#0F172A] dark:text-[#E5E5E5]'
                        }`}
                      >
                        {item.error ? (
                          <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="font-bold">{previewTitle}</span>
                          {item.error && (
                            <span className="block text-[10px] leading-tight">{item.error}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                Or Upload Local Video File (MP4 / WebM / MOV)
              </span>
              <input
                type="file"
                accept="video/*,.mp4,.webm,.mov,.m4v,.3gp,.mkv"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setVidFile(file);
                  if (file && !vidDurationManual) {
                    void detectLocalMediaDuration(file, 'video').then((sec) => {
                      if (sec > 0) setVidDuration(String(sec));
                    });
                  }
                }}
                className="block w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#BDBDBD]"
              />
              {vidFile && (
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                    {vidFile.name} · {formatFileSize(vidFile.size)}
                  </p>
                  {vidFile.size > 50 * 1024 * 1024 && (
                    <p className="text-[11px] text-amber-600 dark:text-[#FFA500] leading-snug">
                      Warning: Video exceeds 50 MB Supabase Free Plan limit. Upload to Dropbox/YouTube and paste links above.
                    </p>
                  )}
                </div>
              )}
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                Video Thumbnail Image (Optional)
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setVidThumbFile(e.target.files?.[0] || null)}
                className="block w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#BDBDBD]"
              />
            </label>
            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              {saving
                ? 'Publishing...'
                : !vidFile && parsedVidLinks.length > 1
                  ? `Publish ${parsedVidLinks.length} Numbered Videos`
                  : 'Publish Video'}
            </button>
          </form>

          <div className="space-y-2.5">
            {videos.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No videos published yet. Paste single or numbered batch video links on the left.
                </p>
              </div>
            ) : (
              videos.map((v) => (
                <div key={v.id} className={ROW_CLS}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {v.title}
                    </p>
                    <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                      {v.scholar?.full_name || 'Unassigned'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteRow('videos', v.id)}
                    aria-label="Delete video"
                    className="shrink-0 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {entity === 'categories' && allowedEntitySet.has('categories') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr] min-w-0">
          <form onSubmit={handleCreateCategory} className={CARD_CLS}>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">Add Category</h3>
            <input
              type="text"
              size={1}
              required
              value={catNameEn}
              onChange={(e) => setCatNameEn(e.target.value)}
              placeholder="Name (English)"
              className={INPUT_CLS}
            />
            <input
              type="text"
              size={1}
              value={catNameHa}
              onChange={(e) => setCatNameHa(e.target.value)}
              placeholder="Name (Hausa)"
              className={INPUT_CLS}
            />
            <input
              type="text"
              size={1}
              value={catNameAr}
              onChange={(e) => setCatNameAr(e.target.value)}
              placeholder="Name (Arabic)"
              className={INPUT_CLS}
            />
            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              Create Category
            </button>
          </form>

          <div className="space-y-2.5 min-w-0">
            {categories.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No categories created yet.
                </p>
              </div>
            ) : (
              categories.map((c) => (
                <div key={c.id} className={ROW_CLS}>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] min-w-0 flex-1 truncate">
                    {c.name_en} {c.name_ha ? `· ${c.name_ha}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => void deleteRow('categories', c.id)}
                    aria-label="Delete category"
                    className="shrink-0 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {entity === 'playlists' && allowedEntitySet.has('playlists') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr] min-w-0">
          <form onSubmit={handleCreatePlaylist} className={CARD_CLS}>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Create Book / Official Playlist
            </h3>
            <select
              value={plScholarId}
              onChange={(e) => setPlScholarId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">General Playlist (No Specific Scholar)</option>
              {scholars.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title_prefix ? `${s.title_prefix} ` : ''}
                  {s.full_name}
                </option>
              ))}
            </select>
            <input
              type="text"
              size={1}
              required
              value={plTitle}
              onChange={(e) => setPlTitle(e.target.value)}
              placeholder={plScholarId ? 'Book Title (Sunan Littafi)' : 'Playlist Title'}
              className={INPUT_CLS}
            />
            <select
              value={plType}
              onChange={(e) => setPlType(e.target.value as 'audio' | 'video' | 'mixed')}
              className={INPUT_CLS}
            >
              <option value="audio">Audio</option>
              <option value="video">Video</option>
              <option value="mixed">Mixed</option>
            </select>
            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              {plScholarId ? 'Create Scholar Book' : 'Create Playlist'}
            </button>
          </form>

          <div className="space-y-2.5 min-w-0">
            {playlists.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No books or playlists created yet.
                </p>
              </div>
            ) : (
              playlists.map((pl) => (
                <div key={pl.id} className={ROW_CLS}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {pl.title}
                    </p>
                    <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                      {pl.scholar?.full_name ? `${pl.scholar.full_name} · ` : ''}
                      {pl.media_type} · {bookItemCounts[pl.id] ?? pl.items_count} items
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteRow('playlists', pl.id)}
                    aria-label="Delete playlist"
                    className="shrink-0 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {entity === 'banners' && allowedEntitySet.has('banners') && (
        <div className="space-y-6">
          {/* Slide Rotation Timing Settings */}
          <form
            onSubmit={handleSaveSlideInterval}
            className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4 shadow-sm"
          >
            <div className="space-y-1 min-w-0">
              <p className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                <Clock className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                <span>Home Hero Slideshow Timing (Seconds)</span>
              </p>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                Choose how many seconds before the hero screen switches to the next photo (2–60s).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {['3', '5', '8', '10'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSlideIntervalSec(preset)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                    slideIntervalSec === preset
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                      : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
                  }`}
                >
                  {preset}s
                </button>
              ))}
              <input
                type="number"
                min={2}
                max={60}
                value={slideIntervalSec}
                onChange={(e) => setSlideIntervalSec(e.target.value)}
                aria-label="Slide interval in seconds"
                className="w-20 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-1.5 text-sm font-mono text-[#0F172A] dark:text-[#FFFFFF]"
              />
              <button
                type="submit"
                disabled={savingInterval}
                className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {savingInterval ? 'Saving...' : 'Save Seconds'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr] min-w-0">
            <form onSubmit={handleCreateBanner} className={CARD_CLS}>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Add Hero Slideshow Photos
              </h3>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                  Select 1 or Multiple Photos (JPG / PNG / WebP)
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => setBanFiles(Array.from(e.target.files || []))}
                  className="block w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#BDBDBD]"
                />
                {banFiles.length > 0 && (
                  <p className="text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500]">
                    {banFiles.length} image(s) ready to upload
                  </p>
                )}
              </label>
              <input
                type="url"
                size={1}
                value={banUrlInput}
                onChange={(e) => setBanUrlInput(e.target.value)}
                placeholder="Or paste Image URL (https://...)"
                className={INPUT_CLS}
              />
              <input
                type="text"
                size={1}
                value={banTitleEn}
                onChange={(e) => setBanTitleEn(e.target.value)}
                placeholder="Photo Caption (Optional)"
                className={INPUT_CLS}
              />
              <input
                type="text"
                size={1}
                value={banSubEn}
                onChange={(e) => setBanSubEn(e.target.value)}
                placeholder="Subtitle (Optional)"
                className={INPUT_CLS}
              />
              <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
                <ImagePlus className="h-4 w-4" />
                <span>{saving ? 'Uploading...' : 'Publish Hero Photo(s)'}</span>
              </button>
            </form>

            <div className="space-y-2.5 min-w-0">
              {banners.length === 0 ? (
                <div className={ROW_CLS}>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    No hero photos uploaded yet. Upload photos on the left to display a rotating slideshow on the Home screen.
                  </p>
                </div>
              ) : (
                banners.map((b) => (
                  <div key={b.id} className={ROW_CLS}>
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={b.image_url}
                        alt={b.title_en}
                        loading="lazy"
                        decoding="async"
                        className="h-14 w-24 rounded-lg object-cover border border-[#DBEAFE] dark:border-[#333333] shrink-0 bg-[#0B0B0B]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {b.title_en}
                        </p>
                        {b.subtitle_en && (
                          <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                            {b.subtitle_en}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteRow('homepage_banners', b.id)}
                      aria-label="Delete hero photo"
                      className="text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {entity === 'announcements' && allowedEntitySet.has('announcements') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr] min-w-0">
          <form onSubmit={handleCreateAnnouncement} className={CARD_CLS}>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Publish Announcement
            </h3>
            <input
              type="text"
              size={1}
              required
              value={annTitleEn}
              onChange={(e) => setAnnTitleEn(e.target.value)}
              placeholder="Title"
              className={INPUT_CLS}
            />
            <textarea
              rows={3}
              required
              value={annBodyEn}
              onChange={(e) => setAnnBodyEn(e.target.value)}
              placeholder="Announcement text..."
              className={INPUT_CLS}
            />
            <select
              value={annPriority}
              onChange={(e) =>
                setAnnPriority(e.target.value as 'low' | 'normal' | 'high' | 'urgent')
              }
              className={INPUT_CLS}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              Publish Announcement
            </button>
          </form>

          <div className="space-y-2.5 min-w-0">
            {announcements.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No announcements published yet.
                </p>
              </div>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className={ROW_CLS}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {a.title_en}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{a.priority}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteRow('announcements', a.id)}
                    aria-label="Delete announcement"
                    className="shrink-0 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {entity === 'quiz' && allowedEntitySet.has('quiz') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr] min-w-0">
          <form onSubmit={handleAddQuizQuestion} className={CARD_CLS}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                <HelpCircle className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                <span>Add Islamic Quiz Question</span>
              </h3>
            </div>

            <textarea
              rows={2}
              value={qTextHa}
              onChange={(e) => setQTextHa(e.target.value)}
              placeholder="Question (Hausa — e.g. Wace Sura ce Ummul Kitab?)"
              className={INPUT_CLS}
            />

            <button
              type="button"
              onClick={() => setQShowTranslations((v) => !v)}
              className="text-left text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
            >
              {qShowTranslations
                ? 'Hide English / Arabic question fields'
                : '+ Add English / Arabic translation (Optional)'}
            </button>

            {qShowTranslations && (
              <div className="space-y-2">
                <input
                  type="text"
                  size={1}
                  value={qTextEn}
                  onChange={(e) => setQTextEn(e.target.value)}
                  placeholder="Question in English (Optional)"
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  size={1}
                  dir="rtl"
                  value={qTextAr}
                  onChange={(e) => setQTextAr(e.target.value)}
                  placeholder="السؤال بالعربية (اختياري)"
                  className={INPUT_CLS}
                />
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3">
              <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                4 Answer Options (Select Correct Answer)
              </p>
              {[
                { idx: 0, val: qOpt0, set: setQOpt0, label: 'Option A' },
                { idx: 1, val: qOpt1, set: setQOpt1, label: 'Option B' },
                { idx: 2, val: qOpt2, set: setQOpt2, label: 'Option C' },
                { idx: 3, val: qOpt3, set: setQOpt3, label: 'Option D' },
              ].map((opt) => (
                <div key={opt.idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQCorrectIdx(opt.idx)}
                    title="Mark as correct answer"
                    className={`h-8 w-8 shrink-0 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                      qCorrectIdx === opt.idx
                        ? 'border-[#16A34A] bg-[#DCFCE7] text-[#14532D] dark:border-[#4ADE80] dark:bg-[#14532D]/50 dark:text-[#86EFAC]'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#64748B] dark:text-[#BDBDBD]'
                    }`}
                  >
                    {['A', 'B', 'C', 'D'][opt.idx]}
                  </button>
                  <input
                    type="text"
                    size={1}
                    required
                    value={opt.val}
                    onChange={(e) => opt.set(e.target.value)}
                    placeholder={`${opt.label}${qCorrectIdx === opt.idx ? ' (Correct ✓)' : ''}`}
                    className={INPUT_CLS}
                  />
                </div>
              ))}
            </div>

            <textarea
              rows={2}
              value={qNoteHa}
              onChange={(e) => setQNoteHa(e.target.value)}
              placeholder="Explanation / Dalili shown after answering (Optional)"
              className={INPUT_CLS}
            />

            {qShowTranslations && (
              <input
                type="text"
                size={1}
                value={qNoteEn}
                onChange={(e) => setQNoteEn(e.target.value)}
                placeholder="English explanation note (Optional)"
                className={INPUT_CLS}
              />
            )}

            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              <Plus className="h-4 w-4 shrink-0" />
              <span>{saving ? 'Saving...' : 'Publish Quiz Question'}</span>
            </button>
          </form>

          <div className="space-y-2.5 min-w-0">
            <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF]/60 dark:bg-[#171717] px-3.5 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FFA500]">
              {customQuiz.length} custom admin question(s) active (+ 10 built-in Islamic Quiz questions).
            </div>
            {customQuiz.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No custom quiz questions added yet. Add your first question on the left and it will immediately appear in Tambayoyin Ilimi (Islamic Quiz).
                </p>
              </div>
            ) : (
              customQuiz.map((q) => (
                <div key={q.id} className={ROW_CLS}>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
                      {q.q_ha || q.q_en}
                    </p>
                    <p className="text-xs text-[#16A34A] dark:text-[#4ADE80] font-semibold">
                      Answer: {q.options_ha[q.correctIndex] || q.options_en[q.correctIndex]}
                    </p>
                    {q.note_ha && (
                      <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD] line-clamp-2">
                        {q.note_ha}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDeleteQuizQuestion(q.id)}
                    aria-label="Delete quiz question"
                    className="shrink-0 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {entity === 'reminders' && allowedEntitySet.has('reminders') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr] min-w-0">
          <form onSubmit={handleAddDailyReminder} className={CARD_CLS}>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              <Sparkles className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              <span>Add Daily Reminder (Fa&apos;idar Yau)</span>
            </h3>

            <textarea
              rows={2}
              dir="rtl"
              value={remArabic}
              onChange={(e) => setRemArabic(e.target.value)}
              placeholder="Arabic Ayah or Hadith (Optional — e.g. أَلَا بِذِكْرِ اللَّهِ...)"
              className={INPUT_CLS}
            />

            <textarea
              rows={3}
              value={remHa}
              onChange={(e) => setRemHa(e.target.value)}
              placeholder="Daily Reminder in Hausa (e.g. Ku saurara! Da ambaton Allah...)"
              className={INPUT_CLS}
            />

            <textarea
              rows={2}
              value={remEn}
              onChange={(e) => setRemEn(e.target.value)}
              placeholder="English Translation (Optional — uses Hausa text if blank)"
              className={INPUT_CLS}
            />

            <input
              type="text"
              size={1}
              value={remSource}
              onChange={(e) => setRemSource(e.target.value)}
              placeholder="Source / Reference (e.g. Suratul Baqarah / Sahihul Bukhari)"
              className={INPUT_CLS}
            />

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF] cursor-pointer">
              <input
                type="checkbox"
                checked={remPinned}
                onChange={(e) => setRemPinned(e.target.checked)}
                className="rounded border-[#93C5FD]"
              />
              <span>Pin as Today&apos;s Featured Reminder on Home Screen</span>
            </label>

            <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
              <Plus className="h-4 w-4 shrink-0" />
              <span>{saving ? 'Publishing...' : 'Publish Daily Reminder'}</span>
            </button>
          </form>

          <div className="space-y-2.5 min-w-0">
            <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF]/60 dark:bg-[#171717] px-3.5 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FFA500]">
              {customReminders.length} custom admin reminder(s) active (+ 14 built-in Quran/Hadith reminders).
            </div>
            {customReminders.length === 0 ? (
              <div className={ROW_CLS}>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  No custom reminders added yet. Publish one on the left to feature it on the Home screen under Fa&apos;idar Yau.
                </p>
              </div>
            ) : (
              customReminders.map((r) => (
                <div key={r.id} className={ROW_CLS}>
                  <div className="min-w-0 flex-1 space-y-1">
                    {r.isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-2 py-0.5 text-[10px] font-bold text-[#2563EB] dark:text-[#FFA500]">
                        <Pin className="h-2.5 w-2.5" />
                        Pinned Today
                      </span>
                    )}
                    {r.arabic && (
                      <p dir="rtl" className="text-right text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {r.arabic}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-[#E5E5E5] break-words">
                      {r.ha || r.en}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#BDBDBD]">
                      {r.source_ha || r.source_en}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleTogglePinReminder(r.id)}
                      title={r.isPinned ? 'Unpin' : 'Pin as today reminder'}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        r.isPinned
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                          : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
                      }`}
                    >
                      {r.isPinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDeleteReminder(r.id)}
                      aria-label="Delete reminder"
                      className="p-1 text-[#64748B] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
