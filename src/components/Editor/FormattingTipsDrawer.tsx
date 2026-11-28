import React, { useState } from 'react';
import { BookOpen, Check, Keyboard, Layers, Palette, PenTool, Sparkles, X } from 'lucide-react';
import { FontFamilyId } from '../../types/folio';
import { EDITORIAL_FONTS, HANDWRITING_FONTS } from '../../utils/fonts';

interface FormattingTipsDrawerProps {
  activeFont: FontFamilyId;
  onSelectFont: (font: FontFamilyId) => void;
  onInsertSnippet: (html: string) => void;
  onApplyCommand: (cmd: string, val?: string) => void;
  onClose: () => void;
}

type TipCategory = 'shortcuts' | 'fonts' | 'craft' | 'snippets';

const MARKDOWN_AND_SHORTCUTS = [
  {
    trigger: '# + Space',
    shortcut: 'Heading 1',
    result: 'Title / Chapter Heading (2.0em)',
    cmd: 'formatBlock',
    val: 'H1',
  },
  {
    trigger: '## + Space',
    shortcut: 'Heading 2',
    result: 'Major Section Heading (1.48em)',
    cmd: 'formatBlock',
    val: 'H2',
  },
  {
    trigger: '### + Space',
    shortcut: 'Heading 3',
    result: 'Subsection Heading (1.2em)',
    cmd: 'formatBlock',
    val: 'H3',
  },
  {
    trigger: '> + Space',
    shortcut: 'Quote Block',
    result: 'Editorial quotation with hairline framing',
    cmd: 'formatBlock',
    val: 'BLOCKQUOTE',
  },
  {
    trigger: '- + Space',
    shortcut: 'Bullet List',
    result: 'Unordered list for grouped observations',
    cmd: 'insertUnorderedList',
  },
  {
    trigger: '1. + Space',
    shortcut: 'Numbered List',
    result: 'Sequential steps, proofs, or timelines',
    cmd: 'insertOrderedList',
  },
  {
    trigger: 'Ctrl / Cmd + B',
    shortcut: 'Bold',
    result: 'High-contrast key term emphasis',
    cmd: 'bold',
  },
  {
    trigger: 'Ctrl / Cmd + I',
    shortcut: 'Italic',
    result: 'Terminology, titles, or reflective asides',
    cmd: 'italic',
  },
  {
    trigger: 'Ctrl / Cmd + U',
    shortcut: 'Underline',
    result: 'Primary focal phrase underline',
    cmd: 'underline',
  },
  {
    trigger: '[[Page Title]]',
    shortcut: 'Wikilink',
    result: 'Connects page inside the Knowledge Graph',
    cmd: 'wikilink',
  },
];

const CRAFT_TIPS = [
  {
    num: '01',
    title: 'Pair Handwriting Fonts with Editorial Serif',
    body: 'Use Fraunces Serif or Plus Jakarta Sans for dense body prose, then switch to Caveat or Dancing Script for titles, pull-quotes, and margin reflections so structure and voice read distinctly.',
  },
  {
    num: '02',
    title: 'Three-Color Highlighter Discipline',
    body: 'Assign fixed meanings to highlight colors: Warm Amber (#FEF08A) for core definitions, Cool Cobalt (#DBEAFE) for cross-references, and Soft Rose (#FEE2E2) for unresolved questions.',
  },
  {
    num: '03',
    title: 'Keep Line Measure Between 60–72 Characters',
    body: 'Wide lines fatigue eye tracking. Adjust Page Margins in the right Inspector (48–72px) or use a H2 + Quote rhythm to give notes gallery-grade breathing room.',
  },
  {
    num: '04',
    title: 'Use Typographic Scale Ratios (1.5×–2.0×)',
    body: 'Keep body text at 15–17px, H2 subheadings at 22–24px, and H1 titles at 30–34px. Consistent jumps eliminate the need for heavy colored boxes.',
  },
  {
    num: '05',
    title: 'Match Line Height to Content Density',
    body: 'Set 1.35× tight rhythm for compact checklists and Cornell cues; use 1.65× for essays and research synthesis; use 1.9× airy spacing when pairing handwritten script fonts like Caveat or Shadows Into Light.',
  },
  {
    num: '06',
    title: 'Italicize Primary Quotes & Blockquotes',
    body: 'Frame verbatim excerpts with Quote blocks and append citation keys (e.g., @esau1977anatomy) so your own synthesis stays clearly separated from source text.',
  },
  {
    num: '07',
    title: 'Link Atomic Ideas with [[Wikilinks]] & #Tags',
    body: 'Instead of duplicating paragraphs across notebooks, wrap key concepts in [[Page Title]] and tag review items with #exam or #review to populate Knowledge Graph nodes automatically.',
  },
  {
    num: '08',
    title: 'Mix Ink Annotations Over Rich Text',
    body: 'Draft clean structured notes in Edit Text mode first, then switch back to Canvas & Ink to circle diagrams, draw arrows, or add margin calligraphy directly over the sheet.',
  },
];

