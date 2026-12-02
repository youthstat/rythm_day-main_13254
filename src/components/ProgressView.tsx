import React, { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, ChevronLeft, ChevronRight, Flame, Sparkles, Trophy } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  DailyProgressDay,
  DashboardResponse,
  DebateItem,
  GamificationSummary,
  ScreenwritingDayRecord,
  SelfDevEntryItem,
  WordItem,
} from '../types/app.ts';

interface ProgressViewProps {
  dashboard: DashboardResponse;
  onRefresh: () => void;
}

interface ProgressResponse {
  today: string;
  plans: Array<{
    date: string;
    englishDone: boolean;
    yogaDone: boolean;
    debatesDone: boolean;
    selfDevDone: boolean;
    scriptDone: boolean;
    isMinimalDay: boolean;
  }>;
  dailyProgressByDate?: Record<string, DailyProgressDay>;
  screenwritingDayRecords?: Record<string, ScreenwritingDayRecord>;
  statusCounts: Record<string, number>;
  newWordsWeek: number;
  lessonsCompleted: number;
  accuracyByType: Array<{ type: string; total: number; accuracy: number }>;
  hardestWords: WordItem[];
  debates: {
    totalMinutes: number;
    sessionsCount: number;
    recent: DebateItem[];
  };
  selfDev: {
    entriesCount: number;
    recent: SelfDevEntryItem[];
  };
  screenwriting: {
    analysesCount: number;
  };
  tasksCompleted: number;
  tasksOpen: number;
  gamification?: GamificationSummary;
  repetitionBreakdown?: {
    zero: number;
    low: number;
    mastered: number;
    totalRepetitions: number;
  };
}

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const STATUS_LABELS_EN: Record<string, string> = {
  нове: 'New',
  'не знаю': "Don't know",
  вчу: 'Learning',
  повторюю: 'Reviewing',
  вивчила: 'Learned',
  знаю: 'Known',
};

const BADGE_LABELS_EN: Record<string, { title: string; description: string }> = {
  streak_3: { title: '3-Day Streak', description: 'Consistent start: 3 days active in a row' },
  streak_7: { title: '7-Day Streak', description: 'Full week without skipping' },
  streak_30: { title: '30-Day Streak', description: 'A full month of daily rhythm' },
  completions_10: { title: '10 Completions', description: 'First 10 exercises & reviews done' },
  completions_50: { title: '50 Completions', description: 'Steady word & translation practice' },
  words_100: { title: '100+ Words', description: 'Active vocabulary base built' },
};

