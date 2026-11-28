import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  FileEdit,
  FileText,
  Keyboard,
  Lock,
  Network,
  PenTool,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ALL_KEYBOARD_SHORTCUTS } from '../Modals/KeyboardShortcutsModal';

interface HelpPageProps {
  onBackToLanding: () => void;
  onEnterWorkspace: (
    mode?: 'studio' | 'graph' | 'study' | 'productivity' | 'search',
    studioView?: 'write' | 'text-editor' | 'thumbnails'
  ) => void;
}

interface HelpTopic {
  id: string;
  number: string;
  title: string;
  summary: string;
  icon: React.ReactNode;
  targetMode: 'studio' | 'graph' | 'study' | 'productivity' | 'search';
  targetView?: 'write' | 'text-editor' | 'thumbnails';
  targetLabel: string;
  items: { heading: string; description: string }[];
}

const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'organization',
    number: '01',
    title: 'Notebooks, Folders & Library Management',
    summary: 'Organize unlimited notebooks, nested collections, smart folders, sections, and bulk cleanup.',
    icon: <BookOpen className="h-4 w-4" />,
    targetMode: 'studio',
    targetLabel: 'Open Library',
    items: [
      {
        heading: 'Folders, Subfolders & Drag-and-Drop',
        description:
          'Use the + Folder icon in the left sidebar to create collections. Drag any notebook from the sidebar list onto a folder name to refile it immediately.',
      },
      {
        heading: 'Notebook Covers, Formats & Templates',
        description:
          'Click + in the Library Hierarchy header to create a notebook with custom archival linen, charcoal, terracotta, or solid covers, and pick default paper sizes (A4, Letter, Legal, Square, or Infinite Canvas).',
      },
      {
        heading: 'Merge & Split Notebooks',
        description:
          'Switch to the Merge Notebooks tab inside the New Notebook modal to combine two notebooks without losing strokes. In Pages overview mode, check multiple pages and click Split Pages to extract them into a separate notebook.',
      },
      {
        heading: 'Delete All Pages & Folders',
        description:
          'Click the Delete All button at the bottom of the Library Hierarchy in the sidebar (requires explicit confirmation) to wipe every folder, notebook, section, and page at once and start from a clean slate.',
      },
    ],
  },
  {
    id: 'writing',
    number: '02',
    title: 'Handwriting Studio, Ink Physics & Guides',
    summary: 'Write naturally with stylus, mouse, or touch using calibrated brushes, erasers, and geometry tools.',
    icon: <PenTool className="h-4 w-4" />,
    targetMode: 'studio',
    targetLabel: 'Open Canvas',
    items: [
      {
        heading: 'Seven Ink Instruments & Ink Effects Studio',
        description:
          'Choose Pen, Fountain Pen (velocity-sensitive), Ballpoint, Pencil (textured graphite), Highlighter (Multiply/Darken/Screen blend modes), Brush Pen, or Calligraphy Pen (adjustable broad nib angle). Click Ink Effects (or press I) to test presets on a live swatch.',
      },
      {
        heading: 'Laser Pointer, Grid Snap & Palm Rejection',
        description:
          'Present live with the glowing Laser Pointer (K), toggle 12px Grid Snap (N) for clean diagram alignment, or enable Stylus-Only Ink in Themes & Preferences for tablet palm rejection.',
      },
      {
        heading: 'Stroke & Precision Partial Erasers',
        description:
          'Use the Stroke Eraser (E) to remove whole intersected strokes, or choose Precision Erase (Shift+E) to slice and trim portions cleanly.',
      },
      {
        heading: 'Lasso Selection, Shape Recognition & Guides',
        description:
          'Draw a Lasso loop (L) around ink or objects to move, duplicate, recolor, group, align, rotate +15°, convert ink to text, or turn notes into a flashcard. Toggle the Ruler (R) and Protractor (Shift+R), or export any sheet as high-DPI PNG.',
      },
    ],
  },
  {
    id: 'text-editor',
    number: '03',
    title: 'In-Page Rich Text Editor, 7 Handwriting Fonts & Markdown',
    summary: 'Write structured rich prose directly inside normal notebook pages — layered cleanly beneath your ink annotations.',
    icon: <FileEdit className="h-4 w-4" />,
    targetMode: 'studio',
    targetView: 'text-editor',
    targetLabel: 'Open Text Editor',
    items: [
      {
        heading: 'Rich Text Editing Inside Normal Pages',
        description:
          'Press T or click Edit Text (or double-click a blank area with Select) to type and format directly on any normal sheet. Toggle back to Pen or Highlighter anytime to annotate right over your formatted text.',
      },
      {
        heading: 'Seven Handwriting Fonts + Editorial Faces',
        description:
          'Switch between Caveat, Kalam, Patrick Hand, Architects Daughter, Shadows Into Light, Indie Flower, and Dancing Script — plus Fraunces Serif, Plus Jakarta Sans, and JetBrains Mono — with customizable font size and line spacing.',
      },
      {
        heading: 'Live Markdown, Find & Replace, Outline & Case Tools',
        description:
          'Type #, ##, ###, >, -, 1., [], or --- + Space to auto-format headings, quotes, lists, interactive checkboxes, and rules. Open the Headings Outline dropdown, Find & Replace (Ctrl/Cmd+F), Transform Case, Word Goal tracker, or .MD export straight from the page toolbar.',
      },
      {
        heading: 'Cam-to-Ink Optical Webcam Pen (Shift + C)',
        description:
          'No stylus or drawing pad? Click Cam-to-Ink in the canvas toolbar (or press Shift+C), point your webcam at blank paper or download our printable Custom Grid PNG with 4 corner targets, keep Mirror X active for exact left-to-right writing, calibrate your blank paper + lifted/pressing pen states, and write directly onto the canvas.',
      },
      {
        heading: 'Rule-Lock Baseline Alignment & Margin Guides',
        description:
          'Inside any normal page text editor, toggle Rule Lock to snap paragraph line-height directly to Ruled (32px), Cornell (28px), Grid/Dotted (24px), or Daily Planner (34px) baselines with zero vertical shift between Edit Text and Ink Canvas modes.',
      },
      {
        heading: 'Formatting Tips Drawer, Tables, Images & Typewriter Focus',
        description:
          'Click Tips for live formatting examples, insert editorial HTML tables or inline images, toggle Typewriter Scroll to keep your active cursor centered, inspect live Page Metrics, or export Ink → Text directly into formatted prose.',
      },
    ],
  },
  {
    id: 'diagrams',
    number: '04',
    title: 'Diagrams, Rich Blocks, Audio & Signatures',
    summary: 'Combine freehand ink with structured tables, equations, code, flowcharts, and timestamped voice memos.',
    icon: <Sparkles className="h-4 w-4" />,
    targetMode: 'studio',
    targetLabel: 'Try Blocks',
    items: [
      {
        heading: 'Shapes, Flowcharts & Sticky Notes',
        description:
          'Insert rectangles, circles, triangles, lines, arrows, dashed connectors, flowchart nodes, sticky notes, tables, checklists, code blocks, LaTeX-style equations, images, and stamps. Double-click any block to edit it inline.',
      },
      {
        heading: 'Vector Ink Signatures & Reusable Components',
        description:
          'Open the Signature Pad from the toolbar to draw and stamp vector signatures onto contracts or PDFs. Select any group of objects and click Save Component to reuse diagrams across pages.',
      },
      {
        heading: 'Timestamped Voice & Lecture Audio',
        description:
          'Open the Audio tab in the right Inspector to record directly via microphone. Tap Cue while recording to drop clickable timestamp markers and attach searchable transcripts.',
      },
    ],
  },
  {
    id: 'pdf',
    number: '05',
    title: 'PDF Import, Annotation, Comparison & Export',
    summary: 'Work directly on multi-page PDFs with text extraction, page manipulation, and vector export.',
    icon: <FileText className="h-4 w-4" />,
    targetMode: 'studio',
    targetLabel: 'Open PDF Tools',
    items: [
      {
        heading: 'Import & Full-Text Extraction',
        description:
          'Click the Upload icon in the sidebar to import a PDF into a new or existing notebook, or extract specific page ranges (e.g., 1-4, 7). Embedded PDF text is indexed automatically for search.',
      },
      {
        heading: 'Rotate, Reorder, Duplicate & Merge PDFs',
        description:
          'Switch to Pages view in the top bar to drag-reorder pages, rotate PDF sheets 90°, duplicate, or split ranges. Inside the PDF Workspace modal you can also merge multiple PDF files into one download.',
      },
      {
        heading: 'Split-Screen Document Comparison & Export',
        description:
          'Click Split View in the top bar (or the Split icon on any page thumbnail) to view a reference page side-by-side while writing. Click Export PDF in the top right to download a PDF with all ink, highlights, signatures, and text preserved.',
      },
    ],
  },
  {
    id: 'knowledge',
    number: '06',
    title: 'Knowledge Graph, Wikilinks & Universal Search',
    summary: 'Connect notes bidirectionally and find any word across handwriting, PDFs, tags, and transcripts.',
    icon: <Network className="h-4 w-4" />,
    targetMode: 'graph',
    targetLabel: 'Open Graph',
    items: [
      {
        heading: 'Wikilinks & Backlinks',
        description:
          'Type [[Page Title]] inside any text block or sticky note to create a clickable link. Open the Links tab in the right Inspector to inspect outgoing links, incoming backlinks, and #tags.',
      },
      {
        heading: 'Interactive Knowledge Graph',
        description:
          'Switch to Knowledge Graph in the sidebar to visualize notebooks, pages, wikilinks, and tag clusters. Click nodes to inspect connections or double-click a page node to jump straight to it.',
      },
      {
        heading: 'Universal Search, Smart Folders & Cmd+K',
        description:
          'Use Search & Smart Folders to filter across page titles, typed text, Ink → Text transcripts, PDF OCR text, and audio notes. Save filters as Smart Folders pinned in your sidebar, or press Ctrl/Cmd + K anytime for the Command Palette.',
      },
    ],
  },
  {
    id: 'study',
    number: '07',
    title: 'Study Studio, Flashcards, Quiz & Citations',
    summary: 'Turn active notes into spaced repetition decks, practice tests, and formatted bibliographies.',
    icon: <Sparkles className="h-4 w-4" />,
    targetMode: 'study',
    targetLabel: 'Open Study Studio',
    items: [
      {
        heading: 'SM-2 Spaced Repetition Flashcards',
        description:
          'Review due flashcards and rate recall (Again, Hard, Good, Easy) to schedule intervals automatically. Select any element or lassoed ink on a canvas page and click Create Flashcard to generate a card directly.',
      },
      {
        heading: 'Practice Quiz & Study Timer',
        description:
          'Test active recall in the Practice Quiz tab or run 15/25/45/60-minute focus blocks with the built-in Study Timer.',
      },
      {
        heading: 'Bibliography & Citation Manager',
        description:
          'Store academic sources with DOI metadata, format them in APA, MLA, Chicago, or BibTeX, and click Insert on Page to drop the formatted reference straight onto your active notebook sheet.',
      },
    ],
  },
  {
    id: 'productivity',
    number: '08',
    title: 'Planners, Tasks, Habits & Goal Tracking',
    summary: 'Schedule your day, track recurring checklists, and insert daily/weekly planner sheets.',
    icon: <CalendarDays className="h-4 w-4" />,
    targetMode: 'productivity',
    targetLabel: 'Open Planners',
    items: [
      {
        heading: 'Daily & Weekly Time-Blocking',
        description:
          'Schedule focus blocks by hour and duration on any date, or click Open Daily Sheet / Weekly Sheet to spawn a pre-ruled planner page directly inside your notebook.',
      },
      {
        heading: 'Recurring Tasks, Habits & Goals',
        description:
          'Manage prioritized tasks (one-time, daily, weekly, monthly), track a 7-day interactive habit matrix, and update progress milestones on long-term goals.',
      },
    ],
  },
  {
    id: 'sync',
    number: '09',
    title: 'Offline Storage, Cloud Sync, Encryption & Plugins',
    summary: 'Protect private notebooks with AES-256-GCM, collaborate live, and automate workflows.',
    icon: <Lock className="h-4 w-4" />,
    targetMode: 'studio',
    targetLabel: 'Open Workspace',
    items: [
      {
        heading: 'Local IndexedDB, Cloud Sync & Backups',
        description:
          'Your library autosaves locally in IndexedDB so it works offline. Open Account & Cloud Sync in the bottom-left sidebar to register or sign in, create/restore server backup snapshots, resolve sync conflicts, or export/import a portable .json archive.',
      },
      {
        heading: 'AES-256-GCM Notebook Encryption',
        description:
          'Inside Account & Cloud Sync, enter a passphrase to encrypt and lock the active notebook locally using Web Crypto AES-256-GCM before syncing.',
      },
      {
        heading: 'Real-Time Collaboration, Automations & Plugins',
        description:
          'Click Share in the top bar to view active WebSocket peers, invite collaborators, or generate a share token. Open Themes, Components & Plugins in the sidebar footer to customize themes (Light, Archival Neutral, Dark), accent colors, automation rules, and plugin tools.',
      },
    ],
  },
];

