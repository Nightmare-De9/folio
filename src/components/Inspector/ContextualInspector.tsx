import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Clock,
  FileText,
  History,
  Link2,
  MessageSquare,
  Mic,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  CanvasElement,
  FontFamilyId,
  Page,
  PageVersionSnapshot,
  PaperOrientation,
  PaperSize,
  PaperTemplate,
} from '../../types/folio';
import { EDITORIAL_FONTS, getFontCssFamily, HANDWRITING_FONTS } from '../../utils/fonts';
import { AudioNotesPanel } from '../Media/AudioNotesPanel';

interface ContextualInspectorProps {
  page: Page;
  allPages: Page[];
  versions: PageVersionSnapshot[];
  selectedElements: CanvasElement[];
  onUpdatePage: (pageId: string, updater: (p: Page) => Page) => void;
  onNavigatePage: (pageId: string) => void;
  onSaveSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onRunOcrHandwriting: () => void;
  onDeleteElement: (elId: string) => void;
  onBringForward: (elId: string) => void;
  onSendBackward: (elId: string) => void;
  activeUserName: string;
}

type InspectorTab = 'page' | 'links' | 'audio' | 'history' | 'element';

const TEMPLATES: { id: PaperTemplate; label: string }[] = [
  { id: 'blank', label: 'Blank' },
  { id: 'ruled', label: 'Ruled' },
  { id: 'dotted', label: 'Dotted' },
  { id: 'grid', label: 'Grid' },
  { id: 'graph', label: 'Engineering Graph' },
  { id: 'cornell', label: 'Cornell' },
  { id: 'music', label: 'Music Staff' },
  { id: 'planner-daily', label: 'Daily Planner' },
  { id: 'planner-weekly', label: 'Weekly Planner' },
];

const PAPER_COLORS = [
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Archival Cream', hex: '#FBF9F5' },
  { label: 'Warm Parchment', hex: '#F3ECE0' },
  { label: 'Studio Gray', hex: '#F1F2F4' },
  { label: 'Charcoal', hex: '#1C1D20' },
];

