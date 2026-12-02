import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import type { DashboardResponse, DebateItem } from '../types/app.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import { ArrowLeft, Check, FileText, MessageCircle, Plus, Trash2 } from 'lucide-react';

interface DebatesWorkspaceProps {
  dashboard: DashboardResponse;
  onBack: () => void;
  onRefresh: () => void;
}

export const DebatesWorkspace: React.FC<DebatesWorkspaceProps> = ({
  dashboard,
  onBack,
  onRefresh,
}) => {
  const [items, setItems] = useState<DebateItem[]>([]);
  const [topic, setTopic] = useState('');
  const [partnerOrFormat, setPartnerOrFormat] = useState('English Club / 1-on-1');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [insights, setInsights] = useState('');
  const [newPhrases, setNewPhrases] = useState('');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const loadDebates = async () => {
    const res = await apiFetch<DebateItem[]>('/api/debates');
    setItems(res);
  };

  useEffect(() => {
    loadDebates();
  }, []);

  const doneToday = dashboard.todayPlan.debatesDone;

  const handleToggleDone = async () => {
    setToggling(true);
    try {
      await apiFetch('/api/track/toggle', {
        method: 'POST',
        body: JSON.stringify({ track: 'debates', done: !doneToday }),
      });
      onRefresh();
    } finally {
      setToggling(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !insights.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch('/api/debates', {
        method: 'POST',
        body: JSON.stringify({
          date: dashboard.today,
          topic: topic.trim(),
          partnerOrFormat: partnerOrFormat.trim() || null,
          durationMinutes,
          insights: insights.trim(),
          newPhrases: newPhrases.trim() || null,
        }),
      });
      setTopic('');
      setInsights('');
      setNewPhrases('');
      setFeedback('Session saved and added to Notes.');
      await loadDebates();
      onRefresh();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/debates/${id}`, { method: 'DELETE' });
    await loadDebates();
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
              Debates · 1h Speaking
            </h1>
            <p className="text-[11px] text-slate-400 tabular-nums">
              Today: {dashboard.todayDebatesMinutes}m · {doneToday ? 'Done' : 'Pending'}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-100">Log Debate & Insights</h2>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Topic *</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="E.g. Will AI replace authentic author voice in media?"
                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Format / Partner</label>
                <input
                  value={partnerOrFormat}
                  onChange={(e) => setPartnerOrFormat(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Duration (min)</label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Key Insights & Arguments *
              </label>
              <textarea
                rows={4}
                value={insights}
                onChange={(e) => setInsights(e.target.value)}
                placeholder="Which arguments worked? Where did tenses or articles slip?"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Useful Phrases (optional)
              </label>
              <textarea
                rows={2}
                value={newPhrases}
                onChange={(e) => setNewPhrases(e.target.value)}
                placeholder="E.g. To put it differently..., Wouldn't it be more accurate to..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs sm:text-sm text-slate-100"
              />
            </div>
          </div>

          {feedback && (
            <p className="text-xs font-medium text-emerald-400">{feedback}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Session'}
          </button>
        </form>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-100">Session History ({items.length})</h2>
            {items.length === 0 ? (
              <p className="text-xs text-slate-400">
                No debate sessions yet. Log your key arguments and new expressions after speaking.
              </p>
            ) : (
              <div className="space-y-2.5">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {item.date} · {item.durationMinutes}m {item.partnerOrFormat ? `· ${item.partnerOrFormat}` : ''}
                        </p>
                        <h3 className="text-xs sm:text-sm font-semibold text-slate-100 mt-0.5">
                          {item.topic}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-1 text-slate-400 hover:text-rose-400"
                        aria-label="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap">
                      {item.insights}
                    </p>
                    {item.newPhrases && (
                      <p className="text-[11px] text-emerald-400 pt-0.5">
                        Phrases: {item.newPhrases}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="debates"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="debates"
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
