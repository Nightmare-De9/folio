import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Code,
  Eraser,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  Minus,
  PenTool,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { FontFamilyId, Page } from '../../types/folio';
import { EDITORIAL_FONTS, getFontCssFamily, HANDWRITING_FONTS } from '../../utils/fonts';
import { drawPaperTemplate, getPageDimensions } from '../../utils/inkEngine';
import { FormattingTipsDrawer } from './FormattingTipsDrawer';

interface RichTextEditorProps {
  page: Page;
  pagesInNotebook: Page[];
  onUpdatePage: (pageId: string, updater: (p: Page) => Page) => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onSwitchToCanvas: () => void;
}

const TEXT_COLORS = ['#141412', '#1E3A8A', '#9A3412', '#14532D', '#4338CA', '#7C2D12'];
const HIGHLIGHT_COLORS = [
  { label: 'Amber', hex: '#FEF08A' },
  { label: 'Cobalt', hex: '#DBEAFE' },
  { label: 'Sage', hex: '#DCFCE7' },
  { label: 'Rose', hex: '#FEE2E2' },
];

function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeRichUrl(raw: string, attrName: string): boolean {
  const normalized = raw.replace(/[\u0000-\u0020\u007F]+/g, '').trim().toLowerCase();
  if (!normalized) return true;
  if (normalized.startsWith('#') || normalized.startsWith('/')) return !normalized.startsWith('//');
  if (attrName === 'src' && /^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(normalized)) {
    return true;
  }
  return normalized.startsWith('https://') || normalized.startsWith('http://') || normalized.startsWith('mailto:');
}

function sanitizeRichHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script, style, iframe, object, embed, base, meta, link, form, svg, math').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcset') {
        el.removeAttribute(attr.name);
      } else if (name === 'href' || name === 'src' || name === 'xlink:href' || name === 'formaction' || name === 'poster') {
        if (!isSafeRichUrl(attr.value, name)) {
          el.removeAttribute(attr.name);
        }
      }
    }
  });
  return doc.body.innerHTML;
}

function buildInitialHtmlFromPage(page: Page): string {
  if (page.documentHtml && page.documentHtml.trim()) {
    return sanitizeRichHtml(page.documentHtml);
  }
  return '';
}