export const ContextualInspector: React.FC<ContextualInspectorProps> = ({
  page,
  allPages,
  versions,
  selectedElements,
  onUpdatePage,
  onNavigatePage,
  onSaveSnapshot,
  onRestoreSnapshot,
  onRunOcrHandwriting,
  onDeleteElement,
  onBringForward,
  onSendBackward,
  activeUserName,
}) => {
  const [tab, setTab] = useState<InspectorTab>('page');
  const [tagInput, setTagInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [snapshotLabel, setSnapshotLabel] = useState('');

  // Extract outgoing [[wikilinks]] and incoming backlinks
  const linkAnalysis = useMemo(() => {
    const extractText = (p: Page) =>
      [
        p.title,
        p.documentText || '',
        p.handwritingText,
        ...p.elements.map((e) => `${e.data?.text || ''} ${e.data?.label || ''}`),
      ].join('\n');

    const outgoingNames = new Set<string>();
    const currentText = extractText(page);
    const regex = /\[\[([^\]]+)\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(currentText)) !== null) {
      outgoingNames.add(m[1].trim());
    }

    const outgoingPages = allPages.filter(
      (p) => p.id !== page.id && outgoingNames.has(p.title.trim())
    );
    const incomingPages = allPages.filter((p) => {
      if (p.id === page.id) return false;
      return extractText(p).includes(`[[${page.title}]]`);
    });

    return { outgoingNames: Array.from(outgoingNames), outgoingPages, incomingPages };
  }, [page, allPages]);

  const pageVersions = useMemo(
    () => versions.filter((v) => v.pageId === page.id).sort((a, b) => b.createdAt - a.createdAt),
    [versions, page.id]
  );

  const primaryEl = selectedElements[0];

  return (
    <aside className="flex h-full w-[310px] shrink-0 flex-col border-l border-[var(--folio-border)] bg-[var(--folio-surface)]">
      <div className="flex items-center border-b border-[var(--folio-border)] px-2 pt-2">
        {[
          { id: 'page' as InspectorTab, label: 'Page', icon: <Sliders className="h-3.5 w-3.5" /> },
          { id: 'links' as InspectorTab, label: 'Links', icon: <Link2 className="h-3.5 w-3.5" /> },
          { id: 'audio' as InspectorTab, label: 'Audio', icon: <Mic className="h-3.5 w-3.5" /> },
          { id: 'history' as InspectorTab, label: 'History', icon: <History className="h-3.5 w-3.5" /> },
          ...(primaryEl ? [{ id: 'element' as InspectorTab, label: 'Object', icon: <Sparkles className="h-3.5 w-3.5" /> }] : []),
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex flex-1 items-center justify-center gap-1 border-b-2 px-1.5 py-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'border-[var(--folio-accent)] text-[var(--folio-ink)]'
                : 'border-transparent text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 text-xs">
        {tab === 'page' && (
          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[var(--folio-ink-muted)]">Page Title</label>
              <input
                value={page.title}
                onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[var(--folio-accent)]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[var(--folio-ink-muted)]">Paper Template</label>
              <div className="grid grid-cols-2 gap-1.5">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdatePage(page.id, (p) => ({ ...p, template: t.id }))}
                    className={`rounded-md border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                      page.template === t.id
                        ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                        : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink)] hover:border-[var(--folio-border-strong)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-[var(--folio-ink-muted)]">Paper Size</label>
                <select
                  value={page.paperSize}
                  onChange={(e) =>
                    onUpdatePage(page.id, (p) => ({ ...p, paperSize: e.target.value as PaperSize }))
                  }
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-xs outline-none"
                >
                  <option value="A4">A4</option>
                  <option value="Letter">US Letter</option>
                  <option value="Legal">Legal</option>
                  <option value="Square">Square</option>
                  <option value="Infinite">Infinite Canvas</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-[var(--folio-ink-muted)]">Orientation</label>
                <select
                  value={page.orientation}
                  onChange={(e) =>
                    onUpdatePage(page.id, (p) => ({ ...p, orientation: e.target.value as PaperOrientation }))
                  }
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-xs outline-none"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[var(--folio-ink-muted)]">Paper Surface</label>
              <div className="flex items-center gap-2">
                {PAPER_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.label}
                    onClick={() => onUpdatePage(page.id, (p) => ({ ...p, paperColor: c.hex }))}
                    className={`h-6 w-6 rounded-full border ${page.paperColor === c.hex ? 'ring-2 ring-[var(--folio-accent)] ring-offset-1' : 'border-black/20'}`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--folio-border)] pt-3">
              <label className="flex items-center justify-between">
                <span>Show Page Number</span>
                <input
                  type="checkbox"
                  checked={page.showPageNumber}
                  onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, showPageNumber: e.target.checked }))}
                  className="accent-[var(--folio-accent)]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Continuous Vertical Scroll</span>
                <input
                  type="checkbox"
                  checked={page.continuousScroll}
                  onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, continuousScroll: e.target.checked }))}
                  className="accent-[var(--folio-accent)]"
                />
              </label>
              <div className="flex items-center justify-between">
                <span>Margins ({page.margins}px)</span>
                <input
                  type="range"
                  min={20}
                  max={96}
                  value={page.margins}
                  onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, margins: Number(e.target.value) }))}
                  className="w-24 accent-[var(--folio-accent)]"
                />
              </div>
            </div>

            <div className="border-t border-[var(--folio-border)] pt-3">
              <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[var(--folio-ink-muted)]">
                <Bookmark className="h-3 w-3" /> Bookmark Label
              </label>
              <input
                value={page.bookmarkLabel || ''}
                placeholder="Optional bookmark title..."
                onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, bookmarkLabel: e.target.value }))}
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-xs outline-none"
              />
            </div>

            <div className="border-t border-[var(--folio-border)] pt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--folio-ink-muted)]">
                  Searchable Handwriting / OCR Index
                </span>
                <button
                  type="button"
                  onClick={onRunOcrHandwriting}
                  className="text-[11px] font-medium text-[var(--folio-accent)] hover:underline"
                >
                  Scan Ink
                </button>
              </div>
              <textarea
                rows={3}
                value={page.handwritingText}
                placeholder="Handwriting transcript indexed for search..."
                onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, handwritingText: e.target.value }))}
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2 text-xs outline-none"
              />
              {page.ocrText && (
                <div className="mt-2 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2 text-[11px] text-[var(--folio-ink-muted)]">
                  <div className="mb-1 flex items-center gap-1 font-medium text-[var(--folio-ink)]">
                    <FileText className="h-3 w-3" /> Extracted PDF Text
                  </div>
                  <p className="line-clamp-4">{page.ocrText}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'links' && (
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-[var(--folio-ink-muted)]">
                <Tag className="h-3.5 w-3.5" /> Page Tags
              </div>
              <div className="mb-2 flex flex-wrap gap-2 text-xs text-[var(--folio-ink)]">
                {page.tags.length === 0 ? (
                  <span className="text-[var(--folio-ink-subtle)]">No tags yet</span>
                ) : (
                  page.tags.map((tg, i) => (
                    <span key={tg} className="inline-flex items-center gap-1">
                      {i > 0 && <span className="text-[var(--folio-ink-subtle)]">·</span>}
                      <span className="font-mono-tabular">#{tg}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePage(page.id, (p) => ({ ...p, tags: p.tags.filter((x) => x !== tg) }))
                        }
                        className="text-[var(--folio-ink-subtle)] hover:text-red-600"
                        aria-label={`Remove tag ${tg}`}
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = tagInput.trim().replace(/^#/, '');
                  if (!clean || page.tags.includes(clean)) return;
                  onUpdatePage(page.id, (p) => ({ ...p, tags: [...p.tags, clean] }));
                  setTagInput('');
                }}
                className="flex gap-1.5"
              >
                <input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="Add tag (e.g. exam)"
                  className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="rounded border border-[var(--folio-border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--folio-surface-alt)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>

            <div className="border-t border-[var(--folio-border)] pt-4">
              <div className="mb-2 text-[11px] font-medium text-[var(--folio-ink-muted)]">
                Outgoing Wikilinks ({linkAnalysis.outgoingNames.length})
              </div>
              {linkAnalysis.outgoingPages.length === 0 && linkAnalysis.outgoingNames.length === 0 ? (
                <p className="text-[11px] text-[var(--folio-ink-subtle)]">
                  Type [[Page Title]] inside any note block to link pages bidirectionally.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {linkAnalysis.outgoingPages.map((target) => (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => onNavigatePage(target.id)}
                      className="flex w-full items-center justify-between rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-left hover:border-[var(--folio-accent)]"
                    >
                      <span className="truncate font-medium">{target.title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--folio-accent)]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[var(--folio-border)] pt-4">
              <div className="mb-2 text-[11px] font-medium text-[var(--folio-ink-muted)]">
                Incoming Backlinks ({linkAnalysis.incomingPages.length})
              </div>
              {linkAnalysis.incomingPages.length === 0 ? (
                <p className="text-[11px] text-[var(--folio-ink-subtle)]">No other pages link to this page yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {linkAnalysis.incomingPages.map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => onNavigatePage(src.id)}
                      className="flex w-full items-center justify-between rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-left hover:border-[var(--folio-accent)]"
                    >
                      <span className="truncate font-medium">{src.title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--folio-accent)]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'audio' && <AudioNotesPanel page={page} onUpdatePage={onUpdatePage} />}

        {tab === 'history' && (
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-[var(--folio-ink-muted)]">
                <Clock className="h-3.5 w-3.5" /> Version Snapshots
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveSnapshot(snapshotLabel.trim() || `Revision ${pageVersions.length + 1}`);
                  setSnapshotLabel('');
                }}
                className="mb-3 flex gap-1.5"
              >
                <input
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder="Snapshot label..."
                  className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="rounded bg-[var(--folio-accent)] px-2.5 py-1 text-xs font-medium text-white whitespace-nowrap shrink-0"
                >
                  Save
                </button>
              </form>
              {pageVersions.length === 0 ? (
                <p className="text-[11px] text-[var(--folio-ink-subtle)]">No saved snapshots for this page yet.</p>
              ) : (
                <div className="space-y-2">
                  {pageVersions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{ver.label}</div>
                        <div className="font-mono-tabular text-[10px] text-[var(--folio-ink-subtle)]">
                          {new Date(ver.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRestoreSnapshot(ver.id)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[var(--folio-border)] pt-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-[var(--folio-ink-muted)]">
                <MessageSquare className="h-3.5 w-3.5" /> Marginalia & Comments ({page.comments.length})
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentInput.trim()) return;
                  onUpdatePage(page.id, (p) => ({
                    ...p,
                    comments: [
                      {
                        id: `cmt_${Date.now()}`,
                        author: activeUserName,
                        authorColor: '#1E3A8A',
                        text: commentInput.trim(),
                        x: 100,
                        y: 100,
                        resolved: false,
                        createdAt: Date.now(),
                      },
                      ...p.comments,
                    ],
                  }));
                  setCommentInput('');
                }}
                className="mb-3 flex gap-1.5"
              >
                <input
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Add annotation comment..."
                  className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="rounded border border-[var(--folio-border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--folio-surface-alt)]"
                >
                  Post
                </button>
              </form>
              <div className="space-y-2">
                {page.comments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded border border-[var(--folio-border)] p-2.5 ${c.resolved ? 'opacity-55' : 'bg-[var(--folio-surface-alt)]'}`}
                  >
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold">{c.author}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePage(page.id, (p) => ({
                            ...p,
                            comments: p.comments.map((cm) =>
                              cm.id === c.id ? { ...cm, resolved: !cm.resolved } : cm
                            ),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[10px] text-[var(--folio-accent)] hover:underline"
                      >
                        <Check className="h-3 w-3" /> {c.resolved ? 'Reopen' : 'Resolve'}
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'element' && primaryEl && (
          <div className="space-y-4">
            <div className="text-[11px] font-medium text-[var(--folio-ink-muted)]">
              Selected: <span className="capitalize text-[var(--folio-ink)]">{primaryEl.type}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--folio-ink-muted)]">Stroke Color</label>
                <input
                  type="color"
                  value={primaryEl.style.strokeColor === 'transparent' ? '#141412' : primaryEl.style.strokeColor}
                  onChange={(e) =>
                    onUpdatePage(page.id, (p) => ({
                      ...p,
                      elements: p.elements.map((el) =>
                        el.id === primaryEl.id ? { ...el, style: { ...el.style, strokeColor: e.target.value } } : el
                      ),
                    }))
                  }
                  className="h-8 w-full cursor-pointer rounded border border-[var(--folio-border)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--folio-ink-muted)]">Fill Color</label>
                <input
                  type="color"
                  value={primaryEl.style.fillColor === 'transparent' ? '#ffffff' : primaryEl.style.fillColor}
                  onChange={(e) =>
                    onUpdatePage(page.id, (p) => ({
                      ...p,
                      elements: p.elements.map((el) =>
                        el.id === primaryEl.id ? { ...el, style: { ...el.style, fillColor: e.target.value } } : el
                      ),
                    }))
                  }
                  className="h-8 w-full cursor-pointer rounded border border-[var(--folio-border)]"
                />
              </div>
            </div>

            {(primaryEl.type === 'text' || primaryEl.type === 'sticky' || primaryEl.type === 'diagram-node') && (
              <div>
                <label className="mb-1 block text-[11px] text-[var(--folio-ink-muted)]">
                  Typeface (7 Handwriting + Editorial)
                </label>
                <select
                  value={primaryEl.style.fontFamily || 'serif'}
                  onChange={(e) =>
                    onUpdatePage(page.id, (p) => ({
                      ...p,
                      elements: p.elements.map((el) =>
                        el.id === primaryEl.id
                          ? { ...el, style: { ...el.style, fontFamily: e.target.value as FontFamilyId } }
                          : el
                      ),
                    }))
                  }
                  className="w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-xs outline-none"
                  style={{ fontFamily: getFontCssFamily(primaryEl.style.fontFamily) }}
                >
                  <optgroup label="Handwriting Fonts (7)">
                    {HANDWRITING_FONTS.map((f) => (
                      <option key={f.id} value={f.id} style={{ fontFamily: f.cssFamily }}>
                        {f.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Editorial &amp; Mono (3)">
                    {EDITORIAL_FONTS.map((f) => (
                      <option key={f.id} value={f.id} style={{ fontFamily: f.cssFamily }}>
                        {f.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-[var(--folio-ink-muted)]">
                Opacity ({Math.round((primaryEl.style.opacity ?? 1) * 100)}%)
              </label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={primaryEl.style.opacity ?? 1}
                onChange={(e) =>
                  onUpdatePage(page.id, (p) => ({
                    ...p,
                    elements: p.elements.map((el) =>
                      el.id === primaryEl.id ? { ...el, style: { ...el.style, opacity: Number(e.target.value) } } : el
                    ),
                  }))
                }
                className="w-full accent-[var(--folio-accent)]"
              />
            </div>

            <div className="flex gap-2 border-t border-[var(--folio-border)] pt-3">
              <button
                type="button"
                onClick={() => onBringForward(primaryEl.id)}
                className="flex-1 rounded border border-[var(--folio-border)] py-1.5 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)]"
              >
                Bring Forward
              </button>
              <button
                type="button"
                onClick={() => onSendBackward(primaryEl.id)}
                className="flex-1 rounded border border-[var(--folio-border)] py-1.5 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)]"
              >
                Send Backward
              </button>
            </div>

            <button
              type="button"
              onClick={() => onDeleteElement(primaryEl.id)}
              className="w-full rounded border border-red-200 bg-red-50 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Delete Object
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
