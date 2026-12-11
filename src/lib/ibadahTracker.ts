const IBADAH_DAILY_KEY = 'ht_ibadah_daily_v1';
const IBADAH_GOAL_KEY = 'ht_ibadah_goal_v1';

interface DailyIbadahRecord {
  date: string;
  lessonIds: string[];
  quizAnswered: number;
  quizCorrect: number;
}

export interface DailyIbadahSnapshot {
  date: string;
  dhikrCount: number;
  dhikrGoal: number;
  lessonsCount: number;
  quizAnswered: number;
  quizCorrect: number;
  streakDays: number;
  overallPct: number;
}

export function getLocalDayKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function readDailyRecord(todayKey: string): DailyIbadahRecord {
  try {
    const raw = localStorage.getItem(IBADAH_DAILY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyIbadahRecord>;
      if (parsed.date === todayKey) {
        return {
          date: todayKey,
          lessonIds: Array.isArray(parsed.lessonIds) ? parsed.lessonIds : [],
          quizAnswered: typeof parsed.quizAnswered === 'number' ? parsed.quizAnswered : 0,
          quizCorrect: typeof parsed.quizCorrect === 'number' ? parsed.quizCorrect : 0,
        };
      }
    }
  } catch {
    // Ignore storage error
  }
  return { date: todayKey, lessonIds: [], quizAnswered: 0, quizCorrect: 0 };
}

function writeDailyRecord(record: DailyIbadahRecord) {
  try {
    localStorage.setItem(IBADAH_DAILY_KEY, JSON.stringify(record));
    window.dispatchEvent(new Event('ht-ibadah-updated'));
  } catch {
    // Ignore storage error
  }
}

export function bumpDailyStreakIfNeeded() {
  const todayKey = getLocalDayKey(0);
  const yesterdayKey = getLocalDayKey(-1);
  try {
    const raw = localStorage.getItem('ht_dhikr_streak');
    const prev = raw ? (JSON.parse(raw) as { lastDate?: string; count?: number }) : {};
    if (prev.lastDate === todayKey && (prev.count || 0) > 0) return;
    const nextCount = prev.lastDate === yesterdayKey ? (prev.count || 0) + 1 : 1;
    localStorage.setItem('ht_dhikr_streak', JSON.stringify({ lastDate: todayKey, count: nextCount }));
    window.dispatchEvent(new Event('ht-ibadah-updated'));
  } catch {
    // Ignore storage error
  }
}

export function getSavedDhikrGoal(): number {
  try {
    const val = Number(localStorage.getItem(IBADAH_GOAL_KEY));
    if (val === 33 || val === 100 || val === 300) return val;
  } catch {
    // Ignore
  }
  return 100;
}

export function setSavedDhikrGoal(goal: 33 | 100 | 300) {
  try {
    localStorage.setItem(IBADAH_GOAL_KEY, String(goal));
    window.dispatchEvent(new Event('ht-ibadah-updated'));
  } catch {
    // Ignore
  }
}

export function recordAudioLessonPlayed(audioId: string) {
  if (!audioId) return;
  const todayKey = getLocalDayKey(0);
  const rec = readDailyRecord(todayKey);
  if (!rec.lessonIds.includes(audioId)) {
    rec.lessonIds.push(audioId);
    writeDailyRecord(rec);
  }
  bumpDailyStreakIfNeeded();
}

export function recordQuizAnswered(isCorrect: boolean) {
  const todayKey = getLocalDayKey(0);
  const rec = readDailyRecord(todayKey);
  rec.quizAnswered += 1;
  if (isCorrect) rec.quizCorrect += 1;
  writeDailyRecord(rec);
  bumpDailyStreakIfNeeded();
}

export function getDailyIbadahSnapshot(): DailyIbadahSnapshot {
  const todayKey = getLocalDayKey(0);
  const yesterdayKey = getLocalDayKey(-1);
  const rec = readDailyRecord(todayKey);
  const dhikrGoal = getSavedDhikrGoal();

  let dhikrCount = 0;
  try {
    const rawDaily = localStorage.getItem('ht_tasbih_daily');
    if (rawDaily) {
      const parsed = JSON.parse(rawDaily) as { date?: string; total?: number };
      if (parsed.date === todayKey) dhikrCount = parsed.total || 0;
    }
  } catch {
    // Ignore
  }

  let streakDays = 0;
  try {
    const rawStreak = localStorage.getItem('ht_dhikr_streak');
    if (rawStreak) {
      const parsed = JSON.parse(rawStreak) as { lastDate?: string; count?: number };
      if (parsed.lastDate === todayKey || parsed.lastDate === yesterdayKey) {
        streakDays = parsed.count || 0;
      }
    }
  } catch {
    // Ignore
  }

  // Weighted daily goal progress: Dhikr (50%), Lessons (35%), Quiz (15%)
  const dhikrScore = Math.min(1, dhikrCount / Math.max(1, dhikrGoal));
  const lessonScore = Math.min(1, rec.lessonIds.length / 2);
  const quizScore = Math.min(1, rec.quizAnswered / 3);
  const overallPct = Math.round((dhikrScore * 0.5 + lessonScore * 0.35 + quizScore * 0.15) * 100);

  return {
    date: todayKey,
    dhikrCount,
    dhikrGoal,
    lessonsCount: rec.lessonIds.length,
    quizAnswered: rec.quizAnswered,
    quizCorrect: rec.quizCorrect,
    streakDays,
    overallPct,
  };
}
