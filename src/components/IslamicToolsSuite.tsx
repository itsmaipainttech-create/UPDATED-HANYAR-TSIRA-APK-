import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Heart,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  HISNUL_CATEGORY_LABELS,
  HISNUL_MUSLIM_DUAS,
  type HisnulDuaItem,
} from '../data/hisnulMuslimDuas';
import {
  addStudyNote,
  deleteStudyNote,
  loadFavoriteDuaIds,
  loadKhatmahJuz,
  loadSalahChecklist,
  loadStudyNotes,
  resetKhatmahJuz,
  todayIsoDate,
  toggleFavoriteDuaId,
  toggleKhatmahJuz,
  toggleSalahCheckItem,
  type DailySalahLog,
} from '../lib/communityTools';
import { triggerHaptic } from '../lib/native';
import { AutoGlidingStrip } from './AutoGlidingStrip';
import { QuotePosterModal, type QuotePosterSeed } from './QuotePosterModal';

export function HisnulMuslimSection() {
  const { lang } = useAuth();
  const [category, setCategory] = useState<'all' | 'favorites' | HisnulDuaItem['category']>('all');
  const [search, setSearch] = useState('');
  const [favIds, setFavIds] = useState<string[]>(() => loadFavoriteDuaIds());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [posterSeed, setPosterSeed] = useState<QuotePosterSeed | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HISNUL_MUSLIM_DUAS.filter((d) => {
      if (category === 'favorites' && !favIds.includes(d.id)) return false;
      if (category !== 'all' && category !== 'favorites' && d.category !== category) return false;
      if (!q) return true;
      return (
        d.titleEn.toLowerCase().includes(q) ||
        d.titleHa.toLowerCase().includes(q) ||
        d.arabic.includes(q) ||
        d.en.toLowerCase().includes(q) ||
        d.ha.toLowerCase().includes(q)
      );
    });
  }, [category, favIds, search]);

  const categories: { id: 'all' | 'favorites' | HisnulDuaItem['category']; label: string }[] = [
    { id: 'all', label: lang === 'ha' ? 'Duka' : lang === 'ar' ? 'الكل' : 'All' },
    { id: 'favorites', label: lang === 'ha' ? 'Wadanda na fi so' : lang === 'ar' ? 'المفضلة' : 'Favorites' },
    ...(Object.keys(HISNUL_CATEGORY_LABELS) as HisnulDuaItem['category'][]).map((k) => ({
      id: k,
      label: HISNUL_CATEGORY_LABELS[k][lang],
    })),
  ];

  const copyDua = async (d: HisnulDuaItem) => {
    const title = lang === 'ha' ? d.titleHa : lang === 'ar' ? d.titleAr : d.titleEn;
    const tr = lang === 'ha' ? d.ha : d.en;
    const text = `${title}\n\n${d.arabic}\n${d.transliteration}\n\n${tr}\n(${d.reference})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(d.id);
      void triggerHaptic('light');
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
            {lang === 'ha'
              ? 'Hisnul Muslim — Addu’o’in Kullum'
              : lang === 'ar'
                ? 'حصن المسلم — الأدعية اليومية'
                : 'Hisnul Muslim — Essential Du’as'}
          </h2>
          <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
            {lang === 'ha'
              ? 'Ingantattun addu’o’i da fassararsu ta Hausa da Turanci.'
              : lang === 'ar'
                ? 'أدعية مأثورة صحيحة مع الترجمة والتخريج.'
                : 'Authentic daily Du’as with Arabic, transliteration, Hausa & English meanings.'}
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#475569] dark:text-[#BDBDBD] absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ha' ? 'Nemi addu’a...' : 'Search Du’as...'}
            className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] ps-9 pe-3 py-2 text-xs text-[#0F172A] dark:text-white focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Scroll Strip (Auto-gliding back & forth) */}
      <AutoGlidingStrip speedPxPerSec={22}>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
              category === cat.id
                ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </AutoGlidingStrip>

      {/* Du'a Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-8 text-center text-xs text-[#475569] dark:text-[#BDBDBD]">
          {lang === 'ha' ? 'Ba a sami addu’a ba.' : 'No matching Du’as found.'}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((d) => {
            const isFav = favIds.includes(d.id);
            const title = lang === 'ha' ? d.titleHa : lang === 'ar' ? d.titleAr : d.titleEn;
            const meaning = lang === 'ha' ? d.ha : d.en;
            return (
              <article
                key={d.id}
                className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 space-y-3 flex flex-col justify-between ht-card-interactive"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">{title}</h3>
                    <button
                      type="button"
                      onClick={() => {
                        void triggerHaptic('light');
                        setFavIds(toggleFavoriteDuaId(d.id));
                      }}
                      aria-label="Favorite Du'a"
                      className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isFav ? 'fill-[#2563EB] text-[#2563EB] dark:fill-[#FFA500] dark:text-[#FFA500]' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-lg sm:text-xl leading-[2] font-bold text-[#2563EB] dark:text-[#FFA500] text-end"
                  >
                    {d.arabic}
                  </p>
                  <p className="text-xs italic text-[#475569] dark:text-[#BDBDBD]">{d.transliteration}</p>
                  <p className="text-xs sm:text-sm text-[#0F172A] dark:text-white leading-relaxed">
                    {meaning}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#DBEAFE] dark:border-[#262626] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD]">
                    {d.reference}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyDua(d)}
                      className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                    >
                      {copiedId === d.id ? (
                        <Check className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === d.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPosterSeed({
                          title,
                          arabic: d.arabic,
                          body: meaning,
                          author: d.reference,
                        })
                      }
                      className="min-h-[34px] inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-2.5 py-1 text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{lang === 'ha' ? 'Poster' : 'Poster'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {posterSeed && <QuotePosterModal seed={posterSeed} onClose={() => setPosterSeed(null)} />}
    </div>
  );
}

type ToolTab = 'salah' | 'khatmah' | 'zakat' | 'notes';

export function IslamicToolsSuite() {
  const { lang } = useAuth();
  const [toolTab, setToolTab] = useState<ToolTab>('salah');

  // 1. Salah + Sunnah & Fasting state
  const [salahMap, setSalahMap] = useState(() => loadSalahChecklist());
  const today = todayIsoDate();
  const todayLog = salahMap[today] || {};

  // 2. Khatmah 30-Juz state
  const [completedJuz, setCompletedJuz] = useState<number[]>(() => loadKhatmahJuz());
  const [khatmahDays, setKhatmahDays] = useState(30);

  // 3. Zakat Calculator state
  const [currencySymbol, setCurrencySymbol] = useState('₦');
  const [nisabGoldRate, setNisabGoldRate] = useState('85000'); // price per gram gold (modifiable by user)
  const [cashSavings, setCashSavings] = useState('');
  const [goldValue, setGoldValue] = useState('');
  const [silverValue, setSilverValue] = useState('');
  const [businessGoods, setBusinessGoods] = useState('');
  const [debtsOwed, setDebtsOwed] = useState('');

  // 4. Personal Study Notes Journal
  const [notes, setNotes] = useState(() => loadStudyNotes());
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteSearch, setNoteSearch] = useState('');

  const salahItems: { key: keyof DailySalahLog; en: string; ha: string; ar: string }[] = [
    { key: 'fajr', en: 'Fajr (Dawn)', ha: 'Sallar Asubah (Fajr)', ar: 'صلاة الفجر' },
    { key: 'dhuhr', en: 'Dhuhr (Noon)', ha: 'Sallar Azahar (Dhuhr)', ar: 'صلاة الظهر' },
    { key: 'asr', en: 'Asr (Afternoon)', ha: 'Sallar La’asar (Asr)', ar: 'صلاة العصر' },
    { key: 'maghrib', en: 'Maghrib (Sunset)', ha: 'Sallar Magariba', ar: 'صلاة المغرب' },
    { key: 'isha', en: 'Isha (Night)', ha: 'Sallar Isha’i', ar: 'صلاة العشاء' },
    { key: 'duha', en: 'Salat al-Duha (Sunnah)', ha: 'Sallar Walaha (Duha)', ar: 'صلاة الضحى' },
    { key: 'witr', en: 'Witr Prayer', ha: 'Sallar Wutiri', ar: 'صلاة الوتر' },
    { key: 'quranRead', en: 'Daily Quran Reading', ha: 'Karatun Al-Kur’ani na Yau', ar: 'الورد القرآني' },
    { key: 'fasting', en: 'Voluntary Fast (Mon/Thu)', ha: 'Azumin Nafila', ar: 'صيام التطوع' },
  ];

  const todayScore = salahItems.filter((i) => Boolean(todayLog[i.key])).length;

  const goldPriceNum = Math.max(0, Number(nisabGoldRate) || 0);
  const nisabThreshold = goldPriceNum * 85; // 85g Gold Nisab
  const totalWealth =
    Math.max(0, Number(cashSavings) || 0) +
    Math.max(0, Number(goldValue) || 0) +
    Math.max(0, Number(silverValue) || 0) +
    Math.max(0, Number(businessGoods) || 0);
  const netWealth = Math.max(0, totalWealth - Math.max(0, Number(debtsOwed) || 0));
  const zakatDue = netWealth >= nisabThreshold && nisabThreshold > 0 ? netWealth * 0.025 : 0;

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        (n.sourceTitle || '').toLowerCase().includes(q)
    );
  }, [notes, noteSearch]);

  const toolTabs: { id: ToolTab; label: string; icon: typeof CheckCircle2 }[] = [
    {
      id: 'salah',
      label: lang === 'ha' ? 'Sallah & Azumi' : lang === 'ar' ? 'الصلاة والصيام' : 'Salah & Fasting',
      icon: CheckCircle2,
    },
    {
      id: 'khatmah',
      label: lang === 'ha' ? 'Khatmah 30 Juz' : lang === 'ar' ? 'متابع الختمة' : 'Quran Khatmah',
      icon: BookOpen,
    },
    {
      id: 'zakat',
      label: lang === 'ha' ? 'Lisafin Zakkah' : lang === 'ar' ? 'حاسبة الزكاة' : 'Zakat Calculator',
      icon: Calculator,
    },
    {
      id: 'notes',
      label: lang === 'ha' ? 'Littafin Bayanai' : lang === 'ar' ? 'دفتر الفوائد' : 'Study Journal',
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-4">
      <AutoGlidingStrip speedPxPerSec={22}>
        {toolTabs.map((t) => {
          const Icon = t.icon;
          const active = toolTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setToolTab(t.id)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                active
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                  : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </AutoGlidingStrip>

      {/* 1. SALAH & FASTING CHECKLIST */}
      {toolTab === 'salah' && (
        <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                {lang === 'ha'
                  ? 'Jadwalin Sallah 5, Nafila & Azumin Yau'
                  : lang === 'ar'
                    ? 'متابع الصلوات الخمس والسنن والصيام'
                    : 'Daily 5-Prayer, Sunnah & Fasting Checklist'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{today}</p>
            </div>
            <span className="rounded-xl bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-3 py-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
              {todayScore} / {salahItems.length}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#EFF6FF] dark:bg-[#0B0B0B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2563EB] dark:bg-[#FFA500] transition-all duration-300"
              style={{ width: `${Math.round((todayScore / salahItems.length) * 100)}%` }}
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {salahItems.map((item) => {
              const checked = Boolean(todayLog[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    void triggerHaptic(checked ? 'light' : 'success');
                    setSalahMap(toggleSalahCheckItem(today, item.key));
                  }}
                  className={`min-h-[48px] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-start cursor-pointer transition ${
                    checked
                      ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#0F172A] dark:text-white ht-pop'
                      : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD]'
                  }`}
                >
                  <span className="text-xs font-bold">{item[lang]}</span>
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                        : 'border border-[#BFDBFE] dark:border-[#333333]'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. QURAN KHATMAH 30-JUZ TRACKER */}
      {toolTab === 'khatmah' && (
        <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                {lang === 'ha'
                  ? 'Bibiyar Saukar Al-Kur’ani (30 Juz)'
                  : lang === 'ar'
                    ? 'متابع ختمة القرآن الكريم (٣٠ جزءاً)'
                    : 'Quran Khatmah 30-Juz Tracker'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                {completedJuz.length} / 30 Juz ({Math.round((completedJuz.length / 30) * 100)}%) ·{' '}
                {lang === 'ha' ? 'Shafuka a rana:' : 'Pages/day:'}{' '}
                <strong className="text-[#2563EB] dark:text-[#FFA500]">
                  {Math.max(1, Math.ceil(((30 - completedJuz.length) * 20) / Math.max(1, khatmahDays)))}
                </strong>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={khatmahDays}
                onChange={(e) => setKhatmahDays(Number(e.target.value))}
                aria-label="Khatmah target days"
                className="min-h-[38px] rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-2.5 py-1 text-xs font-semibold text-[#0F172A] dark:text-white"
              >
                <option value={15}>15 Days</option>
                <option value={30}>30 Days</option>
                <option value={60}>60 Days</option>
                <option value={90}>90 Days</option>
              </select>
              {completedJuz.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompletedJuz(resetKhatmahJuz())}
                  className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] dark:border-[#333333] px-2.5 py-1 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#EFF6FF] dark:bg-[#0B0B0B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2563EB] dark:bg-[#FFA500] transition-all duration-300"
              style={{ width: `${Math.round((completedJuz.length / 30) * 100)}%` }}
            />
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2">
            {Array.from({ length: 30 }, (_, idx) => idx + 1).map((juz) => {
              const done = completedJuz.includes(juz);
              return (
                <button
                  key={juz}
                  type="button"
                  onClick={() => {
                    void triggerHaptic(done ? 'light' : 'medium');
                    setCompletedJuz(toggleKhatmahJuz(juz));
                  }}
                  className={`min-h-[46px] rounded-xl border text-xs font-bold tabular-nums flex flex-col items-center justify-center cursor-pointer transition ${
                    done
                      ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                      : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                  }`}
                >
                  <span>Juz {juz}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. ZAKAT CALCULATOR */}
      {toolTab === 'zakat' && (
        <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                {lang === 'ha'
                  ? 'Mai Lissafa Zakkah (2.5%)'
                  : lang === 'ar'
                    ? 'حاسبة زكاة المال (٢.٥٪)'
                    : 'Zakat al-Mal Calculator (2.5%)'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                {lang === 'ha'
                  ? 'Shigar da kudade, zinare, azurfa, da kayan kasuwanci ka cire bashi.'
                  : 'Enter your cash, gold/silver, and business inventory minus immediate debts.'}
              </p>
            </div>
            <select
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              aria-label="Currency"
              className="min-h-[38px] rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-1 text-xs font-bold text-[#0F172A] dark:text-white"
            >
              <option value="₦">NGN (₦)</option>
              <option value="$">USD ($)</option>
              <option value="£">GBP (£)</option>
              <option value="SAR ">SAR</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                label: lang === 'ha' ? 'Farashin 1g na Zinare (Nisab = 85g)' : 'Gold Price / gram (85g Nisab)',
                val: nisabGoldRate,
                set: setNisabGoldRate,
              },
              {
                label: lang === 'ha' ? 'Kudi a Hannu & Banki' : 'Cash & Bank Savings',
                val: cashSavings,
                set: setCashSavings,
              },
              {
                label: lang === 'ha' ? 'Kimar Zinare (Value)' : 'Gold Value Held',
                val: goldValue,
                set: setGoldValue,
              },
              {
                label: lang === 'ha' ? 'Kimar Azurfa (Silver Value)' : 'Silver Value Held',
                val: silverValue,
                set: setSilverValue,
              },
              {
                label: lang === 'ha' ? 'Kayan Kasuwanci / Haja' : 'Business Inventory / Shares',
                val: businessGoods,
                set: setBusinessGoods,
              },
              {
                label: lang === 'ha' ? 'Bashin da ake bin ka (Subtract)' : 'Short-term Debts Owed',
                val: debtsOwed,
                set: setDebtsOwed,
              },
            ].map((field) => (
              <label key={field.label} className="space-y-1 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                <span>{field.label}</span>
                <input
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="rounded-xl border border-[#2563EB]/30 dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 p-4 grid gap-3 sm:grid-cols-3 text-center sm:text-start">
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#475569] dark:text-[#BDBDBD]">
                {lang === 'ha' ? 'Nisab (85g Gold)' : 'Nisab Threshold'}
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                {currencySymbol}
                {nisabThreshold.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#475569] dark:text-[#BDBDBD]">
                {lang === 'ha' ? 'Dukiya Tsantsa' : 'Net Zakatable Wealth'}
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                {currencySymbol}
                {netWealth.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#2563EB] dark:text-[#FFA500]">
                {lang === 'ha' ? 'Zakkah (2.5%)' : 'Zakat Due (2.5%)'}
              </p>
              <p className="text-lg font-extrabold font-mono tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                {currencySymbol}
                {zakatDue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 4. PERSONAL STUDY NOTES JOURNAL */}
      {toolTab === 'notes' && (
        <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#FFA500]" />
              <span>
                {lang === 'ha'
                  ? 'Littafin Bayanan Karatu'
                  : lang === 'ar'
                    ? 'دفتر فوائد الدروس'
                    : 'Personal Study Notes Journal'}
              </span>
            </h2>
            <input
              type="search"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder={lang === 'ha' ? 'Nemi rubutu...' : 'Search notes...'}
              className="w-full sm:w-56 min-h-[38px] rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs text-[#0F172A] dark:text-white focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteBody.trim()) return;
              setNotes(
                addStudyNote({
                  title: noteTitle.trim() || (lang === 'ha' ? 'Fa’idar Karatu' : 'Study Note'),
                  body: noteBody,
                })
              );
              setNoteTitle('');
              setNoteBody('');
              void triggerHaptic('success');
            }}
            className="space-y-2.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5"
          >
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={lang === 'ha' ? 'Taken darasi ko babi...' : 'Note title or topic...'}
              className="w-full min-h-[40px] rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none"
            />
            <textarea
              rows={2}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder={lang === 'ha' ? 'Rubuta abin da ka amfana...' : 'Write your key takeaway...'}
              className="w-full rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3 py-2 text-xs text-[#0F172A] dark:text-white focus:outline-none resize-y"
            />
            <button
              type="submit"
              disabled={!noteBody.trim()}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'ha' ? 'Ajiye Bayani' : 'Save Note'}</span>
            </button>
          </form>

          {filteredNotes.length === 0 ? (
            <p className="text-xs text-center py-4 text-[#475569] dark:text-[#BDBDBD]">
              {lang === 'ha'
                ? 'Babu rubutu tukunna. Za ka iya danna Timestamp a Audio Player domin rubuta fa’ida!'
                : 'No notes yet. Add one above or capture timestamps directly from the Audio Player.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredNotes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-bold text-[#0F172A] dark:text-white">{n.title}</p>
                      {n.timestampLabel && (
                        <span className="rounded-md bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                          {n.timestampLabel}
                        </span>
                      )}
                    </div>
                    {n.sourceTitle && (
                      <p className="text-[11px] font-medium text-[#2563EB] dark:text-[#FFA500] truncate">
                        {n.sourceTitle}
                      </p>
                    )}
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] whitespace-pre-wrap leading-relaxed">
                      {n.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => setNotes(deleteStudyNote(n.id))}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
