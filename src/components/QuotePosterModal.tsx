import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Moon, Share2, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { renderQuotePosterPng } from '../lib/communityTools';
import { nativeShare } from '../lib/native';

export interface QuotePosterSeed {
  title: string;
  body: string;
  arabic?: string;
  author?: string;
}

export function QuotePosterModal({
  seed,
  onClose,
}: {
  seed: QuotePosterSeed;
  onClose: () => void;
}) {
  const { lang, theme } = useAuth();
  const [darkCard, setDarkCard] = useState(
    theme === 'dark' ||
      (theme === 'system' &&
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark'))
  );
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    void renderQuotePosterPng({
      title: seed.title,
      body: seed.body,
      arabic: seed.arabic,
      author: seed.author,
      darkTheme: darkCard,
    }).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [seed, darkCard]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `hanyar-tsira-poster-${Date.now()}.png`;
    link.click();
  };

  const handleShare = async () => {
    await nativeShare({
      title: seed.title,
      text: `${seed.arabic ? `${seed.arabic}\n\n` : ''}${seed.body}\n— ${seed.author || 'Hanyar Tsira'}`,
      url: window.location.origin,
    });
  };

  const heading =
    lang === 'ha'
      ? 'Hoton Tunatarwa (Poster)'
      : lang === 'ar'
        ? 'بطاقة تذكير جاهزة للمشاركة'
        : 'Da’awah Quote Poster';

  const modal = (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 ht-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 shadow-md space-y-3.5 ht-modal-in max-h-[88dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A] dark:text-white truncate">
            {heading}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDarkCard((d) => !d)}
              aria-label="Toggle poster style"
              className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-2.5 py-1 text-xs font-semibold text-[#0F172A] dark:text-white cursor-pointer whitespace-nowrap"
            >
              {darkCard ? <Sun className="h-3.5 w-3.5 text-[#FFA500]" /> : <Moon className="h-3.5 w-3.5 text-[#2563EB]" />}
              <span>{darkCard ? 'Dark' : 'Light'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl overflow-hidden border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] aspect-[4/5] max-h-[54dvh] mx-auto flex items-center justify-center">
          {dataUrl ? (
            <img src={dataUrl} alt={seed.title} className="w-full h-full object-contain" />
          ) : (
            <span className="text-xs text-[#475569] dark:text-[#BDBDBD]">Generating...</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-3 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] hover:opacity-95 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{lang === 'ha' ? 'Sauke Hoto' : lang === 'ar' ? 'حفظ الصورة' : 'Download PNG'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#333333] px-3 py-2 text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
          >
            <Share2 className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
            <span>{lang === 'ha' ? 'Raba' : lang === 'ar' ? 'مشاركة' : 'Share Text'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
