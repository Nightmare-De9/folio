import React, { useMemo, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';

interface ShortcutItem {
  keys: string;
  action: string;
  category: 'Workspace & Navigation' | 'Writing & Ink Tools' | 'Objects, Selection & Guides' | 'Inline Text & Markdown';
}

export const ALL_KEYBOARD_SHORTCUTS: ShortcutItem[] = [
  // Workspace & Navigation
  { keys: 'Ctrl / Cmd + K', action: 'Open Universal Command Palette', category: 'Workspace & Navigation' },
  { keys: '?  or  Ctrl / Cmd + /', action: 'Open Keyboard Shortcuts Reference', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + E', action: 'Toggle Inline Text Editor inside Current Page', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + Shift + F', action: 'Toggle Cinema Focus Mode', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + \\', action: 'Toggle Left Library Sidebar', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + .', action: 'Toggle Right Page Inspector', category: 'Workspace & Navigation' },
  { keys: 'Alt + N', action: 'Add New Page to Current Notebook', category: 'Workspace & Navigation' },
  { keys: 'Alt + Shift + N', action: 'Create New Notebook', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + Shift + D', action: 'Duplicate Active Page', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + S', action: 'Save Page Snapshot to Version History', category: 'Workspace & Navigation' },
  { keys: 'Ctrl / Cmd + Shift + E', action: 'Export Notebook as Annotated PDF', category: 'Workspace & Navigation' },
  { keys: 'Alt + 1 / 2 / 3 / 4 / 5', action: 'Switch Studio / Graph / Study / Planners / Search', category: 'Workspace & Navigation' },
  { keys: 'Alt + Left / Right', action: 'Navigate to Previous / Next Page', category: 'Workspace & Navigation' },

  // Writing & Ink Tools
  { keys: 'T', action: 'Type / Edit Rich Text directly inside Normal Page', category: 'Writing & Ink Tools' },
  { keys: 'V', action: 'Select & Move Tool', category: 'Writing & Ink Tools' },
  { keys: 'L', action: 'Lasso Ink & Object Selection Tool', category: 'Writing & Ink Tools' },
  { keys: 'H', action: 'Pan Canvas Tool', category: 'Writing & Ink Tools' },
  { keys: 'P', action: 'Standard Pen Tool', category: 'Writing & Ink Tools' },
  { keys: 'F', action: 'Fountain Pen (Velocity Pressure Flex)', category: 'Writing & Ink Tools' },
  { keys: 'B', action: 'Brush Pen (Tapered)', category: 'Writing & Ink Tools' },
  { keys: 'C', action: 'Calligraphy Broad-Nib Pen', category: 'Writing & Ink Tools' },
  { keys: 'M', action: 'Highlighter Marker (with Blend Modes)', category: 'Writing & Ink Tools' },
  { keys: 'G', action: 'Graphite Pencil Tool', category: 'Writing & Ink Tools' },
  { keys: 'K', action: 'Laser Pointer Presentation Tool', category: 'Writing & Ink Tools' },
  { keys: 'Y  or  Alt + Click', action: 'Eyedropper Sample Color from Page', category: 'Writing & Ink Tools' },
  { keys: 'E  /  Shift + E', action: 'Stroke Eraser / Precision Partial Eraser', category: 'Writing & Ink Tools' },
  { keys: 'I', action: 'Open / Close Ink Effects Studio', category: 'Writing & Ink Tools' },
  { keys: 'Shift + C', action: 'Open / Close Cam-to-Ink Optical Webcam Pen', category: 'Writing & Ink Tools' },
  { keys: 'Space (Cam-to-Ink)', action: 'Hold to Write Ink / Release to Lift Pen on Paper', category: 'Writing & Ink Tools' },
  { keys: '[  /  ]', action: 'Decrease / Increase Stroke Width', category: 'Writing & Ink Tools' },
  { keys: 'Shift + Draw', action: 'Snap Ink Stroke to Straight Line', category: 'Writing & Ink Tools' },
  { keys: 'Hold at Stroke End', action: 'Auto-Snap Rough Shape to Vector Geometry', category: 'Writing & Ink Tools' },

  // Objects, Selection & Guides
  { keys: 'Ctrl / Cmd + Z', action: 'Undo Stroke or Canvas Object Edit', category: 'Objects, Selection & Guides' },
  { keys: 'Ctrl / Cmd + Shift + Z', action: 'Redo Stroke or Canvas Object Edit', category: 'Objects, Selection & Guides' },
  { keys: 'Arrow  /  Shift + Arrow', action: 'Nudge Selected Objects or Ink by 1px / 10px', category: 'Objects, Selection & Guides' },
  { keys: 'Shift + Drag Handle', action: 'Preserve Aspect Ratio Resize or 15° Rotation Snap', category: 'Objects, Selection & Guides' },
  { keys: 'Alt + Drag Handle', action: 'Resize Selected Element Symmetrically from Center', category: 'Objects, Selection & Guides' },
  { keys: 'Ctrl / Cmd + C / V', action: 'Copy & Paste Selected Objects or Strokes', category: 'Objects, Selection & Guides' },
  { keys: 'Ctrl / Cmd + D', action: 'Duplicate Selected Objects or Strokes', category: 'Objects, Selection & Guides' },
  { keys: 'Delete / Backspace', action: 'Delete Selected Objects or Ink Strokes', category: 'Objects, Selection & Guides' },
  { keys: 'R  /  Shift + R', action: 'Toggle On-Canvas Ruler / Protractor', category: 'Objects, Selection & Guides' },
  { keys: 'S', action: 'Toggle Straight-Line Assist', category: 'Objects, Selection & Guides' },
  { keys: 'N', action: 'Toggle Canvas 12px Grid Snap & Visual Grid', category: 'Objects, Selection & Guides' },
  { keys: '+  /  -  /  0', action: 'Zoom In / Zoom Out / Reset 100% View', category: 'Objects, Selection & Guides' },
  { keys: 'Escape', action: 'Clear Selection, Close Drawer, or Exit Text Edit', category: 'Objects, Selection & Guides' },

  // Inline Text & Markdown
  { keys: 'Ctrl / Cmd + B / I / U', action: 'Bold / Italic / Underline Text', category: 'Inline Text & Markdown' },
  { keys: 'Ctrl / Cmd + Shift + X', action: 'Strikethrough Selected Text', category: 'Inline Text & Markdown' },
  { keys: 'Ctrl / Cmd + Shift + H', action: 'Highlight Selected Text (Amber)', category: 'Inline Text & Markdown' },
  { keys: 'Ctrl / Cmd + Alt + 1 / 2 / 3 / 0', action: 'Heading 1 / 2 / 3 / Body Paragraph', category: 'Inline Text & Markdown' },
  { keys: 'Ctrl / Cmd + Shift + 7 / 8 / 9', action: 'Numbered List / Bullet List / Blockquote', category: 'Inline Text & Markdown' },
  { keys: 'Ctrl / Cmd + F', action: 'Open In-Page Find & Replace Bar', category: 'Inline Text & Markdown' },
  { keys: '# / ## / ### + Space', action: 'Live Markdown Heading 1, 2, or 3', category: 'Inline Text & Markdown' },
  { keys: '> / - / 1. / [] / --- + Space', action: 'Quote, List, Interactive Checklist, or Rule', category: 'Inline Text & Markdown' },
  { keys: '`code` + Space', action: 'Convert Backticks into Inline Code Chip', category: 'Inline Text & Markdown' },
];

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = ALL_KEYBOARD_SHORTCUTS.filter(
      (s) => !q || s.keys.toLowerCase().includes(q) || s.action.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
    const categories: ShortcutItem['category'][] = [
      'Workspace & Navigation',
      'Writing & Ink Tools',
      'Objects, Selection & Guides',
      'Inline Text & Markdown',
    ];
    return categories
      .map((cat) => ({
        category: cat,
        items: filtered.filter((i) => i.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--folio-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-4 w-4 text-[var(--folio-accent)]" />
            <div>
              <h2 className="font-editorial text-lg font-semibold">Keyboard Shortcuts</h2>
              <p className="text-[11px] text-[var(--folio-ink-muted)]">
                {ALL_KEYBOARD_SHORTCUTS.length} active shortcuts for writing, inking, navigation &amp; Markdown
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            aria-label="Close Keyboard Shortcuts"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--folio-border)] px-5 py-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-3 h-3.5 w-3.5 text-[var(--folio-ink-subtle)]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter shortcuts (e.g. fountain, markdown, zoom, bookmark)..."
              className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--folio-accent)]"
            />
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-5 md:grid-cols-2">
          {grouped.map((group) => (
            <div key={group.category} className="space-y-2">
              <h3 className="border-b border-[var(--folio-border)] pb-1.5 text-[11px] font-semibold text-[var(--folio-accent)]">
                {group.category}
              </h3>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <div
                    key={item.keys + item.action}
                    className="flex items-center justify-between gap-3 rounded px-1.5 py-1 text-xs hover:bg-[var(--folio-surface-alt)]"
                  >
                    <span className="text-[var(--folio-ink)]">{item.action}</span>
                    <kbd className="font-mono-tabular shrink-0 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--folio-ink-muted)]">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
