import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Columns2,
  Command,
  Download,
  FileEdit,
  FilePlus,
  Folder as FolderIcon,
  FolderPlus,
  HelpCircle,
  Keyboard,
  LayoutGrid,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Network,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  AutomationRule,
  CanvasElement,
  Citation,
  Flashcard,
  Folder,
  Notebook,
  Page,
  PaperSize,
  PaperTemplate,
  PluginExtension,
  ReusableComponent,
  SavedSearch,
  Stroke,
  TaskItem,
  UserProfile,
  WorkspaceSettings,
  WorkspaceState,
} from './types/folio';
import { COVER_CATALOG, createInitialWorkspaceState } from './data/seedWorkspace';
import {
  decryptNotebookPayload,
  encryptNotebookPayload,
  loadAssetLocally,
  loadWorkspaceLocally,
  saveAssetLocally,
  saveWorkspaceLocally,
} from './utils/cryptoSync';
import { exportNotebookToPdf, mergePdfBuffers, parseAndRenderPdf } from './utils/pdfEngine';
import { recognizeHandwritingStrokes } from './utils/shapeRecognizer';
import { PeerCursor, WritingStudio } from './components/Canvas/WritingStudio';
import { PageThumbnailsBar } from './components/Canvas/PageThumbnailsBar';
import { ContextualInspector } from './components/Inspector/ContextualInspector';
import { KnowledgeGraphView } from './components/Knowledge/KnowledgeGraphView';
import { StudyDashboard } from './components/Study/StudyDashboard';
import { ProductivityWorkspace } from './components/Productivity/ProductivityWorkspace';
import { CommandPalette, SearchWorkspace } from './components/Modals/CommandPalette';
import { KeyboardShortcutsModal } from './components/Modals/KeyboardShortcutsModal';
import {
  CollaborationModal,
  NotebookModal,
  PdfImportModal,
  PowerSettingsModal,
  SyncAccountModal,
} from './components/Modals/LibraryModals';
import { LandingPage } from './components/Landing/LandingPage';
import { HelpPage } from './components/Help/HelpPage';
import { NotFoundPage } from './components/Error/NotFoundPage';

type AppScreen = 'landing' | 'help' | 'workspace' | 'not-found';
type MainWorkspaceMode = 'studio' | 'graph' | 'study' | 'productivity' | 'search';
type StudioViewMode = 'write' | 'text-editor' | 'thumbnails' | 'split';