function extractCanvasNotesHtml(page: Page): string {
  const canvasBlocks = page.elements
    .filter((el) => el.type === 'text' || el.type === 'sticky')
    .map((el) => String(el.data?.text || '').trim())
    .filter(Boolean);
  const paragraphs = [
    ...canvasBlocks.map((b) => `<p>${escapeHtmlText(b).replace(/\n/g, '<br/>')}</p>`),
    ...(page.handwritingText
      ? [`<blockquote><strong>Handwriting Transcript:</strong> ${escapeHtmlText(page.handwritingText)}</blockquote>`]
      : []),
  ];
  return paragraphs.join('');
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  page,
  pagesInNotebook,
  onUpdatePage,
  onSelectPage,
  onAddPage,
  onSwitchToCanvas,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPageIdRef = useRef<string>(page.id);

  const [showTips, setShowTips] = useState(false);
  const [fontSizePx, setFontSizePx] = useState<number>(16);
  const [lineHeightVal, setLineHeightVal] = useState<'1.4' | '1.65' | '1.9'>('1.65');
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showWikilinkPicker, setShowWikilinkPicker] = useState(false);
  const [textColor, setTextColor] = useState('#141412');

  const activeFont: FontFamilyId = page.documentFont || 'serif';
  const dims = useMemo(() => getPageDimensions(page.paperSize, page.orientation), [page.paperSize, page.orientation]);
  const isDarkPaper = page.paperColor.toLowerCase() === '#1c1d20';

  // Render underlying paper sheet template
  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    if (!bgCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgCanvas.width = dims.width * dpr;
    bgCanvas.height = dims.height * dpr;
    const ctx = bgCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPaperTemplate(
      ctx,
      dims.width,
      dims.height,
      page.template,
      page.paperColor,
      page.margins,
      page.pageNumber,
      page.showPageNumber
    );
  }, [dims.width, dims.height, page.template, page.paperColor, page.margins, page.pageNumber, page.showPageNumber]);

  // Populate editor DOM whenever page changes
  useEffect(() => {
    if (!editorRef.current) return;
    const initial = buildInitialHtmlFromPage(page);
    if (lastPageIdRef.current !== page.id || editorRef.current.innerHTML !== initial) {
      if (lastPageIdRef.current !== page.id || !editorRef.current.innerHTML) {
        editorRef.current.innerHTML = initial;
        lastPageIdRef.current = page.id;
      }
    }
  }, [page]);

  const syncDocumentToPage = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const cleanHtml = sanitizeRichHtml(el.innerHTML);
    const plainText = (el.innerText || el.textContent || '').trim();
    onUpdatePage(page.id, (p) => ({
      ...p,
      documentHtml: cleanHtml,
      documentText: plainText,
    }));
  }, [onUpdatePage, page.id]);

  const execFormat = useCallback(
    (command: string, value?: string) => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      if (command === 'wikilink') {
        setShowWikilinkPicker((v) => !v);
        return;
      }
      if (command === 'inlineCode') {
        const sel = window.getSelection()?.toString() || 'code';
        document.execCommand('insertHTML', false, `<code>${escapeHtmlText(sel)}</code>`);
      } else if (command === 'checklist') {
        document.execCommand('insertHTML', false, '<p>☐ Checklist item</p>');
      } else if (command === 'divider') {
        document.execCommand('insertHTML', false, '<hr/><p><br/></p>');
      } else {
        document.execCommand(command, false, value);
      }
      syncDocumentToPage();
    },
    [syncDocumentToPage]
  );

  const handleSelectFont = (fontId: FontFamilyId) => {
    const css = getFontCssFamily(fontId);
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode)) {
      document.execCommand('fontName', false, css);
      syncDocumentToPage();
    }
    onUpdatePage(page.id, (p) => ({ ...p, documentFont: fontId }));
  };

  const handleInsertSnippet = (html: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const safe = sanitizeRichHtml(html);
    document.execCommand('insertHTML', false, safe);
    syncDocumentToPage();
  };

  // Live Markdown line-start shortcuts on Space
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertHTML', false, '&nbsp;&nbsp;&nbsp;&nbsp;');
      syncDocumentToPage();
      return;
    }

    if (e.key === ' ') {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      const node = sel.anchorNode;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      const textBefore = (node.textContent || '').slice(0, sel.anchorOffset);
      const shortcuts: Record<string, { cmd: string; val?: string }> = {
        '#': { cmd: 'formatBlock', val: 'H1' },
        '##': { cmd: 'formatBlock', val: 'H2' },
        '###': { cmd: 'formatBlock', val: 'H3' },
        '>': { cmd: 'formatBlock', val: 'BLOCKQUOTE' },
        '-': { cmd: 'insertUnorderedList' },
        '*': { cmd: 'insertUnorderedList' },
        '1.': { cmd: 'insertOrderedList' },
      };
      const match = shortcuts[textBefore];
      if (match) {
        e.preventDefault();
        const range = sel.getRangeAt(0);
        range.setStart(node, 0);
        range.setEnd(node, sel.anchorOffset);
        range.deleteContents();
        document.execCommand(match.cmd, false, match.val);
        syncDocumentToPage();
      }
    }
  };

  const plainStats = useMemo(() => {
    const txt = (page.documentText || '').trim();
    const words = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
    const chars = txt.length;
    const mins = Math.max(1, Math.ceil(words / 220));
    return { words, chars, mins };
  }, [page.documentText]);

  const pageIndex = pagesInNotebook.findIndex((p) => p.id === page.id);

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Top Rich Text Formatting Glass Dock */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--folio-border)] bg-[var(--folio-surface)]/92 px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1">
          {/* Font Family Selector (7 Handwriting Fonts + 3 Editorial) */}
          <div className="relative flex items-center">
            <select
              value={activeFont}
              onChange={(e) => handleSelectFont(e.target.value as FontFamilyId)}
              aria-label="Select writing font"
              className="h-7 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 text-xs font-medium text-[var(--folio-ink)] outline-none focus:border-[var(--folio-accent)]"
              style={{ fontFamily: getFontCssFamily(activeFont) }}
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

          {/* Font Size + Stepper */}
          <div className="flex items-center rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)]">
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.max(8, s - 2))}
              className="h-7 px-1.5 font-mono-tabular text-[10px] font-semibold text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
              title="Decrease text size"
            >
              A-
            </button>
            <select
              value={fontSizePx}
              onChange={(e) => setFontSizePx(Number(e.target.value))}
              aria-label="Base font size"
              className="h-7 border-x border-[var(--folio-border)] bg-transparent px-1.5 font-mono-tabular text-[11px] text-[var(--folio-ink)] outline-none"
            >
              {[8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 60, 72].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}px
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.min(96, s + 2))}
              className="h-7 px-1.5 font-mono-tabular text-[11px] font-semibold text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
              title="Increase text size"
            >
              A+
            </button>
          </div>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {/* Headings & Block Formats */}
          <button
            type="button"
            onClick={() => execFormat('formatBlock', 'H1')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Heading 1 (# + Space)"
          >
            <Heading1 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('formatBlock', 'H2')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Heading 2 (## + Space)"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('formatBlock', 'H3')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Heading 3 (### + Space)"
          >
            <Heading3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('formatBlock', 'P')}
            className="rounded px-1.5 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Normal Paragraph"
          >
            Body
          </button>
          <button
            type="button"
            onClick={() => execFormat('formatBlock', 'BLOCKQUOTE')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Editorial Quote (> + Space)"
          >
            <Quote className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {/* Inline Character Formatting */}
          <button
            type="button"
            onClick={() => execFormat('bold')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Bold (Ctrl/Cmd + B)"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('italic')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Italic (Ctrl/Cmd + I)"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('underline')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Underline (Ctrl/Cmd + U)"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('strikeThrough')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Strikethrough"
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('inlineCode')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Inline Code"
          >
            <Code className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {/* Lists & Structure */}
          <button
            type="button"
            onClick={() => execFormat('insertUnorderedList')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Bullet List (- + Space)"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('insertOrderedList')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Numbered List (1. + Space)"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('checklist')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Insert Checklist Line"
          >
            <CheckSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('divider')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Insert Horizontal Rule"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {/* Alignment */}
          <button
            type="button"
            onClick={() => execFormat('justifyLeft')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Align Left"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('justifyCenter')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Align Center"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('justifyRight')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Align Right"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('justifyFull')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Justify"
          >
            <AlignJustify className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {/* Ink Text Color & Highlight */}
          <div className="flex items-center gap-1">
            {TEXT_COLORS.slice(0, 4).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setTextColor(c);
                  execFormat('foreColor', c);
                }}
                className="h-4 w-4 rounded-full border border-black/20 transition-transform hover:scale-110"
                style={{ backgroundColor: c }}
                title={`Ink text color ${c}`}
              />
            ))}
            <input
              type="color"
              value={textColor}
              onChange={(e) => {
                setTextColor(e.target.value);
                execFormat('foreColor', e.target.value);
              }}
              className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
              title="Custom text color"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowHighlightMenu((v) => !v)}
              className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
              title="Highlight Selected Text"
            >
              <Highlighter className="h-3.5 w-3.5" />
            </button>
            {showHighlightMenu && (
              <div className="absolute top-8 left-0 z-40 flex items-center gap-1.5 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1.5 shadow-lg">
                {HIGHLIGHT_COLORS.map((h) => (
                  <button
                    key={h.hex}
                    type="button"
                    onClick={() => {
                      execFormat('hiliteColor', h.hex);
                      setShowHighlightMenu(false);
                    }}
                    className="h-5 w-5 rounded border border-black/15"
                    style={{ backgroundColor: h.hex }}
                    title={`Highlight ${h.label}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => {
                    execFormat('hiliteColor', 'transparent');
                    setShowHighlightMenu(false);
                  }}
                  className="rounded px-1.5 py-0.5 text-[10px] text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowWikilinkPicker((v) => !v)}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
              title="Insert [[Wikilink]] to another page"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Link</span>
            </button>
            {showWikilinkPicker && (
              <div className="absolute top-8 left-0 z-40 w-60 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-2 shadow-xl">
                <div className="mb-1.5 text-[10px] font-semibold text-[var(--folio-ink-muted)]">
                  Insert Bidirectional [[Wikilink]]
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto">
                  {pagesInNotebook.map((pg) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => {
                        const el = editorRef.current;
                        if (el) {
                          el.focus();
                          document.execCommand('insertText', false, `[[${pg.title}]] `);
                          syncDocumentToPage();
                        }
                        setShowWikilinkPicker(false);
                      }}
                      className="block w-full truncate rounded px-2 py-1 text-left text-xs hover:bg-[var(--folio-surface-alt)]"
                    >
                      {pg.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => execFormat('removeFormat')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Clear Formatting"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right Toolbar Group: Rhythm, Undo/Redo, Canvas Toggle & Formatting Tips */}
        <div className="flex items-center gap-1.5">
          <select
            value={lineHeightVal}
            onChange={(e) => setLineHeightVal(e.target.value as '1.4' | '1.65' | '1.9')}
            aria-label="Line spacing"
            className="h-7 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-1.5 font-mono-tabular text-[11px] text-[var(--folio-ink)] outline-none"
            title="Line Rhythm"
          >
            <option value="1.4">1.4× Tight</option>
            <option value="1.65">1.65× Editorial</option>
            <option value="1.9">1.9× Airy</option>
          </select>

          <button
            type="button"
            onClick={() => execFormat('undo')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => execFormat('redo')}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            title="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <div className="mx-0.5 h-5 w-px bg-[var(--folio-border)]" />

          {(page.elements.some((e) => e.type === 'text' || e.type === 'sticky') || page.handwritingText) &&
            !page.documentText && (
              <button
                type="button"
                onClick={() => handleInsertSnippet(extractCanvasNotesHtml(page))}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--folio-border)] px-2 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
                title="Copy floating canvas notes &amp; ink transcript into this document"
              >
                <span>Import Canvas Notes</span>
              </button>
            )}

          <button
            type="button"
            onClick={onSwitchToCanvas}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--folio-border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
            title="Switch to Freehand Ink & Canvas"
          >
            <PenTool className="h-3 w-3" />
            <span>Ink Canvas</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTips((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showTips
                ? 'bg-[var(--folio-accent)] text-white'
                : 'border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink)] hover:border-[var(--folio-accent)]'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Formatting Tips</span>
          </button>
        </div>
      </div>

      {/* Main Editor Desk + Optional Formatting Tips Drawer */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="folio-cinema-desk relative flex flex-1 justify-center overflow-auto p-6 md:p-10">
          <div
            className="folio-sheet-shadow relative shrink-0 overflow-hidden transition-shadow duration-200"
            style={{
              width: dims.width,
              minHeight: dims.height,
              backgroundColor: page.paperColor || '#FFFFFF',
            }}
          >
            {/* Paper template backdrop */}
            <canvas ref={bgCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

            {/* Editable Sheet Header + Rich Prose Content */}
            <div
              className="relative z-10 flex min-h-full flex-col"
              style={{
                paddingTop: Math.max(44, page.margins),
                paddingBottom: Math.max(64, page.margins),
                paddingLeft: Math.max(52, page.margins + 8),
                paddingRight: Math.max(52, page.margins + 8),
                color: isDarkPaper ? '#F3F2EE' : '#141412',
              }}
            >
              {/* Inline Editable Document Title */}
              <div className="mb-5 border-b border-black/10 pb-3">
                <div className="mb-1 flex items-center justify-between text-[11px] opacity-60">
                  <span>
                    Page {String(page.pageNumber).padStart(2, '0')} · {page.paperSize}
                  </span>
                  <span className="font-mono-tabular">{HANDWRITING_FONTS.find((f) => f.id === activeFont)?.label || 'Editorial'}</span>
                </div>
                <input
                  value={page.title}
                  onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, title: e.target.value }))}
                  placeholder="Untitled Sheet..."
                  className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none"
                  style={{
                    fontFamily: getFontCssFamily(activeFont),
                    color: isDarkPaper ? '#F3F2EE' : '#141412',
                  }}
                />
              </div>

              {/* WYSIWYG ContentEditable Surface */}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={syncDocumentToPage}
                onBlur={syncDocumentToPage}
                onKeyDown={handleKeyDown}
                data-placeholder="Start writing here... Type '# ' for Heading, '- ' for bullets, '> ' for quote, or open Formatting Tips to switch handwriting fonts and insert templates."
                className="folio-doc-editor flex-1"
                style={{
                  fontFamily: getFontCssFamily(activeFont),
                  fontSize: `${fontSizePx}px`,
                  lineHeight: lineHeightVal,
                }}
              />
            </div>
          </div>
        </div>

        {showTips && (
          <FormattingTipsDrawer
            activeFont={activeFont}
            onSelectFont={handleSelectFont}
            onInsertSnippet={handleInsertSnippet}
            onApplyCommand={execFormat}
            onClose={() => setShowTips(false)}
          />
        )}
      </div>

      {/* Bottom Cinematic Status & Page Navigation Bar */}
      <div className="z-20 flex items-center justify-between border-t border-[var(--folio-border)] bg-[var(--folio-surface)]/92 px-4 py-1.5 text-xs backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pageIndex <= 0}
            onClick={() => pageIndex > 0 && onSelectPage(pagesInNotebook[pageIndex - 1].id)}
            className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] disabled:opacity-35"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-mono-tabular text-[var(--folio-ink)]">
            Page {String(page.pageNumber).padStart(2, '0')} / {String(pagesInNotebook.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            disabled={pageIndex >= pagesInNotebook.length - 1}
            onClick={() => pageIndex < pagesInNotebook.length - 1 && onSelectPage(pagesInNotebook[pageIndex + 1].id)}
            className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] disabled:opacity-35"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onAddPage}
            className="ml-2 inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3 w-3" /> Add Page
          </button>
        </div>

        <div className="flex items-center gap-3 font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">
          <span>{plainStats.words} words</span>
          <span aria-hidden="true">·</span>
          <span>{plainStats.chars} chars</span>
          <span aria-hidden="true">·</span>
          <span>{plainStats.mins} min read</span>
        </div>

        <div className="hidden items-center gap-2 text-[11px] text-[var(--folio-ink-muted)] md:flex">
          <BookOpen className="h-3.5 w-3.5 text-[var(--folio-accent)]" />
          <span>Tip: Type # + Space for headings</span>
        </div>
      </div>
    </div>
  );
};
