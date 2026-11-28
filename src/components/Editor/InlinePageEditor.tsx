import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BarChart3,
  Bold,
  CalendarClock,
  CaseSensitive,
  CheckSquare,
  Code,
  Copy,
  Eraser,
  FileDown,
  Focus,
  Grid3x3,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Minus,
  Quote,
  Rows3,
  Search,
  Sparkles,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Underline,
  X,
} from 'lucide-react';
import { FontFamilyId, Page } from '../../types/folio';
import { EDITORIAL_FONTS, getFontCssFamily, HANDWRITING_FONTS } from '../../utils/fonts';
import { getTemplateTextLayout, isColorDark } from '../../utils/inkEngine';

const TEXT_COLORS = ['#141412', '#1E3A8A', '#9A3412', '#14532D', '#4338CA', '#7C2D12'];
const HIGHLIGHT_COLORS = [
  { label: 'Amber', hex: '#FEF08A' },
  { label: 'Cobalt', hex: '#DBEAFE' },
  { label: 'Sage', hex: '#DCFCE7' },
  { label: 'Rose', hex: '#FEE2E2' },
];

export function escapeHtmlText(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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

export function sanitizeRichHtml(rawHtml: string): string {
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

export function extractDocumentHeadings(html: string): { id: string; level: number; text: string }[] {
  if (!html) return [];
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const nodes = Array.from(doc.querySelectorAll('h1, h2, h3'));
    return nodes
      .map((el, idx) => ({
        id: `hd_${idx}`,
        level: Number(el.tagName.slice(1)) || 1,
        text: (el.textContent || '').trim(),
      }))
      .filter((h) => h.text.length > 0);
  } catch {
    return [];
  }
}

export function htmlToMarkdown(title: string, html: string, fallbackText: string): string {
  if (!html) return `# ${title}\n\n${fallbackText}`;
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const lines: string[] = [`# ${title}`, ''];
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner: string = Array.from(el.childNodes).map(walk).join('');
    if (tag === 'h1') return `# ${inner}\n`;
    if (tag === 'h2') return `## ${inner}\n`;
    if (tag === 'h3') return `### ${inner}\n`;
    if (tag === 'blockquote') return `> ${inner.trim()}\n`;
    if (tag === 'hr') return `---\n`;
    if (tag === 'strong' || tag === 'b') return `**${inner}**`;
    if (tag === 'em' || tag === 'i') return `*${inner}*`;
    if (tag === 'code') return `\`${inner}\``;
    if (tag === 'li') return `- ${inner}\n`;
    if (tag === 'p' || tag === 'div') return `${inner}\n`;
    if (tag === 'br') return '\n';
    return inner;
  };
  lines.push(Array.from(doc.body.childNodes).map(walk).join('\n').replace(/\n{3,}/g, '\n\n').trim());
  return lines.join('\n');
}

interface InlineTextToolbarProps {
  page: Page;
  pagesInNotebook: Page[];
  editorRef: React.RefObject<HTMLDivElement | null>;
  showTips: boolean;
  showFindReplace: boolean;
  typewriterScroll?: boolean;
  onToggleTypewriterScroll?: () => void;
  onToggleTips: () => void;
  onToggleFindReplace: () => void;
  onExecFormat: (command: string, value?: string) => void;
  onSelectFont: (fontId: FontFamilyId) => void;
  onUpdatePage: (pageId: string, updater: (p: Page) => Page) => void;
  onSyncDocument: () => void;
  onInsertHtml: (html: string) => void;
  onSendInkToEditor?: () => void;
  onNotify?: (msg: string) => void;
}

