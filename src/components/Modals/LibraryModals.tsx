import React, { useState } from 'react';
import {
  Cloud,
  Download,
  FilePlus,
  Lock,
  Merge,
  Plug,
  RefreshCw,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  AutomationRule,
  Folder,
  Notebook,
  Page,
  PaperSize,
  PaperTemplate,
  PluginExtension,
  ReusableComponent,
  ThemeMode,
  UserProfile,
  WorkspaceSettings,
} from '../../types/folio';
import { COVER_CATALOG } from '../../data/seedWorkspace';

/* -------------------- 1. Notebook Create / Merge Modal -------------------- */
interface NotebookModalProps {
  folders: Folder[];
  notebooks: Notebook[];
  onClose: () => void;
  onCreateNotebook: (opts: {
    title: string;
    subtitle: string;
    folderId: string | null;
    coverId: string;
    defaultTemplate: PaperTemplate;
    defaultPaperSize: PaperSize;
  }) => void;
  onMergeNotebooks: (sourceId: string, targetId: string) => void;
}

export const NotebookModal: React.FC<NotebookModalProps> = ({
  folders,
  notebooks,
  onClose,
  onCreateNotebook,
  onMergeNotebooks,
}) => {
  const [mode, setMode] = useState<'create' | 'merge'>('create');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [folderId, setFolderId] = useState<string>(folders[0]?.id || '');
  const [coverId, setCoverId] = useState(COVER_CATALOG[0].id);
  const [template, setTemplate] = useState<PaperTemplate>('dotted');
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');

  const [mergeSrc, setMergeSrc] = useState(notebooks[0]?.id || '');
  const [mergeTarget, setMergeTarget] = useState(notebooks[1]?.id || notebooks[0]?.id || '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`text-sm font-semibold ${mode === 'create' ? 'text-[var(--folio-ink)] underline underline-offset-4' : 'text-[var(--folio-ink-muted)]'}`}
            >
              New Notebook
            </button>
            <button
              type="button"
              onClick={() => setMode('merge')}
              className={`text-sm font-semibold ${mode === 'merge' ? 'text-[var(--folio-ink)] underline underline-offset-4' : 'text-[var(--folio-ink-muted)]'}`}
            >
              Merge Notebooks
            </button>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'create' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              onCreateNotebook({
                title: title.trim(),
                subtitle: subtitle.trim(),
                folderId: folderId || null,
                coverId,
                defaultTemplate: template,
                defaultPaperSize: paperSize,
              });
              onClose();
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">Notebook Title</label>
              <input
                autoFocus
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Linear Algebra Monograph"
                className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-2 text-xs outline-none focus:border-[var(--folio-accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">Subtitle</label>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Optional description"
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">Collection Folder</label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2 text-xs outline-none"
                >
                  <option value="">Root Library</option>
                  {folders
                    .filter((f) => !f.isSmartFolder)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-medium text-[var(--folio-ink-muted)]">Editorial Cover</label>
              <div className="grid grid-cols-6 gap-2">
                {COVER_CATALOG.map((cov) => (
                  <button
                    key={cov.id}
                    type="button"
                    onClick={() => setCoverId(cov.id)}
                    className={`flex flex-col items-center rounded-md border p-1 transition-all ${
                      coverId === cov.id ? 'border-[var(--folio-accent)] ring-1 ring-[var(--folio-accent)]' : 'border-[var(--folio-border)]'
                    }`}
                  >
                    <div
                      className="h-14 w-full overflow-hidden rounded-xs border border-black/10"
                      style={{ backgroundColor: cov.color }}
                    >
                      {cov.imageUrl && (
                        <img src={cov.imageUrl} alt={cov.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <span className="mt-1 truncate text-[10px]">{cov.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">Default Template</label>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value as PaperTemplate)}
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2 text-xs"
                >
                  <option value="dotted">Dotted</option>
                  <option value="ruled">Ruled</option>
                  <option value="grid">Grid</option>
                  <option value="cornell">Cornell</option>
                  <option value="graph">Graph</option>
                  <option value="music">Music Staff</option>
                  <option value="blank">Blank</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">Paper Format</label>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                  className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2 text-xs"
                >
                  <option value="A4">A4</option>
                  <option value="Letter">US Letter</option>
                  <option value="Legal">Legal</option>
                  <option value="Square">Square</option>
                  <option value="Infinite">Infinite Canvas</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-xs text-[var(--folio-ink-muted)]">
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-4 py-1.5 text-xs font-medium text-white"
              >
                <FilePlus className="h-3.5 w-3.5" /> Create Notebook
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-xs">
            <p className="text-[var(--folio-ink-muted)]">
              Merge all sections and pages from a source notebook into a destination notebook without losing ink or annotations.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">Source Notebook</label>
                <select
                  value={mergeSrc}
                  onChange={(e) => setMergeSrc(e.target.value)}
                  className="w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2"
                >
                  {notebooks.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Destination Notebook</label>
                <select
                  value={mergeTarget}
                  onChange={(e) => setMergeTarget(e.target.value)}
                  className="w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-2"
                >
                  {notebooks.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="rounded px-3 py-1.5 text-[var(--folio-ink-muted)]">
                Cancel
              </button>
              <button
                type="button"
                disabled={!mergeSrc || !mergeTarget || mergeSrc === mergeTarget}
                onClick={() => {
                  onMergeNotebooks(mergeSrc, mergeTarget);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--folio-accent)] px-4 py-1.5 font-medium text-white disabled:opacity-40"
              >
                <Merge className="h-3.5 w-3.5" /> Merge Notebooks
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------- 2. PDF Import / Merge / Split Modal -------------------- */
interface PdfImportModalProps {
  notebooks: Notebook[];
  activeNotebookId: string;
  onClose: () => void;
  onImportPdfToNotebook: (file: File, targetNotebookId: string | 'new', pageRange?: string) => Promise<void>;
  onMergePdfFiles: (files: FileList) => Promise<void>;
}

export const PdfImportModal: React.FC<PdfImportModalProps> = ({
  notebooks,
  activeNotebookId,
  onClose,
  onImportPdfToNotebook,
  onMergePdfFiles,
}) => {
  const [targetNb, setTargetNb] = useState<string>(activeNotebookId || 'new');
  const [pageRange, setPageRange] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
          <div>
            <h3 className="font-editorial text-lg font-semibold">PDF & Document Workspace</h3>
            <p className="text-xs text-[var(--folio-ink-muted)]">
              Import searchable PDFs as annotatable pages, split ranges, or merge PDFs
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[var(--folio-ink-muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">Target Notebook</label>
            <select
              value={targetNb}
              onChange={(e) => setTargetNb(e.target.value)}
              className="w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-2"
            >
              <option value="new">+ Create New Notebook from PDF</option>
              {notebooks.map((n) => (
                <option key={n.id} value={n.id}>
                  Append to: {n.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[var(--folio-ink-muted)]">
              Optional Page Range / Split (e.g. 1-4, 7)
            </label>
            <input
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              placeholder="Leave blank for all pages"
              className="font-mono-tabular w-full rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-2 outline-none"
            />
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--folio-border-strong)] bg-[var(--folio-surface-alt)] p-6 text-center hover:border-[var(--folio-accent)]">
            <Upload className="mb-2 h-5 w-5 text-[var(--folio-accent)]" />
            <span className="font-medium">{busy ? 'Processing PDF & extracting text...' : 'Choose PDF File to Import'}</span>
            <span className="mt-1 text-[11px] text-[var(--folio-ink-muted)]">
              Extracts embedded text for universal search and preserves vector annotations on export
            </span>
            <input
              type="file"
              accept="application/pdf"
              disabled={busy}
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                setStatus('');
                try {
                  await onImportPdfToNotebook(file, targetNb, pageRange);
                  onClose();
                } catch (err: any) {
                  setStatus(err?.message || 'Failed to parse PDF');
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>

          <div className="border-t border-[var(--folio-border)] pt-4">
            <label className="flex cursor-pointer items-center justify-between rounded-md border border-[var(--folio-border)] px-3 py-2.5 hover:bg-[var(--folio-surface-alt)]">
              <span className="font-medium">Merge Multiple PDFs & Download Combined PDF</span>
              <span className="rounded bg-[var(--folio-surface-alt)] px-2 py-0.5 text-[11px]">Select 2+ PDFs</span>
              <input
                type="file"
                multiple
                accept="application/pdf"
                disabled={busy}
                className="hidden"
                onChange={async (e) => {
                  if (!e.target.files || e.target.files.length < 2) {
                    setStatus('Please select at least 2 PDF files to merge.');
                    return;
                  }
                  setBusy(true);
                  try {
                    await onMergePdfFiles(e.target.files);
                    setStatus('Merged PDF downloaded.');
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </label>
          </div>

          {status && <div className="text-xs text-[var(--folio-accent)]">{status}</div>}
        </div>
      </div>
    </div>
  );
};

/* -------------------- 3. Collaboration & Live Sharing Modal -------------------- */
interface CollaborationModalProps {
  notebook: Notebook;
  wsConnected: boolean;
  peers: { peerId: string; name: string; color: string }[];
  authToken: string | null;
  onClose: () => void;
  onShareLinkCreated: (token: string) => void;
  onOpenSharedToken: (token: string) => Promise<void>;
  onInviteCollaborator: (email: string, role: 'editor' | 'viewer') => void;
}

export const CollaborationModal: React.FC<CollaborationModalProps> = ({
  notebook,
  wsConnected,
  peers,
  authToken,
  onClose,
  onShareLinkCreated,
  onOpenSharedToken,
  onInviteCollaborator,
}) => {
  const [inviteEmail, setInviteEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [openToken, setOpenToken] = useState('');
  const [message, setMessage] = useState('');

  const createShareLink = async () => {
    if (!authToken) {
      setMessage('Sign in inside Account & Sync first to publish a share link to the server.');
      return;
    }
    const resp = await fetch('/api/collaborate/share', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ notebookId: notebook.id, permission: role }),
    });
    const data = await resp.json();
    if (data.shareToken) {
      onShareLinkCreated(data.shareToken);
      setMessage(`Share token generated: ${data.shareToken}`);
    } else {
      setMessage(data.error || 'Could not generate share link');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
          <div>
            <h3 className="font-editorial text-lg font-semibold">Real-Time Collaboration</h3>
            <p className="text-xs text-[var(--folio-ink-muted)]">
              Room: {notebook.title} · WebSocket {wsConnected ? 'Connected' : 'Reconnecting'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[var(--folio-ink-muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3">
            <div className="mb-2 flex items-center gap-1.5 font-medium">
              <Users className="h-3.5 w-3.5 text-[var(--folio-accent)]" /> Active in Session ({peers.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {peers.map((p) => (
                <span key={p.peerId} className="inline-flex items-center gap-1.5 text-xs">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}
                </span>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inviteEmail.trim()) return;
              onInviteCollaborator(inviteEmail.trim(), role);
              setInviteEmail('');
            }}
            className="flex gap-2"
          >
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Collaborator email..."
              className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 outline-none"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5"
            >
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
            <button type="submit" className="rounded bg-[var(--folio-accent)] px-3 py-1.5 font-medium text-white">
              Add
            </button>
          </form>

          <div className="space-y-1.5">
            {notebook.collaborators.map((c) => (
              <div key={c.email} className="flex items-center justify-between border-b border-[var(--folio-border)] py-1.5">
                <span>
                  {c.name} ({c.email})
                </span>
                <span className="capitalize text-[var(--folio-ink-muted)]">{c.role}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-[var(--folio-border)] pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-medium">Live Share Link</span>
              <button
                type="button"
                onClick={createShareLink}
                className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2.5 py-1 hover:bg-[var(--folio-surface-alt)]"
              >
                <Share2 className="h-3 w-3" /> Generate Share Token
              </button>
            </div>
            {notebook.shareToken && (
              <div className="font-mono-tabular rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2 text-[11px]">
                Token: {notebook.shareToken}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--folio-border)] pt-3">
            <div className="mb-1.5 font-medium">Join / Import Shared Notebook by Token</div>
            <div className="flex gap-2">
              <input
                value={openToken}
                onChange={(e) => setOpenToken(e.target.value)}
                placeholder="Paste share token (sh_...)"
                className="font-mono-tabular flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 outline-none"
              />
              <button
                type="button"
                onClick={() => openToken.trim() && onOpenSharedToken(openToken.trim())}
                className="rounded border border-[var(--folio-border)] px-3 py-1.5 font-medium hover:bg-[var(--folio-surface-alt)]"
              >
                Load
              </button>
            </div>
          </div>

          {message && <p className="text-xs text-[var(--folio-accent)]">{message}</p>}
        </div>
      </div>
    </div>
  );
};

/* -------------------- 4. Account, Sync, Encryption & Backups Modal -------------------- */
interface SyncAccountModalProps {
  user: UserProfile | null;
  authToken: string | null;
  notebook?: Notebook;
  syncStatus: string;
  onClose: () => void;
  onAuthSuccess: (token: string, user: UserProfile) => void;
  onLogout: () => void;
  onSyncNow: () => Promise<void>;
  onExportBundle: () => void;
  onImportBundle: (file: File) => Promise<void>;
  onLockNotebook: (passphrase: string) => Promise<void>;
  onUnlockNotebook: (passphrase: string) => Promise<void>;
  onRestoreBackupWorkspace: (ws: any) => void;
}

export const SyncAccountModal: React.FC<SyncAccountModalProps> = ({
  user,
  authToken,
  notebook,
  syncStatus,
  onClose,
  onAuthSuccess,
  onLogout,
  onSyncNow,
  onExportBundle,
  onImportBundle,
  onLockNotebook,
  onUnlockNotebook,
  onRestoreBackupWorkspace,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [backups, setBackups] = useState<{ id: string; size: number; createdAt: number }[]>([]);
  const [storageStats, setStorageStats] = useState<{ totalBytes: number; notebookCount: number; pageCount: number } | null>(null);

  const loadServerMeta = async (tok: string) => {
    try {
      const [bRes, sRes] = await Promise.all([
        fetch('/api/backups', { headers: { Authorization: `Bearer ${tok}` } }),
        fetch('/api/storage/stats', { headers: { Authorization: `Bearer ${tok}` } }),
      ]);
      if (bRes.ok) {
        const bd = await bRes.json();
        setBackups(bd.backups || []);
      }
      if (sRes.ok) setStorageStats(await sRes.json());
    } catch {
      // ignore
    }
  };

  React.useEffect(() => {
    if (authToken) loadServerMeta(authToken);
  }, [authToken]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setError(data.error || 'Authentication failed');
      return;
    }
    onAuthSuccess(data.token, data.user);
    loadServerMeta(data.token);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
          <div>
            <h3 className="font-editorial text-lg font-semibold">Account, Cloud Sync, Encryption & Backups</h3>
            <p className="text-xs text-[var(--folio-ink-muted)]">
              Local IndexedDB offline persistence + Server cloud sync + AES-256-GCM encryption
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[var(--folio-ink-muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 text-xs">
          {!user ? (
            <form onSubmit={handleAuth} className="space-y-3 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Cloud Account</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={authMode === 'register' ? 'font-semibold text-[var(--folio-accent)]' : 'text-[var(--folio-ink-muted)]'}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={authMode === 'login' ? 'font-semibold text-[var(--folio-accent)]' : 'text-[var(--folio-ink-muted)]'}
                  >
                    Sign In
                  </button>
                </div>
              </div>
              {authMode === 'register' && (
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-3 py-2 outline-none"
                />
              )}
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-3 py-2 outline-none"
                />
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-3 py-2 outline-none"
                />
              </div>
              {error && <p className="text-red-600">{error}</p>}
              <button type="submit" className="rounded bg-[var(--folio-accent)] px-4 py-2 font-medium text-white">
                {authMode === 'register' ? 'Register & Enable Cloud Sync' : 'Sign In & Sync'}
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-4">
              <div>
                <div className="font-semibold">{user.name}</div>
                <div className="text-[var(--folio-ink-muted)]">
                  {user.email} · {syncStatus}
                </div>
                {storageStats && (
                  <div className="font-mono-tabular mt-1 text-[11px] text-[var(--folio-ink-muted)]">
                    Storage: {(storageStats.totalBytes / 1024).toFixed(1)} KB · {storageStats.notebookCount} notebooks · {storageStats.pageCount} pages
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="inline-flex items-center gap-1.5 rounded bg-[var(--folio-accent)] px-3 py-1.5 font-medium text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Sync Now
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="rounded border border-[var(--folio-border)] px-3 py-1.5 font-medium hover:bg-[var(--folio-surface)]"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {/* Client-Side AES-256-GCM Encryption */}
          {notebook && (
            <div className="rounded-lg border border-[var(--folio-border)] p-4">
              <div className="mb-2 flex items-center gap-1.5 font-semibold">
                <Shield className="h-4 w-4 text-[var(--folio-accent)]" /> Private Notebook Encryption (AES-256-GCM)
              </div>
              <p className="mb-3 text-[11px] text-[var(--folio-ink-muted)]">
                Active notebook: <strong>{notebook.title}</strong> ({notebook.isLocked ? 'Encrypted & Locked' : 'Unlocked'})
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter encryption passphrase..."
                  className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-1.5 outline-none"
                />
                {!notebook.isLocked ? (
                  <button
                    type="button"
                    onClick={async () => {
                      if (passphrase.length < 4) return;
                      await onLockNotebook(passphrase);
                      setPassphrase('');
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-3 py-1.5 font-medium hover:bg-[var(--folio-surface-alt)]"
                  >
                    <Lock className="h-3.5 w-3.5" /> Encrypt & Lock
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onUnlockNotebook(passphrase);
                        setPassphrase('');
                      } catch {
                        setError('Incorrect passphrase for encrypted notebook.');
                      }
                    }}
                    className="rounded bg-[var(--folio-accent)] px-3 py-1.5 font-medium text-white"
                  >
                    Decrypt & Unlock
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Server Backups & Portable Export */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[var(--folio-border)] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold">Cloud Backups</span>
                {authToken && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onSyncNow();
                      await fetch('/api/backups', {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${authToken}` },
                      });
                      loadServerMeta(authToken);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--folio-accent)] hover:underline"
                  >
                    <Cloud className="h-3 w-3" /> Create Snapshot
                  </button>
                )}
              </div>
              {backups.length === 0 ? (
                <p className="text-[11px] text-[var(--folio-ink-muted)]">Sign in and create a server backup snapshot.</p>
              ) : (
                <div className="max-h-32 space-y-1.5 overflow-auto">
                  {backups.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded bg-[var(--folio-surface-alt)] px-2 py-1.5">
                      <span className="font-mono-tabular text-[10px]">{new Date(b.createdAt).toLocaleString()}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!authToken) return;
                          const r = await fetch(`/api/backups/${encodeURIComponent(b.id)}/restore`, {
                            method: 'POST',
                            headers: { Authorization: `Bearer ${authToken}` },
                          });
                          const d = await r.json();
                          if (d.workspace) onRestoreBackupWorkspace(d.workspace);
                        }}
                        className="text-[11px] font-medium text-[var(--folio-accent)] hover:underline"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-[var(--folio-border)] p-4">
              <div className="mb-2 font-semibold">Portable Library Archive</div>
              <p className="mb-3 text-[11px] text-[var(--folio-ink-muted)]">
                Export or restore your entire library in open JSON format.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onExportBundle}
                  className="inline-flex items-center justify-center gap-1.5 rounded border border-[var(--folio-border)] py-1.5 font-medium hover:bg-[var(--folio-surface-alt)]"
                >
                  <Download className="h-3.5 w-3.5" /> Export Entire Library (.json)
                </button>
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[var(--folio-border)] py-1.5 font-medium hover:bg-[var(--folio-surface-alt)]">
                  <Upload className="h-3.5 w-3.5" /> Import Library Bundle
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportBundle(f);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------- 5. Customization, Components, Automations & Plugins Modal -------------------- */
interface PowerSettingsModalProps {
  settings: WorkspaceSettings;
  components: ReusableComponent[];
  rules: AutomationRule[];
  plugins: PluginExtension[];
  activePage?: Page;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => void;
  onInsertComponent: (comp: ReusableComponent) => void;
  onToggleRule: (id: string) => void;
  onAddRule: (rule: Omit<AutomationRule, 'id' | 'runsCount'>) => void;
  onTogglePlugin: (id: string) => void;
  onRunPlugin: (plugin: PluginExtension) => string;
}

export const PowerSettingsModal: React.FC<PowerSettingsModalProps> = ({
  settings,
  components,
  rules,
  plugins,
  onClose,
  onUpdateSettings,
  onInsertComponent,
  onToggleRule,
  onAddRule,
  onTogglePlugin,
  onRunPlugin,
}) => {
  const [tab, setTab] = useState<'theme' | 'components' | 'automations' | 'plugins'>('theme');
  const [ruleName, setRuleName] = useState('');
  const [triggerVal, setTriggerVal] = useState('urgent');
  const [actionVal, setActionVal] = useState('Follow up on urgent note');
  const [pluginOutput, setPluginOutput] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
          <div className="flex items-center gap-3">
            {[
              { id: 'theme' as const, label: 'Workspace & Input', icon: <Sliders className="h-3.5 w-3.5" /> },
              { id: 'components' as const, label: 'Components', icon: <Sparkles className="h-3.5 w-3.5" /> },
              { id: 'automations' as const, label: 'Automations', icon: <Zap className="h-3.5 w-3.5" /> },
              { id: 'plugins' as const, label: 'Plugins', icon: <Plug className="h-3.5 w-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  tab === t.id ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-[var(--folio-ink-muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {tab === 'theme' && (
          <div className="space-y-5 text-xs">
            <div>
              <div className="mb-2 font-semibold">Surface Theme</div>
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'neutral', 'dark'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: mode })}
                    className={`rounded-md border px-3 py-2.5 text-left capitalize ${
                      settings.theme === mode
                        ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                        : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)]'
                    }`}
                  >
                    {mode === 'neutral' ? 'Archival Neutral' : mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 font-semibold">Accent Color</div>
              <div className="flex items-center gap-2.5">
                {['#1E3A8A', '#9A3412', '#14532D', '#141412', '#4338CA'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateSettings({ accentColor: hex })}
                    className={`h-7 w-7 rounded-full border ${settings.accentColor === hex ? 'ring-2 ring-[var(--folio-ink)] ring-offset-2' : 'border-black/20'}`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[var(--folio-border)] pt-4">
              <label className="flex items-center justify-between">
                <span>Stylus-Only Ink (Palm Rejection for Touch)</span>
                <input
                  type="checkbox"
                  checked={settings.palmRejection}
                  onChange={(e) => onUpdateSettings({ palmRejection: e.target.checked })}
                  className="accent-[var(--folio-accent)]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Hold-to-Snap Geometric Shape Recognition</span>
                <input
                  type="checkbox"
                  checked={settings.holdToSnapShapes}
                  onChange={(e) => onUpdateSettings({ holdToSnapShapes: e.target.checked })}
                  className="accent-[var(--folio-accent)]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Straight-Line Assistance Default</span>
                <input
                  type="checkbox"
                  checked={settings.straightLineAssist}
                  onChange={(e) => onUpdateSettings({ straightLineAssist: e.target.checked })}
                  className="accent-[var(--folio-accent)]"
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'components' && (
          <div className="space-y-3 text-xs">
            <p className="text-[var(--folio-ink-muted)]">
              Reusable diagrams, stamps, and callout modules. Click to insert onto your active page.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {components.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3">
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-[11px] capitalize text-[var(--folio-ink-muted)]">
                      {c.category} · {c.elements.length + c.strokes.length} items
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertComponent(c);
                      onClose();
                    }}
                    className="rounded bg-[var(--folio-accent)] px-3 py-1 font-medium text-white"
                  >
                    Insert
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'automations' && (
          <div className="space-y-4 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAddRule({
                  name: ruleName.trim() || `On #${triggerVal} → Create Task`,
                  enabled: true,
                  trigger: 'on-tag-added',
                  triggerValue: triggerVal.trim(),
                  action: 'create-task',
                  actionValue: actionVal.trim(),
                });
                setRuleName('');
              }}
              className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3 md:grid-cols-3"
            >
              <input
                value={triggerVal}
                onChange={(e) => setTriggerVal(e.target.value)}
                placeholder="When tag added (e.g. exam)"
                className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1.5"
              />
              <input
                value={actionVal}
                onChange={(e) => setActionVal(e.target.value)}
                placeholder="Create task title"
                className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1.5"
              />
              <button type="submit" className="rounded bg-[var(--folio-accent)] px-3 py-1.5 font-medium text-white">
                Add Automation Rule
              </button>
            </form>

            <div className="space-y-2">
              {rules.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded border border-[var(--folio-border)] p-3">
                  <div>
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-[11px] text-[var(--folio-ink-muted)]">
                      {r.trigger} ({r.triggerValue}) → {r.action}: {r.actionValue} · Ran {r.runsCount}×
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={() => onToggleRule(r.id)}
                    className="h-4 w-4 accent-[var(--folio-accent)]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'plugins' && (
          <div className="space-y-3 text-xs">
            {plugins.map((plg) => (
              <div key={plg.id} className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">
                      {plg.name} <span className="font-mono-tabular text-[11px] text-[var(--folio-ink-muted)]">v{plg.version}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--folio-ink-muted)]">{plg.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!plg.enabled}
                      onClick={() => setPluginOutput(onRunPlugin(plg))}
                      className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1 font-medium disabled:opacity-40"
                    >
                      Run on Page
                    </button>
                    <input
                      type="checkbox"
                      checked={plg.enabled}
                      onChange={() => onTogglePlugin(plg.id)}
                      className="h-4 w-4 accent-[var(--folio-accent)]"
                    />
                  </div>
                </div>
              </div>
            ))}

            {pluginOutput && (
              <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-3 font-mono-tabular text-[11px] whitespace-pre-wrap">
                {pluginOutput}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
