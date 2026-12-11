import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Headphones, ListPlus, PlaySquare, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { triggerHaptic } from '../lib/native';
import { supabase } from '../lib/supabase';

export function QuickPlaylistModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated?: (mediaType: 'audio' | 'video') => void;
}) {
  const { user, lang, t, requireAuth } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<'audio' | 'video'>('audio');
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      requireAuth();
      return;
    }
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    const { error: insertErr } = await supabase.from('playlists').insert({
      owner_id: user.id,
      title: title.trim(),
      description: description.trim() || null,
      media_type: mediaType,
      is_public: isPublic,
      is_official: false,
    });
    setSaving(false);
    if (insertErr) {
      setError(insertErr.message);
      return;
    }
    void triggerHaptic('medium');
    setSuccess(true);
    window.setTimeout(() => {
      onCreated?.(mediaType);
      onClose();
    }, 650);
  };

  const modal = (
    <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 ht-fade-in">
      <div onClick={onClose} className="fixed inset-0" aria-hidden="true" />
      <div className="relative z-10 ht-sheet-up sm:ht-modal-in w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4 shadow-md">
        <div className="mx-auto h-1.5 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#333333] sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500] border border-[#BFDBFE] dark:border-[#333333]">
              <ListPlus className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.media.createPlaylist}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMediaType('audio')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                mediaType === 'audio'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                  : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              <Headphones className="h-4 w-4" />
              <span>{t.nav.audios}</span>
            </button>
            <button
              type="button"
              onClick={() => setMediaType('video')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                mediaType === 'video'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                  : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              <PlaySquare className="h-4 w-4" />
              <span>{t.nav.videos}</span>
            </button>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              {t.media.playlistTitlePlaceholder}
            </span>
            <input
              type="text"
              required
              size={1}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                lang === 'ha'
                  ? 'Misali: Tafsirin Ramadan'
                  : lang === 'ar'
                    ? 'مثال: تفسير سورة البقرة'
                    : 'e.g. Morning Tafsir Series'
              }
              className="w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
              {lang === 'ha' ? 'Bayani (Ba dole ba)' : lang === 'ar' ? 'وصف (اختياري)' : 'Description (Optional)'}
            </span>
            <input
              type="text"
              size={1}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={lang === 'ha' ? 'Taƙaitaccen bayani...' : 'Short description...'}
              className="w-full rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              {isPublic ? t.reels.publicVis : t.reels.privateVis}
            </span>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-[#2563EB] dark:accent-[#FFA500]"
            />
          </label>

          {error && <p className="text-xs font-medium text-red-500">{error}</p>}
          {success && (
            <p className="ht-pop inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] dark:text-[#4ADE80]">
              <Check className="h-4 w-4" />
              <span>
                {lang === 'ha'
                  ? 'An ƙirƙiri playlist!'
                  : lang === 'ar'
                    ? 'تم إنشاء قائمة التشغيل!'
                    : 'Playlist created!'}
              </span>
            </p>
          )}

          <button
            type="submit"
            disabled={saving || success || !title.trim()}
            className="w-full min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] py-2.5 text-sm font-bold disabled:opacity-50 cursor-pointer"
          >
            {saving ? '...' : t.media.createPlaylist}
          </button>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
