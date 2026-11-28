import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, FileText, Pause, Play, Plus, Quote, RotateCcw, Trash2 } from 'lucide-react';
import { Citation, Flashcard } from '../../types/folio';

interface StudyDashboardProps {
  flashcards: Flashcard[];
  citations: Citation[];
  onAddFlashcard: (card: Omit<Flashcard, 'id' | 'interval' | 'repetition' | 'easeFactor' | 'nextReviewAt' | 'createdAt'>) => void;
  onReviewFlashcard: (cardId: string, quality: 1 | 3 | 4 | 5) => void;
  onDeleteFlashcard: (cardId: string) => void;
  onAddCitation: (citation: Omit<Citation, 'id'>) => void;
  onDeleteCitation: (id: string) => void;
  onInsertCitationToActivePage: (formatted: string) => void;
}

type StudyTab = 'review' | 'quiz' | 'timer' | 'citations';

export const StudyDashboard: React.FC<StudyDashboardProps> = ({
  flashcards,
  citations,
  onAddFlashcard,
  onReviewFlashcard,
  onDeleteFlashcard,
  onAddCitation,
  onDeleteCitation,
  onInsertCitationToActivePage,
}) => {
  const [tab, setTab] = useState<StudyTab>('review');
  const [deckFilter, setDeckFilter] = useState<string>('all');
  const [flipped, setFlipped] = useState(false);
  const [frontInput, setFrontInput] = useState('');
  const [backInput, setBackInput] = useState('');
  const [deckInput, setDeckInput] = useState('General Study');

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState('');
  const [quizScore, setQuizScore] = useState(0);
  const [quizRevealed, setQuizRevealed] = useState(false);

  // Pomodoro Timer state
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  // Citation form
  const [citStyle, setCitStyle] = useState<'APA' | 'MLA' | 'Chicago' | 'BibTeX'>('APA');
  const [citTitle, setCitTitle] = useState('');
  const [citAuthors, setCitAuthors] = useState('');
  const [citYear, setCitYear] = useState('2026');
  const [citVenue, setCitVenue] = useState('');
  const [citDoi, setCitDoi] = useState('');

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setSessionsCompleted((s) => s + 1);
          return timerMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMinutes]);

  const decks = useMemo(() => Array.from(new Set(flashcards.map((f) => f.deckName))), [flashcards]);

  const filteredCards = useMemo(
    () => flashcards.filter((f) => deckFilter === 'all' || f.deckName === deckFilter),
    [flashcards, deckFilter]
  );

  const dueCards = useMemo(() => {
    const now = Date.now();
    return filteredCards.filter((f) => f.nextReviewAt <= now);
  }, [filteredCards]);

  const activeCard = dueCards[0] || filteredCards[0] || null;
  const quizCard = filteredCards[quizIdx % Math.max(1, filteredCards.length)] || null;

  const formatCitation = (c: Citation, style: typeof citStyle) => {
    if (style === 'APA') return `${c.authors} (${c.year}). ${c.title}. ${c.venue}.${c.doi ? ` https://doi.org/${c.doi}` : ''}`;
    if (style === 'MLA') return `${c.authors}. "${c.title}." ${c.venue}, ${c.year}.`;
    if (style === 'Chicago') return `${c.authors}. ${c.year}. "${c.title}." ${c.venue}.`;
    return `@article{${c.key}, author={${c.authors}}, title={${c.title}}, journal={${c.venue}}, year={${c.year}}${c.doi ? `, doi={${c.doi}}` : ''}}`;
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--folio-bg)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--folio-border)] bg-[var(--folio-surface)] px-6 py-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold">Study & Research Studio</h2>
          <p className="text-xs text-[var(--folio-ink-muted)]">
            {dueCards.length} cards due for spaced repetition · {citations.length} archived citations
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-0.5 text-xs">
          {[
            { id: 'review' as StudyTab, label: 'Spaced Repetition', icon: <BookOpen className="h-3.5 w-3.5" /> },
            { id: 'quiz' as StudyTab, label: 'Practice Quiz', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
            { id: 'timer' as StudyTab, label: 'Study Timer', icon: <Clock className="h-3.5 w-3.5" /> },
            { id: 'citations' as StudyTab, label: 'Citations', icon: <Quote className="h-3.5 w-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === t.id ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs' : 'text-[var(--folio-ink-muted)]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {tab === 'review' && (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <select
                  value={deckFilter}
                  onChange={(e) => {
                    setDeckFilter(e.target.value);
                    setFlipped(false);
                  }}
                  className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-3 py-1.5 text-xs font-medium outline-none"
                >
                  <option value="all">All Decks ({flashcards.length})</option>
                  {decks.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <span className="font-mono-tabular text-xs text-[var(--folio-ink-muted)]">
                  Due now: {dueCards.length}
                </span>
              </div>

              {activeCard ? (
                <div className="rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6">
                  <div className="mb-4 flex items-center justify-between text-xs text-[var(--folio-ink-muted)]">
                    <span>{activeCard.deckName}</span>
                    <span className="font-mono-tabular">
                      Interval: {activeCard.interval}d · Ease: {activeCard.easeFactor.toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="flex min-h-[210px] w-full flex-col items-center justify-center rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-6 text-center transition-colors hover:border-[var(--folio-accent)]"
                  >
                    <div className="mb-2 text-[11px] font-medium text-[var(--folio-ink-subtle)]">
                      {flipped ? 'Answer' : 'Prompt — Click to Reveal'}
                    </div>
                    <div className="font-editorial text-lg leading-relaxed">
                      {flipped ? activeCard.back : activeCard.front}
                    </div>
                  </button>

                  <div className="mt-5 grid grid-cols-4 gap-2">
                    {[
                      { label: 'Again', sub: '1d', q: 1 as const },
                      { label: 'Hard', sub: '2d', q: 3 as const },
                      { label: 'Good', sub: `${Math.max(1, Math.round(activeCard.interval * activeCard.easeFactor))}d`, q: 4 as const },
                      { label: 'Easy', sub: `${Math.max(4, Math.round(activeCard.interval * activeCard.easeFactor * 1.3))}d`, q: 5 as const },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={() => {
                          onReviewFlashcard(activeCard.id, btn.q);
                          setFlipped(false);
                        }}
                        className="flex flex-col items-center rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-2 text-xs hover:border-[var(--folio-accent)]"
                      >
                        <span className="font-semibold">{btn.label}</span>
                        <span className="font-mono-tabular text-[10px] text-[var(--folio-ink-muted)]">{btn.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--folio-border)] p-10 text-center text-xs text-[var(--folio-ink-muted)]">
                  No flashcards in this deck yet. Create your first card on the right.
                </div>
              )}
            </div>

            <div className="space-y-5 lg:col-span-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!frontInput.trim() || !backInput.trim()) return;
                  onAddFlashcard({
                    deckName: deckInput.trim() || 'General Study',
                    front: frontInput.trim(),
                    back: backInput.trim(),
                    tags: [],
                  });
                  setFrontInput('');
                  setBackInput('');
                }}
                className="space-y-3 rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5"
              >
                <h3 className="font-editorial text-base font-semibold">Create Flashcard</h3>
                <input
                  value={deckInput}
                  onChange={(e) => setDeckInput(e.target.value)}
                  placeholder="Deck name"
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
                />
                <textarea
                  rows={2}
                  value={frontInput}
                  onChange={(e) => setFrontInput(e.target.value)}
                  placeholder="Front question or concept..."
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2.5 text-xs outline-none"
                />
                <textarea
                  rows={3}
                  value={backInput}
                  onChange={(e) => setBackInput(e.target.value)}
                  placeholder="Back answer or explanation..."
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2.5 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--folio-accent)] py-2 text-xs font-medium text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add to Deck
                </button>
              </form>

              <div className="rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-4">
                <div className="mb-3 text-xs font-semibold">Deck Inventory ({filteredCards.length})</div>
                <div className="max-h-60 space-y-2 overflow-auto">
                  {filteredCards.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-2 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{c.front}</div>
                        <div className="truncate text-[11px] text-[var(--folio-ink-muted)]">{c.back}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteFlashcard(c.id)}
                        className="text-[var(--folio-ink-subtle)] hover:text-red-600"
                        aria-label="Delete flashcard"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'quiz' && (
          <div className="mx-auto max-w-2xl rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3 text-xs">
              <span className="font-semibold">Active Recall Practice Test</span>
              <span className="font-mono-tabular text-[var(--folio-ink-muted)]">
                Question {(quizIdx % Math.max(1, filteredCards.length)) + 1} / {filteredCards.length} · Score: {quizScore}
              </span>
            </div>
            {quizCard ? (
              <div className="space-y-4">
                <div className="font-editorial text-lg font-medium">{quizCard.front}</div>
                <textarea
                  rows={3}
                  value={quizAnswer}
                  onChange={(e) => setQuizAnswer(e.target.value)}
                  placeholder="Type your recall response..."
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3 text-xs outline-none"
                />
                {quizRevealed && (
                  <div className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3 text-xs">
                    <div className="mb-1 font-semibold">Reference Answer:</div>
                    <p>{quizCard.back}</p>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setQuizRevealed(true)}
                    className="rounded-md border border-[var(--folio-border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--folio-surface-alt)]"
                  >
                    Check Answer
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setQuizScore((s) => s + 1);
                        setQuizIdx((i) => i + 1);
                        setQuizAnswer('');
                        setQuizRevealed(false);
                      }}
                      className="rounded-md bg-[var(--folio-accent)] px-3.5 py-1.5 text-xs font-medium text-white"
                    >
                      Mark Correct & Next
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizIdx((i) => i + 1);
                        setQuizAnswer('');
                        setQuizRevealed(false);
                      }}
                      className="rounded-md border border-[var(--folio-border)] px-3 py-1.5 text-xs font-medium"
                    >
                      Skip
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--folio-ink-muted)]">Add flashcards first to run a practice test.</p>
            )}
          </div>
        )}

        {tab === 'timer' && (
          <div className="mx-auto max-w-md rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-8 text-center">
            <div className="mb-2 text-xs text-[var(--folio-ink-muted)]">Deep Study Session Timer</div>
            <div className="font-mono-tabular my-6 text-5xl font-semibold tracking-tight">
              {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:{String(secondsLeft % 60).padStart(2, '0')}
            </div>

            <div className="mb-6 flex justify-center gap-2">
              {[15, 25, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerMinutes(mins);
                    setSecondsLeft(mins * 60);
                  }}
                  className={`rounded-md border px-3 py-1 font-mono-tabular text-xs ${
                    timerMinutes === mins
                      ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                      : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-5 py-2 text-xs font-medium text-white"
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {timerRunning ? 'Pause' : 'Start Focus'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(timerMinutes * 60);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] px-4 py-2 text-xs font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
            <div className="font-mono-tabular mt-6 border-t border-[var(--folio-border)] pt-4 text-xs text-[var(--folio-ink-muted)]">
              Sessions completed today: {sessionsCompleted}
            </div>
          </div>
        )}

        {tab === 'citations' && (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-lg font-semibold">Research Bibliography</h3>
                <div className="flex items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] p-0.5 text-xs">
                  {(['APA', 'MLA', 'Chicago', 'BibTeX'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCitStyle(st)}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                        citStyle === st ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {citations.map((cit) => {
                  const formatted = formatCitation(cit, citStyle);
                  return (
                    <div
                      key={cit.id}
                      className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-4 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-mono-tabular text-[11px] font-semibold text-[var(--folio-accent)]">
                          @{cit.key}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInsertCitationToActivePage(formatted)}
                            className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--folio-surface-alt)]"
                          >
                            <FileText className="h-3 w-3" /> Insert on Page
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCitation(cit.id)}
                            className="text-[var(--folio-ink-subtle)] hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="leading-relaxed text-[var(--folio-ink)]">{formatted}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!citTitle.trim() || !citAuthors.trim()) return;
                const key = `${citAuthors.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}${citYear}`;
                onAddCitation({
                  key,
                  title: citTitle.trim(),
                  authors: citAuthors.trim(),
                  year: citYear.trim() || '2026',
                  venue: citVenue.trim() || 'Journal',
                  doi: citDoi.trim() || undefined,
                });
                setCitTitle('');
                setCitAuthors('');
                setCitVenue('');
                setCitDoi('');
              }}
              className="space-y-3 rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 lg:col-span-5"
            >
              <h3 className="font-editorial text-base font-semibold">Add Reference Source</h3>
              <input
                value={citTitle}
                onChange={(e) => setCitTitle(e.target.value)}
                placeholder="Work / Article Title"
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
              />
              <input
                value={citAuthors}
                onChange={(e) => setCitAuthors(e.target.value)}
                placeholder="Authors (e.g. A. Turing)"
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={citYear}
                  onChange={(e) => setCitYear(e.target.value)}
                  placeholder="Year"
                  className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
                />
                <input
                  value={citDoi}
                  onChange={(e) => setCitDoi(e.target.value)}
                  placeholder="DOI (optional)"
                  className="rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
                />
              </div>
              <input
                value={citVenue}
                onChange={(e) => setCitVenue(e.target.value)}
                placeholder="Journal / Publisher"
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 text-xs outline-none"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--folio-accent)] py-2 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Save Citation
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
