import React from 'react';
import { ArrowLeft, BookOpen, Compass, HelpCircle, Home } from 'lucide-react';

interface NotFoundPageProps {
  requestedPath: string;
  onGoHome: () => void;
  onEnterWorkspace: () => void;
  onOpenHelp: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  requestedPath,
  onGoHome,
  onEnterWorkspace,
  onOpenHelp,
}) => {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--folio-bg)] text-[var(--folio-ink)]">
      {/* Top Minimal Header */}
      <header className="flex items-center justify-between border-b border-[var(--folio-border)] px-6 py-4">
        <button
          type="button"
          onClick={onGoHome}
          className="font-editorial text-xl font-bold tracking-tight hover:opacity-80"
        >
          FOLIO
        </button>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onOpenHelp}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] px-3 py-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Help
          </button>
          <button
            type="button"
            onClick={onEnterWorkspace}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3.5 py-1.5 font-medium text-white"
          >
            <BookOpen className="h-3.5 w-3.5" /> Open Workspace
          </button>
        </div>
      </header>

      {/* Editorial 404 Center Spread */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start justify-center px-6 py-16">
        <div className="font-mono-tabular mb-3 text-xs font-semibold tracking-widest text-[var(--folio-accent)]">
          ERROR 404 · PAGE NOT INDEXED
        </div>
        <h1 className="font-editorial text-5xl font-bold tracking-tight sm:text-6xl">
          This folio sheet could not be found.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--folio-ink-muted)]">
          The requested route{' '}
          <code className="font-mono-tabular rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 text-xs text-[var(--folio-ink)]">
            {requestedPath || '/unknown'}
          </code>{' '}
          does not match an active notebook route or archive view in FOLIO.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={onEnterWorkspace}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--folio-accent)] px-4 py-2.5 font-medium text-white shadow-xs hover:opacity-95"
          >
            <Compass className="h-3.5 w-3.5" /> Return to Studio Workspace
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-4 py-2.5 font-medium hover:bg-[var(--folio-surface-alt)]"
          >
            <Home className="h-3.5 w-3.5" /> Landing Overview
          </button>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--folio-border)] px-4 py-2.5 font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Go Back
          </button>
        </div>
      </main>

      {/* Footer with Vishwajith S Credit */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--folio-border)] px-6 py-4 text-xs text-[var(--folio-ink-muted)]">
        <span>FOLIO · Swiss Editorial Digital Notebook</span>
        <span>
          Made by <strong className="font-semibold text-[var(--folio-ink)]">Vishwajith S</strong> ·{' '}
          <a
            href="https://github.com/Nightmare-De9/folio.git"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-[var(--folio-ink)]"
          >
            github.com/Nightmare-De9/folio
          </a>
        </span>
      </footer>
    </div>
  );
};
