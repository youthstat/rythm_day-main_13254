import React, { useMemo, useState } from 'react';
import type { CustomSectionConfig, DashboardResponse, PersonalTaskItem } from '../types/app.ts';
import { apiFetch, speakEnglishWord } from '../lib/api.ts';
import { DEFAULT_CUSTOM_SECTIONS } from '../data/curriculumData.ts';
import { QuickNoteModal, QuickTaskModal, type TaskTrack } from './QuickAddModals.tsx';
import type { EnglishTab } from './EnglishWorkspace.tsx';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';

interface TodayViewProps {
  dashboard: DashboardResponse;
  onOpenTrack: (
    track: 'yoga' | 'english' | 'debates' | 'self_dev' | 'screenwriting' | 'progress' | 'notes',
    englishTab?: EnglishTab
  ) => void;
  onRefresh: () => void;
  onOpenDeveloperWindow?: () => void;
}

const BUILTIN_ENGLISH_TITLES: Record<string, string> = {
  yoga: 'Yoga',
  english: 'English',
  debates: 'Debates',
  self_dev: 'Something New',
  screenwriting: 'Screenwriting',
  progress: 'Progress',
};

const BUILTIN_ENGLISH_SUBTITLES: Record<string, string> = {
  yoga: 'Daily routine',
  english: 'Words, games & translation',
  debates: '1h live speaking',
  self_dev: 'Daily discovery note',
  screenwriting: 'Read · Breakdown · 5+ pages/day',
  progress: 'Analytics & streaks',
};

const BUILTIN_ENGLISH_GOALS: Record<string, string> = {
  yoga: 'Quick daily check-in',
  english: 'Word games · Q&A · Phrases · Feedback',
  debates: 'Topic · New phrases · Takeaways',
  self_dev: 'One insight, video, or discovery today',
  screenwriting: 'Read, analyze a film & write 5+ pages',
  progress: 'All tracks & vocabulary stats',
};

const UK_DEFAULT_SECTION_TITLES = new Set([
  'Йога',
  'Англійська B2 → C1',
  'Дебати',
  'Щось нове',
  'Сценаристика',
  'Прогрес і серії',
]);

const UK_DEFAULT_SECTION_SUBTITLES = new Set([
  'Щоденна рутина',
  'Слова дня, ігри й переклад',
  '1 год живого спілкування',
  'Коротка нотатка дня',
  'Читання · Розбір · 5+ стор./день',
  'Аналітика',
]);

const UK_DEFAULT_SECTION_GOALS = new Set([
  'Проста відмітка дня',
  '6 ігор зі слів · Питання · Фрази · Фідбек',
  'Тема · Нові фрази · Інсайти',
  'Один інсайт, відео або відкриття за день',
  'Прочитати, проаналізувати фільм і написати 5+ сторінок · Мої ідеї',
  'Усі треки та статистика словника',
]);

const TRACK_LABELS: Record<string, string> = {
  general: 'General',
  english: 'English',
  yoga: 'Yoga',
  debates: 'Debates',
  self_dev: 'Something New',
  screenwriting: 'Screenwriting',
};

const SCHEDULE_TITLE_MAP: Record<string, string> = {
  йога: 'Yoga',
  'англійська b2 → c1': 'English B2 → C1',
  'англійська': 'English',
  дебати: 'Debates',
  'щось нове': 'Something New',
  'читання / саморозвиток': 'Something New',
  сценаристика: 'Screenwriting',
};

