import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link2, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractCleanUrlString } from '../lib/offlineAudio';
import { fetchSocialVideoThumbnail } from '../lib/socialMedia';
import { formatFileSize, isSafeHttpUrl, supabase, uploadStorageFile } from '../lib/supabase';
import type { Category } from '../types/database';

export interface ReelDraftRow {
  id: string;
  user_id: string;
  caption: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  audio_title: string | null;
  category_id: string | null;
  visibility: 'public' | 'followers' | 'private';
  updated_at: string;
}

export function UploadReelModal({
  onClose,
  onUploaded,
  initialDraft,
}: {
  onClose: () => void;
  onUploaded: () => void;
  initialDraft?: ReelDraftRow | null;
}) {
  const { user, t, requireAuth } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrlInput, setVideoUrlInput] = useState(initialDraft?.video_url || '');
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [caption, setCaption] = useState(initialDraft?.caption || '');
  const [audioTitle, setAudioTitle] = useState(initialDraft?.audio_title || 'Original Audio');
  const [categoryId, setCategoryId] = useState(initialDraft?.category_id || '');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>(
    initialDraft?.visibility || 'public'
  );
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (active) setCategories((data as Category[]) || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const extractValidHashtags = (text: string): string[] => {
    const matches = text.match(/#([a-zA-Z0-9_\u0600-\u06FF]+)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1).toLowerCase())
      .filter((tag) => /^[a-z0-9_\u0600-\u06FF]+$/.test(tag));
    return Array.from(new Set(cleaned)).slice(0, 12);
  };

  const handleSave = async (asDraft: boolean) => {
    if (!user) {
      requireAuth();
      return;
    }
    setError(null);
    const trimmedUrl = extractCleanUrlString(videoUrlInput);
    if (!asDraft && !videoFile && !trimmedUrl && !initialDraft?.video_url) {
      setError('Please select a video file or paste a video / social media link.');
      return;
    }
    if (!videoFile && trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
      setError('Please enter a valid https:// video or social media link.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(videoFile ? 1 : null);
    try {
      let videoUrl = trimmedUrl || initialDraft?.video_url || null;
      let thumbUrl = initialDraft?.thumbnail_url || null;

      const [upVideo, upThumb] = await Promise.all([
        videoFile
          ? uploadStorageFile(
              'reel-videos',
              `${user.id}/${Date.now()}_${videoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
              videoFile,
              { onProgress: (pct) => setUploadProgress(pct) }
            )
          : Promise.resolve(null),
        thumbFile
          ? uploadStorageFile(
              'reel-thumbnails',
              `${user.id}/${Date.now()}_${thumbFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
              thumbFile
            )
          : Promise.resolve(null),
      ]);

      if (upVideo) {
        if (upVideo.error || !upVideo.publicUrl) {
          throw new Error(upVideo.error || 'Video upload failed');
        }
        videoUrl = upVideo.publicUrl;
      }

      if (upThumb && !upThumb.error && upThumb.publicUrl) {
        thumbUrl = upThumb.publicUrl;
      }

      if (!videoFile && videoUrl && !thumbFile && !thumbUrl) {
        thumbUrl = await fetchSocialVideoThumbnail(videoUrl);
      }

      if (asDraft) {
        if (initialDraft) {
          const { error: draftErr } = await supabase
            .from('reel_drafts')
            .update({
              caption: caption.trim() || null,
              video_url: videoUrl,
              thumbnail_url: thumbUrl,
              audio_title: audioTitle.trim() || 'Original Audio',
              category_id: categoryId || null,
              visibility,
            })
            .eq('id', initialDraft.id)
            .eq('user_id', user.id);
          if (draftErr) throw draftErr;
        } else {
          const { error: draftErr } = await supabase.from('reel_drafts').insert({
            user_id: user.id,
            caption: caption.trim() || null,
            video_url: videoUrl,
            thumbnail_url: thumbUrl,
            audio_title: audioTitle.trim() || 'Original Audio',
            category_id: categoryId || null,
            visibility,
          });
          if (draftErr) throw draftErr;
        }
        onUploaded();
        onClose();
        return;
      }

      const { data: createdReel, error: pubErr } = await supabase
        .from('reels')
        .insert({
          author_id: user.id,
          caption: caption.trim() || null,
          video_url: videoUrl,
          thumbnail_url: thumbUrl,
          audio_title: audioTitle.trim() || 'Original Audio',
          category_id: categoryId || null,
          visibility,
          status: 'published',
        })
        .select('id')
        .single();

      if (pubErr || !createdReel) {
        throw new Error(pubErr?.message || 'Failed to publish reel');
      }

      const tags = extractValidHashtags(caption);
      for (const tag of tags) {
        const { data: tagRow } = await supabase
          .from('hashtags')
          .upsert({ tag }, { onConflict: 'tag' })
          .select('id')
          .single();
        if (tagRow) {
          await supabase
            .from('reel_hashtags')
            .upsert(
              { reel_id: createdReel.id, hashtag_id: tagRow.id },
              { onConflict: 'reel_id,hashtag_id' }
            );
        }
      }

      if (initialDraft) {
        await supabase
          .from('reel_drafts')
          .delete()
          .eq('id', initialDraft.id)
          .eq('user_id', user.id);
      }

      onUploaded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save reel.');
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const modal = (
    <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 ht-fade-in">
      <div
        onClick={onClose}
        className="fixed inset-0"
        aria-hidden="true"
      />
      <div className="relative z-10 ht-sheet-up sm:ht-modal-in w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4 shadow-md">
        <div className="mx-auto h-1.5 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#333333] sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {t.reels.uploadReel}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              Video File (MP4 / WebM)
            </span>
            <input
              type="file"
              accept="video/*,.mp4,.webm,.mov,.m4v,.3gp,.mkv"
              onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
              className="block w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#FFFFFF]"
            />
            {videoFile && (
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                  {videoFile.name} · {formatFileSize(videoFile.size)}
                </p>
                {videoFile.size > 50 * 1024 * 1024 && (
                  <p className="text-[11px] text-amber-600 dark:text-[#FFA500]">
                    Warning: Video exceeds 50 MB Supabase Free Plan limit. Paste a Dropbox/TikTok/YouTube link below instead.
                  </p>
                )}
              </div>
            )}
          </label>

          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              <Link2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
              <span>Or paste Video / Social Link (TikTok, YouTube, IG, Facebook, X, Dropbox, MP4)</span>
            </span>
            <input
              type="text"
              inputMode="url"
              size={1}
              value={videoUrlInput}
              onChange={(e) => setVideoUrlInput(e.target.value)}
              placeholder="https://www.tiktok.com/... or YouTube / IG / FB / Dropbox / MP4 link"
              className="w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              Thumbnail Image (Optional)
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
              className="block w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#FFFFFF]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              {t.reels.captionLabel}
            </span>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Alhamdulillah #Islam #Diniyya #Tsira"
              className="w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 min-w-0">
            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                {t.reels.audioTitleLabel}
              </span>
              <input
                type="text"
                size={1}
                value={audioTitle}
                onChange={(e) => setAudioTitle(e.target.value)}
                className="w-full max-w-full min-w-0 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                {t.reels.visibilityLabel}
              </span>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'followers' | 'private')}
                className="w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
              >
                <option value="public">{t.reels.publicVis}</option>
                <option value="followers">{t.reels.followersVis}</option>
                <option value="private">{t.reels.privateVis}</option>
              </select>
            </label>
          </div>

          {categories.length > 0 && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                Category
              </span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
              >
                <option value="">{t.media.allCategories}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_en}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {uploadProgress !== null && (
          <div className="space-y-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              <span>Uploading video...</span>
              <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                {uploadProgress}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#DBEAFE] dark:bg-[#222222]">
              <div
                className="h-full bg-[#2563EB] dark:bg-[#FFA500] transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {error && <p className="text-xs font-medium text-[#2563EB] dark:text-[#FFA500]">{error}</p>}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSave(true)}
            className="min-h-[44px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-4 py-2.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] disabled:opacity-50 cursor-pointer"
          >
            {t.reels.saveDraft}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSave(false)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-5 py-2.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>
              {submitting
                ? uploadProgress !== null
                  ? `Uploading ${uploadProgress}%`
                  : 'Publishing...'
                : t.reels.publish}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
