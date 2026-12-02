import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import type { DashboardResponse, SelfDevEntryItem } from '../types/app.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import { ArrowLeft, Check, FileText, Plus, Sparkles, StickyNote, Trash2 } from 'lucide-react';

interface SelfDevWorkspaceProps {
  dashboard: DashboardResponse;
  onBack: () => void;
  onRefresh: () => void;
}

export const SelfDevWorkspace: React.FC<SelfDevWorkspaceProps> = ({
  dashboard,
  onBack,
  onRefresh,
}) => {
  const [entries, setEntries] = useState<SelfDevEntryItem[]>([]);
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const loadEntries = async () => {
    const res = await apiFetch<SelfDevEntryItem[]>('/api/self-dev');
    setEntries(res);
  };

  useEffect(() => {
    loadEntries();
  }, []);

  const handleToggleDone = async () => {
    setToggling(true);
    setFeedback(null);
    try {
      await apiFetch('/api/self-dev/toggle', {
        method: 'POST',
        body: JSON.stringify({ done: !dashboard.todayPlan.selfDevDone }),
      });
      onRefresh();
    } finally {
      setToggling(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch('/api/self-dev', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          title: 'Something New',
          category: 'self_dev',
          insight: noteText.trim(),
        }),
      });
      setNoteText('');
      setFeedback('Note saved.');
      await loadEntries();
      onRefresh();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/self-dev/${id}`, { method: 'DELETE' });
    await loadEntries();
  };

  const doneToday = dashboard.todayPlan.selfDevDone;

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
              Something New
            </h1>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {doneToday ? 'Done' : 'Pending'} · Entries today: {dashboard.todaySelfDevCount}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleDone}
            disabled={toggling}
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
            aria-label="Add Task"
            title="Add Task"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowNoteModal(true)}
            aria-label="Add Note"
            title="Add Note"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <FileText className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* One-tap daily check-in */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Sparkles className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-bold text-slate-100">Daily Check-in</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap the checkmark when done or jot down a quick discovery below.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleDone}
          disabled={toggling}
          aria-label="Toggle completed"
          className={`h-11 w-11 inline-flex items-center justify-center rounded-full border transition-colors shrink-0 ${
            doneToday
              ? 'border-emerald-500 bg-emerald-600 text-white'
              : 'border-slate-600 bg-slate-950 text-slate-400 hover:border-emerald-500 hover:text-emerald-300'
          }`}
        >
          <Check className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <form
          onSubmit={handleSaveNote}
          className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-100">Discovery Note</h2>
          </div>

          <textarea
            rows={4}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write what you learned or tried today..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100"
          />

          {feedback && (
            <p className="text-xs font-medium text-emerald-400">{feedback}</p>
          )}

          <button
            type="submit"
            disabled={saving || !noteText.trim()}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Note'}
          </button>
        </form>

        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-100">My Entries ({entries.length})</h2>
          {entries.length === 0 ? (
            <p className="text-xs text-slate-400">No entries yet.</p>
          ) : (
            <div className="space-y-2.5">
              {entries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] text-slate-400 tabular-nums">{entry.date}</p>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      className="p-1 text-slate-400 hover:text-rose-400"
                      aria-label="Delete note"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap">
                    {entry.insight}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="self_dev"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="self_dev"
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