export const InlineTextToolbar: React.FC<InlineTextToolbarProps> = ({
  page,
  pagesInNotebook,
  editorRef,
  showTips,
  showFindReplace,
  typewriterScroll = false,
  onToggleTypewriterScroll,
  onToggleTips,
  onToggleFindReplace,
  onExecFormat,
  onSelectFont,
  onUpdatePage,
  onSyncDocument,
  onInsertHtml,
  onSendInkToEditor,
  onNotify,
}) => {
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showWikilinkPicker, setShowWikilinkPicker] = useState(false);
  const [showOutlineMenu, setShowOutlineMenu] = useState(false);
  const [showCaseMenu, setShowCaseMenu] = useState(false);
  const [showStatsPopover, setShowStatsPopover] = useState(false);
  const [textColor, setTextColor] = useState('#141412');
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);

  const activeFont: FontFamilyId = page.documentFont || 'serif';
  const fontSizePx = page.documentFontSize || 16;
  const lineHeightVal = page.documentLineHeight || '1.65';
  const isBaselineLocked = page.baselineLocked ?? (page.template === 'ruled' || page.template === 'cornell');
  const headings = useMemo(() => extractDocumentHeadings(page.documentHtml || ''), [page.documentHtml]);

  const docStats = useMemo(() => {
    const raw = (page.documentText || '').trim();
    const words = raw ? raw.split(/\s+/).length : 0;
    const chars = raw.length;
    const sentences = raw ? raw.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = raw ? raw.split(/\n+/).filter((p) => p.trim().length > 0).length : 0;
    const avgWordLen = words > 0 ? (raw.replace(/\s+/g, '').length / words).toFixed(1) : '0.0';
    return { words, chars, sentences, paragraphs, avgWordLen, readMins: Math.max(1, Math.ceil(words / 200)) };
  }, [page.documentText]);

  const handleInsertInlineTable = () => {
    onInsertHtml(
      `<table><thead><tr><th>Topic</th><th>Observation</th><th>Reference</th></tr></thead><tbody><tr><td>Item 01</td><td>Details...</td><td>p. 1</td></tr><tr><td>Item 02</td><td>Details...</td><td>p. 2</td></tr></tbody></table><p><br/></p>`
    );
    onNotify?.('Inserted 3×3 editorial table');
  };

  const handleInlineImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      if (src) {
        onInsertHtml(`<p><img src="${src}" alt="${escapeHtmlText(file.name)}" /></p><p><br/></p>`);
        onNotify?.(`Inserted inline image "${file.name}"`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTransformCase = (mode: 'upper' | 'lower' | 'title') => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      onNotify?.('Select some text first to transform case');
      setShowCaseMenu(false);
      return;
    }
    const raw = sel.toString();
    const transformed =
      mode === 'upper'
        ? raw.toUpperCase()
        : mode === 'lower'
        ? raw.toLowerCase()
        : raw.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    document.execCommand('insertText', false, transformed);
    onSyncDocument();
    setShowCaseMenu(false);
  };

  const handleExportMarkdown = () => {
    const md = htmlToMarkdown(page.title, page.documentHtml || '', page.documentText || '');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${page.title.replace(/[^a-z0-9-_]+/gi, '_') || 'folio_page'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported page as Markdown (.md)');
  };

  const handleCopyPlainText = async () => {
    const text = (editorRef.current?.innerText || page.documentText || '').trim();
    if (!text) {
      onNotify?.('No typed text on this page yet');
      return;
    }
    await navigator.clipboard?.writeText(text).catch(() => {});
    onNotify?.('Copied page text to clipboard');
  };

  const PAGE_FONT_SIZES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 60, 72];
  const [selectionSizePx, setSelectionSizePx] = useState<string>('');

  const applySelectionFontSize = (px: number) => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.isCollapsed || !el.contains(sel.anchorNode)) {
      onUpdatePage(page.id, (p) => ({ ...p, documentFontSize: px }));
      onNotify?.(`Page base size set to ${px}px`);
      return;
    }
    el.focus();
    document.execCommand('fontSize', false, '7');
    el.querySelectorAll('font[size="7"]').forEach((node) => {
      const span = document.createElement('span');
      span.style.fontSize = `${px}px`;
      while (node.firstChild) span.appendChild(node.firstChild);
      node.parentNode?.replaceChild(span, node);
    });
    onSyncDocument();
    onNotify?.(`Applied ${px}px to selected text`);
  };

  const stepFontSize = (delta: number) => {
    const sel = window.getSelection();
    const hasSelection = Boolean(sel && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode));
    if (hasSelection) {
      const anchorEl =
        sel!.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? (sel!.anchorNode as HTMLElement)
          : sel!.anchorNode?.parentElement;
      const computed = anchorEl ? Math.round(parseFloat(window.getComputedStyle(anchorEl).fontSize) || fontSizePx) : fontSizePx;
      const next = Math.max(8, Math.min(96, computed + delta));
      applySelectionFontSize(next);
      return;
    }
    const next = Math.max(8, Math.min(96, fontSizePx + delta));
    onUpdatePage(page.id, (p) => ({ ...p, documentFontSize: next }));
  };

  return (
    <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--folio-border)] bg-[var(--folio-surface-alt)]/95 px-3 py-1.5 backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-1">
        {/* Font Family Selector (7 Handwriting Fonts + 3 Editorial) */}
        <select
          value={activeFont}
          onChange={(e) => onSelectFont(e.target.value as FontFamilyId)}
          aria-label="Select writing font"
          className="h-7 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 text-xs font-medium text-[var(--folio-ink)] outline-none focus:border-[var(--folio-accent)]"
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

        {/* Page Base Font Size + Stepper */}
        <div className="flex items-center rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)]">
          <button
            type="button"
            onClick={() => stepFontSize(-2)}
            className="h-7 px-1.5 font-mono-tabular text-[10px] font-semibold text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Decrease font size (or selected text size) by 2px"
          >
            A-
          </button>
          <select
            value={PAGE_FONT_SIZES.includes(fontSizePx) ? fontSizePx : 16}
            onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, documentFontSize: Number(e.target.value) }))}
            aria-label="Base font size"
            className="h-7 border-x border-[var(--folio-border)] bg-transparent px-1 font-mono-tabular text-[11px] text-[var(--folio-ink)] outline-none"
            title="Page Base Font Size"
          >
            {!PAGE_FONT_SIZES.includes(fontSizePx) && (
              <option value={fontSizePx}>{fontSizePx}px</option>
            )}
            {PAGE_FONT_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz}px
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => stepFontSize(2)}
            className="h-7 px-1.5 font-mono-tabular text-[11px] font-semibold text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            title="Increase font size (or selected text size) by 2px"
          >
            A+
          </button>
        </div>

        {/* Inline Selection Size Override */}
        <select
          value={selectionSizePx}
          onChange={(e) => {
            const val = Number(e.target.value);
            if (val) applySelectionFontSize(val);
            setSelectionSizePx('');
          }}
          aria-label="Apply size to selected text"
          className="h-7 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 font-mono-tabular text-[10px] text-[var(--folio-ink-muted)] outline-none hover:border-[var(--folio-accent)]"
          title="Highlight text & pick a custom size for just that selection"
        >
          <option value="">Sel Size</option>
          {PAGE_FONT_SIZES.map((sz) => (
            <option key={`sel_${sz}`} value={sz}>
              {sz}px
            </option>
          ))}
        </select>

        {/* Line Rhythm */}
        <select
          value={lineHeightVal}
          onChange={(e) =>
            onUpdatePage(page.id, (p) => ({
              ...p,
              documentLineHeight: e.target.value as '1.2' | '1.4' | '1.65' | '1.9' | '2.2',
            }))
          }
          aria-label="Line spacing"
          className="h-7 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 font-mono-tabular text-[11px] text-[var(--folio-ink)] outline-none"
          title="Line Spacing"
        >
          <option value="1.2">1.2× Compact</option>
          <option value="1.4">1.4× Tight</option>
          <option value="1.65">1.65× Editorial</option>
          <option value="1.9">1.9× Airy</option>
          <option value="2.2">2.2× Double</option>
        </select>

        <div className="mx-0.5 h-5 w-px bg-[var(--folio-border)]" />

        {/* Headings & Blocks */}
        <button
          type="button"
          onClick={() => onExecFormat('formatBlock', 'H1')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Heading 1 (# + Space)"
        >
          <Heading1 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('formatBlock', 'H2')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Heading 2 (## + Space)"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('formatBlock', 'H3')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Heading 3 (### + Space)"
        >
          <Heading3 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('formatBlock', 'P')}
          className="rounded px-1.5 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
          title="Body Paragraph (Ctrl/Cmd + Alt + 0)"
        >
          Body
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('formatBlock', 'BLOCKQUOTE')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Blockquote (> + Space)"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-[var(--folio-border)]" />

        {/* Inline Marks */}
        <button
          type="button"
          onClick={() => onExecFormat('bold')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Bold (Ctrl/Cmd + B)"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('italic')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Italic (Ctrl/Cmd + I)"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('underline')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Underline (Ctrl/Cmd + U)"
        >
          <Underline className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('strikeThrough')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Strikethrough (Ctrl/Cmd + Shift + X)"
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('inlineCode')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Inline Code (`code`)"
        >
          <Code className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('subscript')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Subscript"
        >
          <Subscript className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('superscript')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Superscript"
        >
          <Superscript className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-[var(--folio-border)]" />

        {/* Lists & Structure */}
        <button
          type="button"
          onClick={() => onExecFormat('insertUnorderedList')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Bullet List (- + Space)"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('insertOrderedList')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Numbered List (1. + Space)"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('checklist')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Insert Interactive Checklist Item ([] + Space)"
        >
          <CheckSquare className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('divider')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Insert Horizontal Rule (--- + Space)"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            onInsertHtml(
              `<blockquote><strong>Key Insight:</strong> Capture core summary or thesis statement here.</blockquote><p><br/></p>`
            )
          }
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Insert Editorial Callout Block"
        >
          <Sparkles className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            const stamp = new Date().toLocaleString([], {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            onInsertHtml(`<code>${escapeHtmlText(stamp)}</code>&nbsp;`);
          }}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Insert Current Date & Time Stamp"
        >
          <CalendarClock className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-[var(--folio-border)]" />

        {/* Alignment */}
        <button
          type="button"
          onClick={() => onExecFormat('justifyLeft')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Align Left"
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('justifyCenter')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Align Center"
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('justifyRight')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Align Right"
        >
          <AlignRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onExecFormat('justifyFull')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Justify"
        >
          <AlignJustify className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-5 w-px bg-[var(--folio-border)]" />

        {/* Text Color + Highlight */}
        <div className="flex items-center gap-1">
          {TEXT_COLORS.slice(0, 4).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setTextColor(c);
                onExecFormat('foreColor', c);
              }}
              className="h-3.5 w-3.5 rounded-full border border-black/20 transition-transform hover:scale-110"
              style={{ backgroundColor: c }}
              title={`Text color ${c}`}
            />
          ))}
          <input
            type="color"
            value={textColor}
            onChange={(e) => {
              setTextColor(e.target.value);
              onExecFormat('foreColor', e.target.value);
            }}
            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
            title="Custom Text Color"
          />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowHighlightMenu((v) => !v)}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
            title="Highlight Selected Text (Ctrl/Cmd + Shift + H)"
          >
            <Highlighter className="h-3.5 w-3.5" />
          </button>
          {showHighlightMenu && (
            <div className="absolute top-8 left-0 z-50 flex items-center gap-1.5 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1.5 shadow-lg">
              {HIGHLIGHT_COLORS.map((h) => (
                <button
                  key={h.hex}
                  type="button"
                  onClick={() => {
                    onExecFormat('hiliteColor', h.hex);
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
                  onExecFormat('hiliteColor', 'transparent');
                  setShowHighlightMenu(false);
                }}
                className="rounded px-1.5 py-0.5 text-[10px] text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Case Transform */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCaseMenu((v) => !v)}
            className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
            title="Transform Text Case"
          >
            <CaseSensitive className="h-3.5 w-3.5" />
          </button>
          {showCaseMenu && (
            <div className="absolute top-8 left-0 z-50 flex flex-col gap-0.5 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 shadow-lg text-[11px]">
              <button
                type="button"
                onClick={() => handleTransformCase('upper')}
                className="rounded px-2.5 py-1 text-left hover:bg-[var(--folio-surface-alt)] whitespace-nowrap"
              >
                UPPERCASE
              </button>
              <button
                type="button"
                onClick={() => handleTransformCase('lower')}
                className="rounded px-2.5 py-1 text-left hover:bg-[var(--folio-surface-alt)] whitespace-nowrap"
              >
                lowercase
              </button>
              <button
                type="button"
                onClick={() => handleTransformCase('title')}
                className="rounded px-2.5 py-1 text-left hover:bg-[var(--folio-surface-alt)] whitespace-nowrap"
              >
                Title Case
              </button>
            </div>
          )}
        </div>

        {/* Wikilink Picker */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowWikilinkPicker((v) => !v)}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
            title="Insert [[Wikilink]]"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Link</span>
          </button>
          {showWikilinkPicker && (
            <div className="absolute top-8 left-0 z-50 w-60 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-2 shadow-xl">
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
                        onSyncDocument();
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
          onClick={() => onExecFormat('removeFormat')}
          className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
          title="Clear Formatting"
        >
          <Eraser className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Right actions: Baseline Lock, Margin Guides, Table, Image, Ink->Text, Typewriter, Outline, Stats, Find/Replace, Copy, Markdown, Tips */}
      <div className="flex flex-wrap items-center gap-1">
        <input
          ref={inlineImageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleInlineImageFile}
        />

        <button
          type="button"
          onClick={() => onUpdatePage(page.id, (p) => ({ ...p, baselineLocked: !isBaselineLocked }))}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
            isBaselineLocked
              ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
              : 'border-[var(--folio-border)] bg-[var(--folio-surface)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
          }`}
          title="Snap typed text lines directly onto paper rules & template grid"
        >
          <Rows3 className="h-3 w-3" />
          <span>Rule Lock</span>
        </button>

        <button
          type="button"
          onClick={() => onUpdatePage(page.id, (p) => ({ ...p, showMarginGuides: !p.showMarginGuides }))}
          className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
            page.showMarginGuides
              ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)]/15 text-[var(--folio-accent)]'
              : 'border-[var(--folio-border)] bg-[var(--folio-surface)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
          }`}
          title="Toggle Paper Margin & Alignment Frame Guides"
        >
          <Grid3x3 className="h-3 w-3" />
        </button>

        {onToggleTypewriterScroll && (
          <button
            type="button"
            onClick={onToggleTypewriterScroll}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
              typewriterScroll
                ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                : 'border-[var(--folio-border)] bg-[var(--folio-surface)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
            }`}
            title="Typewriter Focus Scroll (keeps active typing line centered)"
          >
            <Focus className="h-3 w-3" />
          </button>
        )}

        <button
          type="button"
          onClick={handleInsertInlineTable}
          className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
          title="Insert Table into Page Body"
        >
          <Table className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => inlineImageInputRef.current?.click()}
          className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
          title="Insert Inline Image into Page Body"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </button>

        {onSendInkToEditor && (page.strokes.length > 0 || Boolean(page.handwritingText)) && (
          <button
            type="button"
            onClick={onSendInkToEditor}
            className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] font-medium text-[var(--folio-ink)] hover:border-[var(--folio-accent)] whitespace-nowrap shrink-0"
            title="Convert page handwriting strokes and append into typed text"
          >
            <Sparkles className="h-3 w-3 text-[var(--folio-accent)]" />
            <span>Ink→Text</span>
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStatsPopover((v) => !v)}
            className={`rounded border p-1 ${
              showStatsPopover
                ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                : 'border-[var(--folio-border)] bg-[var(--folio-surface)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
            }`}
            title="Document Metrics & Readability"
          >
            <BarChart3 className="h-3.5 w-3.5" />
          </button>
          {showStatsPopover && (
            <div className="absolute top-8 right-0 z-50 w-56 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-3 text-xs shadow-xl">
              <div className="mb-2 font-semibold text-[var(--folio-ink)]">Page Text Metrics</div>
              <div className="space-y-1 font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">
                <div className="flex justify-between">
                  <span>Words</span>
                  <span className="text-[var(--folio-ink)]">{docStats.words}</span>
                </div>
                <div className="flex justify-between">
                  <span>Characters</span>
                  <span className="text-[var(--folio-ink)]">{docStats.chars}</span>
                </div>
                <div className="flex justify-between">
                  <span>Paragraphs</span>
                  <span className="text-[var(--folio-ink)]">{docStats.paragraphs}</span>
                </div>
                <div className="flex justify-between">
                  <span>Sentences</span>
                  <span className="text-[var(--folio-ink)]">{docStats.sentences}</span>
                </div>
                <div className="flex justify-between">
                  <span>Avg Word Len</span>
                  <span className="text-[var(--folio-ink)]">{docStats.avgWordLen} chars</span>
                </div>
                <div className="flex justify-between border-t border-[var(--folio-border)] pt-1">
                  <span>Reading Time</span>
                  <span className="text-[var(--folio-ink)]">~{docStats.readMins} min</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowOutlineMenu((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
            title="Page Headings Outline"
          >
            <ListTree className="h-3.5 w-3.5" />
            <span>Outline</span>
          </button>
          {showOutlineMenu && (
            <div className="absolute top-8 right-0 z-50 w-64 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-2 shadow-xl text-xs">
              <div className="mb-1.5 px-1 text-[10px] font-semibold text-[var(--folio-ink-muted)]">
                Headings on This Page
              </div>
              {headings.length === 0 ? (
                <p className="px-1 py-2 text-[11px] text-[var(--folio-ink-subtle)]">
                  Type # + Space to create headings and populate the outline.
                </p>
              ) : (
                <div className="max-h-48 space-y-1 overflow-y-auto">
                  {headings.map((h, i) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        const els = editorRef.current?.querySelectorAll('h1, h2, h3');
                        const target = els?.[i];
                        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        setShowOutlineMenu(false);
                      }}
                      className="block w-full truncate rounded px-2 py-1 text-left hover:bg-[var(--folio-surface-alt)]"
                      style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
                    >
                      {h.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleFindReplace}
          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
            showFindReplace
              ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
              : 'border-[var(--folio-border)] bg-[var(--folio-surface)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
          }`}
          title="Find & Replace in Page (Ctrl/Cmd + F)"
        >
          <Search className="h-3 w-3" />
          <span>Find</span>
        </button>

        <button
          type="button"
          onClick={handleCopyPlainText}
          className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
          title="Copy Plain Text"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleExportMarkdown}
          className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] font-medium text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
          title="Export Page as Markdown (.md)"
        >
          <FileDown className="h-3 w-3" />
          <span>.MD</span>
        </button>

        <button
          type="button"
          onClick={onToggleTips}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            showTips
              ? 'bg-[var(--folio-accent)] text-white'
              : 'border border-[var(--folio-border)] bg-[var(--folio-surface)] text-[var(--folio-ink)] hover:border-[var(--folio-accent)]'
          }`}
          title="Open Handwriting Fonts, Shortcuts & Craft Tips"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span>Tips</span>
        </button>
      </div>
    </div>
  );
};

interface FindReplaceBarProps {
  editorRef: React.RefObject<HTMLDivElement | null>;
  syncVersion?: number;
  onSyncDocument: () => void;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const FindReplaceBar: React.FC<FindReplaceBarProps> = ({
  editorRef,
  syncVersion = 0,
  onSyncDocument,
  onClose,
  onNotify,
}) => {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCase, setMatchCase] = useState(false);

  const matchCount = useMemo(() => {
    if (!findText.trim()) return 0;
    const content = editorRef.current?.innerText || '';
    const flags = matchCase ? 'g' : 'gi';
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (content.match(new RegExp(escaped, flags)) || []).length;
  }, [findText, matchCase, editorRef, syncVersion]);

  const handleFindNext = () => {
    if (!findText.trim()) return;
    const winFind = (window as any).find;
    if (typeof winFind === 'function') {
      const ok = winFind.call(window, findText, matchCase, false, true, false, false, false);
      if (!ok) onNotify?.(`No match found for "${findText}"`);
    }
  };

  const handleReplaceAll = () => {
    const el = editorRef.current;
    if (!el || !findText.trim()) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, matchCase ? 'g' : 'gi');
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let replacedCount = 0;
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
    for (const txtNode of nodes) {
      const val = txtNode.nodeValue || '';
      if (regex.test(val)) {
        const matches = val.match(regex);
        replacedCount += matches ? matches.length : 0;
        txtNode.nodeValue = val.replace(regex, replaceText);
      }
    }
    if (replacedCount > 0) {
      onSyncDocument();
      onNotify?.(`Replaced ${replacedCount} occurrence${replacedCount > 1 ? 's' : ''}`);
    } else {
      onNotify?.(`No matches for "${findText}"`);
    }
  };

  return (
    <div className="z-20 flex flex-wrap items-center gap-2 border-b border-[var(--folio-border)] bg-[var(--folio-surface)] px-4 py-1.5 text-xs">
      <div className="flex items-center gap-1.5">
        <Search className="h-3.5 w-3.5 text-[var(--folio-ink-subtle)]" />
        <input
          autoFocus
          value={findText}
          onChange={(e) => setFindText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleFindNext();
            }
          }}
          placeholder="Find in page..."
          className="w-40 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs outline-none focus:border-[var(--folio-accent)]"
        />
        <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">{matchCount} found</span>
      </div>

      <input
        value={replaceText}
        onChange={(e) => setReplaceText(e.target.value)}
        placeholder="Replace with..."
        className="w-40 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs outline-none focus:border-[var(--folio-accent)]"
      />

      <button
        type="button"
        onClick={() => setMatchCase((v) => !v)}
        className={`rounded border px-2 py-1 font-mono-tabular text-[11px] ${
          matchCase
            ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
            : 'border-[var(--folio-border)] text-[var(--folio-ink-muted)]'
        }`}
        title="Match Case"
      >
        Aa
      </button>
      <button
        type="button"
        onClick={handleFindNext}
        className="rounded border border-[var(--folio-border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
      >
        Find Next
      </button>
      <button
        type="button"
        onClick={handleReplaceAll}
        className="rounded bg-[var(--folio-accent)] px-2.5 py-1 text-[11px] font-medium text-white whitespace-nowrap shrink-0"
      >
        Replace All
      </button>
      <button
        type="button"
        onClick={onClose}
        className="ml-auto rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
        aria-label="Close Find and Replace"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

interface InlineTextLayerProps {
  page: Page;
  dims: { width: number; height: number };
  editorRef: React.RefObject<HTMLDivElement | null>;
  isTextEditing: boolean;
  typewriterScroll?: boolean;
  onSyncDocument: () => void;
  onUpdatePage: (pageId: string, updater: (p: Page) => Page) => void;
  onExecFormat: (command: string, value?: string) => void;
  onOpenFindReplace: () => void;
}

export const InlineTextLayer: React.FC<InlineTextLayerProps> = ({
  page,
  dims,
  editorRef,
  isTextEditing,
  typewriterScroll = false,
  onSyncDocument,
  onUpdatePage,
  onExecFormat,
  onOpenFindReplace,
}) => {
  const activeFont: FontFamilyId = page.documentFont || 'serif';
  const fontSizePx = page.documentFontSize || 16;
  const lineHeightVal = page.documentLineHeight || '1.65';
  const isDarkPaper = isColorDark(page.paperColor);
  const lastSyncedPageId = React.useRef<string>('');
  const [isOverflowing, setIsOverflowing] = useState(false);

  const layout = useMemo(
    () => getTemplateTextLayout(page.template, page.margins, dims),
    [page.template, page.margins, dims]
  );

  const isBaselineLocked = page.baselineLocked ?? (page.template === 'ruled' || page.template === 'cornell');

  const buildHtml = useCallback((pg: Page) => {
    if (pg.documentHtml && pg.documentHtml.trim()) {
      return sanitizeRichHtml(pg.documentHtml);
    }
    if (pg.documentText && pg.documentText.trim()) {
      return pg.documentText
        .split('\n')
        .map((line) => `<p>${escapeHtmlText(line) || '<br/>'}</p>`)
        .join('');
    }
    return '';
  }, []);

  const checkOverflow = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    setIsOverflowing(el.scrollHeight > el.clientHeight + 8);
  }, [editorRef]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (lastSyncedPageId.current !== page.id) {
      el.innerHTML = buildHtml(page);
      lastSyncedPageId.current = page.id;
    } else if (document.activeElement !== el) {
      const next = buildHtml(page);
      if (el.innerHTML !== next && (!page.documentHtml || page.documentHtml === next)) {
        el.innerHTML = next;
      }
    }
    checkOverflow();
  }, [page, buildHtml, editorRef, checkOverflow]);

  const keepCaretCentered = useCallback(() => {
    if (!typewriterScroll) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    const desk = editorRef.current?.closest('.overflow-auto') as HTMLElement | null;
    if (!desk) return;
    const deskRect = desk.getBoundingClientRect();
    const targetTop = deskRect.top + deskRect.height * 0.45;
    const delta = rect.top - targetTop;
    if (Math.abs(delta) > 28) {
      desk.scrollBy({ top: delta, behavior: 'smooth' });
    }
  }, [typewriterScroll, editorRef]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      e.stopPropagation();
      onOpenFindReplace();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      onExecFormat('strikeThrough');
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      onExecFormat('hiliteColor', '#FEF08A');
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.altKey && ['0', '1', '2', '3'].includes(e.key)) {
      e.preventDefault();
      const map: Record<string, string> = { '0': 'P', '1': 'H1', '2': 'H2', '3': 'H3' };
      onExecFormat('formatBlock', map[e.key]);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && ['7', '8', '9'].includes(e.key)) {
      e.preventDefault();
      if (e.key === '7') onExecFormat('insertOrderedList');
      else if (e.key === '8') onExecFormat('insertUnorderedList');
      else if (e.key === '9') onExecFormat('formatBlock', 'BLOCKQUOTE');
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertHTML', false, '&nbsp;&nbsp;&nbsp;&nbsp;');
      onSyncDocument();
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
        '[]': { cmd: 'checklist' },
        '[ ]': { cmd: 'checklist' },
        '---': { cmd: 'divider' },
      };
      const match = shortcuts[textBefore];
      if (match) {
        e.preventDefault();
        const range = sel.getRangeAt(0);
        range.setStart(node, 0);
        range.setEnd(node, sel.anchorOffset);
        range.deleteContents();
        if (match.cmd === 'checklist') {
          onExecFormat('checklist');
        } else if (match.cmd === 'divider') {
          onExecFormat('divider');
        } else {
          document.execCommand(match.cmd, false, match.val);
          onSyncDocument();
        }
        return;
      }

      const codeMatch = textBefore.match(/`([^`]+)`$/);
      if (codeMatch) {
        e.preventDefault();
        const range = sel.getRangeAt(0);
        range.setStart(node, sel.anchorOffset - codeMatch[0].length);
        range.setEnd(node, sel.anchorOffset);
        range.deleteContents();
        document.execCommand('insertHTML', false, `<code>${escapeHtmlText(codeMatch[1])}</code>&nbsp;`);
        onSyncDocument();
      }
    }
  };

  return (
    <div
      className={`absolute inset-0 ${isDarkPaper ? 'folio-dark-paper' : ''} ${
        isTextEditing ? 'pointer-events-auto z-20' : 'pointer-events-none z-10'
      }`}
      style={{
        color: isDarkPaper ? '#F3F2EE' : '#141412',
      }}
    >
      {/* Optional Alignment & Margin Frame Guides */}
      {page.showMarginGuides && (
        <div
          className="pointer-events-none absolute border border-dashed border-[#1E3A8A]/35"
          style={{
            top: layout.bodyTop,
            left: layout.bodyLeft,
            right: layout.bodyRight,
            bottom: layout.bodyBottom,
          }}
        >
          <span className="absolute -top-4 left-0 font-mono-tabular text-[9px] text-[#1E3A8A]/70">
            TEXT FRAME · {layout.baselinePitch}px PITCH
          </span>
        </div>
      )}

      {/* Deterministic Title Header Slot: identical geometry in both Text Mode and Ink Mode (0px jump) */}
      <div
        className="absolute flex items-center"
        style={{
          top: layout.titleTop,
          left: layout.titleLeft,
          right: layout.titleRight,
          height: layout.titleHeight,
          borderBottom:
            page.template === 'ruled' || page.template === 'cornell' || page.template === 'planner-daily'
              ? 'none'
              : `1px solid ${isDarkPaper ? 'rgba(255,255,255,0.12)' : 'rgba(20,20,18,0.1)'}`,
        }}
      >
        {isTextEditing ? (
          <input
            value={page.title}
            onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, title: e.target.value }))}
            placeholder="Untitled Page..."
            className="h-full w-full bg-transparent text-xl font-semibold tracking-tight outline-none"
            style={{
              fontFamily: getFontCssFamily(activeFont),
              color: isDarkPaper ? '#F3F2EE' : '#141412',
            }}
          />
        ) : (
          <div
            className="h-full w-full truncate text-xl font-semibold tracking-tight flex items-center"
            style={{
              fontFamily: getFontCssFamily(activeFont),
              color: isDarkPaper ? 'rgba(243,242,238,0.88)' : 'rgba(20,20,18,0.88)',
            }}
          >
            {page.title}
          </div>
        )}
      </div>

      {/* Interactive Rich Document Editor Surface locked to exact template body bounds */}
      <div
        ref={editorRef}
        contentEditable={isTextEditing}
        suppressContentEditableWarning
        onInput={() => {
          onSyncDocument();
          checkOverflow();
          keepCaretCentered();
        }}
        onKeyUp={keepCaretCentered}
        onBlur={onSyncDocument}
        onKeyDown={handleKeyDown}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox') {
            const cb = target as HTMLInputElement;
            if (cb.checked) cb.setAttribute('checked', 'checked');
            else cb.removeAttribute('checked');
            window.setTimeout(() => onSyncDocument(), 0);
          }
        }}
        data-placeholder={
          isTextEditing
            ? "Type directly on this page... (# Heading, - bullets, > quote, [] checklist, `code`, [[Wikilink]])"
            : ''
        }
        className={`folio-doc-editor absolute overflow-y-auto ${
          isBaselineLocked ? 'folio-baseline-locked' : ''
        }`}
        style={
          {
            top: layout.bodyTop,
            left: layout.bodyLeft,
            right: layout.bodyRight,
            bottom: layout.bodyBottom,
            fontFamily: getFontCssFamily(activeFont),
            fontSize: `${fontSizePx}px`,
            lineHeight: isBaselineLocked ? `${layout.baselinePitch}px` : lineHeightVal,
            '--folio-baseline-pitch': `${layout.baselinePitch}px`,
          } as React.CSSProperties
        }
      />

      {isTextEditing && isOverflowing && (
        <div
          className="pointer-events-none absolute right-6 bottom-2 rounded border border-amber-400/50 bg-amber-50/95 px-2 py-0.5 font-mono-tabular text-[10px] text-amber-900 shadow-xs"
        >
          Text exceeds sheet bounds — add next page (Alt+N)
        </div>
      )}
    </div>
  );
};