export const ProgressView: React.FC<ProgressViewProps> = ({ dashboard }) => {
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(dashboard.today);
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = dashboard.today.split('-').map(Number);
    return {
      year: Number.isFinite(y) ? y : new Date().getFullYear(),
      month: Number.isFinite(m) ? m - 1 : new Date().getMonth(),
    };
  });
  const [sundayWentWell, setSundayWentWell] = useState('');
  const [sundayHard, setSundayHard] = useState('');
  const [sundayGoal, setSundayGoal] = useState('');
  const [sundaySaved, setSundaySaved] = useState(false);

  useEffect(() => {
    apiFetch<ProgressResponse>('/api/progress').then(setData).catch(console.error);
  }, []);

  const handleSaveSundayReview = async () => {
    if (!sundayWentWell.trim() && !sundayHard.trim() && !sundayGoal.trim()) return;
    await apiFetch('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        track: 'weekly_review',
        title: 'Sunday Weekly Review',
        content: `Went well: ${sundayWentWell}\nChallenging: ${sundayHard}\nNext week goal: ${sundayGoal}`,
      }),
    });
    setSundaySaved(true);
    setSundayWentWell('');
    setSundayHard('');
    setSundayGoal('');
  };

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(calendarMonth.year, calendarMonth.month, 1);
    const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const cells: Array<{ dateIso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateIso: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(calendarMonth.month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateIso: `${calendarMonth.year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-xs text-slate-400">
        Loading progress...
      </div>
    );
  }

  const dailyMap = data.dailyProgressByDate || {};
  const plansByDate = new Map(data.plans.map((p) => [p.date, p]));
  const selectedDayMetrics = dailyMap[selectedDate];
  const selectedDayPlan = plansByDate.get(selectedDate);
  const selectedScriptDay = data.screenwritingDayRecords?.[selectedDate];

  const g = data.gamification || dashboard.gamification;
  const todayPct = g
    ? Math.min(100, Math.round((g.todayCompletedCount / Math.max(1, g.todayTargetCount)) * 100))
    : 0;
  const maxActivityCompletions = Math.max(
    1,
    ...(g?.recentActivity.map((a) => a.completions) ?? [1])
  );

  const shiftMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50">
          Progress & Calendar
        </h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Daily activity calendar, word reviews, completed tasks, streaks, and badges.
        </p>
      </div>

      {/* Interactive Monthly Progress Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-50">
                {MONTH_NAMES_EN[calendarMonth.month]} {calendarMonth.year}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = dashboard.today.split('-').map(Number);
                  setCalendarMonth({ year: y, month: m - 1 });
                  setSelectedDate(dashboard.today);
                }}
                className="min-h-[34px] rounded-xl border border-slate-700 px-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
            {WEEKDAYS_EN.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 tabular-nums">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateIso || cell.dayNum === null) {
                return <div key={`empty-${idx}`} className="h-10 sm:h-11" />;
              }
              const dm = dailyMap[cell.dateIso];
              const pl = plansByDate.get(cell.dateIso);
              const score =
                (dm?.wordsReviewed ?? 0) +
                (dm?.tasksCompleted ?? 0) * 2 +
                (pl
                  ? [pl.englishDone, pl.yogaDone, pl.debatesDone, pl.selfDevDone, pl.scriptDone].filter(
                      Boolean
                    ).length
                  : 0);
              const isSelected = selectedDate === cell.dateIso;
              const isToday = dashboard.today === cell.dateIso;

              const colorCls =
                score >= 8
                  ? 'bg-emerald-600 text-white'
                  : score >= 3
                    ? 'bg-emerald-900/75 text-emerald-100 border border-emerald-700/60'
                    : score >= 1
                      ? 'bg-slate-800 text-slate-100 border border-slate-700'
                      : 'bg-slate-950/70 text-slate-400 border border-slate-800/80';

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateIso!)}
                  className={`h-10 sm:h-11 rounded-xl flex flex-col items-center justify-center text-xs font-semibold transition-all ${colorCls} ${
                    isSelected ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-900' : ''
                  } ${isToday && !isSelected ? 'border-amber-400/80' : ''}`}
                >
                  <span>{cell.dayNum}</span>
                  {score > 0 && (
                    <span className="text-[9px] opacity-85 leading-none mt-0.5">
                      {(dm?.wordsReviewed ?? 0) > 0 ? `${dm.wordsReviewed}w` : '✓'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 text-[11px] text-slate-400">
            <span>Tap any day to view details</span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-slate-950 border border-slate-700" /> 0
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-slate-800" /> 1–2
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-emerald-900" /> 3–7
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-emerald-600" /> 8+
              </span>
            </div>
          </div>
        </section>

        {/* Day Detail Inspector */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div>
              <p className="text-[11px] text-slate-400">Day Details</p>
              <h3 className="text-base font-bold text-slate-50 tabular-nums">{selectedDate}</h3>
            </div>
            {selectedDate === dashboard.today && (
              <span className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                Today
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 tabular-nums text-center">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <p className="text-[11px] text-slate-400">Words</p>
              <p className="mt-0.5 text-lg font-bold text-slate-50">
                {selectedDayMetrics?.wordsReviewed ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <p className="text-[11px] text-slate-400">Known</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-400">
                {selectedDayMetrics?.wordsKnown ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <p className="text-[11px] text-slate-400">Tasks</p>
              <p className="mt-0.5 text-lg font-bold text-sky-400">
                {selectedDayMetrics?.tasksCompleted ?? 0}
              </p>
            </div>
          </div>

          {selectedDayMetrics?.reviewedWordTerms && selectedDayMetrics.reviewedWordTerms.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-300">Reviewed words:</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {selectedDayMetrics.reviewedWordTerms.join(' · ')}
              </p>
            </div>
          )}

          {selectedDayMetrics?.completedTitles &&
            selectedDayMetrics.completedTitles.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-300">Completed tasks:</p>
                <ul className="space-y-1 text-xs text-slate-400">
                  {selectedDayMetrics.completedTitles.map((title, idx) => (
                    <li key={idx}>✓ {title}</li>
                  ))}
                </ul>
              </div>
            )}

          {selectedScriptDay && (selectedScriptDay.result || selectedScriptDay.analysis) && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs space-y-1">
              <p className="font-semibold text-emerald-400">Screenwriting:</p>
              {selectedScriptDay.result && (
                <p className="text-slate-300">{selectedScriptDay.result}</p>
              )}
            </div>
          )}

          {selectedDayPlan && (
            <div className="text-[11px] text-slate-400 pt-1.5 border-t border-slate-800">
              Tracks:{' '}
              {[
                selectedDayPlan.englishDone && 'English',
                selectedDayPlan.scriptDone && 'Script',
                selectedDayPlan.yogaDone && 'Yoga',
                selectedDayPlan.debatesDone && 'Debates',
                selectedDayPlan.selfDevDone && 'Self-Dev',
              ]
                .filter(Boolean)
                .join(' · ') || 'None'}
            </div>
          )}

          {!selectedDayMetrics && !selectedDayPlan && !selectedScriptDay && (
            <p className="text-xs text-slate-500">No logged activity for this day yet.</p>
          )}
        </section>
      </div>

      {/* Gamification & Daily Activity Overview */}
      {g && (
        <div className="rounded-2xl border border-emerald-900/50 bg-gradient-to-br from-emerald-950/30 via-slate-900 to-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-50">
                Gamification & Daily Activity
              </h2>
            </div>
            <span className="rounded-lg bg-emerald-950/70 border border-emerald-800/60 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200 tabular-nums">
              Logins: {g.loginDatesCount}d
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                Login Streak
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-50">{g.loginStreak}d</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Best: {g.longestStreak}d</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                Points
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-50">{g.points}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">+1 daily & per task</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="text-[11px] text-slate-400">Today</p>
              <p className="mt-0.5 text-lg font-bold text-slate-50">
                {g.todayCompletedCount} / {g.todayTargetCount}
              </p>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${todayPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="text-[11px] text-slate-400">Total Completed</p>
              <p className="mt-0.5 text-lg font-bold text-slate-50">
                {g.totalCompletedCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Word reps: {data.repetitionBreakdown?.totalRepetitions ?? 0}
              </p>
            </div>
          </div>

          {data.repetitionBreakdown && (
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/40 p-3 text-center tabular-nums">
              <div>
                <p className="text-[11px] text-slate-400">0 reps (priority)</p>
                <p className="mt-0.5 text-base font-bold text-amber-400">
                  {data.repetitionBreakdown.zero}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">1–2 reps</p>
                <p className="mt-0.5 text-base font-bold text-sky-400">
                  {data.repetitionBreakdown.low}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">3+ reps</p>
                <p className="mt-0.5 text-base font-bold text-emerald-400">
                  {data.repetitionBreakdown.mastered}
                </p>
              </div>
            </div>
          )}

          {/* 14-day Activity Bar Chart */}
          {g.recentActivity.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Last 14 Days</span>
                <span>Completions & points</span>
              </div>
              <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5 items-end h-24 rounded-xl border border-slate-800 bg-slate-950/40 p-2.5 tabular-nums">
                {g.recentActivity.map((day) => {
                  const pct =
                    day.completions > 0
                      ? Math.max(18, Math.round((day.completions / maxActivityCompletions) * 100))
                      : 8;
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.completions} done, ${day.points} pts`}
                      className="flex flex-col items-center justify-end h-full gap-1"
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-md transition-all ${
                            day.completions > 0
                              ? 'bg-emerald-500'
                              : day.points > 0
                                ? 'bg-amber-500/60'
                                : 'bg-slate-800'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {day.date.slice(8)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Consistency Badges (kept strictly on Progress view) */}
          {g.badges.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 tabular-nums">
                  <Award className="h-4 w-4 text-emerald-400" />
                  Consistency Badges ({g.badges.filter((b) => b.unlocked).length} / {g.badges.length})
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {g.badges.map((badge) => {
                  const en = BADGE_LABELS_EN[badge.id];
                  return (
                    <div
                      key={badge.id}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        badge.unlocked
                          ? 'border-emerald-800 bg-emerald-950/40'
                          : 'border-slate-800 bg-slate-950/30 opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {en?.title || badge.title}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-medium ${
                            badge.unlocked
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {badge.unlocked ? 'Unlocked' : 'In progress'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {en?.description || badge.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Streaks KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
        {[
          {
            label: 'English B2→C1',
            val: `${dashboard.streaks.english}d`,
            sub: `Lessons: ${data.lessonsCompleted}`,
          },
          {
            label: 'Yoga',
            val: `${dashboard.streaks.yoga}d`,
            sub: 'Daily check-in',
          },
          {
            label: 'Debates',
            val: `${dashboard.streaks.debates}d`,
            sub: `${data.debates.sessionsCount} sess. · ${data.debates.totalMinutes}m`,
          },
          {
            label: 'Self-Dev',
            val: `${dashboard.streaks.selfDev}d`,
            sub: `Notes: ${data.selfDev.entriesCount}`,
          },
          {
            label: 'Screenwriting',
            val: `${dashboard.streaks.screenwriting}d`,
            sub: `Analyses: ${data.screenwriting.analysesCount}`,
          },
          {
            label: 'Tasks & Deadlines',
            val: `${data.tasksCompleted} done`,
            sub: `Open: ${data.tasksOpen}`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5"
          >
            <p className="text-[11px] text-slate-400">{kpi.label}</p>
            <p className="mt-0.5 text-lg font-bold text-slate-50">{kpi.val}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Calendar Heatmap (last 28 days) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">28-Day Track Heatmap</h2>
          <span className="text-[11px] text-slate-400">0–5 tracks / day</span>
        </div>
        {data.plans.length === 0 ? (
          <p className="text-xs text-slate-500">No activity records yet.</p>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 tabular-nums">
            {data.plans
              .slice(0, 28)
              .reverse()
              .map((p) => {
                const count = [
                  p.englishDone,
                  p.yogaDone,
                  p.debatesDone,
                  p.selfDevDone,
                  p.scriptDone,
                ].filter(Boolean).length;
                const bg =
                  count === 5
                    ? 'bg-emerald-700 text-white'
                    : count >= 3
                      ? 'bg-emerald-900/70 text-emerald-100'
                      : count >= 1
                        ? 'bg-slate-800 text-slate-200'
                        : 'bg-slate-950 text-slate-600';
                return (
                  <div
                    key={p.date}
                    title={`${p.date}: ${count}/5`}
                    className={`rounded-xl p-1.5 text-center text-[11px] font-medium ${bg}`}
                  >
                    <span className="block">{p.date.slice(5)}</span>
                    <span className="block text-[10px] opacity-80">{count}/5</span>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Word Statuses & Accuracy + Debates / Self-dev */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Vocabulary Statuses</h2>
            <span className="text-[11px] text-slate-400 tabular-nums">
              +{data.newWordsWeek} this week
            </span>
          </div>
          <div className="space-y-2 tabular-nums">
            {Object.entries(data.statusCounts).map(([status, cnt]) => {
              const total = Object.values(data.statusCounts).reduce((a, b) => a + b, 0) || 1;
              const pct = Math.round((cnt / total) * 100);
              return (
                <div key={status} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      {STATUS_LABELS_EN[status] || status}
                    </span>
                    <span className="text-slate-400">
                      {cnt} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {data.hardestWords.length > 0 && (
            <div className="pt-2.5 border-t border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                Hardest Words:
              </p>
              <p className="text-xs text-slate-200">
                {data.hardestWords.map((w) => `${w.en} (${w.uk})`).join(' · ')}
              </p>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">
            Accuracy, Debates & Self-Dev
          </h2>
          {data.accuracyByType.length === 0 ? (
            <p className="text-xs text-slate-400">
              Complete word or translation exercises to view accuracy stats.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 text-xs tabular-nums">
              {data.accuracyByType.map((item) => (
                <li key={item.type} className="py-2 flex items-center justify-between">
                  <span className="text-slate-300">{item.type}</span>
                  <span className="font-semibold text-slate-100">
                    {item.accuracy}% ({item.total} tries)
                  </span>
                </li>
              ))}
            </ul>
          )}

          {data.debates.recent.length > 0 && (
            <div className="pt-2.5 border-t border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                Recent Debate Sessions:
              </p>
              <ul className="space-y-1 text-xs text-slate-300 tabular-nums">
                {data.debates.recent.slice(0, 4).map((d) => (
                  <li key={d.id}>
                    {d.date} · {d.durationMinutes}m · {d.topic}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.selfDev.recent.length > 0 && (
            <div className="pt-2.5 border-t border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                Recent Self-Dev Notes:
              </p>
              <ul className="space-y-1 text-xs text-slate-300">
                {data.selfDev.recent.slice(0, 4).map((e) => (
                  <li key={e.id}>
                    {e.date} · {e.insight.slice(0, 70)}{e.insight.length > 70 ? '...' : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Sunday Weekly Review */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-100">Sunday Weekly Review</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">What went well?</label>
            <textarea
              rows={2}
              value={sundayWentWell}
              onChange={(e) => setSundayWentWell(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">What felt hard?</label>
            <textarea
              rows={2}
              value={sundayHard}
              onChange={(e) => setSundayHard(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">One goal for next week</label>
            <textarea
              rows={2}
              value={sundayGoal}
              onChange={(e) => setSundayGoal(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSaveSundayReview}
            className="min-h-[40px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            Save to Notes
          </button>
          {sundaySaved && (
            <span className="text-xs font-medium text-emerald-400">Saved to Notes ✓</span>
          )}
        </div>
      </div>
    </div>
  );
};