const SNIPPETS = [
  {
    name: 'Editorial Monograph Header',
    desc: 'Title, subtitle metadata line, divider, and executive abstract',
    html: `<h1>Monograph Title</h1><p><em>Research Domain · Date · Author</em></p><hr/><p><strong>Thesis Abstract:</strong> Summarize the central claim, methodology, and key boundary conditions in three concise sentences.</p>`,
  },
  {
    name: 'Cornell Lecture Synthesis',
    desc: 'Structured cues, detailed notes, and bottom recall summary',
    html: `<h2>Lecture Topic &amp; Date</h2><p><strong>Core Questions / Cues:</strong></p><ul><li>What mechanism governs the primary transition?</li><li>How does this connect to [[Entropy &amp; Diffusion]]?</li></ul><h3>Detailed Observations</h3><p>Capture derivations, definitions, and empirical evidence here.</p><blockquote>Summary takeaway: Condense the entire lecture into two crisp sentences for spaced repetition.</blockquote>`,
  },
  {
    name: 'Research Literature Matrix',
    desc: 'Citation key, hypothesis, findings, and critique layout',
    html: `<h2>Source Review — @citationKey</h2><p><strong>Primary Claim:</strong> State the author's main contribution clearly.</p><ul><li><strong>Method:</strong> Experimental / theoretical framework</li><li><strong>Evidence:</strong> Key quantitative result or proof</li><li><strong>Limitation:</strong> Open edge case or counter-argument</li></ul>`,
  },
  {
    name: 'Socratic Study & Recall Prompt',
    desc: 'Active recall Q&A scaffold ready for flashcard conversion',
    html: `<h3>Active Recall Check</h3><p><strong>Prompt:</strong> Explain the concept from memory without looking at source plates.</p><p><strong>Self-Check Answer:</strong></p><ul><li>Key mechanism step 1</li><li>Key mechanism step 2</li><li>Common misconception to avoid</li></ul>`,
  },
  {
    name: 'Daily Studio Synthesis',
    desc: 'Morning intention, deep-work focus blocks, and evening review',
    html: `<h2>Studio Log — Today</h2><p><strong>Primary Objective:</strong> Complete one high-leverage milestone before noon.</p><ul><li>[ ] Deep-work block 1 (90 min)</li><li>[ ] Review due spaced-repetition deck</li><li>[ ] Evening synthesis &amp; archive backup</li></ul><blockquote>Reflection: What single insight moved the work forward today?</blockquote>`,
  },
  {
    name: 'Comparative Argument Block',
    desc: 'Contrasting two hypotheses or design approaches cleanly',
    html: `<h3>Comparative Evaluation</h3><p><strong>Approach A — Strength &amp; Trade-off:</strong> High precision, higher latency.</p><p><strong>Approach B — Strength &amp; Trade-off:</strong> Rapid iteration, lower fidelity.</p><p><strong>Decision:</strong> Proceed with Approach A for archival export paths.</p>`,
  },
];

