import React, { useState } from 'react';
import { Copy, FilePlus, RotateCw, Scissors, Trash2, Columns2 } from 'lucide-react';
import { Page, PaperTemplate } from '../../types/folio';

interface PageThumbnailsBarProps {
  pages: Page[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: (template?: PaperTemplate) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onRotatePage: (pageId: string) => void;
  onReorderPages: (fromIdx: number, toIdx: number) => void;
  onSplitPagesToNewNotebook: (pageIds: string[]) => void;
  onComparePage: (page: Page) => void;
}

export const PageThumbnailsBar: React.FC<PageThumbnailsBarProps> = ({
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onRotatePage,
  onReorderPages,
  onSplitPagesToNewNotebook,
  onComparePage,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--folio-desk)] p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--folio-border)] pb-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold">Page Organizer</h2>
          <p className="text-xs text-[var(--folio-ink-muted)]">
            Drag thumbnails to reorder · Select pages to split into a separate notebook
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSplitPagesToNewNotebook(selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
            >
              <Scissors className="h-3.5 w-3.5" />
              Split {selectedIds.length} Page{selectedIds.length > 1 ? 's' : ''} to Notebook
            </button>
          )}
          <button
            type="button"
            onClick={() => onAddPage()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--folio-accent-contrast)] whitespace-nowrap shrink-0"
          >
            <FilePlus className="h-3.5 w-3.5" />
            New Page
          </button>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-2 gap-5 overflow-auto pb-12 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {pages.map((pg, idx) => {
          const isActive = pg.id === activePageId;
          const isChecked = selectedIds.includes(pg.id);
          return (
            <div
              key={pg.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderPages(dragIdx, idx);
                }
                setDragIdx(null);
              }}
              className={`group flex flex-col rounded-lg border bg-[var(--folio-surface)] p-2.5 transition-all ${
                isActive ? 'border-[var(--folio-accent)] ring-1 ring-[var(--folio-accent)]' : 'border-[var(--folio-border)]'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--folio-ink-muted)]">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleSelect(pg.id)}
                    className="h-3.5 w-3.5 accent-[var(--folio-accent)]"
                  />
                  <span>{String(pg.pageNumber).padStart(2, '0')}</span>
                </label>
                <span className="text-[10px] capitalize text-[var(--folio-ink-subtle)]">{pg.template}</span>
              </div>

              <button
                type="button"
                onClick={() => onSelectPage(pg.id)}
                className="relative mb-2.5 flex aspect-[3/4] w-full flex-col items-start justify-start overflow-hidden rounded border border-[var(--folio-border)] p-3 text-left"
                style={{ backgroundColor: pg.paperColor || '#FFFFFF' }}
              >
                {pg.pdfSource?.previewDataUrl ? (
                  <img
                    src={pg.pdfSource.previewDataUrl}
                    alt={pg.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                    style={{ transform: `rotate(${pg.pdfSource.rotation || 0}deg)` }}
                  />
                ) : (
                  <>
                    <div className="line-clamp-2 text-[11px] font-semibold text-neutral-900">{pg.title}</div>
                    <div className="mt-2 line-clamp-4 text-[10px] text-neutral-500">
                      {pg.elements.map((e) => e.data?.text || e.data?.label || '').filter(Boolean).join(' ') ||
                        pg.handwritingText ||
                        `${pg.strokes.length} ink strokes`}
                    </div>
                  </>
                )}
              </button>

              <div className="mb-2 truncate text-xs font-medium text-[var(--folio-ink)]">{pg.title}</div>

              <div className="flex items-center justify-between border-t border-[var(--folio-border)] pt-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onDuplicatePage(pg.id)}
                    className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                    title="Duplicate page"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRotatePage(pg.id)}
                    className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                    title="Rotate page 90°"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onComparePage(pg)}
                    className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                    title="Open in Split-Screen Comparison"
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {pages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePage(pg.id)}
                    className="rounded p-1 text-red-600 hover:bg-red-50"
                    title="Delete page"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