export const TodayView: React.FC<TodayViewProps> = ({
  dashboard,
  onOpenTrack,
  onRefresh,
  onOpenDeveloperWindow,
}) => {
  const [showDayCardBack, setShowDayCardBack] = useState(false);
  const [togglingTrack, setTogglingTrack] = useState<string | null>(null);

  // Quick Modals
  const [taskModalTrack, setTaskModalTrack] = useState<TaskTrack | null>(null);
  const [noteModalTrack, setNoteModalTrack] = useState<TaskTrack | null>(null);
  const [noteDefaultTitle, setNoteDefaultTitle] = useState<string | undefined>(undefined);
  const [selectedTask, setSelectedTask] = useState<PersonalTaskItem | null>(null);

  // Tasks by Day Filter
  const [taskFilterMode, setTaskFilterMode] = useState<'date' | 'all_open'>('date');
  const [selectedDate, setSelectedDate] = useState(dashboard.today);

  // Edit Sections Modal
  const [showSectionsModal, setShowSectionsModal] = useState(false);
  const [sectionsDraft, setSectionsDraft] = useState<CustomSectionConfig[]>([]);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionSubtitle, setNewSectionSubtitle] = useState('');
  const [newSectionGoal, setNewSectionGoal] = useState('');
  const [sectionsSaving, setSectionsSaving] = useState(false);
  const [sectionsError, setSectionsError] = useState<string | null>(null);

  const activeSections: CustomSectionConfig[] = useMemo(() => {
    const saved = dashboard.user.customSectionsJson;
    if (Array.isArray(saved) && saved.length > 0) {
      return saved;
    }
    return DEFAULT_CUSTOM_SECTIONS;
  }, [dashboard.user.customSectionsJson]);

  const visibleSections = useMemo(
    () => activeSections.filter((s) => s.visible !== false),
    [activeSections]
  );

  const getSectionDisplayTitle = (sec: CustomSectionConfig) => {
    if (!sec.isCustom && BUILTIN_ENGLISH_TITLES[sec.key]) {
      if (!sec.title || UK_DEFAULT_SECTION_TITLES.has(sec.title.trim())) {
        return BUILTIN_ENGLISH_TITLES[sec.key];
      }
    }
    return sec.title;
  };

  const getSectionDisplaySubtitle = (sec: CustomSectionConfig) => {
    if (!sec.isCustom && BUILTIN_ENGLISH_SUBTITLES[sec.key]) {
      if (!sec.subtitle || UK_DEFAULT_SECTION_SUBTITLES.has(sec.subtitle.trim())) {
        return BUILTIN_ENGLISH_SUBTITLES[sec.key];
      }
    }
    return sec.subtitle;
  };

  const getSectionDisplayGoal = (sec: CustomSectionConfig) => {
    if (!sec.isCustom && BUILTIN_ENGLISH_GOALS[sec.key]) {
      if (!sec.goalText || UK_DEFAULT_SECTION_GOALS.has(sec.goalText.trim())) {
        return BUILTIN_ENGLISH_GOALS[sec.key];
      }
    }
    return sec.goalText;
  };

  const openSectionsEditor = () => {
    setSectionsDraft(
      activeSections.map((s) => ({
        ...s,
        title: getSectionDisplayTitle(s),
        subtitle: getSectionDisplaySubtitle(s),
        goalText: getSectionDisplayGoal(s),
      }))
    );
    setNewSectionTitle('');
    setNewSectionSubtitle('');
    setNewSectionGoal('');
    setSectionsError(null);
    setShowSectionsModal(true);
  };

  const handleSaveSections = async () => {
    setSectionsSaving(true);
    setSectionsError(null);
    try {
      const cleaned = sectionsDraft.map((s) => ({
        ...s,
        title: s.title.trim() || 'Section',
        subtitle: s.subtitle.trim(),
        goalText: s.goalText.trim(),
      }));
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({ customSectionsJson: cleaned }),
      });
      setShowSectionsModal(false);
      onRefresh();
    } catch (err: unknown) {
      setSectionsError(err instanceof Error ? err.message : 'Failed to save sections');
    } finally {
      setSectionsSaving(false);
    }
  };

  const handleAddCustomSection = () => {
    const title = newSectionTitle.trim();
    if (!title) return;
    const id = `sec-custom-${Date.now()}`;
    setSectionsDraft((prev) => [
      ...prev,
      {
        id,
        key: id,
        title,
        subtitle: newSectionSubtitle.trim() || 'Custom',
        goalText: newSectionGoal.trim() || 'Personal practice & notes',
        visible: true,
        isCustom: true,
      },
    ]);
    setNewSectionTitle('');
    setNewSectionSubtitle('');
    setNewSectionGoal('');
  };

  const tomorrowDate = useMemo(() => {
    const d = new Date(`${dashboard.today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }, [dashboard.today]);

  const plan = dashboard.todayPlan;
  const completedCount = [
    plan.yogaDone,
    plan.englishDone,
    plan.debatesDone,
    plan.selfDevDone,
    plan.scriptDone,
  ].filter(Boolean).length;

  const formatEnDate = (isoDate: string) => {
    try {
      const d = new Date(`${isoDate}T12:00:00Z`);
      return new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(d);
    } catch {
      return isoDate;
    }
  };

  const formatDeadline = (deadlineAt: string) => {
    if (!deadlineAt) return 'No time';
    const [datePart, timePart] = deadlineAt.split('T');
    if (!datePart) return deadlineAt;
    const [, mm, dd] = datePart.split('-');
    return `${mm}/${dd} ${timePart ? timePart.slice(0, 5) : ''}`.trim();
  };

  const isDeadlineOverdue = (task: PersonalTaskItem) => {
    if (task.completed || !task.deadlineAt) return false;
    const nowLocal = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .format(new Date())
      .replace(' ', 'T');
    return task.deadlineAt < nowLocal;
  };

  const handleToggleTrack = async (trackKey: string, nextDone: boolean) => {
    const normalized = trackKey === 'reading' ? 'self_dev' : trackKey;
    if (
      normalized !== 'yoga' &&
      normalized !== 'english' &&
      normalized !== 'debates' &&
      normalized !== 'self_dev' &&
      normalized !== 'screenwriting'
    ) {
      return;
    }
    setTogglingTrack(normalized);
    try {
      await apiFetch('/api/track/toggle', {
        method: 'POST',
        body: JSON.stringify({ track: normalized, done: nextDone }),
      });
      onRefresh();
    } finally {
      setTogglingTrack(null);
    }
  };

  const handleToggleTask = async (task: PersonalTaskItem) => {
    const updated = await apiFetch<PersonalTaskItem>(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !task.completed }),
    });
    if (selectedTask?.id === task.id) {
      setSelectedTask(updated);
    }
    onRefresh();
  };

  const handleDeleteTask = async (taskId: number) => {
    await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    if (selectedTask?.id === taskId) {
      setSelectedTask(null);
    }
    onRefresh();
  };

  const visibleTasks = useMemo(() => {
    const all = dashboard.tasks || [];
    if (taskFilterMode === 'all_open') {
      return [...all]
        .filter((t) => !t.completed)
        .sort((a, b) => a.deadlineAt.localeCompare(b.deadlineAt));
    }
    return [...all]
      .filter((t) => t.scheduledDate === selectedDate)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.deadlineAt.localeCompare(b.deadlineAt);
      });
  }, [dashboard.tasks, taskFilterMode, selectedDate]);

  const schedule = dashboard.user.scheduleJson || [];

  const getTrackDone = (key: string): boolean | null => {
    switch (key) {
      case 'yoga':
        return plan.yogaDone;
      case 'english':
        return plan.englishDone;
      case 'debates':
        return plan.debatesDone;
      case 'self_dev':
      case 'reading':
        return plan.selfDevDone;
      case 'screenwriting':
        return plan.scriptDone;
      default:
        return null;
    }
  };

  const getTaskTrackForSection = (key: string): TaskTrack => {
    if (key === 'yoga' || key === 'english' || key === 'debates' || key === 'self_dev' || key === 'screenwriting') {
      return key;
    }
    return 'general';
  };

  const getScheduleDisplayTitle = (rawTitle: string, track: string) => {
    const mapped = SCHEDULE_TITLE_MAP[rawTitle.trim().toLowerCase()];
    if (mapped) return mapped;
    const normalizedTrack = track === 'reading' ? 'self_dev' : track;
    if (!rawTitle.trim() && BUILTIN_ENGLISH_TITLES[normalizedTrack]) {
      return BUILTIN_ENGLISH_TITLES[normalizedTrack];
    }
    return rawTitle;
  };

  const renderSectionCard = (section: CustomSectionConfig) => {
    const title = getSectionDisplayTitle(section);
    const subtitle = getSectionDisplaySubtitle(section);
    const goalText = getSectionDisplayGoal(section);
    const done = getTrackDone(section.key);
    const taskTrack = getTaskTrackForSection(section.key);
    const canOpenWindow =
      section.key === 'yoga' ||
      section.key === 'english' ||
      section.key === 'debates' ||
      section.key === 'self_dev' ||
      section.key === 'screenwriting' ||
      section.key === 'progress';

    const descriptionText = [subtitle, goalText]
      .filter((v, idx, arr) => Boolean(v && v.trim()) && arr.indexOf(v) === idx)
      .join(' · ');

    const handleCardClick = () => {
      if (canOpenWindow) {
        onOpenTrack(
          section.key as
            | 'yoga'
            | 'english'
            | 'debates'
            | 'self_dev'
            | 'screenwriting'
            | 'progress'
        );
      } else {
        setTaskModalTrack('general');
      }
    };

    return (
      <article
        key={section.id}
        role="button"
        tabIndex={0}
        onClick={handleCardClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCardClick();
          }
        }}
        className={`group cursor-pointer select-none rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all duration-150 hover:border-slate-600 hover:bg-slate-800/80 active:scale-[0.97] active:border-emerald-500/70 active:bg-slate-800 ${
          done
            ? 'border-emerald-800/70 bg-slate-900'
            : 'border-slate-800 bg-slate-900'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100 truncate group-hover:text-white">
                {title}
              </h2>
              {done !== null ? (
                <p
                  className={`text-xs font-medium ${
                    done ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {done ? 'Done today' : 'Pending'}
                </p>
              ) : section.key === 'progress' ? (
                <p className="text-xs text-slate-400 tabular-nums">
                  {dashboard.accuracy7d}% accuracy
                </p>
              ) : (
                <p className="text-xs text-slate-400 truncate">
                  {subtitle || 'Custom'}
                </p>
              )}
            </div>

            {done !== null && (
              <button
                type="button"
                disabled={togglingTrack === section.key}
                onClick={(e) => {
                  e.stopPropagation();
                  void handleToggleTrack(section.key, !done);
                }}
                aria-label={done ? `Mark ${title} incomplete` : `Mark ${title} complete`}
                title={done ? 'Completed' : 'Mark done'}
                className={`h-8 w-8 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors ${
                  done
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:border-emerald-500 hover:text-emerald-400'
                }`}
              >
                <Check className="h-4 w-4" />
              </button>
            )}
          </div>

          {descriptionText && (
            <p className="text-xs leading-snug text-slate-300 line-clamp-2">
              {descriptionText}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800/80">
          <span className="inline-flex items-center gap-1 text-slate-400 group-hover:text-emerald-400 group-active:translate-x-0.5 transition-all">
            <ArrowRight className="h-4 w-4" />
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTaskModalTrack(taskTrack);
              }}
              aria-label={`Add task to ${title}`}
              title="Add Task"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/70 text-slate-200 hover:bg-slate-700 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setNoteDefaultTitle(section.isCustom ? title : undefined);
                setNoteModalTrack(taskTrack);
              }}
              aria-label={`Add note to ${title}`}
              title="Add Note"
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/70 text-slate-200 hover:bg-slate-700 active:scale-95"
            >
              <StickyNote className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  const dailyPct = Math.min(
    100,
    Math.round(
      (dashboard.gamification.todayCompletedCount /
        Math.max(1, dashboard.gamification.todayTargetCount)) *
        100
    )
  );

  return (
    <div className="space-y-4">
      {/* Top Summary & Row-by-Row Daily Schedule */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-400">
              {formatEnDate(dashboard.today)}
            </p>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50 tabular-nums">
              Completed {completedCount} / 5
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTaskModalTrack('general')}
              aria-label="Add Task"
              title="Add Task"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/70 text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setNoteDefaultTitle(undefined);
                setNoteModalTrack('general');
              }}
              aria-label="Add Note"
              title="Add Note"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/70 text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <StickyNote className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={openSectionsEditor}
              aria-label="Edit Sections"
              title="Edit Sections"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/70 text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <Pencil className="h-4 w-4" />
            </button>

            {onOpenDeveloperWindow && (
              <button
                type="button"
                onClick={onOpenDeveloperWindow}
                aria-label="Developer Window"
                title="Developer Window"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950/70 text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <Code2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Daily Schedule List: Row-by-row with direct checkmarks + arrow to open */}
        {schedule.length > 0 && (
          <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
            {schedule.map((item) => {
              const normalizedTrack = item.track === 'reading' ? 'self_dev' : item.track;
              const trackDone = Boolean(getTrackDone(normalizedTrack));
              const displayTitle = getScheduleDisplayTitle(item.title, normalizedTrack);
              const shortDesc = BUILTIN_ENGLISH_SUBTITLES[normalizedTrack];

              const handleScheduleOpen = () => {
                if (normalizedTrack === 'yoga') {
                  onOpenTrack('yoga');
                  return;
                }
                if (normalizedTrack === 'self_dev') {
                  onOpenTrack('self_dev');
                  return;
                }
                if (
                  normalizedTrack === 'english' ||
                  normalizedTrack === 'debates' ||
                  normalizedTrack === 'screenwriting'
                ) {
                  onOpenTrack(normalizedTrack);
                }
              };

              return (
                <div
                  key={item.id}
                  onClick={handleScheduleOpen}
                  className="cursor-pointer flex items-center justify-between gap-2.5 px-3 py-2.5 hover:bg-slate-900/70 active:bg-slate-800/70 transition-colors"
                >
                  <button
                    type="button"
                    disabled={togglingTrack === normalizedTrack}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleToggleTrack(normalizedTrack, !trackDone);
                    }}
                    aria-label={trackDone ? `Mark ${displayTitle} incomplete` : `Mark ${displayTitle} complete`}
                    className={`h-7 w-7 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors ${
                      trackDone
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-500 hover:border-emerald-500 hover:text-emerald-400'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>

                  <div className="min-w-0 flex-1 flex items-center gap-2.5 text-left">
                    <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0 w-11">
                      {item.time}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold truncate ${
                          trackDone ? 'line-through text-slate-400' : 'text-slate-100'
                        }`}
                      >
                        {displayTitle}
                      </p>
                      {shortDesc && (
                        <p className="text-xs text-slate-400 truncate">{shortDesc}</p>
                      )}
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-400 shrink-0"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Daily Activity (4 items in 1 row) & Word of the Day */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm sm:text-base font-bold text-slate-100">Daily Activity</h2>
            </div>
            <span className="text-xs font-semibold text-emerald-400 tabular-nums">
              {dailyPct}%
            </span>
          </div>

          {/* All 4 metrics strictly in 1 row */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 tabular-nums">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 sm:p-2.5 text-center">
              <Flame className="h-3.5 w-3.5 text-amber-400 mx-auto" />
              <p className="mt-1 text-sm sm:text-base font-bold text-amber-300">
                {dashboard.gamification.loginStreak}d
              </p>
              <span className="block text-[11px] text-slate-400 truncate">
                Streak
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 sm:p-2.5 text-center">
              <Zap className="h-3.5 w-3.5 text-emerald-400 mx-auto" />
              <p className="mt-1 text-sm sm:text-base font-bold text-emerald-400">
                {dashboard.gamification.points}
              </p>
              <span className="block text-[11px] text-slate-400 truncate">
                Points
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 sm:p-2.5 text-center">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-400 mx-auto" />
              <p className="mt-1 text-sm sm:text-base font-bold text-slate-100">
                {dashboard.gamification.todayCompletedCount}/{dashboard.gamification.todayTargetCount}
              </p>
              <span className="block text-[11px] text-slate-400 truncate">
                Today
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 sm:p-2.5 text-center">
              <Trophy className="h-3.5 w-3.5 text-violet-400 mx-auto" />
              <p className="mt-1 text-sm sm:text-base font-bold text-slate-100">
                {dashboard.gamification.totalCompletedCount}
              </p>
              <span className="block text-[11px] text-slate-400 truncate">
                Total
              </span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${dailyPct}%` }}
            />
          </div>
        </div>

        {/* Word of the Day Card */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-col justify-between space-y-3">
          {dashboard.wordOfTheDay ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 tabular-nums">
                    Word of the Day · Reps: {dashboard.wordOfTheDay.repetitionCount ?? 0}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(
                        dashboard.wordOfTheDay!.en,
                        dashboard.user.accent,
                        dashboard.wordOfTheDay!.audioUrl
                      )
                    }
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
                    aria-label="Speak word of the day"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <h3 className="mt-1.5 text-base sm:text-lg font-bold text-slate-50 break-words">
                  {dashboard.wordOfTheDay.en}
                </h3>
                <p className="mt-0.5 font-mono-script text-xs text-emerald-400">
                  {dashboard.wordOfTheDay.ipa || 'No IPA'}
                  {dashboard.wordOfTheDay.partOfSpeech && (
                    <span className="font-sans text-[11px] text-slate-400">
                      {' '}· {dashboard.wordOfTheDay.partOfSpeech}
                    </span>
                  )}
                </p>

                {showDayCardBack ? (
                  <div className="mt-2.5 rounded-xl border border-emerald-900/60 bg-slate-950/70 p-3 space-y-1.5 text-xs">
                    <p className="text-sm font-semibold text-slate-100">
                      {dashboard.wordOfTheDay.uk}
                    </p>
                    {dashboard.wordOfTheDay.usageUk && (
                      <p className="text-slate-300">
                        <strong>Usage:</strong> {dashboard.wordOfTheDay.usageUk}
                      </p>
                    )}
                    {dashboard.wordOfTheDay.synonyms && dashboard.wordOfTheDay.synonyms.length > 0 && (
                      <p className="text-slate-300">
                        <strong>Synonyms:</strong>{' '}
                        {dashboard.wordOfTheDay.synonyms.map((s) => s.synonymEn).join(', ')}
                      </p>
                    )}
                    {dashboard.wordOfTheDay.antonymsJson && dashboard.wordOfTheDay.antonymsJson.length > 0 && (
                      <p className="text-slate-300">
                        <strong>Antonyms:</strong> {dashboard.wordOfTheDay.antonymsJson.join(', ')}
                      </p>
                    )}
                    {dashboard.wordOfTheDay.examplesJson?.[0] && (
                      <p className="text-slate-400 italic">
                        “{dashboard.wordOfTheDay.examplesJson[0].en}”
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-slate-400">
                    Recall meaning & context before revealing.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDayCardBack((prev) => !prev)}
                  className="min-h-[36px] rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  {showDayCardBack ? 'Hide' : 'Reveal'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTrack('english', 'words_practice')}
                  className="min-h-[36px] rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-900 hover:bg-white"
                >
                  Practice
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Word of the Day</h3>
                <p className="mt-1.5 text-xs text-slate-400">
                  Add words to your dictionary to start practicing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenTrack('english', 'daily')}
                className="min-h-[36px] rounded-xl bg-slate-100 px-4 text-xs font-semibold text-slate-900"
              >
                Open English
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Personal Tasks — Title-only clickable rows + Task Detail Modal */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-100">Tasks</h2>
          </div>

          <button
            type="button"
            onClick={() => setTaskModalTrack('general')}
            aria-label="Add Task"
            title="Add Task"
            className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-900 hover:bg-white"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTaskFilterMode('date');
              setSelectedDate(dashboard.today);
            }}
            className={`min-h-[32px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              taskFilterMode === 'date' && selectedDate === dashboard.today
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              setTaskFilterMode('date');
              setSelectedDate(tomorrowDate);
            }}
            className={`min-h-[32px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              taskFilterMode === 'date' && selectedDate === tomorrowDate
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            Tomorrow
          </button>
          <button
            type="button"
            onClick={() => setTaskFilterMode('all_open')}
            className={`min-h-[32px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
              taskFilterMode === 'all_open'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            Open ({(dashboard.tasks || []).filter((t) => !t.completed).length})
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setTaskFilterMode('date');
            }}
            aria-label="Select task date"
            className="min-h-[32px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-200 tabular-nums"
          />
        </div>

        {visibleTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
            No tasks for this date.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {visibleTasks.map((task) => {
              const overdue = isDeadlineOverdue(task);
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleTask(task)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      task.completed
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-600 bg-slate-900'
                    }`}
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {task.completed && <Check className="h-3 w-3" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedTask(task)}
                    className="min-w-0 flex-1 text-left py-0.5"
                  >
                    <p
                      className={`text-xs font-medium truncate ${
                        task.completed
                          ? 'line-through text-slate-500'
                          : overdue
                            ? 'text-rose-300'
                            : 'text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                  </button>

                  {overdue && (
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Track Cards Grid — 2 per row with title, description, checkmark, open arrow, + Task & Note */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {visibleSections.map((sec) => renderSectionCard(sec))}
      </section>

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-emerald-400">
                  {TRACK_LABELS[selectedTask.track] || selectedTask.track}
                </span>
                <h3
                  className={`text-base font-bold mt-0.5 break-words ${
                    selectedTask.completed ? 'line-through text-slate-400' : 'text-slate-50'
                  }`}
                >
                  {selectedTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 text-xs tabular-nums">
              <p className="text-slate-300">
                <span className="text-slate-500">Scheduled:</span> {selectedTask.scheduledDate}
              </p>
              <p
                className={
                  isDeadlineOverdue(selectedTask) ? 'text-rose-400 font-semibold' : 'text-amber-300'
                }
              >
                <span className="text-slate-500 font-normal">Deadline:</span>{' '}
                {formatDeadline(selectedTask.deadlineAt)}
              </p>
              {selectedTask.note && (
                <p className="text-slate-300 pt-1 border-t border-slate-800 whitespace-pre-wrap">
                  {selectedTask.note}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleTask(selectedTask)}
                className={`flex-1 min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors ${
                  selectedTask.completed
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-emerald-700 text-white hover:bg-emerald-600'
                }`}
              >
                {selectedTask.completed ? 'Reopen' : 'Complete'}
              </button>

              {selectedTask.track !== 'general' && (
                <button
                  type="button"
                  onClick={() => {
                    const tr = selectedTask.track;
                    setSelectedTask(null);
                    if (
                      tr === 'yoga' ||
                      tr === 'english' ||
                      tr === 'debates' ||
                      tr === 'self_dev' ||
                      tr === 'screenwriting'
                    ) {
                      onOpenTrack(tr);
                    }
                  }}
                  className="min-h-[40px] rounded-xl border border-slate-700 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  Open Track
                </button>
              )}

              <button
                type="button"
                onClick={() => handleDeleteTask(selectedTask.id)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-rose-900/60 bg-rose-950/30 text-rose-400 hover:bg-rose-950/60"
                aria-label="Delete task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Sections Modal */}
      {showSectionsModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-50">Edit Sections</h2>
                <p className="text-xs text-slate-400">
                  Rename, hide, or add your own custom sections.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSectionsModal(false)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {sectionsDraft.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-400">
                      {sec.isCustom ? 'Custom Section' : `Core · ${sec.key}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSectionsDraft((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, visible: item.visible === false ? true : false } : item
                            )
                          )
                        }
                        className={`min-h-[32px] inline-flex items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium ${
                          sec.visible !== false
                            ? 'border-emerald-700/60 text-emerald-300 bg-emerald-950/30'
                            : 'border-slate-700 text-slate-400 bg-slate-900'
                        }`}
                      >
                        {sec.visible !== false ? (
                          <>
                            <Eye className="h-3 w-3" />
                            Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Hidden
                          </>
                        )}
                      </button>
                      {sec.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            setSectionsDraft((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border border-slate-700 text-rose-400 hover:bg-rose-950/40"
                          aria-label="Delete section"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Title</label>
                      <input
                        value={sec.title}
                        onChange={(e) =>
                          setSectionsDraft((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                        className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Subtitle</label>
                      <input
                        value={sec.subtitle}
                        onChange={(e) =>
                          setSectionsDraft((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, subtitle: e.target.value } : item))
                          )
                        }
                        className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Goal</label>
                    <input
                      value={sec.goalText}
                      onChange={(e) =>
                        setSectionsDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, goalText: e.target.value } : item))
                        )
                      }
                      className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-200"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-slate-200">+ Add Custom Section</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder="Title (e.g., Reading, Vocal)"
                  className="min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100"
                />
                <input
                  value={newSectionSubtitle}
                  onChange={(e) => setNewSectionSubtitle(e.target.value)}
                  placeholder="Subtitle (e.g., 20 min evening)"
                  className="min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={newSectionGoal}
                  onChange={(e) => setNewSectionGoal(e.target.value)}
                  placeholder="Section goal..."
                  className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddCustomSection}
                  className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600 px-3.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/40 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Section
                </button>
              </div>
            </div>

            {sectionsError && <p className="text-xs text-rose-400">{sectionsError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() =>
                  setSectionsDraft(
                    DEFAULT_CUSTOM_SECTIONS.map((s) => ({
                      ...s,
                      title: getSectionDisplayTitle(s),
                    }))
                  )
                }
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSectionsModal(false)}
                  className="min-h-[38px] rounded-xl border border-slate-700 px-3.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={sectionsSaving}
                  onClick={handleSaveSections}
                  className="min-h-[38px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                >
                  {sectionsSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {taskModalTrack && (
        <QuickTaskModal
          defaultDate={selectedDate}
          defaultTrack={taskModalTrack}
          onClose={() => setTaskModalTrack(null)}
          onSaved={onRefresh}
        />
      )}

      {noteModalTrack && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack={noteModalTrack}
          defaultTitle={noteDefaultTitle}
          onClose={() => {
            setNoteModalTrack(null);
            setNoteDefaultTitle(undefined);
          }}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
