import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import type {
  DashboardResponse,
  ScreenplayAnalysisNoteItem,
  ScreenwritingDayRecord,
  StoryIdeaItem,
} from '../types/app.ts';
import {
  type RecommendedFilmItem,
  UNIVERSAL_SCREENPLAY_QUESTIONS,
} from '../data/curriculumData.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import screenwritingDeskImg from '../assets/images/screenwriting_desk_scene_1796024926844.jpg';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Edit3,
  Feather,
  FileText,
  Film,
  Lightbulb,
  Minus,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface ScreenwritingWorkspaceProps {
  dashboard: DashboardResponse;
  onBack?: () => void;
  onRefresh: () => void;
}

interface ScreenwritingResponse {
  recommendedFilms: RecommendedFilmItem[];
  watchedFilms: string[];
  analysisNotes: ScreenplayAnalysisNoteItem[];
  storyIdeas: StoryIdeaItem[];
  todayChecklist: {
    date: string;
    didWriteToday: boolean;
    analyzedAndRead: boolean;
    pagesWritten: number;
    scriptDone: boolean;
  };
}

interface DailyBlocksResponse {
  today: string;
  current: ScreenwritingDayRecord;
  previousDayPlan: { date: string; text: string; plannedPages?: number } | null;
  history: ScreenwritingDayRecord[];
}

const QUESTION_EN: Record<string, { label: string; placeholder: string }> = {
  goal: {
    label: '1. What does the protagonist want (overall or in key scene)?',
    placeholder: 'E.g. seeks recognition without losing control of the truth...',
  },
  obstacle: {
    label: '2. What stands in the way (external obstacle & internal resistance)?',
    placeholder: 'E.g. antagonist pressure or fear of revealing weakness...',
  },
  shift: {
    label: '3. Where does the power balance shift or turn?',
    placeholder: 'E.g. after which line or beat does control flip...',
  },
  subtext: {
    label: '4. What works through subtext, props, or visual action?',
    placeholder: 'E.g. pauses, objects in frame, contrast between words & action...',
  },
  technique: {
    label: '5. Which craft technique am I stealing for my own toolkit?',
    placeholder: 'E.g. delayed reveal, scene rhythm shift, setup & payoff...',
  },
  insights: {
    label: '6. Core takeaways for my own script',
    placeholder: 'Key lesson to apply directly to my next 5 pages...',
  },
};

const IDEA_STATUSES = [
  { value: 'нова', label: 'New' },
  { value: 'в розробці', label: 'In Progress' },
  { value: 'синопсис', label: 'Synopsis' },
  { value: 'у сценарії', label: 'In Script' },
];

