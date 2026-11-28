import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  FileEdit,
  FileText,
  HelpCircle,
  Lock,
  Network,
  PenTool,
  Sparkles,
} from 'lucide-react';
import { FontFamilyId, ThemeMode } from '../../types/folio';
import { HANDWRITING_FONTS } from '../../utils/fonts';

interface LandingPageProps {
  theme: ThemeMode;
  notebookCount: number;
  pageCount: number;
  onEnterWorkspace: (
    mode?: 'studio' | 'graph' | 'study' | 'productivity' | 'search',
    studioView?: 'write' | 'text-editor' | 'thumbnails'
  ) => void;
  onOpenHelp: () => void;
  onToggleTheme: (theme: ThemeMode) => void;
}

const CAPABILITIES = [
  {
    num: '01',
    title: 'Rich Text Editor & 7 Handwriting Fonts',
    detail:
      'Switch seamlessly between freehand ink and a full WYSIWYG rich document editor with headings, quotes, checklists, Markdown shortcuts, live formatting tips, and seven expressive handwriting typefaces.',
    actionLabel: 'Open Text Editor',
    mode: 'studio' as const,
    view: 'text-editor' as const,
    icon: <FileEdit className="h-4 w-4" />,
  },
  {
    num: '02',
    title: 'High-DPI Handwriting, Rule-Lock & Cam-to-Ink',
    detail:
      'Seven calibrated ink instruments, baseline-aligned text layers, and Cam-to-Ink optical webcam tracking: point your camera at blank paper or our printable calibration grid, mirror cleanly, and write in real time.',
    actionLabel: 'Open Ink Canvas',
    mode: 'studio' as const,
    view: 'write' as const,
    icon: <PenTool className="h-4 w-4" />,
  },
  {
    num: '03',
    title: 'PDF Annotation, Merging & Splitting',
    detail:
      'Import multi-page PDFs with embedded text indexing, annotate directly over pages, rotate or split page ranges into new notebooks, compare documents side-by-side, and export annotated PDFs.',
    actionLabel: 'Try PDF Workspace',
    mode: 'studio' as const,
    view: 'thumbnails' as const,
    icon: <FileText className="h-4 w-4" />,
  },
  {
    num: '04',
    title: 'Bidirectional Knowledge Graph',
    detail:
      'Link ideas across notebooks with [[Page Title]] wikilinks and #tags. Explore relationships in an interactive knowledge graph, inspect incoming backlinks, and jump via Ctrl/Cmd + K.',
    actionLabel: 'Explore Knowledge Graph',
    mode: 'graph' as const,
    icon: <Network className="h-4 w-4" />,
  },
  {
    num: '05',
    title: 'Spaced Repetition & Study Studio',
    detail:
      'Turn selected notes or handwritten ink directly into SM-2 spaced repetition flashcards. Run active-recall practice quizzes, focus with the study timer, and manage APA, MLA, Chicago, or BibTeX citations.',
    actionLabel: 'Open Study Studio',
    mode: 'study' as const,
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    num: '06',
    title: 'Planners, Encryption & Live Rooms',
    detail:
      'Coordinate daily and weekly planner sheets, recurring tasks, habit matrices, timestamped audio memos, offline IndexedDB storage, WebSocket peer cursors, and client-side AES-256-GCM encryption.',
    actionLabel: 'Open Planners & Tasks',
    mode: 'productivity' as const,
    icon: <CalendarDays className="h-4 w-4" />,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  notebookCount,
  pageCount,
  onEnterWorkspace,
  onOpenHelp,
  onToggleTheme,
}) => {
  const [previewFontId, setPreviewFontId] = useState<FontFamilyId>('caveat');
  const activeSpecimenFont =
    HANDWRITING_FONTS.find((f) => f.id === previewFontId) || HANDWRITING_FONTS[0];

  return (
    <div className="min-h-screen bg-[var(--folio-bg)] text-[var(--folio-ink)]">
      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--folio-border)] bg-[var(--folio-surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-editorial text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            FOLIO
          </button>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[var(--folio-ink-muted)] md:flex">
            <a href="#typography" className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0">
              Handwriting Fonts
            </a>
            <a href="#capabilities" className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <button
              type="button"
              onClick={() => onEnterWorkspace('studio', 'text-editor')}
              className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
            >
              Text Editor
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
            >
              Help Guide
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onEnterWorkspace('studio', 'write')}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--folio-accent)] px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
            >
              <span>Open Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Cinematic Atmospheric Hero */}
      <section className="folio-cinema-desk border-b border-[var(--folio-border)] px-6 pt-14 pb-20 md:pt-20 md:pb-24">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between lg:col-span-6"
          >
            <div>
              <div className="mb-5 flex items-center gap-2.5 text-xs text-[var(--folio-ink-muted)]">
                <span>Editorial Notebook</span>
                <span aria-hidden="true">·</span>
                <span>Rich Text &amp; 7 Handwriting Fonts</span>
                <span aria-hidden="true">·</span>
                <span>Knowledge Archive</span>
              </div>

              <h1
                className="font-editorial font-semibold tracking-tight text-[var(--folio-ink)]"
                style={{ fontSize: 'clamp(2.4rem, 4.4vw, 4rem)', lineHeight: 1.06, textWrap: 'balance' }}
              >
                Where quiet archival craft meets cinema-grade writing, ink, and research.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--folio-ink-muted)]">
                Compose structured manuscripts with seven expressive handwriting fonts and live formatting tips, sketch with calibrated nibs over PDFs, and connect every insight inside a local-first encrypted knowledge workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('studio', 'text-editor')}
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--folio-accent)] px-5 py-2.5 text-sm font-medium text-white transition-transform duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                >
                  <FileEdit className="h-4 w-4" />
                  <span>Open Rich Text Editor</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('studio', 'write')}
                  className="inline-flex items-center gap-2 rounded-md border border-[var(--folio-border-strong)] bg-[var(--folio-surface)] px-5 py-2.5 text-sm font-medium text-[var(--folio-ink)] transition-colors hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Enter Ink Studio</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenHelp}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>Help Guide</span>
                </button>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-3 gap-6 border-t border-[var(--folio-border)] pt-6">
              <div>
                <div className="font-mono-tabular text-2xl font-semibold">{notebookCount}</div>
                <div className="mt-0.5 text-xs text-[var(--folio-ink-muted)]">Notebooks Ready</div>
              </div>
              <div>
                <div className="font-mono-tabular text-2xl font-semibold">{pageCount}</div>
                <div className="mt-0.5 text-xs text-[var(--folio-ink-muted)]">Active Sheets</div>
              </div>
              <div>
                <div className="font-mono-tabular text-2xl font-semibold">7 + 7</div>
                <div className="mt-0.5 text-xs text-[var(--folio-ink-muted)]">Ink Nibs &amp; Script Fonts</div>
              </div>
            </div>
          </motion.div>

          {/* Framed Cinematic Specimen Collage with Measured Contrast Scrims */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-12 gap-4 lg:col-span-6"
          >
            <div className="folio-sheet-shadow relative col-span-7 overflow-hidden rounded-xl border border-[var(--folio-border)] bg-neutral-950">
              <img
                src="/src/assets/images/sample_botanical_diagram_1795830380455.jpg"
                alt="Annotated scientific botanical specimen plate inside FOLIO"
                referrerPolicy="no-referrer"
                className="h-full min-h-[340px] max-h-[430px] w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-5 text-white">
                <div className="font-mono-tabular text-[11px] text-white/75">Plate XIV · Archival Specimen</div>
                <div className="font-editorial mt-1 text-base font-medium">
                  Precision Ink &amp; PDF Annotation Layer
                </div>
              </div>
            </div>

            <div className="col-span-5 flex flex-col gap-4">
              <div className="folio-sheet-shadow relative flex-1 overflow-hidden rounded-xl border border-[var(--folio-border)] bg-neutral-950">
                <img
                  src="/src/assets/images/cover_linen_archival_1795830379681.jpg"
                  alt="Archival linen hardcover notebook"
                  referrerPolicy="no-referrer"
                  className="h-full max-h-[205px] w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-3.5 text-white">
                  <div className="text-xs font-medium">Linen Monograph</div>
                </div>
              </div>
              <div className="folio-sheet-shadow relative flex-1 overflow-hidden rounded-xl border border-[var(--folio-border)] bg-neutral-950">
                <img
                  src="/src/assets/images/cover_charcoal_slate_1795830379498.jpg"
                  alt="Charcoal slate hardcover notebook"
                  referrerPolicy="no-referrer"
                  className="h-full max-h-[205px] w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-3.5 text-white">
                  <div className="text-xs font-medium">Cinema Studio Dark</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Interactive 7 Handwriting Fonts & Rich Text Specimen */}
      <section id="typography" className="border-b border-[var(--folio-border)] bg-[var(--folio-surface)] py-16 md:py-20">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--folio-ink-muted)]">Typography &amp; Handwriting Studio</div>
              <h2 className="font-editorial mt-2 text-3xl font-semibold tracking-tight" style={{ textWrap: 'balance' }}>
                Seven expressive handwriting fonts built straight into the text editor
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('studio', 'text-editor')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--folio-accent)] hover:underline"
            >
              <span>Write with these fonts now</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Font Selector List */}
            <div className="space-y-2 lg:col-span-5">
              {HANDWRITING_FONTS.map((f, idx) => {
                const selected = f.id === activeSpecimenFont.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPreviewFontId(f.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition-all ${
                      selected
                        ? 'border-[var(--folio-accent)] bg-[var(--folio-surface-alt)]'
                        : 'border-[var(--folio-border)] bg-[var(--folio-bg)] hover:border-[var(--folio-border-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-subtle)]">
                          0{idx + 1}.
                        </span>
                        <span className="text-lg font-medium" style={{ fontFamily: f.cssFamily }}>
                          {f.label}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--folio-ink-muted)]">{f.styleNote}</div>
                    </div>
                    <ArrowRight className={`h-3.5 w-3.5 shrink-0 ${selected ? 'text-[var(--folio-accent)]' : 'opacity-30'}`} />
                  </button>
                );
              })}
            </div>

            {/* Live Illuminated Manuscript Preview */}
            <div className="folio-cinema-desk flex items-center justify-center rounded-xl border border-[var(--folio-border)] p-6 md:p-10 lg:col-span-7">
              <div className="folio-sheet-shadow w-full max-w-xl rounded-sm bg-[#FBF9F5] p-8 text-[#141412] md:p-10">
                <div className="mb-4 flex items-center justify-between border-b border-black/10 pb-2 text-[11px] text-neutral-500">
                  <span className="font-mono-tabular">SPECIMEN · {activeSpecimenFont.label.toUpperCase()}</span>
                  <span>Formatting Ready</span>
                </div>
                <div
                  className="text-3xl leading-tight font-semibold"
                  style={{ fontFamily: activeSpecimenFont.cssFamily }}
                >
                  On Cellular Light Capture &amp; Proportional Geometry
                </div>
                <p
                  className="mt-4 text-xl leading-relaxed text-neutral-800"
                  style={{ fontFamily: activeSpecimenFont.cssFamily }}
                >
                  {activeSpecimenFont.sampleLine} Combine headings, editorial blockquotes, checklists, and [[Wikilinks]] with natural handwritten warmth — or switch instantly to Fraunces Serif for archival monographs.
                </p>
                <div className="mt-6 flex items-center justify-between border-t border-black/10 pt-4 text-xs text-neutral-600">
                  <span>Supports Bold · Italic · Underline · Highlights</span>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('studio', 'text-editor')}
                    className="font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Open in Text Editor →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section id="capabilities" className="border-b border-[var(--folio-border)] bg-[var(--folio-bg)] py-16 md:py-20">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--folio-ink-muted)]">System Architecture</div>
              <h2 className="font-editorial mt-2 text-3xl font-semibold tracking-tight" style={{ textWrap: 'balance' }}>
                Everything built into your workspace
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenHelp}
              className="text-xs font-medium text-[var(--folio-accent)] underline underline-offset-4"
            >
              Inspect full documentation &amp; formatting guide →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.num}
                className="flex flex-col justify-between rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between text-xs text-[var(--folio-ink-muted)]">
                    <span className="font-mono-tabular font-semibold">{cap.num}.</span>
                    <span className="text-[var(--folio-accent)]">{cap.icon}</span>
                  </div>
                  <h3 className="font-editorial text-lg font-semibold">{cap.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--folio-ink-muted)]">{cap.detail}</p>
                </div>

                <div className="mt-6 border-t border-[var(--folio-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace(cap.mode, cap.view)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--folio-accent)] hover:underline"
                  >
                    <span>{cap.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editions / Surface Themes Showcase */}
      <section id="editions" className="py-16">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-8 px-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="text-xs font-medium text-[var(--folio-ink-muted)]">Surface Editions</div>
            <h2 className="font-editorial mt-2 text-2xl font-semibold">
              Switch between Light Paper, Archival Neutral, and Cinema Dark
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--folio-ink-muted)]">
              Preview atmospheric studio lighting here or activate Cinema Focus Mode inside any notebook to clear away sidebars while drafting.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1.5 text-xs">
            {(['light', 'neutral', 'dark'] as ThemeMode[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onToggleTheme(t)}
                className={`rounded-md px-3.5 py-2 font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  theme === t ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                }`}
              >
                {t === 'neutral' ? 'Archival Neutral' : t === 'dark' ? 'Cinema Dark' : 'Light Paper'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[var(--folio-border)] bg-[var(--folio-surface)] px-6 py-8">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 text-xs text-[var(--folio-ink-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-editorial text-sm font-bold text-[var(--folio-ink)]">FOLIO</span>
            <span aria-hidden="true">·</span>
            <span>Swiss Editorial Notebook &amp; Knowledge Archive</span>
            <span aria-hidden="true">·</span>
            <span>
              Made by <strong className="font-semibold text-[var(--folio-ink)]">Vishwajith S</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => onEnterWorkspace('studio', 'text-editor')} className="hover:text-[var(--folio-ink)]">
              Rich Text Editor
            </button>
            <button type="button" onClick={() => onEnterWorkspace('studio', 'write')} className="hover:text-[var(--folio-ink)]">
              Ink Canvas &amp; Cam-to-Ink
            </button>
            <button type="button" onClick={() => onEnterWorkspace('study')} className="hover:text-[var(--folio-ink)]">
              Study Studio
            </button>
            <button type="button" onClick={onOpenHelp} className="hover:text-[var(--folio-ink)]">
              Complete Help Guide
            </button>
            <a
              href="https://github.com/Nightmare-De9/folio.git"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-[var(--folio-ink)]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
