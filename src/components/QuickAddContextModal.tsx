import React, { useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { Link2, ListTodo, Plus, StickyNote, X } from 'lucide-react';

export type QuickAddKind = 'word' | 'link_note' | 'task';

interface QuickAddContextModalProps {
  defaultKind: QuickAddKind;
  defaultDate: string;
  defaultNoteCategory?: string;
  onClose: () => void;
  onSaved: () => void;
}

const NOTE_CATEGORIES = [
  { id: 'english', label: 'Англійська' },
  { id: 'screenwriting', label: 'Сценаристика' },
  { id: 'links', label: 'Корисні посилання' },
  { id: 'ideas', label: 'Ідеї' },
  { id: 'general', label: 'Загальне' },
];

export const QuickAddContextModal: React.FC<QuickAddContextModalProps> = ({
  defaultKind,
  defaultDate,
  defaultNoteCategory = 'english',
  onClose,
  onSaved,
}) => {
  const [kind, setKind] = useState<QuickAddKind>(defaultKind);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Word fields
  const [en, setEn] = useState('');
  const [uk, setUk] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState('');

  // Link / Note fields
  const [entryType, setEntryType] = useState<'link' | 'text'>(
    defaultNoteCategory === 'links' || defaultNoteCategory === 'english' ? 'link' : 'text'
  );
  const [category, setCategory] = useState(defaultNoteCategory);
  const [url, setUrl] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Task fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTrack, setTaskTrack] = useState<'english' | 'screenwriting' | 'general'>('english');
  const [taskDate, setTaskDate] = useState(defaultDate);
  const [taskTime, setTaskTime] = useState('20:00');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (kind === 'word') {
        if (!en.trim() || !uk.trim()) {
          throw new Error('Введи слово/вираз і переклад.');
        }
        await apiFetch('/api/words', {
          method: 'POST',
          body: JSON.stringify({
            en: en.trim(),
            uk: uk.trim(),
            partOfSpeech: partOfSpeech.trim() || undefined,
            whereFound: 'Швидке додавання',
          }),
        });
      } else if (kind === 'link_note') {
        if (entryType === 'link') {
          if (!url.trim()) {
            throw new Error('Встав посилання (URL).');
          }
          await apiFetch('/api/notes', {
            method: 'POST',
            body: JSON.stringify({
              date: defaultDate,
              category,
              track: category,
              type: 'link',
              url: url.trim(),
              content: noteContent.trim(),
            }),
          });
        } else {
          if (!noteContent.trim()) {
            throw new Error('Напиши текст нотатки.');
          }
          await apiFetch('/api/notes', {
            method: 'POST',
            body: JSON.stringify({
              date: defaultDate,
              category,
              track: category,
              type: 'text',
              content: noteContent.trim(),
            }),
          });
        }
      } else {
        if (!taskTitle.trim()) {
          throw new Error('Вкажи назву завдання.');
        }
        await apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: taskTitle.trim(),
            track: taskTrack,
            scheduledDate: taskDate,
            deadlineAt: `${taskDate}T${taskTime}`,
          }),
        });
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-50">Швидке додавання</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Type Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setKind('word');
              setError(null);
            }}
            className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              kind === 'word' ? 'bg-emerald-700 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Слово
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('link_note');
              setError(null);
            }}
            className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              kind === 'link_note'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Посил. / Нотатка
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('task');
              setError(null);
            }}
            className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              kind === 'task' ? 'bg-emerald-700 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ListTodo className="h-3.5 w-3.5" />
            Завдання
          </button>
        </div>

        {kind === 'word' && (
          <div className="space-y-3">
            <input
              value={en}
              onChange={(e) => setEn(e.target.value)}
              placeholder="Англійське слово або вираз *"
              autoFocus
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <input
              value={uk}
              onChange={(e) => setUk(e.target.value)}
              placeholder="Переклад українською *"
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <input
              value={partOfSpeech}
              onChange={(e) => setPartOfSpeech(e.target.value)}
              placeholder="Частина мови (необов’язково)"
              className="min-h-[42px] w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-slate-200 placeholder:text-slate-500"
            />
          </div>
        )}

        {kind === 'link_note' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Категорія нотатки"
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
              >
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 rounded-xl bg-slate-950 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setEntryType('link')}
                  className={`rounded-lg text-xs font-semibold ${
                    entryType === 'link' ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
                  }`}
                >
                  Посилання
                </button>
                <button
                  type="button"
                  onClick={() => setEntryType('text')}
                  className={`rounded-lg text-xs font-semibold ${
                    entryType === 'text' ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
                  }`}
                >
                  Текст
                </button>
              </div>
            </div>

            {entryType === 'link' && (
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://... (посилання) *"
                autoFocus
                className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-slate-100 placeholder:text-slate-500"
              />
            )}

            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={
                entryType === 'link'
                  ? 'Коментар (необов’язково)...'
                  : 'Текст нотатки...'
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>
        )}

        {kind === 'task' && (
          <div className="space-y-3">
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Назва завдання *"
              autoFocus
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={taskTrack}
                onChange={(e) =>
                  setTaskTrack(e.target.value as 'english' | 'screenwriting' | 'general')
                }
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100"
              >
                <option value="english">Англійська</option>
                <option value="screenwriting">Сценаристика</option>
                <option value="general">Загальне</option>
              </select>
              <input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100 tabular-nums"
              />
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100 tabular-nums"
              />
            </div>
          </div>
        )}

        {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-700 px-4 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            <StickyNote className="h-3.5 w-3.5" />
            {saving ? 'Збереження...' : 'Додати'}
          </button>
        </div>
      </form>
    </div>
  );
};