export const ScreenwritingWorkspace: React.FC<ScreenwritingWorkspaceProps> = ({
  dashboard,
  onBack,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'my_work' | 'breakdown' | 'ideas'>('my_work');
  const [data, setData] = useState<ScreenwritingResponse | null>(null);
  const [togglingDone, setTogglingDone] = useState(false);

  // My Work Daily State
  const [pagesWrittenToday, setPagesWrittenToday] = useState<number>(0);
  const [plannedPagesTomorrow, setPlannedPagesTomorrow] = useState<number>(5);
  const [yesterdayPlanStatus, setYesterdayPlanStatus] = useState<'pending' | 'partial' | 'done'>('pending');
  const [sceneTurnNote, setSceneTurnNote] = useState('');
  const [workedWell, setWorkedWell] = useState('');
  const [didNotWork, setDidNotWork] = useState('');
  const [analysisText, setAnalysisText] = useState('');
  const [nextDayPlanText, setNextDayPlanText] = useState('');
  const [previousDayPlan, setPreviousDayPlan] = useState<{
    date: string;
    text: string;
    plannedPages?: number;
  } | null>(null);
  const [dailyHistory, setDailyHistory] = useState<ScreenwritingDayRecord[]>([]);
  const [savingWork, setSavingWork] = useState(false);
  const [workFeedback, setWorkFeedback] = useState<string | null>(null);

  // Film Breakdown Form
  const [filmTitle, setFilmTitle] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [keyTakeaway, setKeyTakeaway] = useState('');
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [analysisFeedback, setAnalysisFeedback] = useState<string | null>(null);

  // Watched films toggle
  const [watchingFilm, setWatchingFilm] = useState<string | null>(null);
  const [showWatchedList, setShowWatchedList] = useState(false);

  // Story Ideas CRUD
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaShortPlot, setIdeaShortPlot] = useState('');
  const [ideaGenre, setIdeaGenre] = useState('');
  const [ideaNotes, setIdeaNotes] = useState('');
  const [ideaStatus, setIdeaStatus] = useState('нова');
  const [editingIdeaId, setEditingIdeaId] = useState<number | null>(null);
  const [savingIdea, setSavingIdea] = useState(false);
  const [ideaFeedback, setIdeaFeedback] = useState<string | null>(null);

  // Quick Modals
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const loadData = async () => {
    const [res, blocks] = await Promise.all([
      apiFetch<ScreenwritingResponse>('/api/screenwriting'),
      apiFetch<DailyBlocksResponse>('/api/screenwriting/daily-blocks'),
    ]);
    setData(res);
    setPagesWrittenToday(blocks.current?.pagesWritten ?? res.todayChecklist?.pagesWritten ?? 0);
    setPlannedPagesTomorrow(blocks.current?.plannedPages ?? 5);
    setYesterdayPlanStatus(blocks.current?.yesterdayPlanStatus || 'pending');
    setSceneTurnNote(blocks.current?.sceneTurnNote || blocks.current?.result || '');
    setWorkedWell(blocks.current?.workedWell || '');
    setDidNotWork(blocks.current?.didNotWork || '');
    setAnalysisText(blocks.current?.analysis || '');
    setNextDayPlanText(blocks.current?.nextDayPlan || '');
    setPreviousDayPlan(blocks.previousDayPlan || null);
    setDailyHistory(blocks.history || []);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const doneToday = dashboard.todayPlan.scriptDone;

  const handleToggleDone = async () => {
    setTogglingDone(true);
    try {
      await apiFetch('/api/track/toggle', {
        method: 'POST',
        body: JSON.stringify({ track: 'screenwriting', done: !doneToday }),
      });
      await loadData();
      onRefresh();
    } finally {
      setTogglingDone(false);
    }
  };

  const handleUpdateYesterdayPlanStatus = async (status: 'pending' | 'partial' | 'done') => {
    setYesterdayPlanStatus(status);
    try {
      await apiFetch('/api/screenwriting/daily-blocks', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          yesterdayPlanStatus: status,
        }),
      });
      setWorkFeedback(
        status === 'done'
          ? 'Yesterday’s plan marked Done.'
          : status === 'partial'
            ? 'Yesterday’s plan marked Partial.'
            : 'Yesterday’s plan marked To Do.'
      );
      await loadData();
      onRefresh();
    } catch (err: unknown) {
      setWorkFeedback(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleSaveWork = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingWork(true);
    setWorkFeedback(null);
    try {
      await apiFetch('/api/screenwriting/daily-blocks', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          pagesWritten: pagesWrittenToday,
          plannedPages: plannedPagesTomorrow,
          yesterdayPlanStatus,
          sceneTurnNote,
          workedWell,
          didNotWork,
          analysis: analysisText,
          result: sceneTurnNote,
          nextDayPlan: nextDayPlanText,
        }),
      });
      setWorkFeedback('Saved. Tomorrow’s plan is queued for your next session.');
      await loadData();
      onRefresh();
    } catch (err: unknown) {
      setWorkFeedback(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSavingWork(false);
    }
  };

  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-xs text-slate-400">
        Loading screenwriting workspace...
      </div>
    );
  }

  const handleSaveAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFilm = filmTitle.trim();
    const hasAnyAnswer = Object.values(answers).some((v) => String(v || '').trim().length > 0);
    if (!cleanFilm || (!hasAnyAnswer && !keyTakeaway.trim())) {
      setAnalysisFeedback('Enter a film title and at least one answer or takeaway.');
      return;
    }

    setSavingAnalysis(true);
    setAnalysisFeedback(null);
    try {
      const observations = UNIVERSAL_SCREENPLAY_QUESTIONS.map((q) => {
        const val = (answers[q.key] || '').trim();
        const label = QUESTION_EN[q.key]?.label || q.labelUk;
        return val ? `${label}\n${val}` : '';
      })
        .filter(Boolean)
        .join('\n\n');

      await apiFetch('/api/screenwriting/analysis-note', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          filmTitle: cleanFilm,
          answersJson: answers,
          observations,
          keyTakeaway: keyTakeaway.trim() || null,
          pagesWritten: pagesWrittenToday,
          didWriteToday: pagesWrittenToday > 0,
          analyzedAndRead: true,
        }),
      });

      setFilmTitle('');
      setAnswers({});
      setKeyTakeaway('');
      setAnalysisFeedback('Breakdown & takeaways saved.');
      await loadData();
      onRefresh();
    } catch (err: unknown) {
      setAnalysisFeedback(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSavingAnalysis(false);
    }
  };

  const handleDeleteAnalysis = async (id: number) => {
    await apiFetch(`/api/screenwriting/analysis-note/${id}`, { method: 'DELETE' });
    await loadData();
    onRefresh();
  };

  const handleMarkFilmWatched = async (film: RecommendedFilmItem) => {
    setWatchingFilm(film.id);
    try {
      const res = await apiFetch<{ watchedFilms: string[]; recommendedFilms: RecommendedFilmItem[] }>(
        '/api/screenwriting/watch-film',
        {
          method: 'POST',
          body: JSON.stringify({ filmTitle: film.title }),
        }
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              watchedFilms: res.watchedFilms,
              recommendedFilms: res.recommendedFilms,
            }
          : prev
      );
      setFilmTitle(film.title);
      setAnalysisFeedback(`Marked "${film.title}" watched & loaded into form.`);
    } finally {
      setWatchingFilm(null);
    }
  };

  const handleSaveIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaTitle.trim() || !ideaShortPlot.trim()) {
      setIdeaFeedback('Enter an idea title and logline.');
      return;
    }
    setSavingIdea(true);
    setIdeaFeedback(null);
    try {
      if (editingIdeaId !== null) {
        await apiFetch(`/api/story-ideas/${editingIdeaId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: ideaTitle.trim(),
            shortPlot: ideaShortPlot.trim(),
            genreOrFormat: ideaGenre.trim() || null,
            notes: ideaNotes.trim() || null,
            status: ideaStatus,
          }),
        });
        setIdeaFeedback('Idea updated.');
      } else {
        await apiFetch('/api/story-ideas', {
          method: 'POST',
          body: JSON.stringify({
            title: ideaTitle.trim(),
            shortPlot: ideaShortPlot.trim(),
            genreOrFormat: ideaGenre.trim() || null,
            notes: ideaNotes.trim() || null,
            status: ideaStatus,
          }),
        });
        setIdeaFeedback('Idea added to your story bank.');
      }
      setEditingIdeaId(null);
      setIdeaTitle('');
      setIdeaShortPlot('');
      setIdeaGenre('');
      setIdeaNotes('');
      setIdeaStatus('нова');
      await loadData();
    } catch (err: unknown) {
      setIdeaFeedback(err instanceof Error ? err.message : 'Failed to save idea');
    } finally {
      setSavingIdea(false);
    }
  };

  const handleStartEditIdea = (idea: StoryIdeaItem) => {
    setEditingIdeaId(idea.id);
    setIdeaTitle(idea.title);
    setIdeaShortPlot(idea.shortPlot);
    setIdeaGenre(idea.genreOrFormat || '');
    setIdeaNotes(idea.notes || '');
    setIdeaStatus(idea.status || 'нова');
    setIdeaFeedback(null);
  };

  const handleUpdateIdeaStatus = async (ideaId: number, status: string) => {
    await apiFetch(`/api/story-ideas/${ideaId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const handleDeleteIdea = async (ideaId: number) => {
    await apiFetch(`/api/story-ideas/${ideaId}`, { method: 'DELETE' });
    if (editingIdeaId === ideaId) {
      setEditingIdeaId(null);
      setIdeaTitle('');
      setIdeaShortPlot('');
      setIdeaGenre('');
      setIdeaNotes('');
    }
    await loadData();
  };

  const savedTodayRecord = dailyHistory.find((item) => item.date === dashboard.today);

  return (
    <div className="space-y-4">
      {/* Header: Title + Big Round Checkmark + Task(+) + Note */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-50 truncate">
              Screenwriting
            </h1>
            <p className="text-xs text-slate-400 tabular-nums">
              {doneToday ? 'Done' : 'Pending'} · {pagesWrittenToday}p today
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleDone}
            disabled={togglingDone}
            aria-label={doneToday ? 'Completed' : 'Complete'}
            title={doneToday ? 'Completed' : 'Complete'}
            className={`h-10 w-10 inline-flex items-center justify-center rounded-full border transition-colors ${
              doneToday
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-emerald-500 hover:text-emerald-400'
            }`}
          >
            <Check className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowTaskModal(true)}
            aria-label="Add Screenwriting Task"
            title="Add Task"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowNoteModal(true)}
            aria-label="Add Screenwriting Note"
            title="Add Note"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <FileText className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Tabs strictly in 1 row */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('my_work')}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'my_work'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <PenLine className="h-4 w-4 shrink-0" />
          <span>My Work</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('breakdown')}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'breakdown'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Film className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">Breakdown ({data.analysisNotes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ideas')}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'ideas'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Lightbulb className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">Ideas ({data.storyIdeas.length})</span>
        </button>
      </div>

      {/* TAB 1: MY WORK (Pages Written + Yesterday Plan Carryover + Focused Self-Analysis + Tomorrow Plan) */}
      {activeTab === 'my_work' && (
        <div className="space-y-4">
          {/* Yesterday's Plan Carryover (auto-saves checkmarks) */}
          {previousDayPlan && (
            <div className="rounded-2xl border border-amber-800/60 bg-amber-950/25 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 tabular-nums">
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Yesterday’s Plan ({previousDayPlan.date})</span>
                  {previousDayPlan.plannedPages ? (
                    <span className="text-amber-200/80">· Target: {previousDayPlan.plannedPages}p</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  {(['pending', 'partial', 'done'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleUpdateYesterdayPlanStatus(status)}
                      className={`min-h-[28px] rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                        yesterdayPlanStatus === status
                          ? status === 'done'
                            ? 'bg-emerald-700 text-white'
                            : status === 'partial'
                              ? 'bg-amber-600 text-white'
                              : 'bg-slate-700 text-white'
                          : 'bg-slate-900/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {status === 'pending' ? 'To Do' : status === 'partial' ? 'Partial' : 'Done ✓'}
                    </button>
                  ))}
                </div>
              </div>
              <p
                className={`text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                  yesterdayPlanStatus === 'done' ? 'line-through text-amber-200/60' : 'text-amber-100'
                }`}
              >
                {previousDayPlan.text}
              </p>
            </div>
          )}

          <form onSubmit={handleSaveWork} className="space-y-4">
            {/* Pages Actually Written Today */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-100">Pages Written Today</h2>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {pagesWrittenToday >= 5
                    ? 'Daily 5+ page target reached'
                    : `${Math.max(0, 5 - pagesWrittenToday)} pages left to 5p target`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPagesWrittenToday((p) => Math.max(0, p - 1))}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                  aria-label="Decrease pages"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={pagesWrittenToday}
                  onChange={(e) => setPagesWrittenToday(Math.max(0, Number(e.target.value) || 0))}
                  className="w-16 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 text-center text-sm font-bold text-slate-100 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setPagesWrittenToday((p) => p + 1)}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                  aria-label="Increase pages"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Sharp Daily Self-Analysis Prompts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <PenLine className="h-4 w-4 text-emerald-400 shrink-0" />
                  <h2 className="text-sm font-bold text-slate-100">Craft Check on Today’s Pages</h2>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Scene Turn &amp; Conflict (what changed &amp; what resisted?)
                  </label>
                  <textarea
                    rows={3}
                    value={sceneTurnNote}
                    onChange={(e) => setSceneTurnNote(e.target.value)}
                    placeholder="What shift happened in the scene(s) you wrote today?"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-300 mb-1">
                    What Worked (strongest beat, line, or visual action)
                  </label>
                  <textarea
                    rows={2}
                    value={workedWell}
                    onChange={(e) => setWorkedWell(e.target.value)}
                    placeholder="Why did that moment land?"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-amber-300 mb-1">
                    Needs Rewrite (where pacing, subtext, or stakes dragged)
                  </label>
                  <textarea
                    rows={2}
                    value={didNotWork}
                    onChange={(e) => setDidNotWork(e.target.value)}
                    placeholder="What feels flat, on-the-nose, or unclear?"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-amber-400 shrink-0" />
                    <h2 className="text-sm sm:text-base font-bold text-slate-100">For Tomorrow &amp; Reading</h2>
                  </div>
                  {savedTodayRecord?.nextDayPlan?.trim() && (
                    <span className="text-xs font-semibold text-emerald-400">
                      Saved for tomorrow
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-300">
                      Plan for Tomorrow (appears at top tomorrow)
                    </label>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                      <span>Target pages:</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={plannedPagesTomorrow}
                        onChange={(e) => setPlannedPagesTomorrow(Math.max(1, Number(e.target.value) || 5))}
                        className="w-12 min-h-[28px] rounded-lg border border-slate-700 bg-slate-950 text-center text-xs font-semibold text-slate-100"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={nextDayPlanText}
                    onChange={(e) => setNextDayPlanText(e.target.value)}
                    placeholder="What will you write or fix tomorrow? E.g. Draft confrontation in Act 2 scene 14..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="flex-1 flex flex-col">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Scripts Studied Today (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={analysisText}
                    onChange={(e) => setAnalysisText(e.target.value)}
                    placeholder="Notes from scripts you read or watched today..."
                    className="w-full flex-1 rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>
              </section>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
              <div className="text-xs text-slate-400 tabular-nums">
                Date: <strong className="text-slate-200">{dashboard.today}</strong>
                {workFeedback && (
                  <span className="ml-2 font-semibold text-emerald-400">{workFeedback}</span>
                )}
              </div>
              <button
                type="submit"
                disabled={savingWork}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {savingWork ? 'Saving...' : 'Save Today’s Work'}
              </button>
            </div>
          </form>

          {dailyHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Recent Logs ({dailyHistory.length})
              </h3>
              <div className="space-y-2">
                {dailyHistory.slice(0, 7).map((item) => (
                  <div
                    key={item.date}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <p className="font-semibold text-emerald-400">{item.date}</p>
                      {typeof item.pagesWritten === 'number' && (
                        <span className="text-[11px] text-slate-300 font-semibold">
                          {item.pagesWritten} pages
                        </span>
                      )}
                    </div>
                    {(item.sceneTurnNote || item.result) && (
                      <p className="text-slate-200">
                        <strong className="text-slate-400">Turn:</strong> {item.sceneTurnNote || item.result}
                      </p>
                    )}
                    {item.workedWell && (
                      <p className="text-emerald-200/90">
                        <strong className="text-emerald-400">Worked:</strong> {item.workedWell}
                      </p>
                    )}
                    {item.didNotWork && (
                      <p className="text-amber-200/90">
                        <strong className="text-amber-400">Rewrite:</strong> {item.didNotWork}
                      </p>
                    )}
                    {item.analysis && (
                      <p className="text-slate-300">
                        <strong className="text-slate-400">Studied:</strong> {item.analysis}
                      </p>
                    )}
                    {item.nextDayPlan && (
                      <p className="text-sky-200/90">
                        <strong className="text-sky-400">Next Plan:</strong> {item.nextDayPlan}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FILM & SCRIPT BREAKDOWN */}
      {activeTab === 'breakdown' && (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl border border-slate-800">
            <img
              src={screenwritingDeskImg}
              alt="Screenwriting desk"
              referrerPolicy="no-referrer"
              className="h-28 sm:h-36 w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent flex flex-col justify-end p-4">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Film & Script Breakdown
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-4">
              <form
                onSubmit={handleSaveAnalysis}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3"
              >
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Analyze a Film or Script</h2>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Use the same structural lens across every film you study.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Film or Series Title *
                  </label>
                  <input
                    value={filmTitle}
                    onChange={(e) => setFilmTitle(e.target.value)}
                    placeholder="E.g. Inception, Nightcrawler, Tár, or pick from sidebar..."
                    className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-2.5 pt-1">
                  {UNIVERSAL_SCREENPLAY_QUESTIONS.map((q) => {
                    const qEn = QUESTION_EN[q.key];
                    return (
                      <div key={q.key}>
                        <label className="block text-[11px] font-semibold text-slate-200 mb-1">
                          {qEn ? qEn.label : q.labelUk}
                        </label>
                        <textarea
                          rows={2}
                          value={answers[q.key] || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                          }
                          placeholder={qEn ? qEn.placeholder : q.placeholderUk}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                        />
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Key Takeaway (optional)
                  </label>
                  <input
                    value={keyTakeaway}
                    onChange={(e) => setKeyTakeaway(e.target.value)}
                    placeholder="Main craft lesson to apply..."
                    className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                {analysisFeedback && (
                  <p className="text-xs font-medium text-emerald-400">{analysisFeedback}</p>
                )}

                <button
                  type="submit"
                  disabled={savingAnalysis}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {savingAnalysis ? 'Saving...' : 'Save Breakdown'}
                </button>
              </form>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-100">
                  Saved Breakdowns ({data.analysisNotes.length})
                </h3>
                {data.analysisNotes.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No breakdowns yet. Log your first film above.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.analysisNotes.map((note) => {
                      const hasStructuredAnswers =
                        note.answersJson &&
                        Object.values(note.answersJson).some((v) => String(v || '').trim());

                      return (
                        <article
                          key={note.id}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-[11px] text-slate-400 tabular-nums">
                                {note.date}
                                {typeof note.pagesWritten === 'number' && note.pagesWritten > 0
                                  ? ` · ${note.pagesWritten}p`
                                  : ''}
                              </p>
                              <h4 className="mt-0.5 text-sm font-bold text-slate-100">
                                {note.filmTitle}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteAnalysis(note.id)}
                              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400"
                              aria-label="Delete breakdown"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {hasStructuredAnswers ? (
                            <div className="space-y-1.5 pt-1">
                              {UNIVERSAL_SCREENPLAY_QUESTIONS.map((q) => {
                                const ans = note.answersJson?.[q.key]?.trim();
                                if (!ans) return null;
                                const qEn = QUESTION_EN[q.key];
                                return (
                                  <div key={q.key} className="text-xs space-y-0.5">
                                    <p className="font-semibold text-slate-400">
                                      {qEn ? qEn.label : q.labelUk}
                                    </p>
                                    <p className="text-slate-200 whitespace-pre-wrap">{ans}</p>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap">
                              {note.observations}
                            </p>
                          )}

                          {note.keyTakeaway && (
                            <p className="pt-1 text-xs font-semibold text-emerald-400">
                              Takeaway: {note.keyTakeaway}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Sidebar: Watchlist */}
            <aside className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    Watchlist
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Tap Watched to rotate in a new title and prefill the form.
                  </p>
                </div>

                {data.recommendedFilms.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    All recommended films watched. Enter custom titles on the left.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {data.recommendedFilms.map((film) => (
                      <li
                        key={film.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex flex-col gap-2"
                      >
                        <div>
                          <p className="text-xs sm:text-sm font-semibold text-slate-100">
                            {film.title}
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {film.year} · {film.genre}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={watchingFilm === film.id}
                            onClick={() => handleMarkFilmWatched(film)}
                            className="min-h-[34px] flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {watchingFilm === film.id ? 'Updating...' : 'Watched'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setFilmTitle(film.title)}
                            className="min-h-[34px] inline-flex items-center justify-center rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800"
                          >
                            Analyze
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {data.watchedFilms.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-800 space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowWatchedList((v) => !v)}
                      className="text-xs font-semibold text-slate-400 hover:text-slate-200 tabular-nums"
                    >
                      {showWatchedList
                        ? `Hide watched (${data.watchedFilms.length})`
                        : `Show watched (${data.watchedFilms.length})`}
                    </button>
                    {showWatchedList && (
                      <ul className="space-y-1 text-xs text-slate-400">
                        {data.watchedFilms.map((wf) => (
                          <li key={wf} className="flex items-center justify-between gap-2">
                            <span className="truncate">{wf}</span>
                            <button
                              type="button"
                              onClick={() => setFilmTitle(wf)}
                              className="text-emerald-400 hover:underline shrink-0"
                            >
                              Analyze
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 3: IDEAS */}
      {activeTab === 'ideas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleSaveIdea}
            className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Feather className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-slate-100">
                  {editingIdeaId !== null ? 'Edit Idea' : 'New Story Idea'}
                </h2>
              </div>
              {editingIdeaId !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingIdeaId(null);
                    setIdeaTitle('');
                    setIdeaShortPlot('');
                    setIdeaGenre('');
                    setIdeaNotes('');
                    setIdeaStatus('нова');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Project Title *
              </label>
              <input
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                placeholder="E.g. Night Shift at the Archive"
                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Genre / Format
                </label>
                <input
                  value={ideaGenre}
                  onChange={(e) => setIdeaGenre(e.target.value)}
                  placeholder="Feature, thriller, series..."
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Status</label>
                <select
                  value={ideaStatus}
                  onChange={(e) => setIdeaStatus(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
                >
                  {IDEA_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Logline / Short Plot *
              </label>
              <textarea
                rows={4}
                value={ideaShortPlot}
                onChange={(e) => setIdeaShortPlot(e.target.value)}
                placeholder="Who is the protagonist, what do they want, and what goes wrong?"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Extra Notes (scenes, lines, characters)
              </label>
              <textarea
                rows={3}
                value={ideaNotes}
                onChange={(e) => setIdeaNotes(e.target.value)}
                placeholder="Turning points, motifs, key dialogue..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100"
              />
            </div>

            {ideaFeedback && (
              <p className="text-xs font-medium text-emerald-400">{ideaFeedback}</p>
            )}

            <button
              type="submit"
              disabled={savingIdea}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingIdea
                ? 'Saving...'
                : editingIdeaId !== null
                  ? 'Update Idea'
                  : 'Save Idea'}
            </button>
          </form>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-100 tabular-nums">
                Story Bank ({data.storyIdeas.length})
              </h2>

              {data.storyIdeas.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-400">
                  Save loglines, scenes, and future script concepts here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.storyIdeas.map((idea) => (
                    <article
                      key={idea.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-100">{idea.title}</h3>
                          <p className="text-[11px] text-slate-400">
                            {idea.genreOrFormat ? `${idea.genreOrFormat} · ` : ''}
                            {IDEA_STATUSES.find((s) => s.value === idea.status)?.label || idea.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={idea.status}
                            onChange={(e) => handleUpdateIdeaStatus(idea.id, e.target.value)}
                            aria-label="Idea status"
                            className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-900 px-2 text-[11px] text-slate-200"
                          >
                            {IDEA_STATUSES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleStartEditIdea(idea)}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
                            aria-label="Edit idea"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIdea(idea.id)}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border border-slate-700 text-rose-400 hover:bg-rose-950/40"
                            aria-label="Delete idea"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {idea.shortPlot}
                      </p>

                      {idea.notes && (
                        <p className="text-[11px] text-slate-400 whitespace-pre-wrap border-t border-slate-800 pt-1.5">
                          Notes: {idea.notes}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="screenwriting"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="screenwriting"
          defaultTitle={filmTitle.trim() ? `Script: ${filmTitle.trim()}` : 'Screenwriting'}
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
