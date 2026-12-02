import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { sanitizeExternalUrl } from '../lib/notifications.ts';
import { ExternalLink, FileText, Link2, Plus, Search, Trash2 } from 'lucide-react';

interface NoteItem {
  id: number;
  date: string;
  track: string;
  category?: string;
  type?: 'text' | 'link';
  url?: string | null;
  title: string | null;
  content: string;
}

const NOTE_CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'english', label: 'English' },
  { id: 'screenwriting', label: 'Script' },
  { id: 'links', label: 'Links' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'general', label: 'General' },
  { id: 'debates', label: 'Debates' },
  { id: 'self_dev', label: 'Self-Dev' },
];

function getCategoryLabel(cat?: string): string {
  return NOTE_CATEGORIES.find((c) => c.id === cat)?.label || cat || 'General';
}

export const NotesView: React.FC<{ refreshSignal?: number }> = ({ refreshSignal = 0 }) => {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [entryType, setEntryType] = useState<'link' | 'text'>('link');
  const [newCategory, setNewCategory] = useState('english');
  const [newUrl, setNewUrl] = useState('');
  const [newContent, setNewContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotes = async () => {
    const res = await apiFetch<NoteItem[]>('/api/notes');
    setNotes(res);
  };

  useEffect(() => {
    void loadNotes();
  }, [refreshSignal]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (entryType === 'link') {
      const safeUrl = sanitizeExternalUrl(newUrl);
      if (!safeUrl) {
        setError('Enter a valid URL (e.g., https://...)');
        return;
      }
      setSaving(true);
      try {
        await apiFetch('/api/notes', {
          method: 'POST',
          body: JSON.stringify({
            category: newCategory,
            track: newCategory,
            type: 'link',
            url: safeUrl,
            content: newContent.trim(),
          }),
        });
        setNewUrl('');
        setNewContent('');
        await loadNotes();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to save');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!newContent.trim()) {
      setError('Enter note text.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          category: newCategory,
          track: newCategory,
          type: 'text',
          content: newContent.trim(),
        }),
      });
      setNewContent('');
      await loadNotes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
    await loadNotes();
  };

  const filtered = notes.filter((n) => {
    const cat = n.category || n.track || 'general';
    const matchCat = categoryFilter === 'all' || cat === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      (n.title || '').toLowerCase().includes(q) ||
      (n.url || '').toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50">
          Notes & Links
        </h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Save links or quick thoughts by category. Comments are optional.
        </p>
      </div>

      {/* Add Note / Link right at the top */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setEntryType('link');
                setError(null);
              }}
              className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                entryType === 'link'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Link
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType('text');
                setError(null);
              }}
              className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                entryType === 'text'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Text
            </button>
          </div>

          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            aria-label="Category"
            className="min-h-[36px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100"
          >
            {NOTE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {entryType === 'link' && (
          <input
            type="text"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://..."
            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500"
          />
        )}

        <textarea
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder={
            entryType === 'link' ? 'Comment (optional)...' : 'Write a note...'
          }
          className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100 placeholder:text-slate-500"
        />

        {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Add'}
          </button>
        </div>
      </form>

      {/* Top Category Tabs + Search */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
          {NOTE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryFilter(c.id)}
              className={`min-h-[32px] rounded-xl px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === c.id
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes and links..."
            className="min-h-[40px] w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Notes & Links List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-xs text-slate-400">
            No entries in this category yet.
          </div>
        ) : (
          filtered.map((n) => {
            const cat = n.category || n.track || 'general';
            const safeUrl = n.url ? sanitizeExternalUrl(n.url) : null;
            return (
              <article
                key={n.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {n.date} · {getCategoryLabel(cat)}
                      {n.type === 'link' ? ' · Link' : ''}
                    </p>
                    {n.title && (
                      <h3 className="text-xs font-semibold text-slate-100">{n.title}</h3>
                    )}
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:underline break-all"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span>{n.url}</span>
                      </a>
                    )}
                    {n.content && (
                      <p className="text-xs leading-relaxed text-slate-200 whitespace-pre-wrap break-words">
                        {n.content}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 shrink-0"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
