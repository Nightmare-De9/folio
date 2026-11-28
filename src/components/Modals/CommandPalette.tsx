import React, { useMemo, useState } from 'react';
import { ArrowRight, BookmarkPlus, FileText, Filter, Search, X } from 'lucide-react';
import { Notebook, Page, SavedSearch } from '../../types/folio';

interface SearchWorkspaceProps {
  notebooks: Notebook[];
  pages: Page[];
  savedSearches: SavedSearch[];
  onOpenPage: (notebookId: string, pageId: string) => void;
  onSaveSearch: (search: Omit<SavedSearch, 'id'>) => void;
  onDeleteSavedSearch: (id: string) => void;
  onCreateSmartFolder: (name: string, query: string) => void;
}

export const SearchWorkspace: React.FC<SearchWorkspaceProps> = ({
  notebooks,
  pages,
  savedSearches,
  onOpenPage,
  onSaveSearch,
  onDeleteSavedSearch,
  onCreateSmartFolder,
}) => {
  const [query, setQuery] = useState('');
  const [notebookFilter, setNotebookFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [contentType, setContentType] = useState<'all' | 'pdf' | 'handwriting' | 'audio'>('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [saveName, setSaveName] = useState('');

  const allTags = useMemo(() => {
    const s = new Set<string>();
    pages.forEach((p) => p.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [pages]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages.filter((p) => {
      if (notebookFilter !== 'all' && p.notebookId !== notebookFilter) return false;
      if (tagFilter && !p.tags.includes(tagFilter)) return false;
      if (bookmarkedOnly && !p.bookmarked && !p.bookmarkLabel) return false;
      if (contentType === 'pdf' && !p.pdfSource) return false;
      if (contentType === 'handwriting' && p.strokes.length === 0 && !p.handwritingText) return false;
      if (contentType === 'audio' && p.audioClips.length === 0) return false;
      if (!q) return true;

      const haystack = [
        p.title,
        p.documentText || '',
        p.handwritingText,
        p.ocrText,
        p.tags.join(' '),
        p.pdfSource?.extractedText || '',
        ...p.elements.map((e) => `${e.data?.text || ''} ${e.data?.label || ''} ${e.data?.code || ''} ${e.data?.latex || ''}`),
        ...p.audioClips.map((a) => `${a.title} ${a.transcript}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [pages, query, notebookFilter, tagFilter, bookmarkedOnly, contentType]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--folio-bg)]">
      <div className="border-b border-[var(--folio-border)] bg-[var(--folio-surface)] px-6 py-4">
        <h2 className="font-editorial text-2xl font-semibold">Universal Search & Smart Folders</h2>
        <p className="text-xs text-[var(--folio-ink-muted)]">
          Full-text search across notes, handwriting transcripts, PDF OCR text, tags, and audio memos
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--folio-ink-subtle)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pages, handwriting, OCR text, tags, transcripts..."
              className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-2 pr-3 pl-9 text-xs outline-none focus:border-[var(--folio-accent)]"
            />
          </div>

          <select
            value={notebookFilter}
            onChange={(e) => setNotebookFilter(e.target.value)}
            className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2 text-xs outline-none"
          >
            <option value="all">All Notebooks</option>
            {notebooks.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>

          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2 text-xs outline-none"
          >
            <option value="">All Tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>

          <select
            value={contentType}
            onChange={(e) => setContentType(e.target.value as any)}
            className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2 text-xs outline-none"
          >
            <option value="all">All Types</option>
            <option value="pdf">PDF Annotated</option>
            <option value="handwriting">Handwritten</option>
            <option value="audio">With Audio</option>
          </select>

          <button
            type="button"
            onClick={() => setBookmarkedOnly((v) => !v)}
            className={`rounded-md border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              bookmarkedOnly
                ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
            }`}
          >
            Bookmarked Only
          </button>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        <div className="overflow-auto p-6 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between text-xs text-[var(--folio-ink-muted)]">
            <span className="font-mono-tabular">{results.length} matching pages</span>
          </div>
          <div className="space-y-3">
            {results.map((pg) => {
              const nb = notebooks.find((n) => n.id === pg.notebookId);
              const snippet =
                pg.documentText ||
                pg.elements.map((e) => e.data?.text || e.data?.label || '').filter(Boolean).join(' ') ||
                pg.handwritingText ||
                pg.ocrText ||
                'Visual canvas page';
              return (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => onOpenPage(pg.notebookId, pg.id)}
                  className="flex w-full items-start justify-between gap-4 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-4 text-left transition-colors hover:border-[var(--folio-accent)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--folio-ink-muted)]">
                      <span>{nb?.title || 'Notebook'}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">Page {String(pg.pageNumber).padStart(2, '0')}</span>
                      {pg.tags.length > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-mono-tabular">{pg.tags.map((t) => `#${t}`).join(' ')}</span>
                        </>
                      )}
                    </div>
                    <div className="font-editorial mt-1 text-base font-semibold">{pg.title}</div>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--folio-ink-muted)]">{snippet}</p>
                  </div>
                  <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-[var(--folio-ink-subtle)]" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-5 border-l border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 text-xs lg:col-span-4">
          <div>
            <div className="mb-2 flex items-center gap-1.5 font-semibold">
              <BookmarkPlus className="h-3.5 w-3.5 text-[var(--folio-accent)]" /> Save Current Search
            </div>
            <div className="flex gap-1.5">
              <input
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Saved search name..."
                className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-xs outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const name = saveName.trim() || query.trim() || 'Filtered View';
                  onSaveSearch({
                    name,
                    query,
                    filters: {
                      notebookId: notebookFilter === 'all' ? undefined : notebookFilter,
                      tag: tagFilter || undefined,
                      hasPdf: contentType === 'pdf',
                      hasAudio: contentType === 'audio',
                      hasHandwriting: contentType === 'handwriting',
                    },
                  });
                  setSaveName('');
                }}
                className="rounded bg-[var(--folio-accent)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
              >
                Save
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const qStr = tagFilter ? `#${tagFilter}` : query.trim() || 'Filtered';
                onCreateSmartFolder(`Smart: ${qStr}`, qStr);
              }}
              className="mt-2 w-full rounded border border-[var(--folio-border)] py-1.5 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)]"
            >
              Pin as Smart Folder in Sidebar
            </button>
          </div>

          <div className="border-t border-[var(--folio-border)] pt-4">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--folio-ink-muted)]">
              <Filter className="h-3.5 w-3.5" /> Saved Searches
            </div>
            <div className="space-y-2">
              {savedSearches.map((ss) => (
                <div
                  key={ss.id}
                  className="flex items-center justify-between rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(ss.query);
                      setNotebookFilter(ss.filters.notebookId || 'all');
                      setTagFilter(ss.filters.tag || '');
                      setContentType(
                        ss.filters.hasPdf ? 'pdf' : ss.filters.hasAudio ? 'audio' : ss.filters.hasHandwriting ? 'handwriting' : 'all'
                      );
                    }}
                    className="flex-1 text-left font-medium hover:text-[var(--folio-accent)]"
                  >
                    {ss.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedSearch(ss.id)}
                    className="text-[var(--folio-ink-subtle)] hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CommandPaletteProps {
  notebooks: Notebook[];
  pages: Page[];
  onClose: () => void;
  onSelectPage: (notebookId: string, pageId: string) => void;
  onRunCommand: (cmd: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  notebooks,
  pages,
  onClose,
  onSelectPage,
  onRunCommand,
}) => {
  const [query, setQuery] = useState('');

  const commands = [
    { id: 'new-notebook', label: 'Create New Notebook (Alt + Shift + N)' },
    { id: 'new-page', label: 'Add New Page to Current Notebook (Alt + N)' },
    { id: 'duplicate-page', label: 'Duplicate Active Page (Ctrl / Cmd + Shift + D)' },
    { id: 'bookmark-page', label: 'Toggle Bookmark on Active Page' },
    { id: 'open-text-editor', label: 'Edit Text Directly on Normal Page (T / Ctrl + E)' },
    { id: 'toggle-reading', label: 'Toggle Clean Reading Mode' },
    { id: 'toggle-cinema', label: 'Toggle Cinema Focus Mode (Ctrl / Cmd + Shift + F)' },
    { id: 'toggle-pomodoro', label: 'Start / Pause Header Focus Timer' },
    { id: 'toggle-sidebar', label: 'Toggle Left Library Sidebar (Ctrl / Cmd + \\)' },
    { id: 'toggle-inspector', label: 'Toggle Right Page Inspector (Ctrl / Cmd + .)' },
    { id: 'save-snapshot', label: 'Save Version Snapshot of Active Page (Ctrl / Cmd + S)' },
    { id: 'keyboard-shortcuts', label: 'View All 45+ Keyboard Shortcuts (?)' },
    { id: 'import-pdf', label: 'Import or Merge PDF Document' },
    { id: 'export-pdf', label: 'Export Current Notebook as Annotated PDF (Ctrl + Shift + E)' },
    { id: 'open-graph', label: 'Switch to Knowledge Graph (Alt + 2)' },
    { id: 'open-study', label: 'Switch to Study & Flashcards Studio (Alt + 3)' },
    { id: 'open-productivity', label: 'Switch to Planners & Time-Blocking (Alt + 4)' },
    { id: 'open-search', label: 'Switch to Search & Smart Folders (Alt + 5)' },
    { id: 'open-settings', label: 'Open Workspace Customization & Plugins' },
    { id: 'open-sync', label: 'Open Account, Cloud Sync & Backups' },
    { id: 'open-help', label: 'Open Complete Help Guide' },
    { id: 'open-landing', label: 'Return to Landing Overview' },
    { id: 'open-404', label: 'Preview 404 Page (#/404)' },
    { id: 'delete-all', label: 'Delete All Pages & Folders' },
  ];

  const q = query.trim().toLowerCase();
  const matchedCommands = commands.filter((c) => !q || c.label.toLowerCase().includes(q));
  const matchedPages = pages
    .filter((p) => !q || p.title.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)))
    .slice(0, 8);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-20" onClick={onClose}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--folio-border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--folio-ink-subtle)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, notebook, or workspace command..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[var(--folio-border)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--folio-ink-muted)]"
          >
            ESC
          </button>
        </div>

        <div className="max-h-96 overflow-auto p-2 text-xs">
          {matchedPages.length > 0 && (
            <div className="mb-2">
              <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--folio-ink-subtle)]">Pages</div>
              {matchedPages.map((pg) => {
                const nb = notebooks.find((n) => n.id === pg.notebookId);
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      onSelectPage(pg.notebookId, pg.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-[var(--folio-surface-alt)]"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-[var(--folio-accent)]" />
                      <span className="font-medium">{pg.title}</span>
                    </div>
                    <span className="text-[11px] text-[var(--folio-ink-muted)]">{nb?.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--folio-ink-subtle)]">Workspace Commands</div>
            {matchedCommands.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  onRunCommand(cmd.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-[var(--folio-surface-alt)]"
              >
                <span>{cmd.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--folio-ink-subtle)]" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
