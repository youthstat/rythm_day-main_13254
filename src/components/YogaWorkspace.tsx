import React, { useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import type { DashboardResponse } from '../types/app.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import { ArrowLeft, Check, FileText, Flame, Plus } from 'lucide-react';

interface YogaWorkspaceProps {
  dashboard: DashboardResponse;
  onBack: () => void;
  onRefresh: () => void;
}

export const YogaWorkspace: React.FC<YogaWorkspaceProps> = ({
  dashboard,
  onBack,
  onRefresh,
}) => {
  const [toggling, setToggling] = useState(false);
  const [sessionNote, setSessionNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const doneToday = dashboard.todayPlan.yogaDone;

  const handleToggleDone = async () => {
    setToggling(true);
    setFeedback(null);
    try {
      await apiFetch('/api/yoga/toggle', {
        method: 'POST',
        body: JSON.stringify({ done: !doneToday }),
      });
      onRefresh();
    } finally {
      setToggling(false);
    }
  };

  const handleSaveSessionNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionNote.trim()) return;
    setSavingNote(true);
    setFeedback(null);
    try {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          category: 'yoga',
          type: 'text',
          title: `Yoga · ${dashboard.today}`,
          content: sessionNote.trim(),
        }),
      });
      if (!doneToday) {
        await apiFetch('/api/yoga/toggle', {
          method: 'POST',
          body: JSON.stringify({ done: true }),
        });
      }
      setSessionNote('');
      setFeedback('Session note saved to Notes.');
      onRefresh();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-50 truncate">
              Yoga · {dashboard.user.yogaGoalMinutes} min
            </h1>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {doneToday ? 'Done' : 'Scheduled'} · Streak: {dashboard.streaks.yoga}d
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleDone}
            disabled={toggling}
            aria-label={doneToday ? 'Completed today' : 'Mark completed'}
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
            aria-label="Add Yoga Task"
            title="Add Task"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowNoteModal(true)}
            aria-label="Add Yoga Note"
            title="Add Note"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <FileText className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Daily Check-in Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
            <Flame className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100">
              Morning / Daily Practice ({dashboard.user.yogaGoalMinutes} min)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap the checkmark when finished or save a reflection below.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleDone}
          disabled={toggling}
          aria-label="Toggle yoga done"
          className={`h-11 w-11 inline-flex items-center justify-center rounded-full border transition-colors shrink-0 ${
            doneToday
              ? 'border-emerald-500 bg-emerald-600 text-white'
              : 'border-slate-600 bg-slate-950 text-slate-400 hover:border-emerald-500 hover:text-emerald-300'
          }`}
        >
          <Check className="h-5 w-5" />
        </button>
      </div>

      {/* Quick Practice Note */}
      <form
        onSubmit={handleSaveSessionNote}
        className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3"
      >
        <h2 className="text-sm font-bold text-slate-100">Practice Reflection</h2>
        <textarea
          rows={3}
          value={sessionNote}
          onChange={(e) => setSessionNote(e.target.value)}
          placeholder="How did your body feel today? Focus, breathing, or postures..."
          className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
        />
        {feedback && <p className="text-xs font-medium text-emerald-400">{feedback}</p>}
        <button
          type="submit"
          disabled={savingNote || !sessionNote.trim()}
          className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
        >
          <Check className="h-4 w-4" />
          {savingNote ? 'Saving...' : 'Save Note'}
        </button>
      </form>

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="yoga"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="yoga"
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
