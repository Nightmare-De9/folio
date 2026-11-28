import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignCenterVertical,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft as AlignLeftIcon,
  AlignRight,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bold,
  BookOpen,
  Bookmark,
  Camera,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Code2,
  Compass,
  Contrast,
  Copy,
  Crosshair,
  Download,
  Droplets,
  Eraser,
  Eye,
  Feather,
  FileEdit,
  FlipHorizontal,
  GitBranch,
  Grid3x3,
  Hand,
  Hash,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Lasso,
  Layers,
  LayoutGrid,
  Lock,
  Minus,
  MousePointer,
  Pen,
  Pencil,
  PenTool,
  Pipette,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Shapes,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Square,
  Stamp,
  StickyNote,
  Table,
  Tag,
  Trash2,
  Triangle,
  Type,
  Underline,
  Undo2,
  Unlock,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CanvasElement,
  FontFamilyId,
  InkBlendMode,
  InkEffectPreset,
  InkPoint,
  InkTool,
  Page,
  PaperTemplate,
  PressureSimulationMode,
  StudioTool,
  Stroke,
  WorkspaceSettings,
} from '../../types/folio';
import { EDITORIAL_FONTS, getFontCssFamily, HANDWRITING_FONTS } from '../../utils/fonts';
import {
  drawPaperTemplate,
  getPageDimensions,
  getStrokeBoundingBox,
  getTemplateTextLayout,
  INK_BLEND_OPTIONS,
  INK_EFFECT_PRESETS,
  isColorDark,
  isPointInPolygon,
  PRESSURE_MODE_OPTIONS,
  renderStroke,
  splitStrokeByEraser,
  strokeIntersectsCircle,
} from '../../utils/inkEngine';
import {
  detectGeometricShape,
  recognizeHandwritingStrokes,
  shapeToCanvasElement,
} from '../../utils/shapeRecognizer';
import {
  escapeHtmlText,
  FindReplaceBar,
  InlineTextLayer,
  InlineTextToolbar,
  sanitizeRichHtml,
} from '../Editor/InlinePageEditor';
import { FormattingTipsDrawer } from '../Editor/FormattingTipsDrawer';
import { SignatureModal } from './SignatureModal';
import { CamCursorState, CamToInkPanel } from './CamToInkPanel';

export interface PeerCursor {
  peerId: string;
  name: string;
  color: string;
  cursor?: { x: number; y: number; pageId: string };
}

interface WritingStudioProps {
  page: Page;
  pagesInNotebook: Page[];
  settings: WorkspaceSettings;
  selectedElementIds: string[];
  onSelectElements: (ids: string[]) => void;
  onUpdatePage: (pageId: string, updater: (p: Page) => Page, recordUndo?: boolean) => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onNavigateWikilink: (targetTitle: string) => void;
  onCreateFlashcardFromSelection: (front: string, back: string) => void;
  onSaveReusableComponent: (name: string, elements: CanvasElement[], strokes: Stroke[]) => void;
  onCursorMove?: (x: number, y: number) => void;
  peerCursors?: PeerCursor[];
  comparePage?: Page | null;
  onCloseCompare?: () => void;
  inlineTextEditing: boolean;
  onToggleInlineTextEditing: (next?: boolean) => void;
  readingMode?: boolean;
  onToggleReadingMode?: () => void;
  onDuplicatePage?: (pageId: string) => void;
  onNotify?: (msg: string) => void;
}

const STAMP_LABELS = ['REVIEWED · FOLIO', 'APPROVED', 'DRAFT · WIP', 'CONFIDENTIAL', 'EXAM KEY', 'PRIORITY'];
const QUICK_PAPER_COLORS = [
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Warm Ivory', hex: '#FAF6EE' },
  { label: 'Archival Cream', hex: '#F4EFE6' },
  { label: 'Soft Sage', hex: '#EEF4EE' },
  { label: 'Charcoal Slate', hex: '#1C1D20' },
];
const QUICK_TEMPLATES: { id: PaperTemplate; label: string }[] = [
  { id: 'blank', label: 'Blank' },
  { id: 'ruled', label: 'Ruled' },
  { id: 'dotted', label: 'Dotted' },
  { id: 'grid', label: 'Grid' },
  { id: 'cornell', label: 'Cornell' },
  { id: 'music', label: 'Music Staff' },
  { id: 'graph', label: 'Graph' },
  { id: 'planner-daily', label: 'Daily Planner' },
  { id: 'planner-weekly', label: 'Weekly Planner' },
];

const INK_TOOLS: { id: InkTool; label: string; icon: React.ReactNode; defaultWidth: number }[] = [
  { id: 'pen', label: 'Pen', icon: <Pen className="h-3.5 w-3.5" />, defaultWidth: 2.5 },
  { id: 'fountain', label: 'Fountain', icon: <Feather className="h-3.5 w-3.5" />, defaultWidth: 3.2 },
  { id: 'ballpoint', label: 'Ballpoint', icon: <PenTool className="h-3.5 w-3.5" />, defaultWidth: 1.8 },
  { id: 'pencil', label: 'Pencil', icon: <Pencil className="h-3.5 w-3.5" />, defaultWidth: 2.6 },
  { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="h-3.5 w-3.5" />, defaultWidth: 16 },
  { id: 'brush', label: 'Brush', icon: <Sparkles className="h-3.5 w-3.5" />, defaultWidth: 6.5 },
  { id: 'calligraphy', label: 'Calligraphy', icon: <Feather className="h-3.5 w-3.5 rotate-45" />, defaultWidth: 7 },
];