export const FormattingTipsDrawer: React.FC<FormattingTipsDrawerProps> = ({
  activeFont,
  onSelectFont,
  onInsertSnippet,
  onApplyCommand,
  onClose,
}) => {
  const [tab, setTab] = useState<TipCategory>('fonts');

  return (
    <div className="flex h-full w-[340px] shrink-0 flex-col border-l border-[var(--folio-border)] bg-[var(--folio-surface)]/95 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-[var(--folio-border)] px-4 py-3">
        <div>
          <h3 className="font-editorial text-base font-semibold">Formatting Tips &amp; Craft</h3>
          <p className="text-[11px] text-[var(--folio-ink-muted)]">
            Handwriting typefaces, shortcuts &amp; editorial recipes
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
          aria-label="Close formatting tips"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 border-b border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-1 text-[11px]">
        {[
          { id: 'fonts' as TipCategory, label: 'Fonts (7+)', icon: <PenTool className="h-3 w-3" /> },
          { id: 'shortcuts' as TipCategory, label: 'Shortcuts', icon: <Keyboard className="h-3 w-3" /> },
          { id: 'craft' as TipCategory, label: 'Craft Tips', icon: <Palette className="h-3 w-3" /> },
          { id: 'snippets' as TipCategory, label: 'Snippets', icon: <Layers className="h-3 w-3" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center justify-center gap-1 rounded px-1.5 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs'
                : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 text-xs">
        {tab === 'fonts' && (
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--folio-ink-muted)]">
                  Handwriting Typefaces ({HANDWRITING_FONTS.length})
                </span>
                <span className="text-[10px] text-[var(--folio-ink-subtle)]">Click to apply</span>
              </div>
              <div className="space-y-2">
                {HANDWRITING_FONTS.map((f) => {
                  const isActive = activeFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSelectFont(f.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-all ${
                        isActive
                          ? 'border-[var(--folio-accent)] bg-[var(--folio-surface-alt)]'
                          : 'border-[var(--folio-border)] bg-[var(--folio-bg)] hover:border-[var(--folio-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--folio-ink)]">{f.label}</span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--folio-accent)]">
                            <Check className="h-3 w-3" /> Active
                          </span>
                        )}
                      </div>
                      <div
                        className="mt-1.5 text-lg leading-snug text-[var(--folio-ink)]"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.sampleLine}
                      </div>
                      <div className="mt-1 text-[10px] text-[var(--folio-ink-muted)]">{f.styleNote}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[var(--folio-border)] pt-3">
              <div className="mb-2 text-[11px] font-semibold text-[var(--folio-ink-muted)]">
                Editorial &amp; Technical Faces ({EDITORIAL_FONTS.length})
              </div>
              <div className="space-y-2">
                {EDITORIAL_FONTS.map((f) => {
                  const isActive = activeFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSelectFont(f.id)}
                      className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                        isActive
                          ? 'border-[var(--folio-accent)] bg-[var(--folio-surface-alt)]'
                          : 'border-[var(--folio-border)] bg-[var(--folio-bg)] hover:border-[var(--folio-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{f.label}</span>
                        {isActive && <Check className="h-3 w-3 text-[var(--folio-accent)]" />}
                      </div>
                      <div className="mt-1 text-sm" style={{ fontFamily: f.cssFamily }}>
                        {f.sampleLine}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--folio-ink-muted)]">{f.styleNote}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-[var(--folio-ink-muted)]">
              Type any Markdown prefix at the beginning of a line followed by Space, or click any row to apply directly to your cursor selection.
            </p>
            <div className="divide-y divide-[var(--folio-border)] rounded-lg border border-[var(--folio-border)] bg-[var(--folio-bg)]">
              {MARKDOWN_AND_SHORTCUTS.map((item) => (
                <button
                  key={item.trigger}
                  type="button"
                  onClick={() => onApplyCommand(item.cmd, item.val)}
                  className="flex w-full items-start justify-between gap-2 p-2.5 text-left hover:bg-[var(--folio-surface-alt)]"
                >
                  <div>
                    <div className="font-medium text-[var(--folio-ink)]">{item.shortcut}</div>
                    <div className="mt-0.5 text-[10px] text-[var(--folio-ink-muted)]">{item.result}</div>
                  </div>
                  <span className="font-mono-tabular shrink-0 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 text-[10px]">
                    {item.trigger}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'craft' && (
          <div className="space-y-3">
            {CRAFT_TIPS.map((tip) => (
              <div
                key={tip.num}
                className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-bg)] p-3"
              >
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--folio-accent)]">
                  <span className="font-mono-tabular">{tip.num}.</span>
                  <span className="text-[var(--folio-ink)]">{tip.title}</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--folio-ink-muted)]">{tip.body}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'snippets' && (
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-[var(--folio-ink-muted)]">
              Insert structured editorial layouts straight into your active sheet with one click.
            </p>
            {SNIPPETS.map((snip) => (
              <div
                key={snip.name}
                className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-bg)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-[var(--folio-ink)]">{snip.name}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--folio-ink-muted)]">{snip.desc}</div>
                  </div>
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--folio-accent)]" />
                </div>
                <button
                  type="button"
                  onClick={() => onInsertSnippet(snip.html)}
                  className="mt-2.5 inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--folio-accent)]"
                >
                  <Sparkles className="h-3 w-3 text-[var(--folio-accent)]" /> Insert on Page
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