const SHORTCUTS = ALL_KEYBOARD_SHORTCUTS;

export const HelpPage: React.FC<HelpPageProps> = ({ onBackToLanding, onEnterWorkspace }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HELP_TOPICS;
    return HELP_TOPICS.filter(
      (topic) =>
        topic.title.toLowerCase().includes(q) ||
        topic.summary.toLowerCase().includes(q) ||
        topic.items.some(
          (i) => i.heading.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)
        )
    );
  }, [searchQuery]);

  return (
    <div className="min-h-screen bg-[var(--folio-bg)] text-[var(--folio-ink)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--folio-border)] bg-[var(--folio-surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="font-editorial text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            FOLIO
          </button>

          <nav className="hidden items-center gap-6 text-xs font-medium text-[var(--folio-ink-muted)] md:flex">
            <button type="button" onClick={onBackToLanding} className="inline-flex items-center gap-1 hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0">
              <ArrowLeft className="h-3.5 w-3.5" /> Overview
            </button>
            <a href="#shortcuts" className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0">
              Shortcuts
            </a>
            <button type="button" onClick={() => onEnterWorkspace('graph')} className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0">
              Knowledge Graph
            </button>
            <button type="button" onClick={() => onEnterWorkspace('study')} className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0">
              Study Studio
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onEnterWorkspace('studio')}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--folio-accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-95 whitespace-nowrap shrink-0"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-6 py-12">
        {/* Manual Header & Search */}
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-[var(--folio-border)] pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[var(--folio-ink-muted)]">Complete Reference Manual</div>
            <h1 className="font-editorial mt-2 text-4xl font-semibold tracking-tight" style={{ textWrap: 'balance' }}>
              How everything in FOLIO works
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--folio-ink-muted)]">
              Detailed instructions for the writing studio, PDF workflows, knowledge graph, spaced repetition, planners, encryption, and bulk library management.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--folio-ink-subtle)]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter documentation topics..."
              className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] py-2 pr-3 pl-9 text-xs outline-none focus:border-[var(--folio-accent)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Quick Index Sidebar */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 space-y-1 border-r border-[var(--folio-border)] pr-4 text-xs">
              <div className="mb-2 px-2 text-[11px] font-semibold text-[var(--folio-ink-subtle)]">Contents</div>
              {HELP_TOPICS.map((t) => (
                <a
                  key={t.id}
                  href={`#help-${t.id}`}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
                >
                  <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-subtle)]">{t.number}</span>
                  <span className="truncate">{t.title}</span>
                </a>
              ))}
              <a
                href="#shortcuts"
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
              >
                <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-subtle)]">10</span>
                <span>Keyboard Shortcuts</span>
              </a>
            </div>
          </aside>

          {/* Documentation Chapters */}
          <div className="space-y-10 lg:col-span-9">
            {filteredTopics.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--folio-border)] bg-[var(--folio-surface)] p-10 text-center text-xs text-[var(--folio-ink-muted)]">
                No help topics matched "{searchQuery}". Clear the search input to view all chapters.
              </div>
            ) : (
              filteredTopics.map((topic) => (
                <section
                  key={topic.id}
                  id={`help-${topic.id}`}
                  className="rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 md:p-8"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--folio-border)] pb-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[var(--folio-accent)]">
                        {topic.icon}
                        <span className="font-mono-tabular font-semibold">Chapter {topic.number}</span>
                      </div>
                      <h2 className="font-editorial mt-1.5 text-2xl font-semibold">{topic.title}</h2>
                      <p className="mt-1 text-xs text-[var(--folio-ink-muted)]">{topic.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace(topic.targetMode, topic.targetView)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs font-medium hover:border-[var(--folio-accent)] whitespace-nowrap shrink-0"
                    >
                      <span>{topic.targetLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                    {topic.items.map((item) => (
                      <div key={item.heading} className="space-y-1.5">
                        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                          {item.heading.includes('Delete All') && <Trash2 className="h-3.5 w-3.5 text-red-600" />}
                          <span>{item.heading}</span>
                        </h3>
                        <p className="text-xs leading-relaxed text-[var(--folio-ink-muted)]">{item.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )}

            {/* Keyboard Shortcuts Table */}
            <section
              id="shortcuts"
              className="rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 md:p-8"
            >
              <div className="mb-4 flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[var(--folio-accent)]" />
                <h2 className="font-editorial text-2xl font-semibold">Keyboard Shortcuts & Gestures</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--folio-border)] text-[var(--folio-ink-muted)]">
                      <th className="py-2.5 pr-4 font-medium">Shortcut / Gesture</th>
                      <th className="py-2.5 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--folio-border)]">
                    {SHORTCUTS.map((sc) => (
                      <tr key={sc.keys}>
                        <td className="font-mono-tabular py-2.5 pr-4 font-medium text-[var(--folio-ink)]">
                          {sc.keys}
                        </td>
                        <td className="py-2.5 text-[var(--folio-ink-muted)]">{sc.action}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Footer & Credits */}
      <footer className="border-t border-[var(--folio-border)] bg-[var(--folio-surface)] px-6 py-6 text-xs text-[var(--folio-ink-muted)]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3">
          <span>
            FOLIO · Made by <strong className="font-semibold text-[var(--folio-ink)]">Vishwajith S</strong>
          </span>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/Nightmare-De9/folio.git"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-[var(--folio-ink)]"
            >
              github.com/Nightmare-De9/folio
            </a>
            <a href="#/404" className="hover:text-[var(--folio-ink)]">
              404 Preview
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