export const WritingStudio: React.FC<WritingStudioProps> = ({
  page,
  pagesInNotebook,
  settings,
  selectedElementIds,
  onSelectElements,
  onUpdatePage,
  onSelectPage,
  onAddPage,
  onNavigateWikilink,
  onCreateFlashcardFromSelection,
  onSaveReusableComponent,
  onCursorMove,
  peerCursors = [],
  comparePage,
  onCloseCompare,
  inlineTextEditing,
  onToggleInlineTextEditing,
  readingMode = false,
  onToggleReadingMode,
  onDuplicatePage,
  onNotify,
}) => {
  const [activeTool, setActiveTool] = useState<StudioTool>('fountain');
  const [strokeColor, setStrokeColor] = useState('#141412');
  const [strokeWidth, setStrokeWidth] = useState(3.4);
  const [strokeOpacity, setStrokeOpacity] = useState(1);
  const [strokeSmoothing, setStrokeSmoothing] = useState(0.5);
  const [pressureEnabled, setPressureEnabled] = useState(true);
  const [pressureMode, setPressureMode] = useState<PressureSimulationMode>('velocity-flex');
  const [pressureSensitivity, setPressureSensitivity] = useState(1.3);
  const [blendMode, setBlendMode] = useState<InkBlendMode>('source-over');
  const [nibAngle, setNibAngle] = useState(35);
  const [taperEnds, setTaperEnds] = useState(true);
  const [inkFlow, setInkFlow] = useState(0.86);
  const [activePresetId, setActivePresetId] = useState<string | null>('fountain-flex');
  const [showInkEffects, setShowInkEffects] = useState(false);
  const [inkEffectTab, setInkEffectTab] = useState<'fountain' | 'highlighter' | 'calligraphy'>('fountain');
  const [previewDarkPaper, setPreviewDarkPaper] = useState(false);
  const [tiltEnabled, setTiltEnabled] = useState(true);
  const [straightLineMode, setStraightLineMode] = useState(settings.straightLineAssist);
  const [gridSnap, setGridSnap] = useState(false);
  const [showRuler, setShowRuler] = useState(settings.showRuler);
  const [showProtractor, setShowProtractor] = useState(settings.showProtractor);
  const [rulerState, setRulerState] = useState({ x: 160, y: 340, angle: 0, length: 440 });
  const [protractorState, setProtractorState] = useState({ x: 360, y: 260, angle: 0 });
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const [showStampMenu, setShowStampMenu] = useState(false);
  const [activeStampLabel, setActiveStampLabel] = useState(STAMP_LABELS[0]);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<string[]>([]);
  const [lassoPolygon, setLassoPolygon] = useState<{ x: number; y: number }[]>([]);
  const [recognizedBanner, setRecognizedBanner] = useState<string | null>(null);
  const [showTipsDrawer, setShowTipsDrawer] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [confirmClearInk, setConfirmClearInk] = useState(false);
  const [quickTagInput, setQuickTagInput] = useState('');
  const [showQuickTagInput, setShowQuickTagInput] = useState(false);
  const [recentColors, setRecentColors] = useState<string[]>(['#141412', '#1E3A8A', '#9A3412', '#14532D']);
  const [showLayersPopover, setShowLayersPopover] = useState(false);
  const [showDiagramTemplates, setShowDiagramTemplates] = useState(false);
  const [activeTransformHud, setActiveTransformHud] = useState<{
    id: string;
    label: string;
    x: number;
    y: number;
  } | null>(null);
  const [editorSyncVersion, setEditorSyncVersion] = useState(0);
  const [typewriterScroll, setTypewriterScroll] = useState(false);
  const [showCamToInk, setShowCamToInk] = useState(false);
  const [camCursor, setCamCursor] = useState<CamCursorState | null>(null);

  const pickStrokeColor = useCallback((hex: string) => {
    setStrokeColor(hex);
    setRecentColors((prev) => [hex, ...prev.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 6));
  }, []);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const deskScrollRef = useRef<HTMLDivElement | null>(null);
  const clipboardRef = useRef<{ elements: CanvasElement[]; strokes: Stroke[] } | null>(null);
  const laserTrailRef = useRef<{ x: number; y: number; t: number }[]>([]);
  const laserRafRef = useRef<number | null>(null);

  const lastPenOpacityRef = useRef(1);
  const lastPenColorRef = useRef('#141412');
  const lastHighlighterOpacityRef = useRef(0.36);
  const lastHighlighterBlendRef = useRef<InkBlendMode>('multiply');
  const lastHighlighterColorRef = useRef('#F59E0B');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectInkTool = useCallback(
    (toolId: InkTool, defaultWidth: number) => {
      const wasHighlighter = activeTool === 'highlighter';
      const willBeHighlighter = toolId === 'highlighter';

      if (wasHighlighter && !willBeHighlighter) {
        lastHighlighterOpacityRef.current = strokeOpacity;
        lastHighlighterBlendRef.current = blendMode;
        lastHighlighterColorRef.current = strokeColor;
        setStrokeOpacity(lastPenOpacityRef.current);
        setBlendMode('source-over');
        if (strokeColor === lastHighlighterColorRef.current && lastPenColorRef.current) {
          setStrokeColor(lastPenColorRef.current);
        }
      } else if (!wasHighlighter && willBeHighlighter) {
        lastPenOpacityRef.current = strokeOpacity;
        if (strokeColor !== lastHighlighterColorRef.current) {
          lastPenColorRef.current = strokeColor;
        }
        setStrokeOpacity(lastHighlighterOpacityRef.current);
        setBlendMode(lastHighlighterBlendRef.current);
        if (strokeColor.toLowerCase() === '#141412' || strokeColor.toLowerCase() === '#000000') {
          setStrokeColor(isColorDark(page.paperColor) ? '#38BDF8' : lastHighlighterColorRef.current);
        }
      }

      setActiveTool(toolId);
      setStrokeWidth(defaultWidth);
      setActivePresetId(null);
      if (inlineTextEditing) onToggleInlineTextEditing(false);

      if (toolId === 'fountain') {
        setPressureEnabled(true);
        setPressureMode((prev) => (prev === 'constant' ? 'velocity-flex' : prev));
        setTaperEnds(true);
        setInkEffectTab('fountain');
      } else if (toolId === 'calligraphy') {
        setPressureEnabled(true);
        setInkEffectTab('calligraphy');
      } else if (toolId === 'brush') {
        setPressureEnabled(true);
        setPressureMode('calligraphic-taper');
        setTaperEnds(true);
        setInkEffectTab('calligraphy');
      } else if (toolId === 'highlighter') {
        setPressureEnabled(false);
        setPressureMode('constant');
        setTaperEnds(false);
        setInkEffectTab('highlighter');
      }
    },
    [activeTool, strokeOpacity, blendMode, strokeColor, page.paperColor]
  );

  const applyInkPreset = useCallback(
    (preset: InkEffectPreset) => {
      if (activeTool === 'highlighter' && preset.tool !== 'highlighter') {
        lastHighlighterOpacityRef.current = strokeOpacity;
        lastHighlighterBlendRef.current = blendMode;
        if (lastPenColorRef.current) setStrokeColor(lastPenColorRef.current);
      } else if (activeTool !== 'highlighter' && preset.tool === 'highlighter') {
        lastPenOpacityRef.current = strokeOpacity;
        lastPenColorRef.current = strokeColor;
      }

      setActiveTool(preset.tool);
      setStrokeWidth(preset.width);
      if (inlineTextEditing) onToggleInlineTextEditing(false);
      setStrokeOpacity(preset.opacity);
      setStrokeSmoothing(preset.smoothing);
      setPressureEnabled(preset.pressureEnabled);
      setPressureMode(preset.pressureMode);
      setPressureSensitivity(preset.pressureSensitivity);
      setBlendMode(preset.blendMode);
      setNibAngle(preset.nibAngle);
      setTaperEnds(preset.taperEnds);
      setInkFlow(preset.inkFlow);
      setActivePresetId(preset.id);
      setInkEffectTab(preset.category);

      if (preset.suggestedColor) {
        setStrokeColor(preset.suggestedColor);
      } else if (preset.tool !== 'highlighter' && strokeColor === lastHighlighterColorRef.current) {
        setStrokeColor(lastPenColorRef.current || '#141412');
      }

      if (preset.tool === 'highlighter') {
        lastHighlighterOpacityRef.current = preset.opacity;
        lastHighlighterBlendRef.current = preset.blendMode;
        if (preset.suggestedColor) lastHighlighterColorRef.current = preset.suggestedColor;
      } else {
        lastPenOpacityRef.current = preset.opacity;
      }
    },
    [activeTool, strokeOpacity, blendMode, strokeColor]
  );

  const resetInkEffects = useCallback(() => {
    const fallback = INK_EFFECT_PRESETS[0];
    applyInkPreset(fallback);
  }, [applyInkPreset]);

  // Per-page isolated Undo/Redo stacks so switching pages never leaks history across sheets
  const undoStacksByPageRef = useRef<Record<string, { strokes: Stroke[]; elements: CanvasElement[] }[]>>({});
  const redoStacksByPageRef = useRef<Record<string, { strokes: Stroke[]; elements: CanvasElement[] }[]>>({});

  const pushUndo = useCallback(() => {
    const stack = undoStacksByPageRef.current[page.id] || [];
    stack.push({
      strokes: JSON.parse(JSON.stringify(page.strokes)),
      elements: JSON.parse(JSON.stringify(page.elements)),
    });
    if (stack.length > 45) stack.shift();
    undoStacksByPageRef.current[page.id] = stack;
    redoStacksByPageRef.current[page.id] = [];
  }, [page.id, page.strokes, page.elements]);

  const handleUndo = useCallback(() => {
    const stack = undoStacksByPageRef.current[page.id];
    const prev = stack?.pop();
    if (!prev) return;
    const redoStack = redoStacksByPageRef.current[page.id] || [];
    redoStack.push({
      strokes: JSON.parse(JSON.stringify(page.strokes)),
      elements: JSON.parse(JSON.stringify(page.elements)),
    });
    redoStacksByPageRef.current[page.id] = redoStack;
    onUpdatePage(page.id, (p) => ({ ...p, strokes: prev.strokes, elements: prev.elements }), false);
  }, [page.id, page.strokes, page.elements, onUpdatePage]);

  const handleRedo = useCallback(() => {
    const redoStack = redoStacksByPageRef.current[page.id];
    const next = redoStack?.pop();
    if (!next) return;
    const undoStack = undoStacksByPageRef.current[page.id] || [];
    undoStack.push({
      strokes: JSON.parse(JSON.stringify(page.strokes)),
      elements: JSON.parse(JSON.stringify(page.elements)),
    });
    undoStacksByPageRef.current[page.id] = undoStack;
    onUpdatePage(page.id, (p) => ({ ...p, strokes: next.strokes, elements: next.elements }), false);
  }, [page.id, page.strokes, page.elements, onUpdatePage]);

  const syncInlineDocumentToPage = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const cleanHtml = sanitizeRichHtml(el.innerHTML);
    const plainText = (el.innerText || el.textContent || '').trim();
    setEditorSyncVersion((v) => v + 1);
    onUpdatePage(
      page.id,
      (p) => ({
        ...p,
        documentHtml: cleanHtml,
        documentText: plainText,
      }),
      false
    );
  }, [onUpdatePage, page.id]);

  const execInlineFormat = useCallback(
    (command: string, value?: string) => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      if (command === 'inlineCode') {
        const sel = window.getSelection()?.toString() || 'code';
        document.execCommand('insertHTML', false, `<code>${escapeHtmlText(sel)}</code>`);
      } else if (command === 'checklist') {
        document.execCommand(
          'insertHTML',
          false,
          `<p><label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" /> <span>Action item</span></label></p>`
        );
      } else if (command === 'divider') {
        document.execCommand('insertHTML', false, '<hr/><p><br/></p>');
      } else {
        document.execCommand(command, false, value);
      }
      syncInlineDocumentToPage();
    },
    [syncInlineDocumentToPage]
  );

  const handleSelectInlineFont = useCallback(
    (fontId: FontFamilyId) => {
      const css = getFontCssFamily(fontId);
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && editorRef.current?.contains(sel.anchorNode)) {
        document.execCommand('fontName', false, css);
        syncInlineDocumentToPage();
      }
      onUpdatePage(page.id, (p) => ({ ...p, documentFont: fontId }));
    },
    [onUpdatePage, page.id, syncInlineDocumentToPage]
  );

  const handleInsertInlineHtml = useCallback(
    (html: string) => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      document.execCommand('insertHTML', false, sanitizeRichHtml(html));
      syncInlineDocumentToPage();
    },
    [syncInlineDocumentToPage]
  );

  const handleSendInkToEditor = useCallback(() => {
    const recognized = recognizeHandwritingStrokes(page.strokes) || page.handwritingText?.trim() || '';
    if (!recognized) {
      onNotify?.('Draw handwriting strokes on the page first');
      return;
    }
    const blockHtml = `<p>${escapeHtmlText(recognized)}</p>`;
    const el = editorRef.current;
    if (el && inlineTextEditing) {
      el.focus();
      document.execCommand('insertHTML', false, blockHtml);
      syncInlineDocumentToPage();
    } else {
      onUpdatePage(page.id, (p) => ({
        ...p,
        handwritingText: recognized,
        documentHtml: `${p.documentHtml || ''}${blockHtml}`,
        documentText: `${p.documentText || ''}\n${recognized}`.trim(),
      }));
    }
    onNotify?.('Appended recognized ink text into page document');
  }, [page.id, page.strokes, page.handwritingText, inlineTextEditing, onUpdatePage, syncInlineDocumentToPage, onNotify]);

  const handleExportPagePng = useCallback(async () => {
    const tDims = getPageDimensions(page.paperSize, page.orientation);
    const layout = getTemplateTextLayout(page.template, page.margins, tDims);
    const outCanvas = document.createElement('canvas');
    const scale = 2;
    outCanvas.width = tDims.width * scale;
    outCanvas.height = tDims.height * scale;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawPaperTemplate(ctx, tDims.width, tDims.height, page.template, page.paperColor, page.margins, page.pageNumber, page.showPageNumber);

    if (page.pdfSource?.previewDataUrl) {
      await new Promise<void>((resolve) => {
        const pdfImg = new Image();
        pdfImg.onload = () => {
          ctx.save();
          const rot = ((page.pdfSource?.rotation || 0) * Math.PI) / 180;
          ctx.translate(tDims.width / 2, tDims.height / 2);
          ctx.rotate(rot);
          ctx.drawImage(pdfImg, -tDims.width / 2, -tDims.height / 2, tDims.width, tDims.height);
          ctx.restore();
          resolve();
        };
        pdfImg.onerror = () => resolve();
        pdfImg.src = page.pdfSource!.previewDataUrl!;
      });
    }

    const darkPaper = isColorDark(page.paperColor);
    const textInk = darkPaper ? '#F3F2EE' : '#141412';
    ctx.fillStyle = textInk;
    ctx.font = `600 20px ${getFontCssFamily(page.documentFont || 'serif')}`;
    ctx.fillText(page.title || '', layout.titleLeft, layout.titleTop + 22, tDims.width - layout.titleLeft - layout.titleRight);

    if (page.documentText) {
      ctx.fillStyle = textInk;
      const fs = page.documentFontSize || 16;
      const lh = page.baselineLocked ? layout.baselinePitch : fs * Number(page.documentLineHeight || '1.65');
      ctx.font = `${fs}px ${getFontCssFamily(page.documentFont || 'serif')}`;
      const maxW = Math.max(120, tDims.width - layout.bodyLeft - layout.bodyRight);
      let y = layout.bodyTop + fs;
      for (const rawLine of page.documentText.split('\n')) {
        const words = rawLine.split(/\s+/).filter(Boolean);
        if (words.length === 0) {
          y += lh;
          continue;
        }
        let line = '';
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxW) {
            ctx.fillText(line, layout.bodyLeft, y);
            line = word;
            y += lh;
          } else {
            line = test;
          }
        }
        if (line) {
          ctx.fillText(line, layout.bodyLeft, y);
          y += lh;
        }
      }
    }

    for (const el of [...page.elements].sort((a, b) => a.zIndex - b.zIndex)) {
      ctx.save();
      ctx.globalAlpha = el.style.opacity ?? 1;
      ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.translate(-el.width / 2, -el.height / 2);
      if (el.style.fillColor && el.style.fillColor !== 'transparent') {
        ctx.fillStyle = el.style.fillColor;
        ctx.fillRect(0, 0, el.width, el.height);
      }
      if (el.style.strokeColor && el.style.strokeColor !== 'transparent' && el.style.strokeWidth > 0) {
        ctx.strokeStyle = el.style.strokeColor;
        ctx.lineWidth = el.style.strokeWidth;
        if (el.style.dashed) ctx.setLineDash([6, 4]);
        ctx.strokeRect(0, 0, el.width, el.height);
      }
      const txt = el.data?.text || el.data?.label || el.data?.latex || el.data?.code || '';
      if (txt) {
        ctx.fillStyle = el.style.textColor || '#141412';
        ctx.font = `${el.style.fontSize || 14}px ${getFontCssFamily(el.style.fontFamily || 'sans')}`;
        ctx.fillText(String(txt).slice(0, 120), 10, 24, Math.max(20, el.width - 20));
      }
      ctx.restore();
    }

    const sorted = [...page.strokes].sort((a, b) => a.zIndex - b.zIndex);
    for (const s of sorted) renderStroke(ctx, s, false);
    const url = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${page.title.replace(/[^a-z0-9-_]+/gi, '_') || 'folio_page'}.png`;
    a.click();
    onNotify?.('Exported full composite page as high-DPI PNG');
  }, [page, onNotify]);

  const handleExportSelectionPng = useCallback(() => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    const selStrs = page.strokes.filter((s) => selectedStrokeIds.includes(s.id));
    if (selEls.length === 0 && selStrs.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of selEls) {
      minX = Math.min(minX, el.x);
      minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x + el.width);
      maxY = Math.max(maxY, el.y + el.height);
    }
    for (const s of selStrs) {
      const box = getStrokeBoundingBox(s);
      minX = Math.min(minX, box.minX - 6);
      minY = Math.min(minY, box.minY - 6);
      maxX = Math.max(maxX, box.maxX + 6);
      maxY = Math.max(maxY, box.maxY + 6);
    }
    const pad = 16;
    const width = Math.max(40, Math.ceil(maxX - minX + pad * 2));
    const height = Math.max(40, Math.ceil(maxY - minY + pad * 2));
    const scale = 2;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = width * scale;
    outCanvas.height = height * scale;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.translate(-minX + pad, -minY + pad);

    for (const s of [...selStrs].sort((a, b) => a.zIndex - b.zIndex)) {
      renderStroke(ctx, s, false);
    }
    for (const el of [...selEls].sort((a, b) => a.zIndex - b.zIndex)) {
      ctx.save();
      ctx.globalAlpha = el.style.opacity ?? 1;
      ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.translate(-el.width / 2, -el.height / 2);
      if (el.style.fillColor && el.style.fillColor !== 'transparent') {
        ctx.fillStyle = el.style.fillColor;
        ctx.fillRect(0, 0, el.width, el.height);
      }
      if (el.style.strokeColor && el.style.strokeColor !== 'transparent' && el.style.strokeWidth > 0) {
        ctx.strokeStyle = el.style.strokeColor;
        ctx.lineWidth = el.style.strokeWidth;
        if (el.style.dashed) ctx.setLineDash([6, 4]);
        ctx.strokeRect(0, 0, el.width, el.height);
      }
      const txt = el.data?.text || el.data?.label || el.data?.latex || el.data?.code || '';
      if (txt) {
        ctx.fillStyle = el.style.textColor || '#141412';
        ctx.font = `${el.style.fontSize || 14}px ${getFontCssFamily(el.style.fontFamily || 'sans')}`;
        ctx.fillText(String(txt).slice(0, 80), 10, 24, Math.max(20, el.width - 20));
      }
      ctx.restore();
    }

    const url = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${page.title.replace(/[^a-z0-9-_]+/gi, '_') || 'folio'}_selection.png`;
    a.click();
    onNotify?.(`Exported ${selEls.length + selStrs.length} selected items as transparent PNG`);
  }, [page, selectedElementIds, selectedStrokeIds, onNotify]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = document.activeElement as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (showInkEffects) setShowInkEffects(false);
        else if (showFindReplace) setShowFindReplace(false);
        else if (showShapeMenu) setShowShapeMenu(false);
        else if (showStampMenu) setShowStampMenu(false);
        else if (showLayersPopover) setShowLayersPopover(false);
        else if (showDiagramTemplates) setShowDiagramTemplates(false);
        else if (inlineTextEditing) {
          (document.activeElement as HTMLElement | null)?.blur?.();
          onToggleInlineTextEditing(false);
        } else if (selectedElementIds.length > 0 || selectedStrokeIds.length > 0) {
          onSelectElements([]);
          setSelectedStrokeIds([]);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isTyping) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        if (selectedElementIds.length > 0 || selectedStrokeIds.length > 0) {
          e.preventDefault();
          clipboardRef.current = {
            elements: JSON.parse(JSON.stringify(page.elements.filter((el) => selectedElementIds.includes(el.id)))),
            strokes: JSON.parse(JSON.stringify(page.strokes.filter((s) => selectedStrokeIds.includes(s.id)))),
          };
          onNotify?.(`Copied ${clipboardRef.current.elements.length + clipboardRef.current.strokes.length} items`);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        if (clipboardRef.current && (clipboardRef.current.elements.length > 0 || clipboardRef.current.strokes.length > 0)) {
          e.preventDefault();
          pushUndo();
          const now = Date.now();
          const pastedEls = clipboardRef.current.elements.map((el, i) => ({
            ...JSON.parse(JSON.stringify(el)),
            id: `el_${now}_${i}`,
            x: el.x + 28,
            y: el.y + 28,
            zIndex: page.elements.length + i + 1,
          }));
          const pastedStrs = clipboardRef.current.strokes.map((s, i) => ({
            ...JSON.parse(JSON.stringify(s)),
            id: `str_${now}_${i}`,
            points: s.points.map((pt) => ({ ...pt, x: pt.x + 28, y: pt.y + 28 })),
            zIndex: page.strokes.length + i + 1,
          }));
          onUpdatePage(page.id, (p) => ({
            ...p,
            elements: [...p.elements, ...pastedEls],
            strokes: [...p.strokes, ...pastedStrs],
          }));
          onSelectElements(pastedEls.map((el) => el.id));
          setSelectedStrokeIds(pastedStrs.map((s) => s.id));
          onNotify?.('Pasted copied items onto page');
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        if (selectedElementIds.length > 0 || selectedStrokeIds.length > 0) {
          e.preventDefault();
          const newEls = page.elements
            .filter((el) => selectedElementIds.includes(el.id))
            .map((el) => ({ ...el, id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, x: el.x + 24, y: el.y + 24 }));
          const newStrs = page.strokes
            .filter((s) => selectedStrokeIds.includes(s.id))
            .map((s) => ({
              ...s,
              id: `str_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              points: s.points.map((pt) => ({ ...pt, x: pt.x + 24, y: pt.y + 24 })),
            }));
          pushUndo();
          onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, ...newEls], strokes: [...p.strokes, ...newStrs] }));
          onSelectElements(newEls.map((el) => el.id));
          setSelectedStrokeIds(newStrs.map((s) => s.id));
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElementIds.length > 0 || selectedStrokeIds.length > 0) {
          e.preventDefault();
          pushUndo();
          onUpdatePage(page.id, (p) => ({
            ...p,
            strokes: p.strokes.filter((s) => !selectedStrokeIds.includes(s.id) || s.locked),
            elements: p.elements.filter((el) => !selectedElementIds.includes(el.id) || el.locked),
          }));
          setSelectedStrokeIds([]);
          onSelectElements([]);
        }
        return;
      }

      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
          (selectedElementIds.length > 0 || selectedStrokeIds.length > 0) &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.altKey) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const ndx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const ndy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        onUpdatePage(page.id, (p) => ({
          ...p,
          elements: p.elements.map((el) =>
            selectedElementIds.includes(el.id) && !el.locked ? { ...el, x: el.x + ndx, y: el.y + ndy } : el
          ),
          strokes: p.strokes.map((s) =>
            selectedStrokeIds.includes(s.id) && !s.locked
              ? { ...s, points: s.points.map((pt) => ({ ...pt, x: pt.x + ndx, y: pt.y + ndy })) }
              : s
          ),
        }));
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === 't') {
        e.preventDefault();
        onToggleInlineTextEditing(true);
        window.setTimeout(() => editorRef.current?.focus(), 20);
      } else if (k === 'v') {
        onToggleInlineTextEditing(false);
        setActiveTool('select');
      } else if (k === 'l') {
        onToggleInlineTextEditing(false);
        setActiveTool('lasso');
      } else if (k === 'h') {
        onToggleInlineTextEditing(false);
        setActiveTool('pan');
      } else if (k === 'y') {
        onToggleInlineTextEditing(false);
        setActiveTool('eyedropper');
      } else if (k === 'p') selectInkTool('pen', 2.5);
      else if (k === 'f') selectInkTool('fountain', 3.4);
      else if (k === 'b') selectInkTool('brush', 6.5);
      else if (k === 'c') {
        if (e.shiftKey) {
          e.preventDefault();
          onToggleInlineTextEditing(false);
          setShowCamToInk((v) => !v);
        } else {
          selectInkTool('calligraphy', 7.5);
        }
      } else if (k === 'm') selectInkTool('highlighter', 18);
      else if (k === 'g') selectInkTool('pencil', 2.6);
      else if (k === 'k') {
        onToggleInlineTextEditing(false);
        setActiveTool('laser');
      } else if (k === 'e') {
        onToggleInlineTextEditing(false);
        setActiveTool(e.shiftKey ? 'eraser-partial' : 'eraser-stroke');
      } else if (k === 'r') {
        if (e.shiftKey) setShowProtractor((v) => !v);
        else setShowRuler((v) => !v);
      } else if (k === 's') {
        setStraightLineMode((v) => !v);
      } else if (k === 'n') {
        setGridSnap((v) => !v);
        onNotify?.(`Grid snap ${!gridSnap ? 'enabled' : 'disabled'}`);
      } else if (k === 'i') {
        setShowInkEffects((v) => !v);
      } else if (e.key === '[') {
        setStrokeWidth((w) => Math.max(0.8, Number((w - 0.5).toFixed(1))));
      } else if (e.key === ']') {
        setStrokeWidth((w) => Math.min(28, Number((w + 0.5).toFixed(1))));
      } else if (e.key === '=' || e.key === '+') {
        setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))));
      } else if (e.key === '0') {
        setZoom(1);
        setPanOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    handleUndo,
    handleRedo,
    showInkEffects,
    showFindReplace,
    showShapeMenu,
    showStampMenu,
    showLayersPopover,
    showDiagramTemplates,
    inlineTextEditing,
    onToggleInlineTextEditing,
    selectedElementIds,
    selectedStrokeIds,
    onSelectElements,
    page,
    pushUndo,
    onUpdatePage,
    selectInkTool,
    gridSnap,
    onNotify,
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const livePointsRef = useRef<InkPoint[]>([]);
  const isDrawingRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const panStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const dragElRef = useRef<{
    id: string;
    mode: 'move' | 'resize' | 'rotate' | 'lasso-move';
    handle?: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    aspectRatio: number;
  } | null>(null);
  const dragGuideRef = useRef<{ kind: 'ruler' | 'protractor'; mode: 'move' | 'rotate'; sx: number; sy: number; ox: number; oy: number; oa: number } | null>(null);

  const dims = useMemo(() => getPageDimensions(page.paperSize, page.orientation), [page.paperSize, page.orientation]);

  // Render paper template + PDF background (with async cancellation guard on rapid page switching)
  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    if (!bgCanvas) return;
    let cancelled = false;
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

    if (page.pdfSource?.previewDataUrl) {
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        ctx.save();
        const rot = ((page.pdfSource?.rotation || 0) * Math.PI) / 180;
        ctx.translate(dims.width / 2, dims.height / 2);
        ctx.rotate(rot);
        ctx.drawImage(img, -dims.width / 2, -dims.height / 2, dims.width, dims.height);
        ctx.restore();
      };
      img.src = page.pdfSource.previewDataUrl;
    }

    return () => {
      cancelled = true;
    };
  }, [dims.width, dims.height, page.template, page.paperColor, page.margins, page.pageNumber, page.showPageNumber, page.pdfSource]);

  // Render committed strokes + live stroke + lasso polygon + laser trail
  const redrawInkLayer = useCallback(
    (livePts?: InkPoint[], activeLasso?: { x: number; y: number }[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== dims.width * dpr || canvas.height !== dims.height * dpr) {
        canvas.width = dims.width * dpr;
        canvas.height = dims.height * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, dims.width, dims.height);

      const sorted = [...page.strokes].sort((a, b) => a.zIndex - b.zIndex);
      for (const s of sorted) {
        renderStroke(ctx, s, selectedStrokeIds.includes(s.id));
      }

      if (livePts && livePts.length > 0 && isInkTool(activeTool)) {
        const previewStroke: Stroke = {
          id: 'live',
          tool: activeTool,
          color: strokeColor,
          width: strokeWidth,
          opacity: strokeOpacity,
          smoothing: strokeSmoothing,
          pressureEnabled,
          tiltEnabled,
          points: livePts,
          zIndex: 999,
          blendMode: activeTool === 'highlighter' ? blendMode : blendMode !== 'source-over' ? blendMode : undefined,
          pressureMode,
          pressureSensitivity,
          nibAngle,
          taperEnds,
          inkFlow,
          presetId: activePresetId || undefined,
        };
        renderStroke(ctx, previewStroke, false);
      }

      const poly = activeLasso || lassoPolygon;
      if (poly.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#1E3A8A';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.fillStyle = 'rgba(30, 58, 138, 0.06)';
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Ephemeral glowing Laser Pointer trail (K)
      const now = performance.now();
      const freshTrail = laserTrailRef.current.filter((pt) => now - pt.t < 750);
      laserTrailRef.current = freshTrail;
      if (freshTrail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 12;
        for (let i = 1; i < freshTrail.length; i++) {
          const p0 = freshTrail[i - 1];
          const p1 = freshTrail[i];
          const life = Math.max(0, 1 - (now - p1.t) / 750);
          ctx.globalAlpha = life;
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = Math.max(1.5, 5.5 * life);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        const tip = freshTrail[freshTrail.length - 1];
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (laserRafRef.current) cancelAnimationFrame(laserRafRef.current);
        laserRafRef.current = requestAnimationFrame(() => redrawInkLayer(livePointsRef.current));
      } else if (laserRafRef.current) {
        cancelAnimationFrame(laserRafRef.current);
        laserRafRef.current = null;
      }
    },
    [
      dims.width,
      dims.height,
      page.strokes,
      selectedStrokeIds,
      activeTool,
      strokeColor,
      strokeWidth,
      strokeOpacity,
      strokeSmoothing,
      pressureEnabled,
      pressureMode,
      pressureSensitivity,
      blendMode,
      nibAngle,
      taperEnds,
      inkFlow,
      activePresetId,
      tiltEnabled,
      lassoPolygon,
    ]
  );

  useEffect(() => {
    redrawInkLayer();
    return () => {
      if (laserRafRef.current) cancelAnimationFrame(laserRafRef.current);
    };
  }, [redrawInkLayer]);

  // Live swatch preview inside Ink Effects Studio
  useEffect(() => {
    if (!showInkEffects) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 368;
    const h = 76;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Draw paper background & baseline ink sample so blend modes & pressure flex are immediately visible
    ctx.fillStyle = previewDarkPaper ? '#1C1D20' : '#FAF8F5';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = previewDarkPaper ? 'rgba(255,255,255,0.08)' : 'rgba(20,20,18,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, 48);
    ctx.lineTo(w - 16, 48);
    ctx.stroke();

    ctx.fillStyle = previewDarkPaper ? 'rgba(243,242,238,0.86)' : 'rgba(20,20,18,0.82)';
    ctx.font = '500 16px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Archival Ink & Marginalia', 22, 44);

    // Generate smooth S-curve points with realistic velocity profile
    const samplePoints: InkPoint[] = [];
    const total = 28;
    for (let i = 0; i <= total; i++) {
      const u = i / total;
      const x = 24 + u * (w - 48);
      const y = 38 + Math.sin(u * Math.PI * 2.15) * 18;
      // Vary timestamps to simulate slow downstrokes & swift turns
      const dtStep = 14 + Math.max(0, Math.cos(u * Math.PI * 2.15)) * 22;
      const prevT = samplePoints.length ? samplePoints[samplePoints.length - 1].t : 0;
      samplePoints.push({
        x,
        y,
        p: 0.35 + 0.55 * Math.sin(u * Math.PI),
        t: prevT + dtStep,
      });
    }

    const previewTool: InkTool = isInkTool(activeTool) ? activeTool : 'fountain';
    const previewStroke: Stroke = {
      id: 'ink_effect_swatch',
      tool: previewTool,
      color: strokeColor,
      width: Math.min(22, strokeWidth),
      opacity: strokeOpacity,
      smoothing: strokeSmoothing,
      pressureEnabled,
      tiltEnabled,
      points: samplePoints,
      zIndex: 1,
      blendMode: previewTool === 'highlighter' ? blendMode : blendMode !== 'source-over' ? blendMode : undefined,
      pressureMode,
      pressureSensitivity,
      nibAngle,
      taperEnds,
      inkFlow,
    };
    renderStroke(ctx, previewStroke, false);
  }, [
    showInkEffects,
    previewDarkPaper,
    activeTool,
    strokeColor,
    strokeWidth,
    strokeOpacity,
    strokeSmoothing,
    pressureEnabled,
    pressureMode,
    pressureSensitivity,
    blendMode,
    nibAngle,
    taperEnds,
    inkFlow,
    tiltEnabled,
  ]);

  const isInkTool = (t: StudioTool): t is InkTool =>
    ['pen', 'fountain', 'ballpoint', 'pencil', 'highlighter', 'brush', 'calligraphy'].includes(t);

  const getCanvasPoint = (e: React.PointerEvent<HTMLElement>): InkPoint => {
    const rect = canvasRef.current!.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / rect.width) * dims.width;
    let y = ((e.clientY - rect.top) / rect.height) * dims.height;

    // Snap to Ruler edge when ruler is active and pointer is near it
    if (showRuler && isInkTool(activeTool)) {
      const rad = (rulerState.angle * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      const vx = x - rulerState.x;
      const vy = y - rulerState.y;
      const proj = vx * dx + vy * dy;
      const perp = -vx * dy + vy * dx;
      if (proj >= -10 && proj <= rulerState.length + 10 && Math.abs(perp) < 18) {
        x = rulerState.x + proj * dx;
        y = rulerState.y + proj * dy;
      }
    }

    return {
      x,
      y,
      p: e.pressure && e.pressure > 0 ? e.pressure : 0.55,
      tx: e.tiltX,
      ty: e.tiltY,
      t: performance.now(),
    };
  };

  const applyHoldSnap = (pts: InkPoint[]) => {
    if (!settings.holdToSnapShapes || pts.length < 5) return false;
    const detected = detectGeometricShape(pts);
    if (!detected) return false;
    pushUndo();
    const el = shapeToCanvasElement(detected, strokeColor, strokeWidth, page.elements.length + 1);
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: [...p.elements, el],
    }));
    livePointsRef.current = [];
    isDrawingRef.current = false;
    redrawInkLayer([]);
    return true;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Palm rejection: ignore touch when palm rejection is on and pen is used
    if (settings.palmRejection && e.pointerType === 'touch') {
      panStartRef.current = { x: e.clientX, y: e.clientY, ox: panOffset.x, oy: panOffset.y };
      return;
    }

    if (activeTool === 'pan' || e.button === 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      panStartRef.current = { x: e.clientX, y: e.clientY, ox: panOffset.x, oy: panOffset.y };
      return;
    }

    const pt = getCanvasPoint(e);

    if (activeTool === 'eyedropper' || (e.altKey && e.button === 0)) {
      const sampleX = Math.max(0, Math.min(dims.width - 1, pt.x));
      const sampleY = Math.max(0, Math.min(dims.height - 1, pt.y));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(sampleX * dpr);
      const py = Math.round(sampleY * dpr);
      let sampledHex: string | null = null;
      const fgCtx = canvasRef.current?.getContext('2d');
      const bgCtx = bgCanvasRef.current?.getContext('2d');
      const fgData = fgCtx?.getImageData(px, py, 1, 1).data;
      if (fgData && fgData[3] > 20) {
        sampledHex = `#${[fgData[0], fgData[1], fgData[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      } else if (bgCtx) {
        const bgData = bgCtx.getImageData(px, py, 1, 1).data;
        sampledHex = `#${[bgData[0], bgData[1], bgData[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      }
      if (sampledHex) {
        pickStrokeColor(sampledHex);
        onNotify?.(`Sampled color ${sampledHex.toUpperCase()}`);
      }
      if (activeTool === 'eyedropper') setActiveTool('fountain');
      return;
    }

    if (activeTool === 'select') {
      onSelectElements([]);
      setSelectedStrokeIds([]);
      setEditingElementId(null);
      return;
    }

    if (activeTool === 'text') {
      pushUndo();
      const newEl: CanvasElement = {
        id: `el_${Date.now()}`,
        type: 'text',
        x: Math.max(24, pt.x - 10),
        y: Math.max(24, pt.y - 12),
        width: 280,
        height: 90,
        rotation: 0,
        zIndex: page.elements.length + 1,
        style: {
          strokeColor: 'transparent',
          fillColor: 'transparent',
          strokeWidth: 0,
          opacity: 1,
          fontSize: 15,
          fontFamily: 'serif',
          textColor: '#141412',
        },
        data: { text: '' },
      };
      onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, newEl] }));
      onSelectElements([newEl.id]);
      setEditingElementId(newEl.id);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'sticky' || activeTool === 'diagram-node' || activeTool === 'checklist' || activeTool === 'table' || activeTool === 'code' || activeTool === 'equation') {
      pushUndo();
      const newEl = createBlockElement(activeTool, pt.x, pt.y, strokeColor, page.elements.length + 1);
      onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, newEl] }));
      onSelectElements([newEl.id]);
      setEditingElementId(newEl.id);
      setActiveTool('select');
      return;
    }

    if (activeTool.startsWith('shape-')) {
      pushUndo();
      const kindMap: Record<string, string> = {
        'shape-rect': 'rectangle',
        'shape-circle': 'circle',
        'shape-triangle': 'triangle',
        'shape-arrow': 'arrow',
        'shape-line': 'line',
        'shape-connector': 'connector',
      };
      const kind = kindMap[activeTool] || 'rectangle';
      const el: CanvasElement = {
        id: `el_${Date.now()}`,
        type: kind === 'arrow' ? 'arrow' : kind === 'connector' ? 'connector' : 'shape',
        x: Math.max(20, pt.x - 60),
        y: Math.max(20, pt.y - 40),
        width: 140,
        height: kind === 'line' || kind === 'arrow' || kind === 'connector' ? 40 : 96,
        rotation: 0,
        zIndex: page.elements.length + 1,
        style: {
          strokeColor,
          fillColor: 'transparent',
          strokeWidth: Math.max(1.5, strokeWidth),
          opacity: 1,
        },
        data: { shapeKind: kind, relX1: 0, relY1: 20, relX2: 140, relY2: 20 },
      };
      onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, el] }));
      onSelectElements([el.id]);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'stamp') {
      pushUndo();
      const el: CanvasElement = {
        id: `el_${Date.now()}`,
        type: 'stamp',
        x: pt.x - 80,
        y: pt.y - 22,
        width: 164,
        height: 44,
        rotation: -3,
        zIndex: page.elements.length + 1,
        style: { strokeColor: '#9A3412', fillColor: 'transparent', strokeWidth: 2, opacity: 0.9, fontSize: 12, fontFamily: 'mono', textColor: '#9A3412' },
        data: { label: activeStampLabel },
      };
      onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, el] }));
      onSelectElements([el.id]);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'signature') {
      setShowSignatureModal(true);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;

    if (activeTool === 'laser') {
      laserTrailRef.current = [{ x: pt.x, y: pt.y, t: performance.now() }];
      redrawInkLayer();
      return;
    }

    if (activeTool === 'lasso') {
      setLassoPolygon([{ x: pt.x, y: pt.y }]);
      return;
    }

    if (activeTool === 'eraser-stroke' || activeTool === 'eraser-partial') {
      pushUndo();
      eraseAt(pt.x, pt.y, activeTool === 'eraser-stroke');
      return;
    }

    if (isInkTool(activeTool)) {
      livePointsRef.current = [pt];
      redrawInkLayer(livePointsRef.current);
    }
  };

  const eraseAt = (x: number, y: number, wholeStroke: boolean) => {
    const radius = Math.max(10, strokeWidth * 2.2);
    onUpdatePage(
      page.id,
      (p) => {
        if (wholeStroke) {
          return {
            ...p,
            strokes: p.strokes.filter((s) => s.locked || !strokeIntersectsCircle(s, x, y, radius)),
          };
        }
        const nextStrokes: Stroke[] = [];
        for (const s of p.strokes) {
          if (s.locked || !strokeIntersectsCircle(s, x, y, radius)) {
            nextStrokes.push(s);
          } else {
            nextStrokes.push(...splitStrokeByEraser(s, x, y, radius));
          }
        }
        return { ...p, strokes: nextStrokes };
      },
      false
    );
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStartRef.current) {
      setPanOffset({
        x: panStartRef.current.ox + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.oy + (e.clientY - panStartRef.current.y),
      });
      return;
    }

    const pt = getCanvasPoint(e);
    onCursorMove?.(pt.x, pt.y);

    if (!isDrawingRef.current) return;

    if (activeTool === 'laser') {
      const now = performance.now();
      laserTrailRef.current = [
        ...laserTrailRef.current.filter((p) => now - p.t < 750),
        { x: pt.x, y: pt.y, t: now },
      ];
      redrawInkLayer();
      return;
    }

    if (activeTool === 'lasso') {
      const nextPoly = [...lassoPolygon, { x: pt.x, y: pt.y }];
      setLassoPolygon(nextPoly);
      redrawInkLayer(undefined, nextPoly);
      return;
    }

    if (activeTool === 'eraser-stroke' || activeTool === 'eraser-partial') {
      eraseAt(pt.x, pt.y, activeTool === 'eraser-stroke');
      return;
    }

    if (isInkTool(activeTool)) {
      if (straightLineMode || e.shiftKey) {
        const start = livePointsRef.current[0];
        if (start) {
          livePointsRef.current = [start, pt];
          redrawInkLayer(livePointsRef.current);
        }
        return;
      }

      const last = livePointsRef.current[livePointsRef.current.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
        livePointsRef.current.push(pt);
        redrawInkLayer(livePointsRef.current);
      }

      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      if (settings.holdToSnapShapes) {
        holdTimerRef.current = window.setTimeout(() => {
          if (isDrawingRef.current) {
            applyHoldSnap(livePointsRef.current);
          }
        }, 550);
      }
    }
  };

  const handleCanvasPointerUp = () => {
    if (panStartRef.current) {
      panStartRef.current = null;
      return;
    }
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (activeTool === 'laser') {
      redrawInkLayer();
      return;
    }

    if (activeTool === 'lasso') {
      if (lassoPolygon.length > 4) {
        const hitStrokes = page.strokes
          .filter((s) => {
            const box = getStrokeBoundingBox(s);
            const cx = (box.minX + box.maxX) / 2;
            const cy = (box.minY + box.maxY) / 2;
            return isPointInPolygon(cx, cy, lassoPolygon);
          })
          .map((s) => s.id);
        const hitEls = page.elements
          .filter((el) => isPointInPolygon(el.x + el.width / 2, el.y + el.height / 2, lassoPolygon))
          .map((el) => el.id);
        setSelectedStrokeIds(hitStrokes);
        onSelectElements(hitEls);
      }
      setLassoPolygon([]);
      redrawInkLayer();
      return;
    }

    if (isInkTool(activeTool) && livePointsRef.current.length > 0) {
      pushUndo();
      const newStroke: Stroke = {
        id: `str_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tool: activeTool,
        color: strokeColor,
        width: strokeWidth,
        opacity: strokeOpacity,
        smoothing: strokeSmoothing,
        pressureEnabled,
        tiltEnabled,
        points: livePointsRef.current,
        zIndex: page.strokes.length + 1,
        isStraightLine: straightLineMode,
        blendMode: activeTool === 'highlighter' ? blendMode : blendMode !== 'source-over' ? blendMode : undefined,
        pressureMode,
        pressureSensitivity,
        nibAngle,
        taperEnds,
        inkFlow,
        presetId: activePresetId || undefined,
      };
      livePointsRef.current = [];
      onUpdatePage(page.id, (p) => ({
        ...p,
        strokes: [...p.strokes, newStroke],
      }));
    }
  };

  // Convert strokes to text
  const handleRecognizeHandwriting = () => {
    const targetStrokes =
      selectedStrokeIds.length > 0
        ? page.strokes.filter((s) => selectedStrokeIds.includes(s.id))
        : page.strokes;
    const recognized = recognizeHandwritingStrokes(targetStrokes);
    const textResult = recognized || 'Handwritten note (edit transcript)';
    setRecognizedBanner(textResult);
    onUpdatePage(page.id, (p) => ({
      ...p,
      handwritingText: p.handwritingText ? `${p.handwritingText}\n${textResult}` : textResult,
    }));
  };

  const handleConvertSelectionToTextBlock = () => {
    const targetStrokes = page.strokes.filter((s) => selectedStrokeIds.includes(s.id));
    if (targetStrokes.length === 0) return;
    pushUndo();
    const recognized = recognizeHandwritingStrokes(targetStrokes) || 'Converted note';
    let minX = Infinity, minY = Infinity;
    for (const s of targetStrokes) {
      const b = getStrokeBoundingBox(s);
      minX = Math.min(minX, b.minX);
      minY = Math.min(minY, b.minY);
    }
    const newEl: CanvasElement = {
      id: `el_${Date.now()}`,
      type: 'text',
      x: isFinite(minX) ? minX : 100,
      y: isFinite(minY) ? minY : 100,
      width: 260,
      height: 80,
      rotation: 0,
      zIndex: page.elements.length + 1,
      style: { strokeColor: 'transparent', fillColor: 'transparent', strokeWidth: 0, opacity: 1, fontSize: 15, fontFamily: 'serif', textColor: '#141412' },
      data: { text: recognized },
    };
    onUpdatePage(page.id, (p) => ({
      ...p,
      strokes: p.strokes.filter((s) => !selectedStrokeIds.includes(s.id)),
      elements: [...p.elements, newEl],
      handwritingText: `${p.handwritingText}\n${recognized}`.trim(),
    }));
    setSelectedStrokeIds([]);
    onSelectElements([newEl.id]);
    setEditingElementId(newEl.id);
  };

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      if (!src) return;
      pushUndo();
      const el: CanvasElement = {
        id: `el_${Date.now()}`,
        type: 'image',
        x: 90,
        y: 120,
        width: 360,
        height: 260,
        rotation: 0,
        zIndex: page.elements.length + 1,
        style: { strokeColor: '#D6D3CD', fillColor: 'transparent', strokeWidth: 1, opacity: 1 },
        data: { src, caption: file.name },
      };
      onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, el] }));
      onSelectElements([el.id]);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Element Drag / Resize / Rotate handlers
  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragGuideRef.current) {
      const g = dragGuideRef.current;
      const dx = (e.clientX - g.sx) / zoom;
      const dy = (e.clientY - g.sy) / zoom;
      if (g.kind === 'ruler') {
        if (g.mode === 'move') setRulerState((r) => ({ ...r, x: g.ox + dx, y: g.oy + dy }));
        else setRulerState((r) => ({ ...r, angle: Math.round((g.oa + dx * 0.4) % 360) }));
      } else {
        if (g.mode === 'move') setProtractorState((p) => ({ ...p, x: g.ox + dx, y: g.oy + dy }));
        else setProtractorState((p) => ({ ...p, angle: Math.round((g.oa + dx * 0.4) % 360) }));
      }
      return;
    }

    const drag = dragElRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / zoom;
    const dy = (e.clientY - drag.startY) / zoom;

    if (drag.mode === 'lasso-move') {
      onUpdatePage(
        page.id,
        (p) => ({
          ...p,
          strokes: p.strokes.map((s) =>
            selectedStrokeIds.includes(s.id) && !s.locked
              ? { ...s, points: s.points.map((pt) => ({ ...pt, x: pt.x + dx, y: pt.y + dy })) }
              : s
          ),
          elements: p.elements.map((el) =>
            selectedElementIds.includes(el.id) && !el.locked
              ? { ...el, x: el.x + dx, y: el.y + dy }
              : el
          ),
        }),
        false
      );
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      return;
    }

    const snap = (v: number) => (gridSnap ? Math.round(v / 12) * 12 : v);

    let nextHud: { id: string; label: string; x: number; y: number } | null = null;

    onUpdatePage(
      page.id,
      (p) => ({
        ...p,
        elements: p.elements.map((el) => {
          if (el.id !== drag.id || el.locked) return el;
          if (drag.mode === 'move') {
            const nx = Math.round(snap(drag.origX + dx));
            const ny = Math.round(snap(drag.origY + dy));
            nextHud = { id: el.id, label: `${nx}, ${ny}`, x: nx + el.width / 2, y: ny - 26 };
            return { ...el, x: nx, y: ny };
          }
          if (drag.mode === 'resize') {
            const h = drag.handle || 'se';
            const rad = (drag.origRot * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            const localDx = dx * cos + dy * sin;
            const localDy = -dx * sin + dy * cos;

            const hasW = h.includes('w');
            const hasE = h.includes('e');
            const hasN = h.includes('n');
            const hasS = h.includes('s');

            let dLeft = hasW ? localDx : 0;
            let dRight = hasE ? localDx : 0;
            let dTop = hasN ? localDy : 0;
            let dBottom = hasS ? localDy : 0;

            if (e.altKey) {
              if (hasW) dRight = -dLeft;
              else if (hasE) dLeft = -dRight;
              if (hasN) dBottom = -dTop;
              else if (hasS) dTop = -dBottom;
            }

            const minW = 40;
            const minH = 28;
            let nextW = Math.max(minW, snap(drag.origW + dRight - dLeft));
            let nextH = Math.max(minH, snap(drag.origH + dBottom - dTop));

            if (e.shiftKey && (hasW || hasE) && (hasN || hasS)) {
              const ratio = drag.aspectRatio || 1;
              if (
                Math.abs(nextW - drag.origW) / Math.max(1, drag.origW) >=
                Math.abs(nextH - drag.origH) / Math.max(1, drag.origH)
              ) {
                nextH = Math.max(minH, Math.round(nextW / ratio));
              } else {
                nextW = Math.max(minW, Math.round(nextH * ratio));
              }
            }

            const deltaW = nextW - drag.origW;
            const deltaH = nextH - drag.origH;
            let actualDLeft = 0;
            let actualDRight = 0;
            let actualDTop = 0;
            let actualDBottom = 0;

            if (e.altKey) {
              actualDLeft = -deltaW / 2;
              actualDRight = deltaW / 2;
              actualDTop = -deltaH / 2;
              actualDBottom = deltaH / 2;
            } else {
              if (hasW && !hasE) actualDLeft = -deltaW;
              else if (hasE && !hasW) actualDRight = deltaW;
              if (hasN && !hasS) actualDTop = -deltaH;
              else if (hasS && !hasN) actualDBottom = deltaH;
            }

            const localCenterShiftX = (actualDLeft + actualDRight) / 2;
            const localCenterShiftY = (actualDTop + actualDBottom) / 2;
            const worldCenterShiftX = localCenterShiftX * cos - localCenterShiftY * sin;
            const worldCenterShiftY = localCenterShiftX * sin + localCenterShiftY * cos;

            const origCenterX = drag.origX + drag.origW / 2;
            const origCenterY = drag.origY + drag.origH / 2;
            const finalX = Math.round(origCenterX + worldCenterShiftX - nextW / 2);
            const finalY = Math.round(origCenterY + worldCenterShiftY - nextH / 2);
            const finalW = Math.round(nextW);
            const finalH = Math.round(nextH);

            nextHud = { id: el.id, label: `${finalW} × ${finalH} px`, x: finalX + finalW / 2, y: finalY - 26 };
            return { ...el, x: finalX, y: finalY, width: finalW, height: finalH };
          }
          if (drag.mode === 'rotate') {
            let nextRot = Math.round((drag.origRot + dx * 0.7) % 360);
            if (e.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
            nextHud = { id: el.id, label: `${nextRot}°`, x: el.x + el.width / 2, y: el.y - 34 };
            return { ...el, rotation: nextRot };
          }
          return el;
        }),
      }),
      false
    );
    if (nextHud) setActiveTransformHud(nextHud);
  };

  const handleStagePointerUp = useCallback(() => {
    dragElRef.current = null;
    dragGuideRef.current = null;
    setActiveTransformHud(null);
  }, []);

  useEffect(() => {
    window.addEventListener('pointerup', handleStagePointerUp);
    return () => window.removeEventListener('pointerup', handleStagePointerUp);
  }, [handleStagePointerUp]);

  const pageIndex = pagesInNotebook.findIndex((p) => p.id === page.id);

  // Batch operations on selected elements/strokes
  const handleDeleteSelection = () => {
    if (selectedElementIds.length === 0 && selectedStrokeIds.length === 0) return;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      strokes: p.strokes.filter((s) => !selectedStrokeIds.includes(s.id) || s.locked),
      elements: p.elements.filter((el) => !selectedElementIds.includes(el.id) || el.locked),
    }));
    setSelectedStrokeIds([]);
    onSelectElements([]);
  };

  const handleDuplicateSelection = () => {
    if (selectedElementIds.length === 0 && selectedStrokeIds.length === 0) return;
    pushUndo();
    const newEls = page.elements
      .filter((el) => selectedElementIds.includes(el.id))
      .map((el) => ({ ...el, id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, x: el.x + 24, y: el.y + 24 }));
    const newStrs = page.strokes
      .filter((s) => selectedStrokeIds.includes(s.id))
      .map((s) => ({
        ...s,
        id: `str_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        points: s.points.map((pt) => ({ ...pt, x: pt.x + 24, y: pt.y + 24 })),
      }));
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: [...p.elements, ...newEls],
      strokes: [...p.strokes, ...newStrs],
    }));
    onSelectElements(newEls.map((e) => e.id));
    setSelectedStrokeIds(newStrs.map((s) => s.id));
  };

  const handleGroupSelection = () => {
    const gid = `grp_${Date.now()}`;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, groupId: gid } : el)),
      strokes: p.strokes.map((s) => (selectedStrokeIds.includes(s.id) ? { ...s, groupId: gid } : s)),
    }));
  };

  const handleAlignLeft = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const minX = Math.min(...selEls.map((e) => e.x));
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, x: minX } : el)),
    }));
  };

  const handleAlignCenter = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const avgCenter = selEls.reduce((sum, e) => sum + e.x + e.width / 2, 0) / selEls.length;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) =>
        selectedElementIds.includes(el.id) ? { ...el, x: avgCenter - el.width / 2 } : el
      ),
    }));
  };

  const handleAlignRight = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const maxR = Math.max(...selEls.map((e) => e.x + e.width));
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, x: maxR - el.width } : el)),
    }));
  };

  const handleAlignTop = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const minY = Math.min(...selEls.map((e) => e.y));
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, y: minY } : el)),
    }));
  };

  const handleAlignMiddle = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const avgY = selEls.reduce((sum, e) => sum + e.y + e.height / 2, 0) / selEls.length;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) =>
        selectedElementIds.includes(el.id) ? { ...el, y: avgY - el.height / 2 } : el
      ),
    }));
  };

  const handleAlignBottom = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const maxB = Math.max(...selEls.map((e) => e.y + e.height));
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, y: maxB - el.height } : el)),
    }));
  };

  const handleDistributeHorizontally = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id)).sort((a, b) => a.x - b.x);
    if (selEls.length < 3) return;
    const first = selEls[0];
    const last = selEls[selEls.length - 1];
    const totalW = selEls.reduce((sum, el) => sum + el.width, 0);
    const span = last.x + last.width - first.x;
    const gap = (span - totalW) / (selEls.length - 1);
    const nextPositions = new Map<string, number>();
    let cursor = first.x;
    for (const el of selEls) {
      nextPositions.set(el.id, Math.round(cursor));
      cursor += el.width + gap;
    }
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (nextPositions.has(el.id) ? { ...el, x: nextPositions.get(el.id)! } : el)),
    }));
  };

  const handleDistributeVertically = () => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id)).sort((a, b) => a.y - b.y);
    if (selEls.length < 3) return;
    const first = selEls[0];
    const last = selEls[selEls.length - 1];
    const totalH = selEls.reduce((sum, el) => sum + el.height, 0);
    const span = last.y + last.height - first.y;
    const gap = (span - totalH) / (selEls.length - 1);
    const nextPositions = new Map<string, number>();
    let cursor = first.y;
    for (const el of selEls) {
      nextPositions.set(el.id, Math.round(cursor));
      cursor += el.height + gap;
    }
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (nextPositions.has(el.id) ? { ...el, y: nextPositions.get(el.id)! } : el)),
    }));
  };

  const handleMatchSize = (axis: 'width' | 'height') => {
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    if (selEls.length < 2) return;
    const targetVal = axis === 'width' ? selEls[0].width : selEls[0].height;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) =>
        selectedElementIds.includes(el.id) && !el.locked ? { ...el, [axis]: targetVal } : el
      ),
    }));
  };

  const handleResetRotationEl = () => {
    if (selectedElementIds.length === 0) return;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, rotation: 0 } : el)),
    }));
  };

  const handleFlipHorizontalSelection = () => {
    if (selectedElementIds.length === 0 && selectedStrokeIds.length === 0) return;
    pushUndo();
    const selEls = page.elements.filter((el) => selectedElementIds.includes(el.id));
    const selStrs = page.strokes.filter((s) => selectedStrokeIds.includes(s.id));
    let minX = Infinity;
    let maxX = -Infinity;
    for (const el of selEls) {
      minX = Math.min(minX, el.x);
      maxX = Math.max(maxX, el.x + el.width);
    }
    for (const s of selStrs) {
      const box = getStrokeBoundingBox(s);
      minX = Math.min(minX, box.minX);
      maxX = Math.max(maxX, box.maxX);
    }
    const cx = isFinite(minX) ? (minX + maxX) / 2 : dims.width / 2;
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) =>
        selectedElementIds.includes(el.id) && !el.locked
          ? {
              ...el,
              x: Math.round(2 * cx - (el.x + el.width)),
              rotation: el.rotation ? -el.rotation : 0,
            }
          : el
      ),
      strokes: p.strokes.map((s) =>
        selectedStrokeIds.includes(s.id) && !s.locked
          ? { ...s, points: s.points.map((pt) => ({ ...pt, x: 2 * cx - pt.x })) }
          : s
      ),
    }));
    onNotify?.('Flipped selection horizontally');
  };

  const handleScaleSelectedStrokes = (factor: number) => {
    const selStrs = page.strokes.filter((s) => selectedStrokeIds.includes(s.id) && !s.locked);
    if (selStrs.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of selStrs) {
      const box = getStrokeBoundingBox(s);
      minX = Math.min(minX, box.minX);
      minY = Math.min(minY, box.minY);
      maxX = Math.max(maxX, box.maxX);
      maxY = Math.max(maxY, box.maxY);
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      strokes: p.strokes.map((s) =>
        selectedStrokeIds.includes(s.id) && !s.locked
          ? {
              ...s,
              width: Math.max(0.8, Number((s.width * factor).toFixed(2))),
              points: s.points.map((pt) => ({
                ...pt,
                x: cx + (pt.x - cx) * factor,
                y: cy + (pt.y - cy) * factor,
              })),
            }
          : s
      ),
    }));
  };

  const handleInsertDiagramTemplate = (kind: 'matrix' | 'kanban' | 'mindmap') => {
    pushUndo();
    const baseZ = page.elements.length + 1;
    const ts = Date.now();
    const created: CanvasElement[] = [];

    if (kind === 'matrix') {
      const cards = [
        { title: 'Q1 · High Impact / Urgent', x: 90, y: 120, fill: '#FEF3C7', stroke: '#D97706' },
        { title: 'Q2 · Strategic Focus', x: 390, y: 120, fill: '#EFF6FF', stroke: '#1E3A8A' },
        { title: 'Q3 · Quick Wins', x: 90, y: 310, fill: '#ECFDF5', stroke: '#15803D' },
        { title: 'Q4 · Defer / Archive', x: 390, y: 310, fill: '#F4F4F5', stroke: '#71717A' },
      ];
      cards.forEach((c, idx) => {
        created.push({
          id: `el_${ts}_m${idx}`,
          type: 'sticky',
          x: c.x,
          y: c.y,
          width: 270,
          height: 164,
          rotation: 0,
          zIndex: baseZ + idx,
          style: { strokeColor: c.stroke, fillColor: c.fill, strokeWidth: 1.5, opacity: 1, fontSize: 13, fontFamily: 'sans', textColor: '#141412' },
          data: { text: `${c.title}\n• ` },
        });
      });
    } else if (kind === 'kanban') {
      const cols = [
        { title: 'BACKLOG / RESEARCH', x: 64, fill: '#F9F8F6', stroke: '#A1A1AA' },
        { title: 'IN PROGRESS', x: 288, fill: '#EFF6FF', stroke: '#1E3A8A' },
        { title: 'REVIEWED / DONE', x: 512, fill: '#ECFDF5', stroke: '#15803D' },
      ];
      cols.forEach((c, idx) => {
        created.push({
          id: `el_${ts}_k${idx}`,
          type: 'checklist',
          x: c.x,
          y: 120,
          width: 204,
          height: 290,
          rotation: 0,
          zIndex: baseZ + idx,
          style: { strokeColor: c.stroke, fillColor: c.fill, strokeWidth: 1.5, opacity: 1, fontSize: 12, fontFamily: 'sans', textColor: '#141412' },
          data: {
            title: c.title,
            items: [
              { id: `ki_${idx}_1`, text: 'Task item 1', done: idx === 2 },
              { id: `ki_${idx}_2`, text: 'Task item 2', done: idx === 2 },
            ],
          },
        });
      });
    } else {
      created.push({
        id: `el_${ts}_hub`,
        type: 'diagram-node',
        x: 300,
        y: 230,
        width: 190,
        height: 76,
        rotation: 0,
        zIndex: baseZ,
        style: { strokeColor: '#1E3A8A', fillColor: '#EFF6FF', strokeWidth: 2, opacity: 1, fontSize: 14, fontFamily: 'sans', textColor: '#1E3A8A' },
        data: { label: 'Core Thesis' },
      });
      const branches = [
        { label: 'Evidence & Data', x: 80, y: 110, fill: '#FAF6EE', stroke: '#9A3412' },
        { label: 'Key Arguments', x: 510, y: 110, fill: '#ECFDF5', stroke: '#15803D' },
        { label: 'Open Questions', x: 80, y: 360, fill: '#FEF3C7', stroke: '#D97706' },
        { label: 'Action Steps', x: 510, y: 360, fill: '#F4F4F5', stroke: '#3F3F46' },
      ];
      branches.forEach((b, idx) => {
        created.push({
          id: `el_${ts}_b${idx}`,
          type: 'diagram-node',
          x: b.x,
          y: b.y,
          width: 175,
          height: 68,
          rotation: 0,
          zIndex: baseZ + idx + 1,
          style: { strokeColor: b.stroke, fillColor: b.fill, strokeWidth: 1.5, opacity: 1, fontSize: 13, fontFamily: 'sans', textColor: '#141412' },
          data: { label: b.label },
        });
      });
    }

    onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, ...created] }));
    onSelectElements(created.map((c) => c.id));
    setActiveTool('select');
    onToggleInlineTextEditing(false);
    setShowDiagramTemplates(false);
    onNotify?.(`Inserted ${kind === 'matrix' ? '2×2 Matrix' : kind === 'kanban' ? '3-Column Kanban' : 'Mind-Map Cluster'}`);
  };

  const handleInvertInkContrast = () => {
    if (page.strokes.length === 0) return;
    pushUndo();
    const darkBg = isColorDark(page.paperColor);
    onUpdatePage(page.id, (p) => ({
      ...p,
      strokes: p.strokes.map((s) => {
        const lower = s.color.toLowerCase();
        if (darkBg && (lower === '#141412' || lower === '#000000' || lower === '#1c1917')) {
          return { ...s, color: '#F3F2EE' };
        }
        if (!darkBg && (lower === '#f3f2ee' || lower === '#ffffff' || lower === '#faf6ee')) {
          return { ...s, color: '#141412' };
        }
        return s;
      }),
    }));
    onNotify?.('Adjusted dark/light ink contrast for current paper');
  };

  const handleBringForwardEl = () => {
    if (selectedElementIds.length === 0) return;
    const maxZ = Math.max(0, ...page.elements.map((e) => e.zIndex));
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el, idx) =>
        selectedElementIds.includes(el.id) ? { ...el, zIndex: maxZ + idx + 1 } : el
      ),
    }));
  };

  const handleSendBackwardEl = () => {
    if (selectedElementIds.length === 0) return;
    const minZ = Math.min(1, ...page.elements.map((e) => e.zIndex));
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) =>
        selectedElementIds.includes(el.id) ? { ...el, zIndex: Math.max(0, minZ - 1) } : el
      ),
    }));
  };

  const handleRotate15El = () => {
    if (selectedElementIds.length === 0) return;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) =>
        selectedElementIds.includes(el.id) ? { ...el, rotation: (el.rotation + 15) % 360 } : el
      ),
    }));
  };

  const handleRecolorSelectedStrokes = (hex: string) => {
    if (selectedStrokeIds.length === 0) return;
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      strokes: p.strokes.map((s) => (selectedStrokeIds.includes(s.id) ? { ...s, color: hex } : s)),
    }));
  };

  const handleToggleLock = () => {
    pushUndo();
    onUpdatePage(page.id, (p) => ({
      ...p,
      elements: p.elements.map((el) => (selectedElementIds.includes(el.id) ? { ...el, locked: !el.locked } : el)),
    }));
  };

  const renderCanvasContent = (targetPage: Page, readOnly = false) => {
    const tDims = getPageDimensions(targetPage.paperSize, targetPage.orientation);
    const isEditingThisSheet = !readOnly && inlineTextEditing && !readingMode;
    const effectiveScale = readOnly ? 0.82 : zoom;
    return (
      <div
        className="relative shrink-0"
        style={{
          width: tDims.width * effectiveScale,
          height: tDims.height * effectiveScale,
        }}
      >
      <div
        className={`folio-sheet-shadow relative shrink-0 ring-1 transition-shadow duration-200 ${
          isEditingThisSheet ? 'ring-[var(--folio-accent)]/60' : 'ring-black/10'
        }`}
        style={{
          width: tDims.width,
          height: tDims.height,
          transform: readOnly ? 'scale(0.82)' : `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        {readOnly ? (
          <div
            className="h-full w-full overflow-hidden p-10"
            style={{ backgroundColor: targetPage.paperColor || '#FFFFFF' }}
          >
            <h4 className="font-editorial mb-4 border-b border-black/10 pb-2 text-xl font-semibold text-neutral-900">
              {targetPage.title}
            </h4>
            {targetPage.pdfSource?.previewDataUrl && (
              <img
                src={targetPage.pdfSource.previewDataUrl}
                alt={targetPage.title}
                referrerPolicy="no-referrer"
                className="mb-4 max-h-96 w-full object-contain"
              />
            )}
            {targetPage.documentHtml ? (
              <div
                className="folio-doc-editor mb-4 text-sm text-neutral-800"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(targetPage.documentHtml) }}
              />
            ) : targetPage.documentText ? (
              <div className="mb-4 whitespace-pre-wrap text-sm text-neutral-800">{targetPage.documentText}</div>
            ) : null}
            {targetPage.elements.map((el) => (
              <div key={el.id} className="mb-3 text-sm text-neutral-800">
                {el.data?.text || el.data?.label || el.data?.latex || el.data?.code || ''}
              </div>
            ))}
            {targetPage.handwritingText && (
              <div className="mt-4 border-t border-black/10 pt-3 text-xs text-neutral-600">
                {targetPage.handwritingText}
              </div>
            )}
          </div>
        ) : (
          <>
            <canvas ref={bgCanvasRef} className="pointer-events-none absolute inset-0 z-0 h-full w-full" />

            {gridSnap && (
              <div
                className="pointer-events-none absolute inset-0 z-10"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(30,58,138,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,58,138,0.08) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />
            )}

            {/* Live Rich Text Document Layer aligned directly onto template lines & columns */}
            <InlineTextLayer
              page={targetPage}
              dims={tDims}
              editorRef={editorRef}
              isTextEditing={isEditingThisSheet}
              typewriterScroll={typewriterScroll}
              onSyncDocument={syncInlineDocumentToPage}
              onUpdatePage={onUpdatePage}
              onExecFormat={execInlineFormat}
              onOpenFindReplace={() => setShowFindReplace(true)}
            />

            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onDoubleClick={() => {
                if (activeTool === 'select' && !readingMode) {
                  onToggleInlineTextEditing(true);
                  window.setTimeout(() => editorRef.current?.focus(), 20);
                }
              }}
              className={`canvas-writing-surface absolute inset-0 z-20 h-full w-full ${
                inlineTextEditing || readingMode ? 'pointer-events-none' : ''
              }`}
              style={{
                cursor:
                  activeTool === 'pan'
                    ? 'grab'
                    : activeTool === 'select'
                    ? 'default'
                    : activeTool === 'text'
                    ? 'text'
                    : 'crosshair',
              }}
            />

            {/* Vector & Rich Elements Layer */}
            <div className="pointer-events-none absolute inset-0 z-30">
              {[...targetPage.elements]
                .sort((a, b) => a.zIndex - b.zIndex)
                .map((el) => {
                  const isSel = selectedElementIds.includes(el.id);
                  const isEditing = editingElementId === el.id;
                  const elementsInteractive = (activeTool === 'select' || activeTool === 'lasso') && !inlineTextEditing && !readingMode;
                  const resizeHandles: {
                    key: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
                    pos: string;
                    cursor: string;
                    label: string;
                  }[] = [
                    { key: 'nw', pos: '-top-1.5 -left-1.5', cursor: 'cursor-nwse-resize', label: 'Resize top-left' },
                    { key: 'n', pos: '-top-1.5 left-1/2 -translate-x-1/2', cursor: 'cursor-ns-resize', label: 'Resize top' },
                    { key: 'ne', pos: '-top-1.5 -right-1.5', cursor: 'cursor-nesw-resize', label: 'Resize top-right' },
                    { key: 'e', pos: 'top-1/2 -right-1.5 -translate-y-1/2', cursor: 'cursor-ew-resize', label: 'Resize right' },
                    { key: 'se', pos: '-bottom-1.5 -right-1.5', cursor: 'cursor-nwse-resize', label: 'Resize bottom-right' },
                    { key: 's', pos: '-bottom-1.5 left-1/2 -translate-x-1/2', cursor: 'cursor-ns-resize', label: 'Resize bottom' },
                    { key: 'sw', pos: '-bottom-1.5 -left-1.5', cursor: 'cursor-nesw-resize', label: 'Resize bottom-left' },
                    { key: 'w', pos: 'top-1/2 -left-1.5 -translate-y-1/2', cursor: 'cursor-ew-resize', label: 'Resize left' },
                  ];
                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => {
                        if (!elementsInteractive) return;
                        e.stopPropagation();
                        if (e.shiftKey) {
                          onSelectElements(
                            isSel ? selectedElementIds.filter((id) => id !== el.id) : [...selectedElementIds, el.id]
                          );
                        } else if (!isSel) {
                          onSelectElements([el.id]);
                        }
                        if (!el.locked && !isEditing) {
                          pushUndo();
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                          dragElRef.current = {
                            id: el.id,
                            mode: 'move',
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: el.x,
                            origY: el.y,
                            origW: el.width,
                            origH: el.height,
                            origRot: el.rotation,
                            aspectRatio: el.width / Math.max(1, el.height),
                          };
                        }
                      }}
                      onDoubleClick={(e) => {
                        if (!elementsInteractive) return;
                        e.stopPropagation();
                        setEditingElementId(el.id);
                        onSelectElements([el.id]);
                      }}
                      className={`absolute ${
                        elementsInteractive ? 'pointer-events-auto cursor-move' : 'pointer-events-none'
                      } ${
                        isSel && elementsInteractive
                          ? el.locked
                            ? 'ring-1.5 ring-amber-600/80'
                            : 'ring-1.5 ring-[#1E3A8A]'
                          : ''
                      }`}
                      style={{
                        left: el.x,
                        top: el.y,
                        width: el.width,
                        height: el.height,
                        transform: `rotate(${el.rotation}deg)`,
                        opacity: el.style.opacity ?? 1,
                      }}
                    >
                      <ElementRenderer
                        element={el}
                        isEditing={isEditing}
                        onNavigateWikilink={onNavigateWikilink}
                        onUpdateData={(nextData) =>
                          onUpdatePage(page.id, (p) => ({
                            ...p,
                            elements: p.elements.map((item) =>
                              item.id === el.id ? { ...item, data: { ...item.data, ...nextData } } : item
                            ),
                          }))
                        }
                        onFinishEdit={() => setEditingElementId(null)}
                      />

                      {isSel && !el.locked && !inlineTextEditing && !readingMode && (
                        <>
                          {resizeHandles.map((rh) => (
                            <button
                              key={rh.key}
                              type="button"
                              aria-label={rh.label}
                              title={`${rh.label} (Shift: Keep Ratio · Alt: From Center)`}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                e.currentTarget.setPointerCapture?.(e.pointerId);
                                pushUndo();
                                dragElRef.current = {
                                  id: el.id,
                                  mode: 'resize',
                                  handle: rh.key,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  origX: el.x,
                                  origY: el.y,
                                  origW: el.width,
                                  origH: el.height,
                                  origRot: el.rotation,
                                  aspectRatio: el.width / Math.max(1, el.height),
                                };
                              }}
                              className={`pointer-events-auto absolute z-40 h-3 w-3 rounded-[2px] border-[1.5px] border-[#1E3A8A] bg-white shadow-xs transition-transform hover:scale-125 hover:bg-[#1E3A8A] ${rh.pos} ${rh.cursor}`}
                            />
                          ))}
                          <div className="pointer-events-none absolute -top-4 left-1/2 h-4 w-px -translate-x-1/2 bg-[#1E3A8A]" />
                          <button
                            type="button"
                            aria-label="Rotate element"
                            title="Drag to rotate (Shift: 15° snap · Double-click: reset 0°)"
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              pushUndo();
                              onUpdatePage(page.id, (p) => ({
                                ...p,
                                elements: p.elements.map((item) =>
                                  item.id === el.id ? { ...item, rotation: 0 } : item
                                ),
                              }));
                            }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.currentTarget.setPointerCapture?.(e.pointerId);
                              pushUndo();
                              dragElRef.current = {
                                id: el.id,
                                mode: 'rotate',
                                startX: e.clientX,
                                startY: e.clientY,
                                origX: el.x,
                                origY: el.y,
                                origW: el.width,
                                origH: el.height,
                                origRot: el.rotation,
                                aspectRatio: el.width / Math.max(1, el.height),
                              };
                            }}
                            className="pointer-events-auto absolute -top-6 left-1/2 z-40 h-3.5 w-3.5 -translate-x-1/2 cursor-grab rounded-full border-[1.5px] border-white bg-[#1E3A8A] shadow-xs hover:scale-125"
                          />
                        </>
                      )}
                    </div>
                  );
                })}

              {activeTransformHud && (
                <div
                  className="pointer-events-none absolute z-50 -translate-x-1/2 rounded border border-[#1E3A8A]/30 bg-neutral-950/90 px-2 py-0.5 font-mono-tabular text-[10px] font-medium text-white shadow-md whitespace-nowrap"
                  style={{ left: activeTransformHud.x, top: Math.max(6, activeTransformHud.y) }}
                >
                  {activeTransformHud.label}
                </div>
              )}
            </div>

            {/* Interactive Ruler Guide */}
            {showRuler && (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragGuideRef.current = {
                    kind: 'ruler',
                    mode: e.shiftKey ? 'rotate' : 'move',
                    sx: e.clientX,
                    sy: e.clientY,
                    ox: rulerState.x,
                    oy: rulerState.y,
                    oa: rulerState.angle,
                  };
                }}
                className="absolute z-30 flex h-11 cursor-grab items-center justify-between border border-neutral-900/30 bg-amber-50/85 px-2 text-[10px] font-mono-tabular text-neutral-800 shadow-sm backdrop-blur-xs select-none"
                style={{
                  left: rulerState.x,
                  top: rulerState.y,
                  width: rulerState.length,
                  transformOrigin: '0 0',
                  transform: `rotate(${rulerState.angle}deg)`,
                }}
              >
                <span className="pointer-events-none">0 cm</span>
                <div className="pointer-events-none flex flex-1 justify-between px-3 opacity-60">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span key={i} className="inline-block h-2.5 w-px bg-neutral-700" />
                  ))}
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    dragGuideRef.current = {
                      kind: 'ruler',
                      mode: 'rotate',
                      sx: e.clientX,
                      sy: e.clientY,
                      ox: rulerState.x,
                      oy: rulerState.y,
                      oa: rulerState.angle,
                    };
                  }}
                  className="rounded px-1.5 py-0.5 text-[10px] font-medium hover:bg-black/10"
                  title="Drag to rotate ruler"
                >
                  {rulerState.angle}° ↻
                </button>
              </div>
            )}

            {/* Interactive Protractor Guide */}
            {showProtractor && (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragGuideRef.current = {
                    kind: 'protractor',
                    mode: e.shiftKey ? 'rotate' : 'move',
                    sx: e.clientX,
                    sy: e.clientY,
                    ox: protractorState.x,
                    oy: protractorState.y,
                    oa: protractorState.angle,
                  };
                }}
                className="absolute z-30 h-36 w-64 cursor-grab select-none"
                style={{
                  left: protractorState.x,
                  top: protractorState.y,
                  transform: `rotate(${protractorState.angle}deg)`,
                }}
              >
                <svg viewBox="0 0 240 130" className="h-full w-full drop-shadow-xs">
                  <path
                    d="M 10 120 A 110 110 0 0 1 230 120 Z"
                    fill="rgba(255,255,255,0.72)"
                    stroke="rgba(20,20,18,0.45)"
                    strokeWidth="1.2"
                  />
                  {Array.from({ length: 19 }).map((_, idx) => {
                    const deg = idx * 10;
                    const rad = (deg * Math.PI) / 180;
                    const x1 = 120 - Math.cos(rad) * 110;
                    const y1 = 120 - Math.sin(rad) * 110;
                    const x2 = 120 - Math.cos(rad) * (deg % 30 === 0 ? 94 : 102);
                    const y2 = 120 - Math.sin(rad) * (deg % 30 === 0 ? 94 : 102);
                    return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#141412" strokeWidth="1" />;
                  })}
                  <text x="120" y="106" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono" fill="#141412">
                    {protractorState.angle}°
                  </text>
                </svg>
              </div>
            )}

            {/* Cam-to-Ink Live Tracked Nib Hover / Writing Reticle Overlay */}
            {showCamToInk && camCursor && (
              <div
                className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2"
                style={{ left: camCursor.x, top: camCursor.y }}
              >
                <div
                  className={`flex items-center justify-center rounded-full border-2 shadow-xs transition-all duration-75 ${
                    camCursor.isDown
                      ? 'h-4 w-4 border-emerald-600 bg-emerald-500/35'
                      : 'h-6 w-6 border-amber-500 bg-amber-400/15'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      camCursor.isDown ? 'bg-emerald-600' : 'bg-amber-500'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Peer Live Collaboration Cursors */}
            {peerCursors
              .filter((p) => p.cursor && p.cursor.pageId === page.id)
              .map((peer) => (
                <div
                  key={peer.peerId}
                  className="pointer-events-none absolute z-40 flex items-center gap-1"
                  style={{ left: peer.cursor!.x, top: peer.cursor!.y }}
                >
                  <span className="h-2.5 w-2.5 rounded-full border border-white" style={{ backgroundColor: peer.color }} />
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-medium text-white shadow-xs"
                    style={{ backgroundColor: peer.color }}
                  >
                    {peer.name}
                  </span>
                </div>
              ))}
          </>
        )}
      </div>
      </div>
    );
  };

  return (
    <div
      className="folio-cinema-desk relative flex h-full flex-col overflow-hidden"
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
    >
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleInsertImage} />

      {/* Reading Mode Exit Bar */}
      {readingMode && (
        <div className="z-30 flex items-center justify-between border-b border-[var(--folio-border)] bg-[var(--folio-surface)]/95 px-4 py-2 text-xs backdrop-blur-md">
          <span className="font-editorial text-sm font-semibold">{page.title} · Clean Reading View</span>
          <button
            type="button"
            onClick={onToggleReadingMode}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3 py-1 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Exit Reading Mode</span>
          </button>
        </div>
      )}

      {/* Primary Studio Floating / Docked Toolbar */}
      {!readingMode && (
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--folio-border)] bg-[var(--folio-surface)]/92 px-3 py-2 backdrop-blur-md">
        {/* Text Mode, Selection, Ink & Writing Tools */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              const next = !inlineTextEditing;
              onToggleInlineTextEditing(next);
              if (next) window.setTimeout(() => editorRef.current?.focus(), 20);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              inlineTextEditing
                ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink)] hover:border-[var(--folio-accent)]'
            }`}
            title="Write & format rich text directly on this page (T)"
          >
            <FileEdit className="h-3.5 w-3.5" />
            <span>{inlineTextEditing ? 'Editing Text' : 'Edit Text (T)'}</span>
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('select');
            }}
            className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === 'select' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Select & Move (V)"
          >
            <MousePointer className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('lasso');
            }}
            className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === 'lasso' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Lasso Ink Selection (L)"
          >
            <Lasso className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('pan');
            }}
            className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === 'pan' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Pan Canvas (H)"
          >
            <Hand className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('eyedropper');
            }}
            className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === 'eyedropper' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Eyedropper Color Sampler (Y or Alt+Click canvas)"
          >
            <Pipette className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {INK_TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => selectInkTool(tool.id, tool.defaultWidth)}
              className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === tool.id ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
              title={`${tool.label} Tool`}
            >
              {tool.icon}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('laser');
            }}
            className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === 'laser' ? 'bg-red-600 text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Presentation Laser Pointer (K)"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('eraser-stroke');
            }}
            className={`rounded-md p-1.5 transition-colors ${!inlineTextEditing && activeTool === 'eraser-stroke' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Stroke Eraser (E)"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('eraser-partial');
            }}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${!inlineTextEditing && activeTool === 'eraser-partial' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Precision Partial Eraser (Shift+E)"
          >
            Precision Erase
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--folio-border)]" />

          {/* Insert & Diagram Tools */}
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('text');
            }}
            className={`rounded-md p-1.5 ${!inlineTextEditing && activeTool === 'text' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Place Floating Text Callout Box"
          >
            <Type className="h-3.5 w-3.5" />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowShapeMenu((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-md p-1.5 ${activeTool.startsWith('shape-') ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
              title="Shapes & Arrows"
            >
              <Shapes className="h-3.5 w-3.5" />
            </button>
            {showShapeMenu && (
              <div className="absolute top-9 left-0 z-40 flex items-center gap-1 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1.5 shadow-lg">
                {[
                  { id: 'shape-rect' as StudioTool, icon: <Square className="h-3.5 w-3.5" />, label: 'Rectangle' },
                  { id: 'shape-circle' as StudioTool, icon: <Circle className="h-3.5 w-3.5" />, label: 'Circle' },
                  { id: 'shape-triangle' as StudioTool, icon: <Triangle className="h-3.5 w-3.5" />, label: 'Triangle' },
                  { id: 'shape-line' as StudioTool, icon: <Minus className="h-3.5 w-3.5" />, label: 'Line' },
                  { id: 'shape-arrow' as StudioTool, icon: <ArrowRight className="h-3.5 w-3.5" />, label: 'Arrow' },
                  { id: 'shape-connector' as StudioTool, icon: <GitBranch className="h-3.5 w-3.5" />, label: 'Connector' },
                ].map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    title={sh.label}
                    onClick={() => {
                      onToggleInlineTextEditing(false);
                      setActiveTool(sh.id);
                      setShowShapeMenu(false);
                    }}
                    className="rounded p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
                  >
                    {sh.icon}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('sticky');
            }}
            className={`rounded-md p-1.5 ${activeTool === 'sticky' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Sticky Note"
          >
            <StickyNote className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('diagram-node');
            }}
            className={`rounded-md p-1.5 ${activeTool === 'diagram-node' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Flowchart / Mindmap Node"
          >
            <GitBranch className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('checklist');
            }}
            className={`rounded-md p-1.5 ${activeTool === 'checklist' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Checklist Block"
          >
            <CheckSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('table');
            }}
            className={`rounded-md p-1.5 ${activeTool === 'table' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Data Table"
          >
            <Table className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('code');
            }}
            className={`rounded-md p-1.5 ${activeTool === 'code' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Code Block"
          >
            <Code2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              setActiveTool('equation');
            }}
            className={`rounded-md p-1.5 ${activeTool === 'equation' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Equation Block"
          >
            <Sigma className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            title="Insert Image"
          >
            <ImageIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowSignatureModal(true)}
            className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            title="Insert Signature"
          >
            <PenTool className="h-3.5 w-3.5" />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStampMenu((s) => !s)}
              className={`rounded-md p-1.5 ${activeTool === 'stamp' ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
              title={`Stamp Picker (${activeStampLabel})`}
            >
              <Stamp className="h-3.5 w-3.5" />
            </button>
            {showStampMenu && (
              <div className="absolute top-9 left-0 z-40 flex w-44 flex-col gap-0.5 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1.5 text-[11px] shadow-lg">
                {STAMP_LABELS.map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      setActiveStampLabel(lbl);
                      onToggleInlineTextEditing(false);
                      setActiveTool('stamp');
                      setShowStampMenu(false);
                    }}
                    className={`rounded px-2 py-1 text-left font-mono-tabular ${
                      activeStampLabel === lbl ? 'bg-[var(--folio-accent)] text-white' : 'hover:bg-[var(--folio-surface-alt)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDiagramTemplates((v) => !v)}
              className={`rounded-md p-1.5 ${showDiagramTemplates ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
              title="Insert Diagram Layout Templates (Matrix, Kanban, Mind Map)"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            {showDiagramTemplates && (
              <div className="absolute top-9 left-0 z-40 flex w-52 flex-col gap-1 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-2 text-[11px] shadow-lg">
                <div className="px-1 pb-1 text-[10px] font-semibold text-[var(--folio-ink-muted)]">
                  Canvas Layout Templates
                </div>
                <button
                  type="button"
                  onClick={() => handleInsertDiagramTemplate('matrix')}
                  className="rounded px-2 py-1.5 text-left hover:bg-[var(--folio-surface-alt)]"
                >
                  2×2 Priority Matrix
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertDiagramTemplate('kanban')}
                  className="rounded px-2 py-1.5 text-left hover:bg-[var(--folio-surface-alt)]"
                >
                  3-Column Kanban Board
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertDiagramTemplate('mindmap')}
                  className="rounded px-2 py-1.5 text-left hover:bg-[var(--folio-surface-alt)]"
                >
                  Radial Mind-Map Cluster
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Ink Palette, Recent Colors, Width, Measurement Guides, Objects Explorer, Undo/Redo */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            {settings.customPalette.slice(0, 5).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => pickStrokeColor(c)}
                className={`h-4 w-4 rounded-full border transition-transform ${strokeColor === c ? 'scale-115 ring-2 ring-[var(--folio-accent)] ring-offset-1' : 'border-black/20'}`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
            <input
              type="color"
              value={strokeColor}
              onChange={(e) => pickStrokeColor(e.target.value)}
              className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
              title="Custom Ink Color"
            />
            {recentColors.length > 0 && (
              <div className="hidden items-center gap-0.5 border-l border-[var(--folio-border)] pl-1.5 xl:flex" title="Recent Colors">
                {recentColors.slice(0, 4).map((rc) => (
                  <button
                    key={`rc_${rc}`}
                    type="button"
                    onClick={() => pickStrokeColor(rc)}
                    className={`h-3 w-3 rounded-xs border ${strokeColor.toLowerCase() === rc.toLowerCase() ? 'ring-1 ring-[var(--folio-accent)]' : 'border-black/20'}`}
                    style={{ backgroundColor: rc }}
                    title={`Recent ${rc}`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--folio-ink-muted)]">
            <span className="font-mono-tabular">{strokeWidth.toFixed(1)}px</span>
            <input
              type="range"
              min={0.8}
              max={28}
              step={0.5}
              value={strokeWidth}
              onChange={(e) => {
                setStrokeWidth(Number(e.target.value));
                setActivePresetId(null);
              }}
              className="w-16 accent-[var(--folio-accent)]"
              title="Brush Size"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowInkEffects((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                showInkEffects
                  ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                  : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink)] hover:border-[var(--folio-accent)]'
              }`}
              title="Configure Fountain Pressure Simulation, Highlighter Blend Modes & Calligraphy Brush Presets"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Ink Effects</span>
            </button>

            {showInkEffects && (
              <div className="absolute top-9 right-0 z-50 w-[350px] sm:w-[404px] max-h-[82vh] overflow-y-auto rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between border-b border-[var(--folio-border)] pb-2.5">
                  <div>
                    <h3 className="text-xs font-semibold tracking-tight text-[var(--folio-ink)]">
                      Ink Effects Studio
                    </h3>
                    <p className="text-[11px] text-[var(--folio-ink-muted)]">
                      Nib pressure simulation, blend modes &amp; calligraphy presets
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={resetInkEffects}
                      className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-1 text-[10px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)] whitespace-nowrap shrink-0"
                      title="Reset Ink Effects to Classic Flex Nib"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowInkEffects(false)}
                      className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
                      aria-label="Close Ink Effects"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Live Stroke Preview */}
                <div className="mb-4 overflow-hidden rounded-md border border-[var(--folio-border)]">
                  <div className="flex items-center justify-between border-b border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1 text-[10px] text-[var(--folio-ink-muted)]">
                    <span className="font-medium text-[var(--folio-ink)]">
                      Live Swatch · {activePresetId ? INK_EFFECT_PRESETS.find((p) => p.id === activePresetId)?.name : activeTool}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewDarkPaper((d) => !d)}
                      className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--folio-ink)] hover:border-[var(--folio-accent)] whitespace-nowrap shrink-0"
                    >
                      {previewDarkPaper ? 'Light Sheet' : 'Dark Sheet'}
                    </button>
                  </div>
                  <canvas ref={previewCanvasRef} className="block h-[76px] w-full" />
                </div>

                {/* Presets Tabs */}
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--folio-ink)]">Presets</span>
                    <div className="flex items-center gap-1 rounded-md bg-[var(--folio-surface-alt)] p-0.5">
                      {(
                        [
                          { id: 'fountain', label: 'Fountain' },
                          { id: 'highlighter', label: 'Highlighter' },
                          { id: 'calligraphy', label: 'Calligraphy' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setInkEffectTab(tab.id)}
                          className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            inkEffectTab === tab.id
                              ? 'bg-[var(--folio-surface)] text-[var(--folio-ink)] shadow-xs'
                              : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {INK_EFFECT_PRESETS.filter((p) => p.category === inkEffectTab).map((preset) => {
                      const isCurrent = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyInkPreset(preset)}
                          className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-left transition-colors ${
                            isCurrent
                              ? 'border-[var(--folio-accent)] bg-[var(--folio-surface-alt)]'
                              : 'border-[var(--folio-border)] hover:bg-[var(--folio-surface-alt)]/60'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-[11px] font-semibold text-[var(--folio-ink)]">{preset.name}</div>
                            <div className="truncate text-[10px] text-[var(--folio-ink-muted)]">{preset.description}</div>
                          </div>
                          <span className="font-mono-tabular shrink-0 text-[10px] text-[var(--folio-ink-muted)]">
                            {preset.category === 'highlighter'
                              ? preset.blendMode
                              : preset.category === 'calligraphy'
                              ? `${preset.nibAngle}° · ${preset.width}px`
                              : `${preset.pressureSensitivity.toFixed(1)}×`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fountain Pen Pressure Sensitivity Simulation */}
                <div className="mb-4 border-t border-[var(--folio-border)] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--folio-ink)]">
                      Pressure Sensitivity Simulation
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPressureEnabled((v) => !v);
                        setActivePresetId(null);
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 ${
                        pressureEnabled
                          ? 'bg-[var(--folio-accent)] text-white'
                          : 'border border-[var(--folio-border)] text-[var(--folio-ink-muted)]'
                      }`}
                    >
                      {pressureEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="mb-2.5 grid grid-cols-2 gap-1">
                    {PRESSURE_MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setPressureMode(opt.id);
                          setPressureEnabled(opt.id !== 'constant');
                          setActivePresetId(null);
                        }}
                        title={opt.hint}
                        className={`rounded border px-2 py-1 text-left text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          pressureMode === opt.id
                            ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)]/10 text-[var(--folio-ink)]'
                            : 'border-[var(--folio-border)] text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <label className="flex flex-col gap-1">
                      <span className="flex items-center justify-between text-[var(--folio-ink-muted)]">
                        <span>Flex Gain</span>
                        <span className="font-mono-tabular text-[var(--folio-ink)]">{pressureSensitivity.toFixed(2)}×</span>
                      </span>
                      <input
                        type="range"
                        min={0.2}
                        max={2.0}
                        step={0.05}
                        value={pressureSensitivity}
                        onChange={(e) => {
                          setPressureSensitivity(Number(e.target.value));
                          setActivePresetId(null);
                        }}
                        className="accent-[var(--folio-accent)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="flex items-center justify-between text-[var(--folio-ink-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="h-3 w-3" /> Ink Flow
                        </span>
                        <span className="font-mono-tabular text-[var(--folio-ink)]">{Math.round(inkFlow * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.4}
                        max={1}
                        step={0.02}
                        value={inkFlow}
                        onChange={(e) => {
                          setInkFlow(Number(e.target.value));
                          setActivePresetId(null);
                        }}
                        className="accent-[var(--folio-accent)]"
                      />
                    </label>
                  </div>

                  <label className="mt-2 flex cursor-pointer items-center justify-between text-[11px] text-[var(--folio-ink-muted)]">
                    <span>Taper Entry &amp; Exit Tips</span>
                    <input
                      type="checkbox"
                      checked={taperEnds}
                      onChange={(e) => {
                        setTaperEnds(e.target.checked);
                        setActivePresetId(null);
                      }}
                      className="accent-[var(--folio-accent)]"
                    />
                  </label>
                </div>

                {/* Highlighter & Blend Modes */}
                <div className="mb-4 border-t border-[var(--folio-border)] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--folio-ink)]">Blend Mode &amp; Opacity</span>
                    <span className="font-mono-tabular text-[10px] text-[var(--folio-ink-muted)]">
                      {INK_BLEND_OPTIONS.find((b) => b.id === blendMode)?.label} · {Math.round(strokeOpacity * 100)}%
                    </span>
                  </div>
                  <div className="mb-2.5 flex flex-wrap gap-1">
                    {INK_BLEND_OPTIONS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        title={b.hint}
                        onClick={() => {
                          setBlendMode(b.id);
                          setActivePresetId(null);
                        }}
                        className={`rounded border px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          blendMode === b.id
                            ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                            : 'border-[var(--folio-border)] text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex flex-col gap-1 text-[11px]">
                    <span className="flex items-center justify-between text-[var(--folio-ink-muted)]">
                      <span>Stroke Opacity</span>
                      <span className="font-mono-tabular text-[var(--folio-ink)]">{Math.round(strokeOpacity * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.02}
                      value={strokeOpacity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setStrokeOpacity(val);
                        if (activeTool === 'highlighter') lastHighlighterOpacityRef.current = val;
                        else lastPenOpacityRef.current = val;
                        setActivePresetId(null);
                      }}
                      className="accent-[var(--folio-accent)]"
                    />
                  </label>
                </div>

                {/* Calligraphy Nib Geometry & Smoothing */}
                <div className="border-t border-[var(--folio-border)] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--folio-ink)]">Calligraphy Nib &amp; Smoothing</span>
                    <div className="flex items-center gap-1">
                      {[15, 35, 45, 60].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => {
                            setNibAngle(deg);
                            setActivePresetId(null);
                          }}
                          className={`rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] ${
                            nibAngle === deg
                              ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)]/10 text-[var(--folio-ink)]'
                              : 'border-[var(--folio-border)] text-[var(--folio-ink-muted)]'
                          }`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <label className="flex flex-col gap-1">
                      <span className="flex items-center justify-between text-[var(--folio-ink-muted)]">
                        <span>Nib Angle</span>
                        <span className="font-mono-tabular text-[var(--folio-ink)]">{nibAngle}°</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        step={1}
                        value={nibAngle}
                        onChange={(e) => {
                          setNibAngle(Number(e.target.value));
                          setActivePresetId(null);
                        }}
                        className="accent-[var(--folio-accent)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="flex items-center justify-between text-[var(--folio-ink-muted)]">
                        <span>Smoothing</span>
                        <span className="font-mono-tabular text-[var(--folio-ink)]">{Math.round(strokeSmoothing * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.05}
                        value={strokeSmoothing}
                        onChange={(e) => {
                          setStrokeSmoothing(Number(e.target.value));
                          setActivePresetId(null);
                        }}
                        className="accent-[var(--folio-accent)]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="h-5 w-px bg-[var(--folio-border)]" />

          <button
            type="button"
            onClick={() => setStraightLineMode((v) => !v)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${straightLineMode ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Straight-Line Assist (S or hold Shift)"
          >
            Line Assist
          </button>
          <button
            type="button"
            onClick={() => setGridSnap((v) => !v)}
            className={`rounded-md p-1.5 ${gridSnap ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Snap Drag & Resize to 12px Grid (N)"
          >
            <Grid3x3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowRuler((v) => !v)}
            className={`rounded-md p-1.5 ${showRuler ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Toggle On-Canvas Ruler (R)"
          >
            <Ruler className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowProtractor((v) => !v)}
            className={`rounded-md p-1.5 ${showProtractor ? 'bg-[var(--folio-accent)] text-white' : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'}`}
            title="Toggle Protractor (Shift+R)"
          >
            <Compass className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRecognizeHandwriting}
            className="rounded-md border border-[var(--folio-border)] px-2 py-1 text-[11px] font-medium text-[var(--folio-ink)] hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
            title="Convert Handwriting to Searchable Text"
          >
            Ink → Text
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLayersPopover((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                showLayersPopover
                  ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                  : 'border-[var(--folio-border)] text-[var(--folio-ink)] hover:bg-[var(--folio-surface-alt)]'
              }`}
              title="Inspect & Select Objects / Layers on Page"
            >
              <Layers className="h-3 w-3" />
              <span className="font-mono-tabular">{page.elements.length}</span>
            </button>
            {showLayersPopover && (
              <div className="absolute top-9 right-0 z-50 w-72 rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface)] p-2.5 text-xs shadow-xl">
                <div className="mb-2 flex items-center justify-between border-b border-[var(--folio-border)] pb-1.5">
                  <span className="font-semibold text-[var(--folio-ink)]">Objects on Sheet ({page.elements.length})</span>
                  <button
                    type="button"
                    onClick={() => setShowLayersPopover(false)}
                    className="rounded p-0.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {page.elements.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-[var(--folio-ink-muted)]">
                    No shapes, stickies, or blocks on this page yet.
                  </p>
                ) : (
                  <div className="max-h-64 space-y-1 overflow-y-auto">
                    {[...page.elements]
                      .sort((a, b) => b.zIndex - a.zIndex)
                      .map((el) => {
                        const isSel = selectedElementIds.includes(el.id);
                        const summary =
                          el.data?.text ||
                          el.data?.label ||
                          el.data?.title ||
                          el.data?.latex ||
                          el.data?.shapeKind ||
                          el.type;
                        return (
                          <div
                            key={el.id}
                            className={`flex items-center justify-between gap-2 rounded border px-2 py-1 ${
                              isSel
                                ? 'border-[var(--folio-accent)] bg-[var(--folio-surface-alt)]'
                                : 'border-transparent hover:bg-[var(--folio-surface-alt)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onToggleInlineTextEditing(false);
                                setActiveTool('select');
                                onSelectElements([el.id]);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="truncate text-[11px] font-medium text-[var(--folio-ink)]">
                                {String(summary).slice(0, 28)}
                              </div>
                              <div className="font-mono-tabular text-[10px] text-[var(--folio-ink-muted)]">
                                {el.type} · {Math.round(el.width)}×{Math.round(el.height)}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePage(page.id, (p) => ({
                                  ...p,
                                  elements: p.elements.map((item) =>
                                    item.id === el.id ? { ...item, locked: !item.locked } : item
                                  ),
                                }))
                              }
                              className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-bg)]"
                              title={el.locked ? 'Unlock Object' : 'Lock Object'}
                            >
                              {el.locked ? <Lock className="h-3 w-3 text-amber-600" /> : <Unlock className="h-3 w-3" />}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onToggleInlineTextEditing(false);
              if (!isInkTool(activeTool)) selectInkTool('fountain', 3.4);
              setShowCamToInk((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showCamToInk
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink)] hover:border-[var(--folio-accent)]'
            }`}
            title="Cam-to-Ink: Track real pen on paper via webcam & write directly on canvas (Shift+C)"
          >
            <Video className="h-3.5 w-3.5" />
            <span>Cam-to-Ink</span>
          </button>

          {onToggleReadingMode && (
            <button
              type="button"
              onClick={onToggleReadingMode}
              className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
              title="Clean Reading Mode"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}

          <div className="h-5 w-px bg-[var(--folio-border)]" />

          <button
            type="button"
            onClick={handleUndo}
            className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            title="Undo (Ctrl/Cmd+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            title="Redo (Ctrl/Cmd+Shift+Z)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      )}

      {/* Inline Rich Text Formatting Ribbon & Find/Replace inside Normal Page */}
      {!readingMode && inlineTextEditing && (
        <InlineTextToolbar
          page={page}
          pagesInNotebook={pagesInNotebook}
          editorRef={editorRef}
          showTips={showTipsDrawer}
          showFindReplace={showFindReplace}
          typewriterScroll={typewriterScroll}
          onToggleTypewriterScroll={() => setTypewriterScroll((v) => !v)}
          onToggleTips={() => setShowTipsDrawer((v) => !v)}
          onToggleFindReplace={() => setShowFindReplace((v) => !v)}
          onExecFormat={execInlineFormat}
          onSelectFont={handleSelectInlineFont}
          onUpdatePage={onUpdatePage}
          onSyncDocument={syncInlineDocumentToPage}
          onInsertHtml={handleInsertInlineHtml}
          onSendInkToEditor={handleSendInkToEditor}
          onNotify={onNotify}
        />
      )}

      {!readingMode && inlineTextEditing && showFindReplace && (
        <FindReplaceBar
          editorRef={editorRef}
          syncVersion={editorSyncVersion}
          onSyncDocument={syncInlineDocumentToPage}
          onClose={() => setShowFindReplace(false)}
          onNotify={onNotify}
        />
      )}

      {/* Contextual Selection Action Ribbon (only shown when strokes or elements selected) */}
      {!readingMode && (selectedElementIds.length > 0 || selectedStrokeIds.length > 0) && (() => {
        const selectedElements = page.elements.filter((e) => selectedElementIds.includes(e.id));
        const primaryEl = selectedElements[0];
        const anyLocked = selectedElements.some((e) => e.locked);
        const activeTextEl = selectedElements.find(
          (e) => e.type === 'text' || e.type === 'sticky' || e.type === 'diagram-node'
        );
        const updateSelectedStyle = (patch: Partial<CanvasElement['style']>) => {
          if (selectedElementIds.length === 0) return;
          pushUndo();
          onUpdatePage(page.id, (p) => ({
            ...p,
            elements: p.elements.map((el) =>
              selectedElementIds.includes(el.id) ? { ...el, style: { ...el.style, ...patch } } : el
            ),
          }));
        };
        const updateSelectedTextStyle = (patch: Partial<CanvasElement['style']>) => {
          if (!activeTextEl) return;
          onUpdatePage(page.id, (p) => ({
            ...p,
            elements: p.elements.map((el) =>
              selectedElementIds.includes(el.id) ? { ...el, style: { ...el.style, ...patch } } : el
            ),
          }));
        };

        return (
        <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--folio-border)] bg-[var(--folio-surface-alt)]/95 px-4 py-1.5 text-xs backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2 text-[var(--folio-ink-muted)]">
            <span className="font-mono-tabular font-medium text-[var(--folio-ink)]">
              {selectedElementIds.length} obj · {selectedStrokeIds.length} ink
              {primaryEl ? ` (${Math.round(primaryEl.width)}×${Math.round(primaryEl.height)})` : ''}
            </span>
            {primaryEl && (
              <>
                <div className="h-4 w-px bg-[var(--folio-border)]" />
                <div className="flex items-center gap-1" title="Element Fill Color">
                  {[
                    { c: 'transparent', lbl: 'No Fill' },
                    { c: '#FFFFFF', lbl: 'White' },
                    { c: '#FAF6EE', lbl: 'Warm Ivory' },
                    { c: '#EFF6FF', lbl: 'Cobalt Tint' },
                    { c: '#FEF3C7', lbl: 'Amber Tint' },
                    { c: '#ECFDF5', lbl: 'Sage Tint' },
                  ].map((fc) => (
                    <button
                      key={fc.c}
                      type="button"
                      onClick={() => updateSelectedStyle({ fillColor: fc.c })}
                      className={`h-3.5 w-3.5 rounded-xs border ${
                        primaryEl.style.fillColor === fc.c ? 'ring-1.5 ring-[var(--folio-accent)]' : 'border-black/25'
                      }`}
                      style={{
                        backgroundColor: fc.c === 'transparent' ? '#FFFFFF' : fc.c,
                        backgroundImage:
                          fc.c === 'transparent'
                            ? 'linear-gradient(135deg, transparent 44%, #DC2626 48%, #DC2626 52%, transparent 56%)'
                            : undefined,
                      }}
                      title={`Fill: ${fc.lbl}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => updateSelectedStyle({ dashed: !primaryEl.style.dashed })}
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 ${
                    primaryEl.style.dashed
                      ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                      : 'border-[var(--folio-border)] bg-[var(--folio-surface)] hover:bg-[var(--folio-bg)]'
                  }`}
                  title="Toggle Dashed Border"
                >
                  Dashed
                </button>
                <select
                  value={primaryEl.style.strokeWidth ?? 1}
                  onChange={(e) => updateSelectedStyle({ strokeWidth: Number(e.target.value) })}
                  aria-label="Border width"
                  className="h-6 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1 font-mono-tabular text-[10px] text-[var(--folio-ink)] outline-none"
                  title="Border Width"
                >
                  {[0, 1, 1.5, 2, 3.5, 5].map((bw) => (
                    <option key={bw} value={bw}>
                      {bw}px
                    </option>
                  ))}
                </select>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={primaryEl.style.opacity ?? 1}
                  onChange={(e) => updateSelectedStyle({ opacity: Number(e.target.value) })}
                  className="w-14 accent-[var(--folio-accent)]"
                  title={`Object Opacity: ${Math.round((primaryEl.style.opacity ?? 1) * 100)}%`}
                />
              </>
            )}
            {activeTextEl && (
              <>
                <div className="h-4 w-px bg-[var(--folio-border)]" />
                <select
                  value={activeTextEl.style.fontFamily || 'serif'}
                  onChange={(e) => updateSelectedTextStyle({ fontFamily: e.target.value as FontFamilyId })}
                  aria-label="Text block font"
                  className="h-6 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 text-[11px] text-[var(--folio-ink)] outline-none"
                  style={{ fontFamily: getFontCssFamily(activeTextEl.style.fontFamily) }}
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
                <div className="flex items-center rounded border border-[var(--folio-border)] bg-[var(--folio-surface)]">
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedTextStyle({
                        fontSize: Math.max(8, (activeTextEl.style.fontSize || 15) - 2),
                      })
                    }
                    className="h-6 px-1 font-mono-tabular text-[10px] font-semibold text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
                    title="Decrease text size"
                  >
                    A-
                  </button>
                  <select
                    value={activeTextEl.style.fontSize || 15}
                    onChange={(e) => updateSelectedTextStyle({ fontSize: Number(e.target.value) })}
                    aria-label="Text block size"
                    className="h-6 border-x border-[var(--folio-border)] bg-transparent px-1 font-mono-tabular text-[11px] text-[var(--folio-ink)] outline-none"
                  >
                    {![8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 60, 72, 96].includes(
                      activeTextEl.style.fontSize || 15
                    ) && <option value={activeTextEl.style.fontSize}>{activeTextEl.style.fontSize}px</option>}
                    {[8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 60, 72, 96].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}px
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedTextStyle({
                        fontSize: Math.min(120, (activeTextEl.style.fontSize || 15) + 2),
                      })
                    }
                    className="h-6 px-1 font-mono-tabular text-[10px] font-semibold text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]"
                    title="Increase text size"
                  >
                    A+
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedTextStyle({
                      fontWeight: activeTextEl.style.fontWeight === 'bold' ? 'normal' : 'bold',
                    })
                  }
                  className={`rounded p-1 ${activeTextEl.style.fontWeight === 'bold' ? 'bg-[var(--folio-accent)] text-white' : 'hover:bg-[var(--folio-surface)]'}`}
                  title="Bold"
                >
                  <Bold className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedTextStyle({
                      fontStyle: activeTextEl.style.fontStyle === 'italic' ? 'normal' : 'italic',
                    })
                  }
                  className={`rounded p-1 ${activeTextEl.style.fontStyle === 'italic' ? 'bg-[var(--folio-accent)] text-white' : 'hover:bg-[var(--folio-surface)]'}`}
                  title="Italic"
                >
                  <Italic className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedTextStyle({
                      textDecoration: activeTextEl.style.textDecoration === 'underline' ? 'none' : 'underline',
                    })
                  }
                  className={`rounded p-1 ${activeTextEl.style.textDecoration === 'underline' ? 'bg-[var(--folio-accent)] text-white' : 'hover:bg-[var(--folio-surface)]'}`}
                  title="Underline"
                >
                  <Underline className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedStrokeIds.length > 0 && (
              <>
                <div className="flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5">
                  {['#141412', '#1E3A8A', '#9A3412', '#14532D', '#F59E0B'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleRecolorSelectedStrokes(c)}
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: c }}
                      title={`Recolor selected strokes ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleScaleSelectedStrokes(0.9)}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-1 font-mono-tabular text-[10px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                  title="Scale selected ink 90%"
                >
                  -10%
                </button>
                <button
                  type="button"
                  onClick={() => handleScaleSelectedStrokes(1.1)}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-1 font-mono-tabular text-[10px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                  title="Scale selected ink 110%"
                >
                  +10%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushUndo();
                    onUpdatePage(page.id, (p) => ({
                      ...p,
                      strokes: p.strokes.map((s) =>
                        selectedStrokeIds.includes(s.id)
                          ? {
                              ...s,
                              color: strokeColor,
                              opacity: strokeOpacity,
                              smoothing: strokeSmoothing,
                              pressureEnabled,
                              pressureMode,
                              pressureSensitivity,
                              blendMode,
                              nibAngle,
                              taperEnds,
                              inkFlow,
                              presetId: activePresetId || undefined,
                            }
                          : s
                      ),
                    }));
                  }}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                  title="Apply current Ink Effects settings to selected strokes"
                >
                  Apply Ink Effects
                </button>
                <button
                  type="button"
                  onClick={handleConvertSelectionToTextBlock}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                >
                  Convert Ink to Text Box
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                const selectedTexts = page.elements
                  .filter((e) => selectedElementIds.includes(e.id))
                  .map((e) => e.data?.text || e.data?.label || e.data?.latex || '')
                  .filter(Boolean)
                  .join('\n');
                const front = selectedTexts ? selectedTexts.slice(0, 120) : page.title;
                onCreateFlashcardFromSelection(front, page.handwritingText || selectedTexts || 'Add answer...');
              }}
              className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3 w-3" />
              Create Flashcard
            </button>
            <button
              type="button"
              onClick={handleDuplicateSelection}
              className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
            >
              <Copy className="h-3 w-3" /> Duplicate
            </button>
            <button
              type="button"
              onClick={handleFlipHorizontalSelection}
              className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
              title="Flip Horizontally"
            >
              <FlipHorizontal className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleGroupSelection}
              className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
            >
              <Layers className="h-3 w-3" /> Group
            </button>
            {selectedElementIds.length >= 1 && (
              <>
                <button
                  type="button"
                  onClick={handleBringForwardEl}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Bring Forward"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleSendBackwardEl}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Send Backward"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate15El}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Rotate +15°"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                {primaryEl && primaryEl.rotation !== 0 && (
                  <button
                    type="button"
                    onClick={handleResetRotationEl}
                    className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 font-mono-tabular text-[10px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                    title="Reset Rotation to 0°"
                  >
                    0°
                  </button>
                )}
              </>
            )}
            {selectedElementIds.length >= 2 && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={handleAlignLeft}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Align Left"
                >
                  <AlignLeftIcon className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleAlignCenter}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Align Center"
                >
                  <AlignCenter className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleAlignRight}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Align Right"
                >
                  <AlignRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleAlignTop}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Align Top"
                >
                  <AlignStartVertical className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleAlignMiddle}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Align Middle"
                >
                  <AlignCenterVertical className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleAlignBottom}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Align Bottom"
                >
                  <AlignEndVertical className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMatchSize('width')}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 font-mono-tabular text-[10px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                  title="Match First Object Width"
                >
                  =W
                </button>
                <button
                  type="button"
                  onClick={() => handleMatchSize('height')}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 font-mono-tabular text-[10px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
                  title="Match First Object Height"
                >
                  =H
                </button>
              </div>
            )}
            {selectedElementIds.length >= 3 && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={handleDistributeHorizontally}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Distribute Horizontally"
                >
                  <AlignHorizontalDistributeCenter className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={handleDistributeVertically}
                  className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1 hover:bg-[var(--folio-bg)]"
                  title="Distribute Vertically"
                >
                  <AlignVerticalDistributeCenter className="h-3 w-3" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleExportSelectionPng}
              className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
              title="Export Selected Elements/Ink as Transparent PNG"
            >
              <Download className="h-3 w-3" /> PNG
            </button>
            <button
              type="button"
              onClick={handleToggleLock}
              className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
            >
              {anyLocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />} {anyLocked ? 'Unlock' : 'Lock'}
            </button>
            <button
              type="button"
              onClick={() => {
                const els = page.elements.filter((e) => selectedElementIds.includes(e.id));
                const strs = page.strokes.filter((s) => selectedStrokeIds.includes(s.id));
                onSaveReusableComponent(`Component (${els.length + strs.length})`, els, strs);
              }}
              className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-1 text-[11px] hover:bg-[var(--folio-bg)] whitespace-nowrap shrink-0"
            >
              Save Component
            </button>
            <button
              type="button"
              onClick={handleDeleteSelection}
              className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
        </div>
        );
      })()}

      {recognizedBanner && (
        <div className="z-20 flex items-center justify-between border-b border-[var(--folio-border)] bg-[var(--folio-surface)] px-4 py-1.5 text-xs">
          <div className="truncate">
            <span className="font-medium text-[var(--folio-accent)]">Recognized Handwriting: </span>
            <span className="font-mono-tabular text-[var(--folio-ink)]">{recognizedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecognizedBanner(null)}
            className="text-[11px] text-[var(--folio-ink-muted)] hover:underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Scrollable Desk Viewport + Optional Formatting Tips Drawer */}
      <div className="flex flex-1 overflow-hidden">
        <div ref={deskScrollRef} className="relative flex flex-1 overflow-auto p-6 md:p-10">
          {comparePage ? (
            <div className="mx-auto grid w-full max-w-[1460px] grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="flex flex-col items-center">
                <div className="mb-2 flex w-full max-w-[794px] items-center justify-between text-xs text-[var(--folio-ink-muted)]">
                  <span>Active Sheet · {page.title}</span>
                </div>
                {renderCanvasContent(page, false)}
              </div>
              <div className="flex flex-col items-center border-l border-[var(--folio-border)] pl-4">
                <div className="mb-2 flex w-full max-w-[680px] items-center justify-between text-xs text-[var(--folio-ink-muted)]">
                  <span>Reference View · {comparePage.title}</span>
                  <button
                    type="button"
                    onClick={onCloseCompare}
                    className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-0.5 text-[11px] hover:bg-[var(--folio-surface-alt)]"
                  >
                    Close Split
                  </button>
                </div>
                {renderCanvasContent(comparePage, true)}
              </div>
            </div>
          ) : page.continuousScroll ? (
            <div className="mx-auto flex min-w-fit flex-col items-center gap-10 pb-20">
              {pagesInNotebook.map((pg) => (
                <div key={pg.id} className="flex flex-col items-center">
                  <div className="mb-2 flex w-full items-center justify-between text-xs text-[var(--folio-ink-muted)]">
                    <span>
                      Page {String(pg.pageNumber).padStart(2, '0')} · {pg.title}
                    </span>
                    {pg.id !== page.id && (
                      <button
                        type="button"
                        onClick={() => onSelectPage(pg.id)}
                        className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-2 py-0.5 text-[11px] hover:bg-[var(--folio-surface-alt)]"
                      >
                        Edit This Page
                      </button>
                    )}
                  </div>
                  {renderCanvasContent(pg, pg.id !== page.id)}
                </div>
              ))}
            </div>
          ) : (
            <div className="mx-auto flex min-w-fit flex-col items-center pb-16">{renderCanvasContent(page, false)}</div>
          )}
        </div>

        {!readingMode && inlineTextEditing && showTipsDrawer && (
          <FormattingTipsDrawer
            activeFont={page.documentFont || 'serif'}
            onSelectFont={handleSelectInlineFont}
            onInsertSnippet={handleInsertInlineHtml}
            onApplyCommand={(cmd, val) => {
              if (cmd === 'wikilink') handleInsertInlineHtml('[[Related Page]] ');
              else execInlineFormat(cmd, val);
            }}
            onClose={() => setShowTipsDrawer(false)}
          />
        )}
      </div>

      {/* Bottom Floating Page Navigation, Quick Sheet Controls, Word Goal & Zoom Bar */}
      {(() => {
        const wc = (page.documentText || '').trim() ? (page.documentText || '').trim().split(/\s+/).length : 0;
        const wordGoal = page.wordGoal || 0;
        return (
          <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--folio-border)] bg-[var(--folio-surface)]/92 px-4 py-1.5 text-xs backdrop-blur-md">
            <div className="flex items-center gap-1.5">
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
                className="ml-1 inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3" /> Add Page
              </button>
              {onDuplicatePage && (
                <button
                  type="button"
                  onClick={() => onDuplicatePage(page.id)}
                  className="rounded border border-[var(--folio-border)] p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
                  title="Duplicate Current Page (Ctrl/Cmd+Shift+D)"
                >
                  <Copy className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !page.bookmarked;
                  onUpdatePage(page.id, (p) => ({
                    ...p,
                    bookmarked: next,
                    bookmarkLabel: next ? p.bookmarkLabel || 'Bookmarked' : undefined,
                  }));
                  onNotify?.(next ? 'Bookmarked current page' : 'Removed bookmark');
                }}
                className={`rounded border p-1 transition-colors ${
                  page.bookmarked
                    ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                    : 'border-[var(--folio-border)] text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'
                }`}
                title="Bookmark Page"
              >
                <Bookmark className="h-3 w-3" />
              </button>
            </div>

            <div className="hidden items-center gap-2 text-[11px] text-[var(--folio-ink-muted)] lg:flex">
              <select
                value={page.template}
                onChange={(e) => onUpdatePage(page.id, (p) => ({ ...p, template: e.target.value as PaperTemplate }))}
                aria-label="Quick paper template"
                className="h-6 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-1.5 text-[11px] text-[var(--folio-ink)] outline-none"
              >
                {QUICK_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1">
                {QUICK_PAPER_COLORS.map((pc) => (
                  <button
                    key={pc.hex}
                    type="button"
                    onClick={() => onUpdatePage(page.id, (p) => ({ ...p, paperColor: pc.hex }))}
                    className={`h-3.5 w-3.5 rounded-full border ${
                      page.paperColor.toLowerCase() === pc.hex.toLowerCase()
                        ? 'ring-2 ring-[var(--folio-accent)] ring-offset-1'
                        : 'border-black/20'
                    }`}
                    style={{ backgroundColor: pc.hex }}
                    title={`Paper: ${pc.label}`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdatePage(page.id, (p) => ({
                    ...p,
                    orientation: p.orientation === 'portrait' ? 'landscape' : 'portrait',
                  }))
                }
                className="rounded border border-[var(--folio-border)] px-1.5 py-0.5 text-[10px] capitalize hover:bg-[var(--folio-surface-alt)]"
                title="Toggle Portrait / Landscape"
              >
                {page.orientation}
              </button>

              <button
                type="button"
                onClick={() => {
                  const cycle = [24, 48, 72];
                  const idx = cycle.indexOf(page.margins);
                  const nextMargin = cycle[(idx + 1) % cycle.length];
                  onUpdatePage(page.id, (p) => ({ ...p, margins: nextMargin }));
                }}
                className="rounded border border-[var(--folio-border)] px-1.5 py-0.5 font-mono-tabular text-[10px] hover:bg-[var(--folio-surface-alt)]"
                title="Cycle Page Margins (24px / 48px / 72px)"
              >
                M:{page.margins}px
              </button>

              <button
                type="button"
                onClick={() => onUpdatePage(page.id, (p) => ({ ...p, showPageNumber: !p.showPageNumber }))}
                className={`rounded border p-1 ${
                  page.showPageNumber
                    ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)]/10 text-[var(--folio-ink)]'
                    : 'border-[var(--folio-border)] text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'
                }`}
                title="Toggle Printed Page Number"
              >
                <Hash className="h-2.5 w-2.5" />
              </button>

              {page.strokes.length > 0 && (
                <button
                  type="button"
                  onClick={handleInvertInkContrast}
                  className="rounded border border-[var(--folio-border)] p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] hover:text-[var(--folio-ink)]"
                  title="Invert Dark/Light Ink for Paper Contrast"
                >
                  <Contrast className="h-2.5 w-2.5" />
                </button>
              )}

              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{page.strokes.length} strokes</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  const cycle = [0, 250, 500, 1000];
                  const idx = cycle.indexOf(wordGoal);
                  const nextGoal = cycle[(idx + 1) % cycle.length];
                  onUpdatePage(page.id, (p) => ({ ...p, wordGoal: nextGoal || undefined }));
                }}
                className="font-mono-tabular hover:text-[var(--folio-ink)]"
                title="Click to cycle page Word Count Goal (Off / 250 / 500 / 1000)"
              >
                {wc} words{wordGoal > 0 ? ` / ${wordGoal}` : ''}
              </button>
              {wc > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono-tabular" title="Estimated Reading Time">
                  <Clock className="h-2.5 w-2.5" />~{Math.max(1, Math.ceil(wc / 200))}m
                </span>
              )}

              <div className="relative flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowQuickTagInput((v) => !v)}
                  className="inline-flex items-center gap-0.5 rounded border border-[var(--folio-border)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--folio-surface-alt)]"
                  title="Add Tag to Current Page"
                >
                  <Tag className="h-2.5 w-2.5" />
                  <span>{page.tags.length > 0 ? `${page.tags.length}` : '+Tag'}</span>
                </button>
                {showQuickTagInput && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = quickTagInput.trim().replace(/^#/, '');
                      if (clean && !page.tags.includes(clean)) {
                        onUpdatePage(page.id, (p) => ({ ...p, tags: [...p.tags, clean] }));
                        onNotify?.(`Tagged #${clean}`);
                      }
                      setQuickTagInput('');
                      setShowQuickTagInput(false);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      autoFocus
                      value={quickTagInput}
                      onChange={(e) => setQuickTagInput(e.target.value)}
                      placeholder="tag..."
                      className="w-20 rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] px-1.5 py-0.5 text-[10px] outline-none"
                    />
                  </form>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportPagePng}
                className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
                title="Export Page Snapshot as PNG"
              >
                <Camera className="h-3 w-3" />
                <span>PNG</span>
              </button>

              {page.strokes.length > 0 && (
                confirmClearInk ? (
                  <button
                    type="button"
                    onClick={() => {
                      pushUndo();
                      onUpdatePage(page.id, (p) => ({ ...p, strokes: [] }));
                      setConfirmClearInk(false);
                      onNotify?.('Cleared all ink strokes on page');
                    }}
                    onMouseLeave={() => setConfirmClearInk(false)}
                    className="rounded border border-red-300 bg-red-600 px-2 py-0.5 text-[11px] font-medium text-white whitespace-nowrap shrink-0"
                  >
                    Confirm Clear Ink
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearInk(true)}
                    className="rounded border border-[var(--folio-border)] px-2 py-0.5 text-[11px] text-[var(--folio-ink-muted)] hover:border-red-300 hover:text-red-600 whitespace-nowrap shrink-0"
                    title="Clear All Ink Strokes on Page"
                  >
                    Clear Ink
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => {
                  const desk = deskScrollRef.current;
                  if (!desk) return;
                  const fitW = Math.max(0.4, Math.min(2.0, Number(((desk.clientWidth - 72) / dims.width).toFixed(2))));
                  setZoom(fitW);
                  setPanOffset({ x: 0, y: 0 });
                }}
                className="rounded border border-[var(--folio-border)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
                title="Zoom to Fit Sheet Width"
              >
                Fit W
              </button>
              <button
                type="button"
                onClick={() => {
                  const desk = deskScrollRef.current;
                  if (!desk) return;
                  const fitW = (desk.clientWidth - 72) / dims.width;
                  const fitH = (desk.clientHeight - 72) / dims.height;
                  setZoom(Math.max(0.4, Math.min(2.0, Number(Math.min(fitW, fitH).toFixed(2)))));
                  setPanOffset({ x: 0, y: 0 });
                }}
                className="rounded border border-[var(--folio-border)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
                title="Zoom to Fit Entire Page"
              >
                Fit Page
              </button>

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPanOffset({ x: 0, y: 0 });
                }}
                className="font-mono-tabular w-12 text-center text-[11px] text-[var(--folio-ink)] hover:underline"
                title="Reset zoom and pan (0)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
                className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })()}

      {showCamToInk && (
        <CamToInkPanel
          dims={dims}
          strokeColor={strokeColor}
          hasCamStrokes={page.strokes.length > 0}
          onClose={() => {
            setShowCamToInk(false);
            setCamCursor(null);
            redrawInkLayer([]);
          }}
          onCursorUpdate={setCamCursor}
          onStreamPoints={(pts) => {
            redrawInkLayer(pts);
          }}
          onCommitStroke={(pts) => {
            if (pts.length < 2) {
              redrawInkLayer([]);
              return;
            }
            pushUndo();
            const toolToUse: InkTool = isInkTool(activeTool) ? activeTool : 'fountain';
            const newStroke: Stroke = {
              id: `str_cam_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              tool: toolToUse,
              color: strokeColor,
              width: strokeWidth,
              opacity: strokeOpacity,
              smoothing: Math.max(0.55, strokeSmoothing),
              pressureEnabled: true,
              tiltEnabled: false,
              points: pts,
              zIndex: page.strokes.length + 1,
              blendMode: toolToUse === 'highlighter' ? blendMode : blendMode !== 'source-over' ? blendMode : undefined,
              pressureMode,
              pressureSensitivity,
              nibAngle,
              taperEnds,
              inkFlow,
              presetId: activePresetId || undefined,
            };
            onUpdatePage(
              page.id,
              (p) => ({
                ...p,
                strokes: [...p.strokes, newStroke],
              }),
              false
            );
            redrawInkLayer([]);
          }}
          onUndoLastStroke={handleUndo}
          onSmoothRecentStrokes={() => {
            const targetStrokes = page.strokes.filter((s) => s.id.startsWith('str_cam_'));
            const pool = targetStrokes.length > 0 ? targetStrokes : page.strokes;
            if (pool.length === 0) return;
            pushUndo();
            const smoothPts = (pts: InkPoint[]): InkPoint[] => {
              if (pts.length < 4) return pts;
              let curr = pts;
              for (let pass = 0; pass < 2; pass++) {
                const next: InkPoint[] = [curr[0]];
                for (let i = 0; i < curr.length - 1; i++) {
                  const a = curr[i];
                  const b = curr[i + 1];
                  next.push({
                    x: a.x * 0.75 + b.x * 0.25,
                    y: a.y * 0.75 + b.y * 0.25,
                    p: (a.p ?? 0.6) * 0.75 + (b.p ?? 0.6) * 0.25,
                    t: a.t,
                  });
                  next.push({
                    x: a.x * 0.25 + b.x * 0.75,
                    y: a.y * 0.25 + b.y * 0.75,
                    p: (a.p ?? 0.6) * 0.25 + (b.p ?? 0.6) * 0.75,
                    t: b.t,
                  });
                }
                next.push(curr[curr.length - 1]);
                curr = next;
              }
              return curr;
            };
            const poolIds = new Set(pool.map((s) => s.id));
            onUpdatePage(
              page.id,
              (p) => ({
                ...p,
                strokes: p.strokes.map((s) =>
                  poolIds.has(s.id) ? { ...s, points: smoothPts(s.points), smoothing: 0.85 } : s
                ),
              }),
              false
            );
            onNotify?.(`Smoothed ${pool.length} camera ink stroke${pool.length > 1 ? 's' : ''}`);
          }}
          onRecognizeCamInk={async () => {
            if (page.strokes.length === 0) return null;
            const recognized = recognizeHandwritingStrokes(page.strokes);
            if (recognized) {
              onUpdatePage(page.id, (p) => ({ ...p, handwritingText: recognized }), false);
            }
            return {
              transcribedText: recognized,
              detectedKind: 'handwriting',
              summary: 'Recognized locally offline',
            };
          }}
          onInsertRecognizedText={(text) => {
            const clean = text.trim();
            if (!clean) return;
            pushUndo();
            const htmlLines = clean
              .split('\n')
              .filter(Boolean)
              .map((line) => `<p>${escapeHtmlText(line)}</p>`)
              .join('');
            onUpdatePage(
              page.id,
              (p) => ({
                ...p,
                documentHtml: `${p.documentHtml || ''}${htmlLines}`,
                documentText: [p.documentText || '', clean].filter(Boolean).join('\n'),
              }),
              false
            );
            onToggleInlineTextEditing(true);
            setEditorSyncVersion((v) => v + 1);
            onNotify?.('Inserted recognized camera handwriting into page text');
          }}
          onNotify={onNotify}
        />
      )}

      {showSignatureModal && (
        <SignatureModal
          onClose={() => setShowSignatureModal(false)}
          onSave={(sigStrokes, w, h) => {
            pushUndo();
            const el: CanvasElement = {
              id: `el_${Date.now()}`,
              type: 'signature',
              x: 120,
              y: dims.height - 180,
              width: w,
              height: h,
              rotation: 0,
              zIndex: page.elements.length + 1,
              style: { strokeColor: '#141412', fillColor: 'transparent', strokeWidth: 2, opacity: 1 },
              data: { strokes: sigStrokes },
            };
            onUpdatePage(page.id, (p) => ({ ...p, elements: [...p.elements, el] }));
            onSelectElements([el.id]);
            setShowSignatureModal(false);
          }}
        />
      )}
    </div>
  );
};

function createBlockElement(
  tool: StudioTool,
  x: number,
  y: number,
  color: string,
  zIndex: number
): CanvasElement {
  const id = `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  if (tool === 'sticky') {
    return {
      id,
      type: 'sticky',
      x,
      y,
      width: 220,
      height: 140,
      rotation: 0,
      zIndex,
      style: { strokeColor: '#D6CEBE', fillColor: '#F7F1E3', strokeWidth: 1, opacity: 1, fontSize: 13, fontFamily: 'sans', textColor: '#1C1917' },
      data: { text: 'Margin note...' },
    };
  }
  if (tool === 'diagram-node') {
    return {
      id,
      type: 'diagram-node',
      x,
      y,
      width: 190,
      height: 74,
      rotation: 0,
      zIndex,
      style: { strokeColor: color, fillColor: '#F9F8F6', strokeWidth: 1.5, opacity: 1, fontSize: 13, fontFamily: 'sans', textColor: '#141412' },
      data: { label: 'Concept Node', shape: 'rect' },
    };
  }
  if (tool === 'checklist') {
    return {
      id,
      type: 'checklist',
      x,
      y,
      width: 260,
      height: 150,
      rotation: 0,
      zIndex,
      style: { strokeColor: '#D6D3CD', fillColor: '#FFFFFF', strokeWidth: 1, opacity: 1, fontSize: 13, fontFamily: 'sans', textColor: '#141412' },
      data: {
        title: 'Checklist',
        items: [
          { id: 'i1', text: 'First action item', done: false },
          { id: 'i2', text: 'Second action item', done: false },
        ],
      },
    };
  }
  if (tool === 'table') {
    return {
      id,
      type: 'table',
      x,
      y,
      width: 340,
      height: 130,
      rotation: 0,
      zIndex,
      style: { strokeColor: '#D6D3CD', fillColor: '#FFFFFF', strokeWidth: 1, opacity: 1, fontSize: 12, fontFamily: 'sans', textColor: '#141412' },
      data: {
        rows: [
          ['Parameter', 'Value', 'Unit'],
          ['Sample A', '12.4', 'mm'],
          ['Sample B', '18.7', 'mm'],
        ],
      },
    };
  }
  if (tool === 'code') {
    return {
      id,
      type: 'code',
      x,
      y,
      width: 340,
      height: 120,
      rotation: 0,
      zIndex,
      style: { strokeColor: '#27272A', fillColor: '#18181B', strokeWidth: 1, opacity: 1, fontSize: 12, fontFamily: 'mono', textColor: '#F4F4F5' },
      data: { code: 'function entropy(probs: number[]) {\n  return -probs.reduce((s, p) => s + p * Math.log(p), 0);\n}' },
    };
  }
  return {
    id,
    type: 'equation',
    x,
    y,
    width: 300,
    height: 76,
    rotation: 0,
    zIndex,
    style: { strokeColor: '#D6D3CD', fillColor: '#F9F8F6', strokeWidth: 1, opacity: 1, fontSize: 15, fontFamily: 'mono', textColor: '#141412' },
    data: { latex: '∇ · E = ρ / ε₀' },
  };
}

interface ElementRendererProps {
  element: CanvasElement;
  isEditing: boolean;
  onNavigateWikilink: (title: string) => void;
  onUpdateData: (data: Record<string, any>) => void;
  onFinishEdit: () => void;
}

const ElementRenderer: React.FC<ElementRendererProps> = ({
  element,
  isEditing,
  onNavigateWikilink,
  onUpdateData,
  onFinishEdit,
}) => {
  const renderRichText = (txt: string) => {
    const parts = txt.split(/(\[\[[^\]]+\]\])/g);
    return parts.map((part, idx) => {
      if (part.startsWith('[[') && part.endsWith(']]')) {
        const target = part.slice(2, -2);
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigateWikilink(target);
            }}
            className="font-medium text-[#1E3A8A] underline decoration-[#1E3A8A]/40 underline-offset-2 hover:decoration-[#1E3A8A]"
          >
            {target}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  if (element.type === 'shape' || element.type === 'arrow' || element.type === 'connector') {
    const kind = element.data?.shapeKind || 'rectangle';
    const w = element.width;
    const h = element.height;
    const dash = element.style.dashed ? '6 4' : undefined;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full overflow-visible">
        {kind === 'circle' || kind === 'ellipse' ? (
          <ellipse
            cx={w / 2}
            cy={h / 2}
            rx={Math.max(2, w / 2 - 2)}
            ry={Math.max(2, h / 2 - 2)}
            fill={element.style.fillColor || 'transparent'}
            stroke={element.style.strokeColor}
            strokeWidth={element.style.strokeWidth}
            strokeDasharray={dash}
          />
        ) : kind === 'triangle' ? (
          <polygon
            points={`${w / 2},2 ${w - 2},${h - 2} 2,${h - 2}`}
            fill={element.style.fillColor || 'transparent'}
            stroke={element.style.strokeColor}
            strokeWidth={element.style.strokeWidth}
            strokeDasharray={dash}
          />
        ) : kind === 'line' ? (
          <line
            x1={element.data?.relX1 ?? 0}
            y1={element.data?.relY1 ?? h / 2}
            x2={element.data?.relX2 ?? w}
            y2={element.data?.relY2 ?? h / 2}
            stroke={element.style.strokeColor}
            strokeWidth={element.style.strokeWidth}
            strokeDasharray={dash}
            strokeLinecap="round"
          />
        ) : kind === 'arrow' || kind === 'connector' ? (
          <g>
            <defs>
              <marker id={`ah_${element.id}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill={element.style.strokeColor} />
              </marker>
            </defs>
            <line
              x1={element.data?.relX1 ?? 0}
              y1={element.data?.relY1 ?? h / 2}
              x2={element.data?.relX2 ?? w - 6}
              y2={element.data?.relY2 ?? h / 2}
              stroke={element.style.strokeColor}
              strokeWidth={element.style.strokeWidth}
              strokeDasharray={element.style.dashed || kind === 'connector' ? '5 4' : undefined}
              markerEnd={`url(#ah_${element.id})`}
            />
          </g>
        ) : (
          <rect
            x={1}
            y={1}
            width={Math.max(4, w - 2)}
            height={Math.max(4, h - 2)}
            rx={2}
            fill={element.style.fillColor || 'transparent'}
            stroke={element.style.strokeColor}
            strokeWidth={element.style.strokeWidth}
            strokeDasharray={dash}
          />
        )}
      </svg>
    );
  }

  if (element.type === 'image') {
    return (
      <figure className="flex h-full w-full flex-col overflow-hidden border border-black/10 bg-white">
        <img
          src={element.data?.src}
          alt={element.data?.caption || 'Notebook media'}
          referrerPolicy="no-referrer"
          className="h-full w-full flex-1 object-contain"
        />
        {element.data?.caption && (
          <figcaption className="border-t border-black/10 bg-white/95 px-2 py-1 text-[10px] text-neutral-600">
            {element.data.caption}
          </figcaption>
        )}
      </figure>
    );
  }

  if (element.type === 'signature' && Array.isArray(element.data?.strokes)) {
    return (
      <svg viewBox={`0 0 ${element.width} ${element.height}`} className="h-full w-full">
        {element.data.strokes.map((s: { x: number; y: number }[], idx: number) => (
          <polyline
            key={idx}
            fill="none"
            stroke={element.style.strokeColor || '#141412'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={s.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        ))}
      </svg>
    );
  }

  if (element.type === 'stamp') {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-sm border-2 font-mono-tabular text-xs font-semibold tracking-wider"
        style={{ borderColor: element.style.strokeColor, color: element.style.textColor }}
      >
        {isEditing ? (
          <input
            autoFocus
            value={element.data?.label || ''}
            onChange={(e) => onUpdateData({ label: e.target.value })}
            onBlur={onFinishEdit}
            className="w-full bg-transparent text-center outline-none"
          />
        ) : (
          element.data?.label || 'ARCHIVED'
        )}
      </div>
    );
  }

  if (element.type === 'checklist') {
    const items: { id: string; text: string; done: boolean }[] = element.data?.items || [];
    return (
      <div className="h-full w-full overflow-auto rounded-md border border-black/15 bg-white p-3 text-neutral-900 shadow-xs">
        <div className="mb-2 border-b border-black/10 pb-1 text-xs font-semibold">{element.data?.title || 'Checklist'}</div>
        <div className="space-y-1.5">
          {items.map((item) => (
            <label key={item.id} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  onUpdateData({
                    items: items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)),
                  })
                }
                className="h-3.5 w-3.5 accent-[#1E3A8A]"
              />
              <span className={item.done ? 'line-through opacity-50' : ''}>{item.text}</span>
            </label>
          ))}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdateData({
                items: [...items, { id: `ci_${Date.now()}`, text: `Item ${items.length + 1}`, done: false }],
              });
            }}
            className="mt-1 text-[11px] font-medium text-[#1E3A8A] hover:underline"
          >
            + Add item
          </button>
        </div>
      </div>
    );
  }

  if (element.type === 'table') {
    const rows: string[][] = element.data?.rows || [['Col 1', 'Col 2']];
    return (
      <div className="h-full w-full overflow-auto rounded border border-black/15 bg-white text-xs text-neutral-900">
        <table className="w-full border-collapse">
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx} className={rIdx === 0 ? 'bg-neutral-100 font-semibold' : 'border-t border-black/10'}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="border-r border-black/10 px-2 py-1 last:border-r-0">
                    {isEditing ? (
                      <input
                        value={cell}
                        onChange={(e) => {
                          const next = rows.map((r, ri) =>
                            ri === rIdx ? r.map((c, ci) => (ci === cIdx ? e.target.value : c)) : r
                          );
                          onUpdateData({ rows: next });
                        }}
                        className="w-full bg-transparent outline-none"
                      />
                    ) : (
                      cell
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (element.type === 'code') {
    return (
      <div className="h-full w-full overflow-auto rounded-md border border-zinc-700 bg-zinc-900 p-3 font-mono-tabular text-xs text-zinc-100">
        {isEditing ? (
          <textarea
            autoFocus
            value={element.data?.code || ''}
            onChange={(e) => onUpdateData({ code: e.target.value })}
            onBlur={onFinishEdit}
            className="h-full w-full resize-none bg-transparent outline-none"
          />
        ) : (
          <pre className="whitespace-pre-wrap">{element.data?.code}</pre>
        )}
      </div>
    );
  }

  if (element.type === 'equation') {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-md border px-3 py-2 font-mono-tabular text-sm"
        style={{
          borderColor: element.style.strokeColor,
          backgroundColor: element.style.fillColor,
          color: element.style.textColor,
        }}
      >
        {isEditing ? (
          <input
            autoFocus
            value={element.data?.latex || ''}
            onChange={(e) => onUpdateData({ latex: e.target.value })}
            onBlur={onFinishEdit}
            className="w-full bg-transparent text-center outline-none"
          />
        ) : (
          <span>{element.data?.latex}</span>
        )}
      </div>
    );
  }

  if (element.type === 'diagram-node') {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-md border p-2.5 text-center whitespace-pre-wrap"
        style={{
          borderColor: element.style.strokeColor,
          borderWidth: element.style.strokeWidth ?? 1.5,
          borderStyle: element.style.dashed ? 'dashed' : 'solid',
          backgroundColor: element.style.fillColor,
          color: element.style.textColor,
          fontSize: element.style.fontSize || 13,
        }}
      >
        {isEditing ? (
          <textarea
            autoFocus
            value={element.data?.label || ''}
            onChange={(e) => onUpdateData({ label: e.target.value })}
            onBlur={onFinishEdit}
            className="h-full w-full resize-none bg-transparent text-center outline-none"
          />
        ) : (
          element.data?.label
        )}
      </div>
    );
  }

  // Text or Sticky Note
  const isSticky = element.type === 'sticky';
  return (
    <div
      className={`h-full w-full overflow-auto p-2.5 leading-relaxed whitespace-pre-wrap ${
        isSticky ? 'rounded-md border shadow-xs' : ''
      }`}
      style={{
        borderColor: isSticky || element.style.strokeWidth > 0 ? element.style.strokeColor : 'transparent',
        borderWidth: element.style.strokeWidth > 0 ? element.style.strokeWidth : isSticky ? 1 : 0,
        borderStyle: element.style.dashed ? 'dashed' : 'solid',
        backgroundColor: element.style.fillColor && element.style.fillColor !== 'transparent' ? element.style.fillColor : isSticky ? '#F7F1E3' : 'transparent',
        color: element.style.textColor || '#141412',
        fontSize: element.style.fontSize || 14,
        fontFamily: getFontCssFamily(element.style.fontFamily),
        fontWeight: element.style.fontWeight || 'normal',
        fontStyle: element.style.fontStyle || 'normal',
        textDecoration: element.style.textDecoration || 'none',
        textAlign: element.style.textAlign || 'left',
      }}
    >
      {isEditing ? (
        <textarea
          autoFocus
          value={element.data?.text || ''}
          placeholder="Type notes... use [[Page Title]] for wikilinks and #tag for tags"
          onChange={(e) => onUpdateData({ text: e.target.value })}
          onBlur={onFinishEdit}
          className="h-full w-full resize-none bg-transparent outline-none"
        />
      ) : element.data?.text ? (
        renderRichText(element.data.text)
      ) : (
        <span className="italic opacity-40">Double-click to edit text...</span>
      )}
    </div>
  );
};
