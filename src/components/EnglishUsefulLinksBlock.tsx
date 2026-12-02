import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { sanitizeExternalUrl } from '../lib/notifications.ts';
import { ExternalLink, Link2, Plus, Trash2 } from 'lucide-react';

interface LinkNoteItem {
  id: number;
  date: string;
  track: string;
  category?: string;
  type?: 'text' | 'link';
  url?: string | null;
  title: string | null;
  content: string;
}

export const EnglishUsefulLinksBlock: React.FC = () => {
  const [links, setLinks] = useState<LinkNoteItem[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLinks = async () => {
    try {
      const all = await apiFetch<LinkNoteItem[]>('/api/notes');
      setLinks(
        all.filter(
          (n) =>
            n.type === 'link' &&
            (n.category === 'english' || n.track === 'english' || n.category === 'links')
        )
      );
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadLinks();
  }, []);

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const safeUrl = sanitizeExternalUrl(urlInput);
    if (!safeUrl) {
      setError('Enter a valid URL (e.g. https://...)');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          category: 'english',
          track: 'english',
          type: 'link',
          url: safeUrl,
          content: commentInput.trim(),
        }),
      });
      setUrlInput('');
      setCommentInput('');
      await loadLinks();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save link');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
    await loadLinks();
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-100">Useful English Links</h3>
        </div>
        <span className="text-[11px] text-slate-400 tabular-nums">{links.length}</span>
      </div>

      <form onSubmit={handleAddLink} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://..."
          className="sm:col-span-5 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <input
          type="text"
          value={commentInput}
          onChange={(e) => setCommentInput(e.target.value)}
          placeholder="Note (optional)"
          className="sm:col-span-5 min-h-[38px] rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={saving}
          className="sm:col-span-2 min-h-[38px] inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          {saving ? '...' : 'Add'}
        </button>
      </form>

      {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

      {links.length === 0 ? (
        <p className="text-xs text-slate-400">
          Save articles, podcasts, videos, or grammar sites for quick English practice.
        </p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {links.map((item) => {
            const href = item.url ? sanitizeExternalUrl(item.url) : null;
            return (
              <li key={item.id} className="py-2 flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-0.5">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:underline break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.url}</span>
                    </a>
                  ) : null}
                  {item.content && (
                    <p className="text-[11px] text-slate-300 break-words">{item.content}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label="Delete link"
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