function resolveRouteFromWindow(): { screen: AppScreen; requestedPath: string } {
  if (typeof window === 'undefined') return { screen: 'landing', requestedPath: '/' };
  const path = window.location.pathname || '/';
  const hash = (window.location.hash || '').toLowerCase();
  const validPath = path === '/' || path === '/index.html';

  if (!validPath) {
    return { screen: 'not-found', requestedPath: `${path}${window.location.hash}` };
  }
  if (!hash || hash === '#' || hash === '#/' || hash === '#/landing') {
    return { screen: 'landing', requestedPath: path };
  }
  if (hash === '#/workspace' || hash.startsWith('#/studio')) {
    return { screen: 'workspace', requestedPath: path };
  }
  if (hash === '#/help') {
    return { screen: 'help', requestedPath: path };
  }
  return { screen: 'not-found', requestedPath: `${path}${window.location.hash}` };
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createInitialWorkspaceState());
  const [hydrated, setHydrated] = useState(false);

  const [initialRoute] = useState(() => resolveRouteFromWindow());
  const [appScreen, setAppScreen] = useState<AppScreen>(initialRoute.screen);
  const [requestedPath, setRequestedPath] = useState<string>(initialRoute.requestedPath);
  const [mainMode, setMainMode] = useState<MainWorkspaceMode>('studio');
  const [studioView, setStudioView] = useState<StudioViewMode>('write');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [inlineTextEditing, setInlineTextEditing] = useState(false);
  const [readingMode, setReadingMode] = useState(false);

  const [activeNotebookId, setActiveNotebookId] = useState<string>('nb_arch');
  const [activePageId, setActivePageId] = useState<string>('pg_arch_1');
  const [comparePage, setComparePage] = useState<Page | null>(null);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    fld_research: true,
    fld_lectures: true,
    fld_atelier: true,
  });

  // Modals & Mini Focus Timer
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showNotebookModal, setShowNotebookModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showCollabModal, setShowCollabModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showPowerModal, setShowPowerModal] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [pomodoroSeconds, setPomodoroSeconds] = useState(1500);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [unlockPassphrase, setUnlockPassphrase] = useState('');
  const [unlockError, setUnlockError] = useState('');

  // Auth & Sync state (Bearer token kept strictly in React memory)
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string>('Local Offline Ready');
  const [conflictState, setConflictState] = useState<{ serverWorkspace: WorkspaceState } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Real-time WebSocket collaboration state
  const wsRef = useRef<WebSocket | null>(null);
  const peerIdRef = useRef<string>(`peer_${Math.random().toString(36).slice(2, 8)}`);
  const [wsConnected, setWsConnected] = useState(false);
  const [peers, setPeers] = useState<PeerCursor[]>([]);
  const isApplyingRemoteRef = useRef(false);
  const draggedNotebookIdRef = useRef<string | null>(null);

  const navigateScreen = useCallback((screen: AppScreen) => {
    setAppScreen(screen);
    if (typeof window !== 'undefined') {
      const targetHash =
        screen === 'workspace'
          ? '#/workspace'
          : screen === 'help'
            ? '#/help'
            : screen === 'not-found'
              ? '#/404'
              : '#/';
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      if (screen === 'not-found') {
        setRequestedPath(window.location.pathname + targetHash);
      }
    }
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      const next = resolveRouteFromWindow();
      setAppScreen(next.screen);
      setRequestedPath(next.requestedPath);
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Load persisted offline IndexedDB workspace on boot
  useEffect(() => {
    (async () => {
      const local = await loadWorkspaceLocally('local_default');
      if (local && Array.isArray(local.notebooks)) {
        setWorkspace(local);
        if (local.notebooks.length > 0) {
          const firstNb = local.notebooks[0];
          setActiveNotebookId(firstNb.id);
          const firstPg = local.pages.find((p) => p.notebookId === firstNb.id);
          setActivePageId(firstPg ? firstPg.id : '');
        } else {
          setActiveNotebookId('');
          setActivePageId('');
        }
      }
      setHydrated(true);
    })();
  }, []);

  // Apply theme & accent color to documentElement
  useEffect(() => {
    const root = document.documentElement;
    const { theme, accentColor } = workspace.settings;
    root.classList.remove('dark', 'theme-neutral');
    if (theme === 'dark') root.classList.add('dark');
    if (theme === 'neutral') root.classList.add('theme-neutral');
    root.style.setProperty('--folio-accent', accentColor || '#1E3A8A');
  }, [workspace.settings]);

  // Header Pomodoro Mini-Timer
  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSeconds((sec) => {
        if (sec <= 1) {
          setPomodoroRunning(false);
          notify('Focus sprint complete — take a short break');
          return 1500;
        }
        return sec - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning, notify]);

  // Debounced autosave to IndexedDB + Server cloud sync
  const syncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(async () => {
      await saveWorkspaceLocally(user?.id || 'local_default', workspace);
      if (authToken) {
        try {
          setSyncStatus('Syncing...');
          const resp = await fetch('/api/workspace', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ workspace, baseVersion: workspace.version }),
          });
          if (resp.status === 409) {
            const data = await resp.json();
            if (data.serverWorkspace) {
              setConflictState({ serverWorkspace: data.serverWorkspace });
              setSyncStatus('Sync Conflict');
            }
          } else if (resp.ok) {
            const data = await resp.json();
            setSyncStatus(`Synced v${data.version}`);
          }
        } catch {
          setSyncStatus('Offline (Saved Locally)');
        }
      } else {
        setSyncStatus('Saved Locally');
      }
    }, workspace.settings.autosaveIntervalMs || 1500);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [workspace, hydrated, authToken, user]);

  // Real-time WebSocket room connection
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomId: activeNotebookId,
          peerId: peerIdRef.current,
          name: user?.name || 'Local Studio',
          color: workspace.settings.accentColor || '#1E3A8A',
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'presence:list') {
          setPeers(msg.peers || []);
        } else if (msg.type === 'cursor:move') {
          setPeers((prev) =>
            prev.map((p) => (p.peerId === msg.peerId ? { ...p, cursor: msg.cursor } : p))
          );
        } else if (msg.type === 'page:update' && msg.page) {
          isApplyingRemoteRef.current = true;
          setWorkspace((prev) => ({
            ...prev,
            pages: prev.pages.map((pg) => (pg.id === msg.page.id ? msg.page : pg)),
          }));
          window.setTimeout(() => {
            isApplyingRemoteRef.current = false;
          }, 50);
        }
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      ws.close();
    };
  }, [activeNotebookId, user?.name, workspace.settings.accentColor]);

  const activeNotebook = useMemo(
    () => workspace.notebooks.find((n) => n.id === activeNotebookId) || workspace.notebooks[0],
    [workspace.notebooks, activeNotebookId]
  );

  const notebookSections = useMemo(
    () =>
      workspace.sections
        .filter((s) => s.notebookId === activeNotebook?.id)
        .sort((a, b) => a.order - b.order),
    [workspace.sections, activeNotebook?.id]
  );

  const notebookPages = useMemo(
    () =>
      workspace.pages
        .filter((p) => p.notebookId === activeNotebook?.id)
        .sort((a, b) => a.pageNumber - b.pageNumber),
    [workspace.pages, activeNotebook?.id]
  );

  const activePage = useMemo(
    () => notebookPages.find((p) => p.id === activePageId) || notebookPages[0],
    [notebookPages, activePageId]
  );

  // Automation engine helper
  const runAutomations = useCallback(
    (trigger: AutomationRule['trigger'], value: string, wsState: WorkspaceState): WorkspaceState => {
      let next = wsState;
      const matching = next.automationRules.filter(
        (r) => r.enabled && r.trigger === trigger && (r.triggerValue === '*' || r.triggerValue.toLowerCase() === value.toLowerCase())
      );
      if (matching.length === 0) return next;

      const addedTasks: TaskItem[] = [];
      for (const rule of matching) {
        if (rule.action === 'create-task') {
          addedTasks.push({
            id: `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            title: `${rule.actionValue} (#${value})`,
            completed: false,
            dueDate: new Date().toISOString().slice(0, 10),
            priority: 'medium',
            recurring: 'none',
            category: 'Automation',
            createdAt: Date.now(),
          });
        }
      }

      next = {
        ...next,
        tasks: [...addedTasks, ...next.tasks],
        automationRules: next.automationRules.map((r) =>
          matching.some((m) => m.id === r.id) ? { ...r, runsCount: r.runsCount + 1 } : r
        ),
      };
      return next;
    },
    []
  );

  const updatePage = useCallback(
    (pageId: string, updater: (p: Page) => Page) => {
      setWorkspace((prev) => {
        const oldPage = prev.pages.find((p) => p.id === pageId);
        if (!oldPage) return prev;
        const updatedPage = { ...updater(oldPage), version: oldPage.version + 1, updatedAt: Date.now() };
        let nextState: WorkspaceState = {
          ...prev,
          updatedAt: Date.now(),
          pages: prev.pages.map((p) => (p.id === pageId ? updatedPage : p)),
        };

        // Trigger tag-added automations
        const newlyAddedTags = updatedPage.tags.filter((t) => !oldPage.tags.includes(t));
        for (const t of newlyAddedTags) {
          nextState = runAutomations('on-tag-added', t, nextState);
        }

        // Broadcast over WebSocket if local edit
        if (!isApplyingRemoteRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'page:update', page: updatedPage }));
        }
        return nextState;
      });
    },
    [runAutomations]
  );

  const handleAddPage = useCallback(
    (template?: PaperTemplate) => {
      if (!activeNotebook) return;
      const sectionId = notebookSections[0]?.id || `sec_${Date.now()}`;
      const nextNum = notebookPages.length + 1;
      const newPage: Page = {
        id: `pg_${Date.now()}`,
        notebookId: activeNotebook.id,
        sectionId,
        pageNumber: nextNum,
        title: `Page ${String(nextNum).padStart(2, '0')}`,
        template: template || activeNotebook.defaultTemplate,
        paperColor: activeNotebook.defaultPaperColor,
        paperSize: activeNotebook.defaultPaperSize,
        orientation: activeNotebook.defaultOrientation,
        margins: 48,
        showPageNumber: true,
        continuousScroll: workspace.settings.continuousScrollDefault,
        strokes: [],
        elements: [],
        handwritingText: '',
        ocrText: '',
        tags: [],
        audioClips: [],
        comments: [],
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setWorkspace((prev) => ({
        ...prev,
        pages: [...prev.pages, newPage],
        updatedAt: Date.now(),
      }));
      setActivePageId(newPage.id);
      setMainMode('studio');
      setStudioView('write');
    },
    [activeNotebook, notebookSections, notebookPages.length, workspace.settings.continuousScrollDefault]
  );

  const handleDuplicatePage = useCallback(
    (pgId: string) => {
      const src = workspace.pages.find((p) => p.id === pgId);
      if (!src) return;
      const copy: Page = {
        ...JSON.parse(JSON.stringify(src)),
        id: `pg_${Date.now()}`,
        title: `${src.title} (Copy)`,
        pageNumber: notebookPages.length + 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setWorkspace((prev) => ({ ...prev, pages: [...prev.pages, copy], updatedAt: Date.now() }));
      setActivePageId(copy.id);
      notify(`Duplicated "${src.title}"`);
    },
    [workspace.pages, notebookPages.length, notify]
  );

  const handleSaveQuickSnapshot = useCallback(
    (label?: string) => {
      if (!activeNotebook || !activePage) return;
      const snapLabel = label || `Snapshot ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      setWorkspace((prev) => ({
        ...prev,
        versions: [
          {
            id: `ver_${Date.now()}`,
            pageId: activePage.id,
            notebookId: activeNotebook.id,
            label: snapLabel,
            createdAt: Date.now(),
            snapshot: {
              title: activePage.title,
              template: activePage.template,
              strokes: JSON.parse(JSON.stringify(activePage.strokes)),
              elements: JSON.parse(JSON.stringify(activePage.elements)),
              documentHtml: activePage.documentHtml,
              documentText: activePage.documentText,
              handwritingText: activePage.handwritingText,
              tags: [...activePage.tags],
            },
          },
          ...prev.versions,
        ],
      }));
      notify(`Saved snapshot "${snapLabel}"`);
    },
    [activeNotebook, activePage, notify]
  );

  const handleToggleFavoriteNotebook = useCallback((nbId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      notebooks: prev.notebooks.map((n) => (n.id === nbId ? { ...n, isFavorite: !n.isFavorite } : n)),
    }));
  }, []);

  const handleCreateNotebook = (opts: {
    title: string;
    subtitle: string;
    folderId: string | null;
    coverId: string;
    defaultTemplate: PaperTemplate;
    defaultPaperSize: PaperSize;
  }) => {
    const cov = COVER_CATALOG.find((c) => c.id === opts.coverId) || COVER_CATALOG[0];
    const nbId = `nb_${Date.now()}`;
    const secId = `sec_${Date.now()}`;
    const pgId = `pg_${Date.now()}`;
    const now = Date.now();

    const newNb: Notebook = {
      id: nbId,
      title: opts.title,
      subtitle: opts.subtitle,
      folderId: opts.folderId,
      coverId: cov.id,
      coverImageUrl: cov.imageUrl,
      coverColor: cov.color,
      defaultTemplate: opts.defaultTemplate,
      defaultPaperColor: '#FFFFFF',
      defaultPaperSize: opts.defaultPaperSize,
      defaultOrientation: 'portrait',
      tags: [],
      collaborators: [],
      createdAt: now,
      updatedAt: now,
    };

    const newPg: Page = {
      id: pgId,
      notebookId: nbId,
      sectionId: secId,
      pageNumber: 1,
      title: 'Page 01',
      template: opts.defaultTemplate,
      paperColor: '#FFFFFF',
      paperSize: opts.defaultPaperSize,
      orientation: 'portrait',
      margins: 48,
      showPageNumber: true,
      continuousScroll: false,
      strokes: [],
      elements: [],
      handwritingText: '',
      ocrText: '',
      tags: [],
      audioClips: [],
      comments: [],
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    setWorkspace((prev) => ({
      ...prev,
      notebooks: [...prev.notebooks, newNb],
      sections: [...prev.sections, { id: secId, notebookId: nbId, title: '01. Notes', color: '#1E3A8A', order: 0 }],
      pages: [...prev.pages, newPg],
      updatedAt: now,
    }));
    setActiveNotebookId(nbId);
    setActivePageId(pgId);
    setMainMode('studio');
    notify(`Created notebook "${opts.title}"`);
  };

  const handleMergeNotebooks = (sourceId: string, targetId: string) => {
    const targetPages = workspace.pages.filter((p) => p.notebookId === targetId);
    let nextNum = targetPages.length + 1;
    setWorkspace((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.notebookId === sourceId ? { ...s, notebookId: targetId } : s)),
      pages: prev.pages.map((p) =>
        p.notebookId === sourceId ? { ...p, notebookId: targetId, pageNumber: nextNum++ } : p
      ),
      notebooks: prev.notebooks.filter((n) => n.id !== sourceId),
      updatedAt: Date.now(),
    }));
    setActiveNotebookId(targetId);
    notify('Merged notebooks cleanly');
  };

  const handleExportPdf = useCallback(async () => {
    if (!activeNotebook) return;
    notify('Rendering annotated PDF...');
    const pdfBytes = await exportNotebookToPdf(activeNotebook, notebookPages, async (assetId) => {
      const local = await loadAssetLocally(assetId);
      if (local) return local;
      if (authToken) {
        const res = await fetch(`/api/assets/${assetId}`, { headers: { Authorization: `Bearer ${authToken}` } });
        if (res.ok) return await res.arrayBuffer();
      }
      return null;
    });
    const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNotebook.title.replace(/[^a-z0-9-_]+/gi, '_')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported PDF with annotations preserved');
  }, [activeNotebook, notebookPages, authToken, notify]);

  // Global Workspace Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = document.activeElement as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (showShortcutsModal) {
          setShowShortcutsModal(false);
          return;
        }
        if (showCommandPalette) {
          setShowCommandPalette(false);
          return;
        }
        if (readingMode) {
          setReadingMode(false);
          return;
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
        return;
      }

      if (((e.metaKey || e.ctrlKey) && e.key === '/') || (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '?')) {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
        return;
      }

      if (appScreen !== 'workspace') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (e.shiftKey) {
          handleExportPdf();
        } else {
          setMainMode('studio');
          setStudioView('write');
          setComparePage(null);
          setInlineTextEditing((v) => !v);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setCinemaMode((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === '.') {
        e.preventDefault();
        setInspectorOpen((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        if (activePage) {
          e.preventDefault();
          handleDuplicatePage(activePage.id);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveQuickSnapshot();
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (e.shiftKey) setShowNotebookModal(true);
        else handleAddPage();
        return;
      }

      if (e.altKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        const modeMap: Record<string, MainWorkspaceMode> = {
          '1': 'studio',
          '2': 'graph',
          '3': 'study',
          '4': 'productivity',
          '5': 'search',
        };
        setMainMode(modeMap[e.key]);
        return;
      }

      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && notebookPages.length > 0 && activePage) {
        e.preventDefault();
        const idx = notebookPages.findIndex((p) => p.id === activePage.id);
        const nextIdx = e.key === 'ArrowLeft' ? idx - 1 : idx + 1;
        if (nextIdx >= 0 && nextIdx < notebookPages.length) {
          setActivePageId(notebookPages[nextIdx].id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    appScreen,
    showShortcutsModal,
    showCommandPalette,
    readingMode,
    activePage,
    notebookPages,
    handleAddPage,
    handleDuplicatePage,
    handleSaveQuickSnapshot,
    handleExportPdf,
  ]);

  const handleImportPdfToNotebook = async (file: File, targetNbId: string | 'new', pageRangeStr?: string) => {
    const buffer = await file.arrayBuffer();
    const assetId = `pdf_${Date.now()}`;
    await saveAssetLocally(assetId, buffer);

    if (authToken) {
      const b64 = btoa(
        new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
      );
      await fetch('/api/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ fileName: file.name, mimeType: 'application/pdf', dataBase64: b64 }),
      }).catch(() => {});
    }

    const parsed = await parseAndRenderPdf(buffer, 30);
    let selectedIndices = parsed.pages.map((p) => p.pageIndex);
    if (pageRangeStr && pageRangeStr.trim()) {
      const wanted = new Set<number>();
      for (const token of pageRangeStr.split(',')) {
        const t = token.trim();
        if (t.includes('-')) {
          const [a, b] = t.split('-').map((n) => parseInt(n, 10));
          if (!isNaN(a) && !isNaN(b)) {
            for (let i = Math.min(a, b); i <= Math.max(a, b); i++) wanted.add(i - 1);
          }
        } else {
          const single = parseInt(t, 10);
          if (!isNaN(single)) wanted.add(single - 1);
        }
      }
      selectedIndices = selectedIndices.filter((idx) => wanted.has(idx));
    }

    const now = Date.now();
    let finalNbId = targetNbId;
    let newNb: Notebook | null = null;
    let newSecId = '';

    if (targetNbId === 'new') {
      finalNbId = `nb_${now}`;
      newSecId = `sec_${now}`;
      newNb = {
        id: finalNbId,
        title: file.name.replace(/\.pdf$/i, ''),
        subtitle: `Imported PDF · ${selectedIndices.length} pages`,
        folderId: workspace.folders[0]?.id || null,
        coverId: 'charcoal-slate',
        coverImageUrl: COVER_CATALOG[1].imageUrl,
        coverColor: COVER_CATALOG[1].color,
        defaultTemplate: 'blank',
        defaultPaperColor: '#FFFFFF',
        defaultPaperSize: 'A4',
        defaultOrientation: 'portrait',
        tags: ['pdf', 'reference'],
        collaborators: [],
        createdAt: now,
        updatedAt: now,
      };
    } else {
      newSecId = workspace.sections.find((s) => s.notebookId === targetNbId)?.id || `sec_${now}`;
    }

    const existingCount = targetNbId === 'new' ? 0 : workspace.pages.filter((p) => p.notebookId === targetNbId).length;
    const importedPages: Page[] = selectedIndices.map((idx, order) => {
      const data = parsed.pages[idx];
      return {
        id: `pg_${now}_${order}`,
        notebookId: finalNbId,
        sectionId: newSecId,
        pageNumber: existingCount + order + 1,
        title: `${file.name.replace(/\.pdf$/i, '')} · p.${idx + 1}`,
        template: 'blank',
        paperColor: '#FFFFFF',
        paperSize: 'A4',
        orientation: data.width > data.height ? 'landscape' : 'portrait',
        margins: 32,
        showPageNumber: true,
        continuousScroll: true,
        strokes: [],
        elements: [],
        handwritingText: '',
        ocrText: data.extractedText,
        tags: ['pdf'],
        pdfSource: {
          assetId,
          fileName: file.name,
          pageIndex: idx,
          totalPages: parsed.totalPages,
          rotation: 0,
          extractedText: data.extractedText,
          previewDataUrl: data.previewDataUrl,
        },
        audioClips: [],
        comments: [],
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
    });

    setWorkspace((prev) => {
      let next: WorkspaceState = {
        ...prev,
        notebooks: newNb ? [...prev.notebooks, newNb] : prev.notebooks,
        sections: newNb
          ? [...prev.sections, { id: newSecId, notebookId: finalNbId, title: '01. PDF Document', color: '#1E3A8A', order: 0 }]
          : prev.sections,
        pages: [...prev.pages, ...importedPages],
        updatedAt: now,
      };
      next = runAutomations('on-pdf-import', file.name, next);
      return next;
    });

    setActiveNotebookId(finalNbId);
    if (importedPages[0]) setActivePageId(importedPages[0].id);
    setMainMode('studio');
    setStudioView('write');
    notify(`Imported ${importedPages.length} PDF page${importedPages.length > 1 ? 's' : ''}`);
  };

  const handleMergePdfFiles = async (files: FileList) => {
    const buffers = await Promise.all(Array.from(files).map((f) => f.arrayBuffer()));
    const merged = await mergePdfBuffers(buffers);
    const blob = new Blob([merged as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FOLIO_Merged_${Date.now()}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Merged PDFs downloaded');
  };

  const handleSplitPagesToNewNotebook = (pageIds: string[]) => {
    const now = Date.now();
    const nbId = `nb_split_${now}`;
    const secId = `sec_split_${now}`;
    const newNb: Notebook = {
      id: nbId,
      title: `${activeNotebook?.title || 'Document'} (Extract)`,
      folderId: activeNotebook?.folderId || null,
      coverId: 'swiss-ivory',
      coverColor: '#F5F3EE',
      defaultTemplate: 'dotted',
      defaultPaperColor: '#FFFFFF',
      defaultPaperSize: 'A4',
      defaultOrientation: 'portrait',
      tags: ['split'],
      collaborators: [],
      createdAt: now,
      updatedAt: now,
    };
    let n = 1;
    setWorkspace((prev) => ({
      ...prev,
      notebooks: [...prev.notebooks, newNb],
      sections: [...prev.sections, { id: secId, notebookId: nbId, title: '01. Extracted', color: '#1E3A8A', order: 0 }],
      pages: prev.pages.map((p) =>
        pageIds.includes(p.id) ? { ...p, notebookId: nbId, sectionId: secId, pageNumber: n++ } : p
      ),
    }));
    setActiveNotebookId(nbId);
    setActivePageId(pageIds[0]);
    notify(`Split ${pageIds.length} pages into new notebook`);
  };

  // SM-2 Spaced Repetition Update
  const handleReviewFlashcard = (cardId: string, quality: 1 | 3 | 4 | 5) => {
    setWorkspace((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((card) => {
        if (card.id !== cardId) return card;
        let { interval, repetition, easeFactor } = card;
        if (quality < 3) {
          repetition = 0;
          interval = 1;
        } else {
          if (repetition === 0) interval = 1;
          else if (repetition === 1) interval = 6;
          else interval = Math.round(interval * easeFactor);
          repetition += 1;
        }
        easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
        return {
          ...card,
          interval,
          repetition,
          easeFactor,
          lastReviewedAt: Date.now(),
          nextReviewAt: Date.now() + interval * 86400000,
        };
      }),
    }));
  };

  // Plugin runner
  const handleRunPlugin = (plugin: PluginExtension): string => {
    if (!activePage) return 'No active page.';
    if (plugin.hook === 'word-ink-metrics') {
      const words = activePage.elements
        .map((e) => `${e.data?.text || ''} ${e.data?.label || ''}`)
        .join(' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      return `Ink & Prose Report for "${activePage.title}":\n• Typed Words: ${words}\n• Handwritten Strokes: ${activePage.strokes.length}\n• Canvas Objects: ${activePage.elements.length}\n• Estimated Read Time: ${Math.max(1, Math.ceil(words / 200))} min`;
    }
    if (plugin.hook === 'export-markdown') {
      const body = activePage.elements
        .map((e) => e.data?.text || e.data?.label || e.data?.latex || e.data?.code || '')
        .filter(Boolean)
        .join('\n\n');
      return `---\ntitle: "${activePage.title}"\ntags: [${activePage.tags.join(', ')}]\n---\n\n# ${activePage.title}\n\n${body}\n\n${activePage.handwritingText ? `## Handwritten Notes\n${activePage.handwritingText}` : ''}`;
    }
    if (plugin.hook === 'bibtex-sync') {
      const matched = workspace.citations.filter((c) =>
        activePage.elements.some((e) => String(e.data?.text || '').includes(c.key))
      );
      return `Matched ${matched.length} citation keys in "${activePage.title}".\nTotal bibliography records: ${workspace.citations.length}.`;
    }
    return 'Plugin executed cleanly.';
  };

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const childFolders = workspace.folders
      .filter((f) => f.parentId === parentId)
      .sort((a, b) => a.order - b.order);

    return childFolders.map((folder) => {
      const isExpanded = expandedFolders[folder.id] ?? true;
      const folderNotebooks = folder.isSmartFolder
        ? workspace.notebooks.filter((nb) => {
            const q = (folder.smartQuery || '').replace('#', '').toLowerCase();
            return (
              nb.tags.some((t) => t.toLowerCase().includes(q)) ||
              workspace.pages.some((p) => p.notebookId === nb.id && p.tags.some((t) => t.toLowerCase().includes(q)))
            );
          })
        : workspace.notebooks.filter((nb) => nb.folderId === folder.id);

      return (
        <div key={folder.id} style={{ paddingLeft: depth * 12 }}>
          <button
            type="button"
            onClick={() => setExpandedFolders((prev) => ({ ...prev, [folder.id]: !isExpanded }))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (draggedNotebookIdRef.current && !folder.isSmartFolder) {
                const nbId = draggedNotebookIdRef.current;
                setWorkspace((prev) => ({
                  ...prev,
                  notebooks: prev.notebooks.map((n) => (n.id === nbId ? { ...n, folderId: folder.id } : n)),
                }));
                draggedNotebookIdRef.current = null;
              }
            }}
            className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
          >
            {isExpanded ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
            {folder.isSmartFolder ? (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--folio-accent)]" />
            ) : (
              <FolderIcon className="h-3.5 w-3.5 shrink-0" style={{ color: folder.color }} />
            )}
            <span className="truncate">{folder.name}</span>
          </button>

          {isExpanded && (
            <div className="mt-0.5 space-y-0.5 pl-3">
              {renderFolderTree(folder.id, depth + 1)}
              {folderNotebooks.map((nb) => {
                const isActive = nb.id === activeNotebook?.id && mainMode === 'studio';
                const nbSecs = workspace.sections
                  .filter((s) => s.notebookId === nb.id)
                  .sort((a, b) => a.order - b.order);
                return (
                  <div key={nb.id}>
                    <div
                      draggable
                      onDragStart={() => {
                        draggedNotebookIdRef.current = nb.id;
                      }}
                      onClick={() => {
                        setActiveNotebookId(nb.id);
                        const firstPg = workspace.pages.find((p) => p.notebookId === nb.id);
                        if (firstPg) setActivePageId(firstPg.id);
                        setMainMode('studio');
                      }}
                      className={`group flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-[var(--folio-accent)] font-medium text-white'
                          : 'text-[var(--folio-ink)] hover:bg-[var(--folio-surface-alt)]'
                      }`}
                    >
                      <span
                        className="h-3 w-2 shrink-0 rounded-xs border border-black/15"
                        style={{ backgroundColor: nb.coverColor }}
                      />
                      <span className="flex-1 truncate">{nb.title}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFavoriteNotebook(nb.id);
                        }}
                        className={`rounded p-0.5 transition-opacity ${
                          nb.isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-75'
                        }`}
                        title={nb.isFavorite ? 'Remove from Favorites' : 'Pin to Favorites'}
                        aria-label="Toggle favorite notebook"
                      >
                        <Star
                          className={`h-3 w-3 ${
                            nb.isFavorite
                              ? isActive
                                ? 'fill-white text-white'
                                : 'fill-amber-500 text-amber-500'
                              : ''
                          }`}
                        />
                      </button>
                      {nb.isLocked && <Lock className="h-3 w-3 shrink-0 opacity-75" />}
                    </div>

                    {isActive && nbSecs.length > 0 && (
                      <div className="my-1 space-y-0.5 border-l border-[var(--folio-border)] pl-2.5 ml-2">
                        {nbSecs.map((sec) => {
                          const secPages = workspace.pages
                            .filter((p) => p.notebookId === nb.id && p.sectionId === sec.id)
                            .sort((a, b) => a.pageNumber - b.pageNumber);
                          return (
                            <div key={sec.id} className="py-0.5">
                              <div className="px-1.5 py-0.5 text-[10px] font-semibold text-[var(--folio-ink-subtle)]">
                                {sec.title}
                              </div>
                              {secPages.map((pg) => (
                                <button
                                  key={pg.id}
                                  type="button"
                                  onClick={() => {
                                    setActivePageId(pg.id);
                                    setStudioView('write');
                                  }}
                                  className={`flex w-full items-center justify-between rounded px-1.5 py-1 text-left text-[11px] ${
                                    pg.id === activePage?.id
                                      ? 'bg-[var(--folio-surface-alt)] font-semibold text-[var(--folio-accent)]'
                                      : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                                  }`}
                                >
                                  <span className="flex min-w-0 items-center gap-1 truncate">
                                    {(pg.bookmarked || pg.bookmarkLabel) && (
                                      <Bookmark className="h-2.5 w-2.5 shrink-0 fill-current text-[var(--folio-accent)]" />
                                    )}
                                    <span className="truncate">{pg.title}</span>
                                  </span>
                                  <span className="font-mono-tabular ml-1 text-[10px] opacity-60">
                                    {String(pg.pageNumber).padStart(2, '0')}
                                  </span>
                                </button>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    });
  };

  const handleDeleteAllPagesAndFolders = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      folders: [],
      notebooks: [],
      sections: [],
      pages: [],
      versions: [],
      updatedAt: Date.now(),
    }));
    setActiveNotebookId('');
    setActivePageId('');
    setComparePage(null);
    setSelectedElementIds([]);
    setShowDeleteAllModal(false);
    setMainMode('studio');
    notify('Deleted all pages, notebooks, and folders');
  }, [notify]);

  const handleRestoreSampleLibrary = useCallback(() => {
    const seed = createInitialWorkspaceState();
    setWorkspace((prev) => ({
      ...seed,
      settings: prev.settings,
      updatedAt: Date.now(),
    }));
    if (seed.notebooks[0]) setActiveNotebookId(seed.notebooks[0].id);
    if (seed.pages[0]) setActivePageId(seed.pages[0].id);
    setExpandedFolders({ fld_research: true, fld_lectures: true, fld_atelier: true });
    notify('Sample editorial library restored');
  }, [notify]);

  if (appScreen === 'not-found') {
    return (
      <NotFoundPage
        requestedPath={requestedPath}
        onGoHome={() => navigateScreen('landing')}
        onEnterWorkspace={() => {
          setMainMode('studio');
          navigateScreen('workspace');
        }}
        onOpenHelp={() => navigateScreen('help')}
      />
    );
  }

  if (appScreen === 'landing') {
    return (
      <LandingPage
        theme={workspace.settings.theme}
        notebookCount={workspace.notebooks.length}
        pageCount={workspace.pages.length}
        onEnterWorkspace={(mode, view) => {
          if (mode) setMainMode(mode);
          if (view === 'text-editor') {
            setStudioView('write');
            setInlineTextEditing(true);
          } else if (view) {
            setStudioView(view);
          }
          navigateScreen('workspace');
        }}
        onOpenHelp={() => navigateScreen('help')}
        onToggleTheme={(theme) =>
          setWorkspace((prev) => ({ ...prev, settings: { ...prev.settings, theme } }))
        }
      />
    );
  }

  if (appScreen === 'help') {
    return (
      <HelpPage
        onBackToLanding={() => navigateScreen('landing')}
        onEnterWorkspace={(mode, view) => {
          if (mode) setMainMode(mode);
          if (view === 'text-editor') {
            setStudioView('write');
            setInlineTextEditing(true);
          } else if (view) {
            setStudioView(view);
          }
          navigateScreen('workspace');
        }}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--folio-bg)] text-[var(--folio-ink)]">
      {/* Collapsible Left Archive Sidebar */}
      {sidebarOpen && !cinemaMode && (
        <aside className="z-30 flex h-full w-[272px] shrink-0 flex-col border-r border-[var(--folio-border)] bg-[var(--folio-surface)]">
          {/* Brand Header */}
          <div className="flex items-center justify-between border-b border-[var(--folio-border)] px-4 py-3.5">
            <button
              type="button"
              onClick={() => navigateScreen('landing')}
              className="font-editorial text-xl font-bold tracking-tight whitespace-nowrap shrink-0 hover:opacity-80"
              title="Return to Landing Overview"
            >
              FOLIO
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Workspace Navigation */}
          <div className="space-y-0.5 border-b border-[var(--folio-border)] p-2.5 text-xs">
            {[
              { id: 'studio' as MainWorkspaceMode, label: 'Notebooks Studio', icon: <BookOpen className="h-3.5 w-3.5" /> },
              { id: 'graph' as MainWorkspaceMode, label: 'Knowledge Graph', icon: <Network className="h-3.5 w-3.5" /> },
              { id: 'study' as MainWorkspaceMode, label: 'Study & Flashcards', icon: <Sparkles className="h-3.5 w-3.5" /> },
              { id: 'productivity' as MainWorkspaceMode, label: 'Planners & Tasks', icon: <CalendarDays className="h-3.5 w-3.5" /> },
              { id: 'search' as MainWorkspaceMode, label: 'Search & Smart Folders', icon: <Search className="h-3.5 w-3.5" /> },
            ].map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setMainMode(nav.id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mainMode === nav.id
                    ? 'bg-[var(--folio-surface-alt)] text-[var(--folio-accent)]'
                    : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]'
                }`}
              >
                {nav.icon}
                <span>{nav.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateScreen('help')}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left font-medium text-[var(--folio-ink-muted)] transition-colors hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Help & Documentation</span>
            </button>
          </div>

          {/* Notebook & Folder Tree */}
          <div className="flex items-center justify-between px-4 pt-3 pb-1.5">
            <span className="text-[11px] font-semibold text-[var(--folio-ink-subtle)]">Library Hierarchy</span>
            <div className="flex items-center gap-1">
              {(workspace.folders.length > 0 || workspace.notebooks.length > 0 || workspace.pages.length > 0) && (
                <button
                  type="button"
                  onClick={() => setShowDeleteAllModal(true)}
                  className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Delete all pages, notebooks, and folders"
                  aria-label="Delete all pages and folders"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNewFolderInput((v) => !v)}
                className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                title="New Folder"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowPdfModal(true)}
                className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                title="Import PDF"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowNotebookModal(true)}
                className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                title="New or Merge Notebook"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showNewFolderInput && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                const fld: Folder = {
                  id: `fld_${Date.now()}`,
                  name: newFolderName.trim(),
                  parentId: null,
                  color: '#1E3A8A',
                  order: workspace.folders.length,
                };
                setWorkspace((prev) => ({ ...prev, folders: [...prev.folders, fld] }));
                setNewFolderName('');
                setShowNewFolderInput(false);
              }}
              className="mx-3 mb-2 flex gap-1"
            >
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name..."
                className="flex-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-xs outline-none"
              />
              <button type="submit" className="rounded bg-[var(--folio-accent)] px-2 py-1 text-[11px] text-white">
                Add
              </button>
            </form>
          )}

          <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
            {workspace.notebooks.some((n) => n.isFavorite) && (
              <div className="mb-2 border-b border-[var(--folio-border)] pb-2">
                <div className="px-2 py-1 text-[10px] font-semibold text-[var(--folio-ink-subtle)]">Favorites</div>
                {workspace.notebooks
                  .filter((n) => n.isFavorite)
                  .map((nb) => (
                    <button
                      key={`fav_${nb.id}`}
                      type="button"
                      onClick={() => {
                        setActiveNotebookId(nb.id);
                        const firstPg = workspace.pages.find((p) => p.notebookId === nb.id);
                        if (firstPg) setActivePageId(firstPg.id);
                        setMainMode('studio');
                      }}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs ${
                        nb.id === activeNotebook?.id && mainMode === 'studio'
                          ? 'bg-[var(--folio-surface-alt)] font-medium text-[var(--folio-accent)]'
                          : 'text-[var(--folio-ink)] hover:bg-[var(--folio-surface-alt)]'
                      }`}
                    >
                      <Star className="h-3 w-3 shrink-0 fill-amber-500 text-amber-500" />
                      <span className="truncate">{nb.title}</span>
                    </button>
                  ))}
              </div>
            )}

            {renderFolderTree(null)}

            {/* Unfiled notebooks */}
            {workspace.notebooks
              .filter((nb) => !nb.folderId)
              .map((nb) => (
                <div
                  key={nb.id}
                  onClick={() => {
                    setActiveNotebookId(nb.id);
                    const firstPg = workspace.pages.find((p) => p.notebookId === nb.id);
                    if (firstPg) setActivePageId(firstPg.id);
                    setMainMode('studio');
                  }}
                  className={`group flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs ${
                    nb.id === activeNotebook?.id && mainMode === 'studio'
                      ? 'bg-[var(--folio-accent)] font-medium text-white'
                      : 'text-[var(--folio-ink)] hover:bg-[var(--folio-surface-alt)]'
                  }`}
                >
                  <span className="h-3 w-2 shrink-0 rounded-xs border border-black/15" style={{ backgroundColor: nb.coverColor }} />
                  <span className="flex-1 truncate">{nb.title}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleFavoriteNotebook(nb.id);
                    }}
                    className={`rounded p-0.5 ${nb.isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-75'}`}
                    title="Pin to Favorites"
                  >
                    <Star className={`h-3 w-3 ${nb.isFavorite ? 'fill-amber-500 text-amber-500' : ''}`} />
                  </button>
                </div>
              ))}
          </div>

          {/* Bottom Account & Customization Footer */}
          <div className="space-y-1 border-t border-[var(--folio-border)] p-2.5 text-xs">
            {(workspace.folders.length > 0 || workspace.notebooks.length > 0 || workspace.pages.length > 0) && (
              <button
                type="button"
                onClick={() => setShowDeleteAllModal(true)}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete All Pages & Folders</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left hover:bg-[var(--folio-surface-alt)]"
            >
              <span className="truncate font-medium">{user ? user.name : 'Account & Cloud Sync'}</span>
              <span className="font-mono-tabular text-[10px] text-[var(--folio-ink-muted)]">{syncStatus}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPowerModal(true)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Themes, Components & Plugins</span>
            </button>
            <div className="flex items-center justify-between border-t border-[var(--folio-border)] px-2.5 pt-2 text-[10px] text-[var(--folio-ink-subtle)]">
              <span>Made by Vishwajith S</span>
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
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Three-Zone Top Header Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-[var(--folio-border)] bg-[var(--folio-surface)]/95 px-4 py-2.5 backdrop-blur-md">
          {/* Zone 1: Context Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            {(!sidebarOpen || cinemaMode) && (
              <button
                type="button"
                onClick={() => {
                  setCinemaMode(false);
                  setSidebarOpen(true);
                }}
                className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                aria-label="Open sidebar"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="truncate font-medium text-[var(--folio-ink-muted)]">
                {activeNotebook?.title || 'FOLIO'}
              </span>
              {mainMode === 'studio' && activePage && (
                <>
                  <span className="text-[var(--folio-ink-subtle)]">/</span>
                  <span className="truncate font-semibold text-[var(--folio-ink)]">{activePage.title}</span>
                </>
              )}
            </div>
          </div>

          {/* Zone 2: Studio View Switcher */}
          {mainMode === 'studio' && (
            <div className="hidden items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-0.5 text-xs sm:flex">
              <button
                type="button"
                onClick={() => {
                  setStudioView('write');
                  setComparePage(null);
                  setInlineTextEditing(false);
                }}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  studioView === 'write' && !comparePage && !inlineTextEditing
                    ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs'
                    : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                }`}
              >
                Canvas
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioView('write');
                  setComparePage(null);
                  setInlineTextEditing((v) => (studioView === 'write' ? !v : true));
                }}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  studioView === 'write' && inlineTextEditing && !comparePage
                    ? 'bg-[var(--folio-accent)] text-white shadow-xs'
                    : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                }`}
                title="Write & format rich text directly inside this normal page (T / Ctrl+E)"
              >
                <FileEdit className="h-3 w-3" /> Edit Text
              </button>
              <button
                type="button"
                onClick={() => setStudioView('thumbnails')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  studioView === 'thumbnails'
                    ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs'
                    : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                }`}
              >
                <LayoutGrid className="h-3 w-3" /> Pages
              </button>
              <button
                type="button"
                onClick={() => {
                  const other = notebookPages.find((p) => p.id !== activePage?.id) || workspace.pages.find((p) => p.id !== activePage?.id);
                  if (other) {
                    setComparePage(other);
                    setStudioView('write');
                  } else {
                    notify('Create or open a second page to compare side-by-side');
                  }
                }}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  comparePage ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs' : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                }`}
              >
                <Columns2 className="h-3 w-3" /> Split View
              </button>
            </div>
          )}

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Header Focus Mini-Timer */}
            <div className="hidden items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-[11px] xl:flex">
              <span className="font-mono-tabular font-medium text-[var(--folio-ink)]">
                {String(Math.floor(pomodoroSeconds / 60)).padStart(2, '0')}:{String(pomodoroSeconds % 60).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => setPomodoroRunning((r) => !r)}
                className="rounded p-0.5 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
                title={pomodoroRunning ? 'Pause Focus Timer' : 'Start 25m Focus Timer'}
                aria-label="Toggle focus timer"
              >
                {pomodoroRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              </button>
              {pomodoroSeconds !== 1500 && (
                <button
                  type="button"
                  onClick={() => {
                    setPomodoroRunning(false);
                    setPomodoroSeconds(1500);
                  }}
                  className="rounded p-0.5 text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
                  title="Reset Focus Timer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-xs text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
              title="Keyboard Shortcuts (? or Ctrl/Cmd + /)"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setCinemaMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cinemaMode
                  ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                  : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
              }`}
              title="Toggle Cinema Focus Mode (Ctrl/Cmd + Shift + F)"
            >
              {cinemaMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden lg:inline">{cinemaMode ? 'Exit Focus' : 'Cinema Focus'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-xs text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
              title="Command Palette (Ctrl/Cmd + K)"
            >
              <Command className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Jump</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCollabModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Share</span>
              {peers.length > 1 && <span className="font-mono-tabular text-[11px] text-[var(--folio-accent)]">({peers.length})</span>}
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>

            {mainMode === 'studio' && !cinemaMode && (
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                aria-label="Toggle Inspector"
              >
                {inspectorOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
              </button>
            )}
          </div>
        </header>

        {/* Conflict Resolution Banner if server version diverged */}
        {conflictState && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
            <span>Cloud sync conflict detected: server has newer changes (v{conflictState.serverWorkspace.version}).</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!authToken) return;
                  await fetch('/api/workspace', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
                    body: JSON.stringify({ workspace, force: true }),
                  });
                  setConflictState(null);
                  setSyncStatus('Synced (Kept Local)');
                }}
                className="rounded bg-amber-900 px-2.5 py-1 font-medium text-white"
              >
                Keep Local
              </button>
              <button
                type="button"
                onClick={() => {
                  setWorkspace(conflictState.serverWorkspace);
                  setConflictState(null);
                  setSyncStatus('Synced (Accepted Server)');
                }}
                className="rounded border border-amber-800 px-2.5 py-1 font-medium"
              >
                Accept Server
              </button>
            </div>
          </div>
        )}

        {/* Active Main Workspace Viewport */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {mainMode === 'studio' && !activeNotebook && (
            <div className="flex flex-1 flex-col items-center justify-center bg-[var(--folio-desk)] p-8 text-center">
              <div className="max-w-md rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-8">
                <h2 className="font-editorial text-2xl font-semibold">Library is empty</h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--folio-ink-muted)]">
                  No folders, notebooks, or pages remain in your archive. Create a new notebook, import a PDF document, or restore the sample editorial library.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowNotebookModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-4 py-2 font-medium text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> New Notebook
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPdfModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] px-3.5 py-2 font-medium hover:bg-[var(--folio-surface-alt)]"
                  >
                    <Upload className="h-3.5 w-3.5" /> Import PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleRestoreSampleLibrary}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] px-3.5 py-2 font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore Samples
                  </button>
                </div>
              </div>
            </div>
          )}
          {mainMode === 'studio' && activeNotebook && (
            <>
              {activeNotebook.isLocked ? (
                <div className="flex flex-1 items-center justify-center bg-[var(--folio-desk)] p-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setUnlockError('');
                      try {
                        const jsonStr = await decryptNotebookPayload(
                          activeNotebook.encryptedData!,
                          activeNotebook.encryptedSalt!,
                          unlockPassphrase
                        );
                        const decrypted = JSON.parse(jsonStr);
                        setWorkspace((prev) => ({
                          ...prev,
                          notebooks: prev.notebooks.map((n) =>
                            n.id === activeNotebook.id ? { ...n, isLocked: false, encryptedData: undefined, encryptedSalt: undefined } : n
                          ),
                          pages: [...prev.pages.filter((p) => p.notebookId !== activeNotebook.id), ...(decrypted.pages || [])],
                        }));
                        setUnlockPassphrase('');
                        notify('Notebook decrypted cleanly');
                      } catch {
                        setUnlockError('Incorrect passphrase.');
                      }
                    }}
                    className="w-full max-w-sm rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 text-xs shadow-lg"
                  >
                    <div className="mb-3 flex items-center gap-2 font-editorial text-lg font-semibold">
                      <Lock className="h-4 w-4 text-[var(--folio-accent)]" /> Encrypted Notebook
                    </div>
                    <p className="mb-4 text-[var(--folio-ink-muted)]">
                      "{activeNotebook.title}" is protected with AES-256-GCM client-side encryption.
                    </p>
                    <input
                      type="password"
                      value={unlockPassphrase}
                      onChange={(e) => setUnlockPassphrase(e.target.value)}
                      placeholder="Enter passphrase to unlock..."
                      className="mb-3 w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-3 py-2 outline-none"
                    />
                    {unlockError && <p className="mb-2 text-red-600">{unlockError}</p>}
                    <button type="submit" className="w-full rounded bg-[var(--folio-accent)] py-2 font-medium text-white">
                      Decrypt & Open
                    </button>
                  </form>
                </div>
              ) : activePage ? (
                <>
                  <div className="min-w-0 flex-1 overflow-hidden">
                    {studioView === 'thumbnails' ? (
                      <PageThumbnailsBar
                        pages={notebookPages}
                        activePageId={activePage.id}
                        onSelectPage={(pgId) => {
                          setActivePageId(pgId);
                          setStudioView('write');
                        }}
                        onAddPage={(tmpl) => handleAddPage(tmpl)}
                        onDuplicatePage={(pgId) => {
                          const src = workspace.pages.find((p) => p.id === pgId);
                          if (!src) return;
                          const copy: Page = {
                            ...JSON.parse(JSON.stringify(src)),
                            id: `pg_${Date.now()}`,
                            title: `${src.title} (Copy)`,
                            pageNumber: notebookPages.length + 1,
                            createdAt: Date.now(),
                            updatedAt: Date.now(),
                          };
                          setWorkspace((prev) => ({ ...prev, pages: [...prev.pages, copy] }));
                        }}
                        onDeletePage={(pgId) => {
                          if (notebookPages.length <= 1) return;
                          setWorkspace((prev) => ({
                            ...prev,
                            pages: prev.pages.filter((p) => p.id !== pgId),
                          }));
                          const remaining = notebookPages.filter((p) => p.id !== pgId);
                          if (remaining[0]) setActivePageId(remaining[0].id);
                        }}
                        onRotatePage={(pgId) => {
                          updatePage(pgId, (p) =>
                            p.pdfSource
                              ? { ...p, pdfSource: { ...p.pdfSource, rotation: (p.pdfSource.rotation + 90) % 360 } }
                              : { ...p, orientation: p.orientation === 'portrait' ? 'landscape' : 'portrait' }
                          );
                        }}
                        onReorderPages={(fromIdx, toIdx) => {
                          const ordered = [...notebookPages];
                          const [moved] = ordered.splice(fromIdx, 1);
                          ordered.splice(toIdx, 0, moved);
                          const numberMap = new Map(ordered.map((p, idx) => [p.id, idx + 1]));
                          setWorkspace((prev) => ({
                            ...prev,
                            pages: prev.pages.map((p) =>
                              numberMap.has(p.id) ? { ...p, pageNumber: numberMap.get(p.id)! } : p
                            ),
                          }));
                        }}
                        onSplitPagesToNewNotebook={handleSplitPagesToNewNotebook}
                        onComparePage={(pg) => {
                          setComparePage(pg);
                          setStudioView('write');
                        }}
                      />
                    ) : (
                      <WritingStudio
                        page={activePage}
                        pagesInNotebook={notebookPages}
                        settings={workspace.settings}
                        selectedElementIds={selectedElementIds}
                        onSelectElements={setSelectedElementIds}
                        onUpdatePage={updatePage}
                        onSelectPage={(id) => setActivePageId(id)}
                        onAddPage={() => handleAddPage()}
                        inlineTextEditing={inlineTextEditing}
                        onToggleInlineTextEditing={(next) =>
                          setInlineTextEditing((v) => (typeof next === 'boolean' ? next : !v))
                        }
                        readingMode={readingMode}
                        onToggleReadingMode={() => setReadingMode((v) => !v)}
                        onDuplicatePage={handleDuplicatePage}
                        onNotify={notify}
                        onNavigateWikilink={(targetTitle) => {
                          const target = workspace.pages.find(
                            (p) => p.title.toLowerCase() === targetTitle.toLowerCase()
                          );
                          if (target) {
                            setActiveNotebookId(target.notebookId);
                            setActivePageId(target.id);
                          } else {
                            notify(`No page titled "${targetTitle}" found yet.`);
                          }
                        }}
                        onCreateFlashcardFromSelection={(front, back) => {
                          const fc: Flashcard = {
                            id: `fc_${Date.now()}`,
                            deckName: activeNotebook.title,
                            notebookId: activeNotebook.id,
                            pageId: activePage.id,
                            front,
                            back,
                            tags: activePage.tags,
                            interval: 1,
                            repetition: 0,
                            easeFactor: 2.5,
                            nextReviewAt: Date.now(),
                            createdAt: Date.now(),
                          };
                          setWorkspace((prev) => ({ ...prev, flashcards: [fc, ...prev.flashcards] }));
                          notify('Flashcard added to Study Studio');
                        }}
                        onSaveReusableComponent={(name, elements, strokes) => {
                          const comp: ReusableComponent = {
                            id: `comp_${Date.now()}`,
                            name,
                            category: 'diagram',
                            elements: JSON.parse(JSON.stringify(elements)),
                            strokes: JSON.parse(JSON.stringify(strokes)),
                            createdAt: Date.now(),
                          };
                          setWorkspace((prev) => ({
                            ...prev,
                            reusableComponents: [comp, ...prev.reusableComponents],
                          }));
                          notify('Saved selection to Reusable Components');
                        }}
                        onCursorMove={(x, y) => {
                          if (wsRef.current?.readyState === WebSocket.OPEN) {
                            wsRef.current.send(
                              JSON.stringify({ type: 'cursor:move', cursor: { x, y, pageId: activePage.id } })
                            );
                          }
                        }}
                        peerCursors={peers.filter((p) => p.peerId !== peerIdRef.current)}
                        comparePage={comparePage}
                        onCloseCompare={() => setComparePage(null)}
                      />
                    )}
                  </div>

                  {inspectorOpen && !cinemaMode && (
                    <ContextualInspector
                      page={activePage}
                      allPages={workspace.pages}
                      versions={workspace.versions}
                      selectedElements={activePage.elements.filter((e) => selectedElementIds.includes(e.id))}
                      onUpdatePage={updatePage}
                      onNavigatePage={(pgId) => {
                        const target = workspace.pages.find((p) => p.id === pgId);
                        if (target) {
                          setActiveNotebookId(target.notebookId);
                          setActivePageId(target.id);
                        }
                      }}
                      onSaveSnapshot={(label) => {
                        setWorkspace((prev) => ({
                          ...prev,
                          versions: [
                            {
                              id: `ver_${Date.now()}`,
                              pageId: activePage.id,
                              notebookId: activeNotebook.id,
                              label,
                              createdAt: Date.now(),
                              snapshot: {
                                title: activePage.title,
                                template: activePage.template,
                                strokes: JSON.parse(JSON.stringify(activePage.strokes)),
                                elements: JSON.parse(JSON.stringify(activePage.elements)),
                                handwritingText: activePage.handwritingText,
                                tags: [...activePage.tags],
                              },
                            },
                            ...prev.versions,
                          ],
                        }));
                        notify(`Saved snapshot "${label}"`);
                      }}
                      onRestoreSnapshot={(snapshotId) => {
                        const ver = workspace.versions.find((v) => v.id === snapshotId);
                        if (!ver) return;
                        updatePage(activePage.id, (p) => ({
                          ...p,
                          ...JSON.parse(JSON.stringify(ver.snapshot)),
                        }));
                        notify(`Restored snapshot "${ver.label}"`);
                      }}
                      onRunOcrHandwriting={() => {
                        const txt = recognizeHandwritingStrokes(activePage.strokes);
                        updatePage(activePage.id, (p) => ({
                          ...p,
                          handwritingText: txt || p.handwritingText,
                        }));
                        notify(txt ? 'Handwriting strokes indexed' : 'No ink strokes recognized on page');
                      }}
                      onDeleteElement={(elId) => {
                        updatePage(activePage.id, (p) => ({
                          ...p,
                          elements: p.elements.filter((e) => e.id !== elId),
                        }));
                        setSelectedElementIds([]);
                      }}
                      onBringForward={(elId) => {
                        updatePage(activePage.id, (p) => ({
                          ...p,
                          elements: p.elements.map((e) => (e.id === elId ? { ...e, zIndex: e.zIndex + 1 } : e)),
                        }));
                      }}
                      onSendBackward={(elId) => {
                        updatePage(activePage.id, (p) => ({
                          ...p,
                          elements: p.elements.map((e) =>
                            e.id === elId ? { ...e, zIndex: Math.max(0, e.zIndex - 1) } : e
                          ),
                        }));
                      }}
                      activeUserName={user?.name || 'Local Studio'}
                    />
                  )}
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                  <p className="mb-3 text-sm text-[var(--folio-ink-muted)]">This notebook has no pages yet.</p>
                  <button
                    type="button"
                    onClick={() => handleAddPage()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-4 py-2 text-xs font-medium text-white"
                  >
                    <FilePlus className="h-4 w-4" /> Create First Page
                  </button>
                </div>
              )}
            </>
          )}

          {mainMode === 'graph' && (
            <div className="flex-1 overflow-hidden">
              <KnowledgeGraphView
                notebooks={workspace.notebooks}
                pages={workspace.pages}
                onOpenPage={(nbId, pgId) => {
                  setActiveNotebookId(nbId);
                  setActivePageId(pgId);
                  setMainMode('studio');
                }}
              />
            </div>
          )}

          {mainMode === 'study' && (
            <div className="flex-1 overflow-hidden">
              <StudyDashboard
                flashcards={workspace.flashcards}
                citations={workspace.citations}
                onAddFlashcard={(card) => {
                  const fc: Flashcard = {
                    ...card,
                    id: `fc_${Date.now()}`,
                    interval: 1,
                    repetition: 0,
                    easeFactor: 2.5,
                    nextReviewAt: Date.now(),
                    createdAt: Date.now(),
                  };
                  setWorkspace((prev) => ({ ...prev, flashcards: [fc, ...prev.flashcards] }));
                }}
                onReviewFlashcard={handleReviewFlashcard}
                onDeleteFlashcard={(id) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    flashcards: prev.flashcards.filter((f) => f.id !== id),
                  }))
                }
                onAddCitation={(c) => {
                  const cit: Citation = { ...c, id: `cit_${Date.now()}` };
                  setWorkspace((prev) => ({ ...prev, citations: [cit, ...prev.citations] }));
                }}
                onDeleteCitation={(id) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    citations: prev.citations.filter((c) => c.id !== id),
                  }))
                }
                onInsertCitationToActivePage={(formatted) => {
                  if (!activePage) return;
                  const el: CanvasElement = {
                    id: `el_${Date.now()}`,
                    type: 'text',
                    x: 64,
                    y: 740,
                    width: 640,
                    height: 70,
                    rotation: 0,
                    zIndex: activePage.elements.length + 1,
                    style: {
                      strokeColor: 'transparent',
                      fillColor: 'transparent',
                      strokeWidth: 0,
                      opacity: 1,
                      fontSize: 12,
                      fontFamily: 'serif',
                      textColor: '#141412',
                    },
                    data: { text: formatted },
                  };
                  updatePage(activePage.id, (p) => ({ ...p, elements: [...p.elements, el] }));
                  setMainMode('studio');
                  notify('Citation inserted on active page');
                }}
              />
            </div>
          )}

          {mainMode === 'productivity' && (
            <div className="flex-1 overflow-hidden">
              <ProductivityWorkspace
                tasks={workspace.tasks}
                habits={workspace.habits}
                timeBlocks={workspace.timeBlocks}
                goals={workspace.goals}
                onAddTask={(t) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    tasks: [{ ...t, id: `tsk_${Date.now()}`, createdAt: Date.now() }, ...prev.tasks],
                  }))
                }
                onToggleTask={(id) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
                  }))
                }
                onDeleteTask={(id) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    tasks: prev.tasks.filter((t) => t.id !== id),
                  }))
                }
                onToggleHabitDate={(habitId, date) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    habits: prev.habits.map((h) => {
                      if (h.id !== habitId) return h;
                      const exists = h.completedDates.includes(date);
                      return {
                        ...h,
                        completedDates: exists
                          ? h.completedDates.filter((d) => d !== date)
                          : [...h.completedDates, date],
                      };
                    }),
                  }))
                }
                onAddHabit={(name) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    habits: [
                      ...prev.habits,
                      { id: `hab_${Date.now()}`, name, targetPerWeek: 5, completedDates: [], color: '#1E3A8A' },
                    ],
                  }))
                }
                onAddTimeBlock={(b) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    timeBlocks: [...prev.timeBlocks, { ...b, id: `tb_${Date.now()}` }],
                  }))
                }
                onDeleteTimeBlock={(id) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    timeBlocks: prev.timeBlocks.filter((b) => b.id !== id),
                  }))
                }
                onUpdateGoalProgress={(id, delta) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    goals: prev.goals.map((g) =>
                      g.id === id ? { ...g, current: Math.max(0, g.current + delta) } : g
                    ),
                  }))
                }
                onAddGoal={(title, metric, target) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    goals: [
                      ...prev.goals,
                      { id: `gl_${Date.now()}`, title, metric, current: 0, target, deadline: '2026-12-31' },
                    ],
                  }))
                }
                onCreatePlannerPage={(template, title) => {
                  if (!activeNotebook) return;
                  const newPg: Page = {
                    id: `pg_${Date.now()}`,
                    notebookId: activeNotebook.id,
                    sectionId: notebookSections[0]?.id || 'sec_1',
                    pageNumber: notebookPages.length + 1,
                    title,
                    template,
                    paperColor: '#FFFFFF',
                    paperSize: 'A4',
                    orientation: 'portrait',
                    margins: 44,
                    showPageNumber: true,
                    continuousScroll: false,
                    strokes: [],
                    elements: [],
                    handwritingText: '',
                    ocrText: '',
                    tags: ['planner'],
                    audioClips: [],
                    comments: [],
                    version: 1,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                  };
                  setWorkspace((prev) => ({ ...prev, pages: [...prev.pages, newPg] }));
                  setActivePageId(newPg.id);
                  setMainMode('studio');
                }}
              />
            </div>
          )}

          {mainMode === 'search' && (
            <div className="flex-1 overflow-hidden">
              <SearchWorkspace
                notebooks={workspace.notebooks}
                pages={workspace.pages}
                savedSearches={workspace.savedSearches}
                onOpenPage={(nbId, pgId) => {
                  setActiveNotebookId(nbId);
                  setActivePageId(pgId);
                  setMainMode('studio');
                }}
                onSaveSearch={(s) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    savedSearches: [{ ...s, id: `ss_${Date.now()}` }, ...prev.savedSearches],
                  }))
                }
                onDeleteSavedSearch={(id) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    savedSearches: prev.savedSearches.filter((s) => s.id !== id),
                  }))
                }
                onCreateSmartFolder={(name, query) => {
                  const sf: Folder = {
                    id: `fld_sm_${Date.now()}`,
                    name,
                    parentId: null,
                    color: '#1E3A8A',
                    isSmartFolder: true,
                    smartQuery: query,
                    order: workspace.folders.length,
                  };
                  setWorkspace((prev) => ({ ...prev, folders: [...prev.folders, sf] }));
                  notify(`Pinned Smart Folder "${name}"`);
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showCommandPalette && (
        <CommandPalette
          notebooks={workspace.notebooks}
          pages={workspace.pages}
          onClose={() => setShowCommandPalette(false)}
          onSelectPage={(nbId, pgId) => {
            setActiveNotebookId(nbId);
            setActivePageId(pgId);
            setMainMode('studio');
          }}
          onRunCommand={(cmd) => {
            if (cmd === 'new-notebook') setShowNotebookModal(true);
            else if (cmd === 'new-page') handleAddPage();
            else if (cmd === 'duplicate-page' && activePage) handleDuplicatePage(activePage.id);
            else if (cmd === 'bookmark-page' && activePage) {
              const next = !activePage.bookmarked;
              updatePage(activePage.id, (p) => ({
                ...p,
                bookmarked: next,
                bookmarkLabel: next ? p.bookmarkLabel || 'Bookmarked' : undefined,
              }));
              notify(next ? 'Bookmarked current page' : 'Removed bookmark');
            } else if (cmd === 'open-text-editor') {
              setMainMode('studio');
              setStudioView('write');
              setComparePage(null);
              setInlineTextEditing(true);
            } else if (cmd === 'toggle-reading') {
              setMainMode('studio');
              setReadingMode((v) => !v);
            } else if (cmd === 'toggle-cinema') setCinemaMode((v) => !v);
            else if (cmd === 'toggle-pomodoro') setPomodoroRunning((v) => !v);
            else if (cmd === 'toggle-sidebar') setSidebarOpen((v) => !v);
            else if (cmd === 'toggle-inspector') setInspectorOpen((v) => !v);
            else if (cmd === 'save-snapshot') handleSaveQuickSnapshot();
            else if (cmd === 'keyboard-shortcuts') setShowShortcutsModal(true);
            else if (cmd === 'import-pdf') setShowPdfModal(true);
            else if (cmd === 'export-pdf') handleExportPdf();
            else if (cmd === 'open-graph') setMainMode('graph');
            else if (cmd === 'open-study') setMainMode('study');
            else if (cmd === 'open-productivity') setMainMode('productivity');
            else if (cmd === 'open-search') setMainMode('search');
            else if (cmd === 'open-settings') setShowPowerModal(true);
            else if (cmd === 'open-sync') setShowSyncModal(true);
            else if (cmd === 'open-help') navigateScreen('help');
            else if (cmd === 'open-landing') navigateScreen('landing');
            else if (cmd === 'open-404') navigateScreen('not-found');
            else if (cmd === 'delete-all') setShowDeleteAllModal(true);
          }}
        />
      )}

      {showShortcutsModal && <KeyboardShortcutsModal onClose={() => setShowShortcutsModal(false)} />}

      {showNotebookModal && (
        <NotebookModal
          folders={workspace.folders}
          notebooks={workspace.notebooks}
          onClose={() => setShowNotebookModal(false)}
          onCreateNotebook={handleCreateNotebook}
          onMergeNotebooks={handleMergeNotebooks}
        />
      )}

      {showPdfModal && (
        <PdfImportModal
          notebooks={workspace.notebooks}
          activeNotebookId={activeNotebook?.id || ''}
          onClose={() => setShowPdfModal(false)}
          onImportPdfToNotebook={handleImportPdfToNotebook}
          onMergePdfFiles={handleMergePdfFiles}
        />
      )}

      {showCollabModal && activeNotebook && (
        <CollaborationModal
          notebook={activeNotebook}
          wsConnected={wsConnected}
          peers={peers}
          authToken={authToken}
          onClose={() => setShowCollabModal(false)}
          onShareLinkCreated={(token) => {
            setWorkspace((prev) => ({
              ...prev,
              notebooks: prev.notebooks.map((n) => (n.id === activeNotebook.id ? { ...n, shareToken: token } : n)),
            }));
          }}
          onOpenSharedToken={async (token) => {
            const resp = await fetch(`/api/shared/${encodeURIComponent(token)}`);
            if (!resp.ok) {
              notify('Shared notebook token not found');
              return;
            }
            const data = await resp.json();
            if (data.notebook) {
              const importedId = `nb_shared_${Date.now()}`;
              const importedPages = (data.pages || []).map((p: Page, i: number) => ({
                ...p,
                id: `pg_sh_${Date.now()}_${i}`,
                notebookId: importedId,
              }));
              setWorkspace((prev) => ({
                ...prev,
                notebooks: [...prev.notebooks, { ...data.notebook, id: importedId, title: `${data.notebook.title} (Shared)` }],
                sections: [
                  ...prev.sections,
                  ...(data.sections || []).map((s: any, i: number) => ({ ...s, id: `sec_sh_${Date.now()}_${i}`, notebookId: importedId })),
                ],
                pages: [...prev.pages, ...importedPages],
              }));
              setActiveNotebookId(importedId);
              if (importedPages[0]) setActivePageId(importedPages[0].id);
              setShowCollabModal(false);
              notify('Loaded shared notebook');
            }
          }}
          onInviteCollaborator={(email, role) => {
            setWorkspace((prev) => ({
              ...prev,
              notebooks: prev.notebooks.map((n) =>
                n.id === activeNotebook.id
                  ? {
                      ...n,
                      collaborators: [
                        ...n.collaborators,
                        { email, name: email.split('@')[0], role, color: '#14532D' },
                      ],
                    }
                  : n
              ),
            }));
          }}
        />
      )}

      {showSyncModal && (
        <SyncAccountModal
          user={user}
          authToken={authToken}
          notebook={activeNotebook}
          syncStatus={syncStatus}
          onClose={() => setShowSyncModal(false)}
          onAuthSuccess={async (token, usr) => {
            setAuthToken(token);
            setUser(usr);
            // Fetch server workspace if exists, else push current local workspace
            const res = await fetch('/api/workspace', { headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) {
              const data = await res.json();
              if (data.workspace) {
                setWorkspace(data.workspace);
              } else {
                await fetch('/api/workspace', {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ workspace, force: true }),
                });
              }
            }
            setSyncStatus('Synced');
            notify(`Signed in as ${usr.name}`);
          }}
          onLogout={() => {
            setAuthToken(null);
            setUser(null);
            setSyncStatus('Local Offline Ready');
          }}
          onSyncNow={async () => {
            if (!authToken) return;
            const res = await fetch('/api/workspace', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
              body: JSON.stringify({ workspace, force: true }),
            });
            if (res.ok) {
              setSyncStatus('Synced');
              notify('Workspace synced to cloud');
            }
          }}
          onExportBundle={() => {
            const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `FOLIO_Library_${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            notify('Portable library bundle exported');
          }}
          onImportBundle={async (file) => {
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed.notebooks) && Array.isArray(parsed.pages)) {
              setWorkspace(parsed);
              if (parsed.notebooks[0]) setActiveNotebookId(parsed.notebooks[0].id);
              if (parsed.pages[0]) setActivePageId(parsed.pages[0].id);
              notify('Library bundle restored');
            }
          }}
          onLockNotebook={async (passphrase) => {
            const pagesToLock = workspace.pages.filter((p) => p.notebookId === activeNotebook.id);
            const { salt, ciphertext } = await encryptNotebookPayload(JSON.stringify({ pages: pagesToLock }), passphrase);
            setWorkspace((prev) => ({
              ...prev,
              notebooks: prev.notebooks.map((n) =>
                n.id === activeNotebook.id ? { ...n, isLocked: true, encryptedSalt: salt, encryptedData: ciphertext } : n
              ),
              pages: prev.pages.filter((p) => p.notebookId !== activeNotebook.id),
            }));
            notify('Notebook encrypted with AES-256-GCM');
          }}
          onUnlockNotebook={async (passphrase) => {
            const jsonStr = await decryptNotebookPayload(
              activeNotebook.encryptedData!,
              activeNotebook.encryptedSalt!,
              passphrase
            );
            const decrypted = JSON.parse(jsonStr);
            setWorkspace((prev) => ({
              ...prev,
              notebooks: prev.notebooks.map((n) =>
                n.id === activeNotebook.id ? { ...n, isLocked: false, encryptedData: undefined, encryptedSalt: undefined } : n
              ),
              pages: [...prev.pages, ...(decrypted.pages || [])],
            }));
            notify('Notebook unlocked');
          }}
          onRestoreBackupWorkspace={(ws) => {
            setWorkspace(ws);
            if (ws.notebooks?.[0]) setActiveNotebookId(ws.notebooks[0].id);
            if (ws.pages?.[0]) setActivePageId(ws.pages[0].id);
            notify('Restored cloud backup');
          }}
        />
      )}

      {showPowerModal && (
        <PowerSettingsModal
          settings={workspace.settings}
          components={workspace.reusableComponents}
          rules={workspace.automationRules}
          plugins={workspace.plugins}
          activePage={activePage}
          onClose={() => setShowPowerModal(false)}
          onUpdateSettings={(patch: Partial<WorkspaceSettings>) =>
            setWorkspace((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
          }
          onInsertComponent={(comp) => {
            if (!activePage) {
              notify('Create or open a page first to insert a component');
              return;
            }
            const clonedEls = comp.elements.map((e, i) => ({
              ...JSON.parse(JSON.stringify(e)),
              id: `el_${Date.now()}_${i}`,
              zIndex: activePage.elements.length + i + 1,
            }));
            const clonedStrs = comp.strokes.map((s, i) => ({
              ...JSON.parse(JSON.stringify(s)),
              id: `str_${Date.now()}_${i}`,
            }));
            updatePage(activePage.id, (p) => ({
              ...p,
              elements: [...p.elements, ...clonedEls],
              strokes: [...p.strokes, ...clonedStrs],
            }));
            notify(`Inserted "${comp.name}"`);
          }}
          onToggleRule={(id) =>
            setWorkspace((prev) => ({
              ...prev,
              automationRules: prev.automationRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
            }))
          }
          onAddRule={(rule) =>
            setWorkspace((prev) => ({
              ...prev,
              automationRules: [...prev.automationRules, { ...rule, id: `aut_${Date.now()}`, runsCount: 0 }],
            }))
          }
          onTogglePlugin={(id) =>
            setWorkspace((prev) => ({
              ...prev,
              plugins: prev.plugins.map((pl) => (pl.id === id ? { ...pl, enabled: !pl.enabled } : pl)),
            }))
          }
          onRunPlugin={handleRunPlugin}
        />
      )}

      {showDeleteAllModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowDeleteAllModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              <h3 className="font-editorial text-lg font-semibold text-[var(--folio-ink)]">
                Delete all pages and folders?
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[var(--folio-ink-muted)]">
              This will immediately remove all{' '}
              <span className="font-mono-tabular font-semibold text-[var(--folio-ink)]">
                {workspace.folders.length} folders
              </span>
              ,{' '}
              <span className="font-mono-tabular font-semibold text-[var(--folio-ink)]">
                {workspace.notebooks.length} notebooks
              </span>
              , and{' '}
              <span className="font-mono-tabular font-semibold text-[var(--folio-ink)]">
                {workspace.pages.length} pages
              </span>{' '}
              at once. This action clears your current library hierarchy.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteAllModal(false)}
                className="rounded-md border border-[var(--folio-border)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--folio-surface-alt)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAllPagesAndFolders}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete All Pages & Folders
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed right-5 bottom-5 z-50 rounded-md border border-[var(--folio-border)] bg-[var(--folio-surface)] px-4 py-2 text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
