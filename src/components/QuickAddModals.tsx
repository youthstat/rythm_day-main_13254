import React, { useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { X } from 'lucide-react';

export type TaskTrack = 'english' | 'yoga' | 'debates' | 'self_dev' | 'screenwriting' | 'general';

const TRACK_OPTIONS: Array<{ id: TaskTrack; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'english', label: 'English B2→C1' },
  { id: 'yoga', label: 'Yoga' },
  { id: 'debates', label: 'Debates' },
  { id: 'self_dev', label: 'Self-Dev' },
  { id: 'screenwriting', label: 'Screenwriting' },
];

interface QuickTaskModalProps {
  defaultDate: string;
  defaultTrack?: TaskTrack;
  onClose: () => void;
  onSaved: () => void;
}

export const QuickTaskModal: React.FC<QuickTaskModalProps> = ({
  defaultDate,
  defaultTrack = 'general',
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [track, setTrack] = useState<TaskTrack>(defaultTrack);
  const [scheduledDate, setScheduledDate] = useState(defaultDate);
  const [deadlineDate, setDeadlineDate] = useState(defaultDate);
  const [deadlineTime, setDeadlineTime] = useState('20:00');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a task title.');
      return;
    }
    if (!deadlineDate || !deadlineTime) {
      setError('A deadline date and time are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          track,
          scheduledDate,
          deadlineAt: `${deadlineDate}T${deadlineTime}`,
          note: note.trim() || null,
        }),
      });
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-50">New Task</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Task title *
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Watch lecture and note 3 takeaways"
              className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Track
              </label>
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value as TaskTrack)}
                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100"
              >
                {TRACK_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Scheduled date *
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => {
                  setScheduledDate(e.target.value);
                  if (!deadlineDate || deadlineDate < e.target.value) {
                    setDeadlineDate(e.target.value);
                  }
                }}
                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Deadline (date & time) *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100 tabular-nums"
              />
              <input
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Note (optional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Details, context, or completion criteria..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
        </div>

        {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-slate-700 px-3.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Task'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface QuickNoteModalProps {
  defaultDate: string;
  defaultTrack?: TaskTrack;
  defaultTitle?: string;
  onClose: () => void;
  onSaved: () => void;
}

export const QuickNoteModal: React.FC<QuickNoteModalProps> = ({
  defaultDate,
  defaultTrack = 'general',
  defaultTitle = '',
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState(defaultTitle);
  const [track, setTrack] = useState<TaskTrack>(defaultTrack);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          date: defaultDate,
          track,
          title: title.trim() || null,
          content: content.trim(),
        }),
      });
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-50">Quick Note</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <select
            value={track}
            onChange={(e) => setTrack(e.target.value as TaskTrack)}
            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
          >
            {TRACK_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional)"
            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write an insight, thought, or observation..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-slate-700 px-3.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Note'}
          </button>
        </div>
      </form>
    </div>
  );
};
