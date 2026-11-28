export type ThemeMode = 'light' | 'neutral' | 'dark';

export type PaperTemplate =
  | 'blank'
  | 'ruled'
  | 'dotted'
  | 'grid'
  | 'cornell'
  | 'music'
  | 'graph'
  | 'planner-daily'
  | 'planner-weekly';

export type PaperSize = 'A4' | 'Letter' | 'Legal' | 'Square' | 'Infinite';
export type PaperOrientation = 'portrait' | 'landscape';

export type InkTool =
  | 'pen'
  | 'fountain'
  | 'ballpoint'
  | 'pencil'
  | 'highlighter'
  | 'brush'
  | 'calligraphy';

export type StudioTool =
  | 'select'
  | 'lasso'
  | 'pan'
  | InkTool
  | 'eraser-stroke'
  | 'eraser-partial'
  | 'text'
  | 'shape-rect'
  | 'shape-circle'
  | 'shape-triangle'
  | 'shape-arrow'
  | 'shape-line'
  | 'shape-connector'
  | 'sticky'
  | 'diagram-node'
  | 'checklist'
  | 'table'
  | 'code'
  | 'equation'
  | 'signature'
  | 'stamp'
  | 'laser'
  | 'eyedropper';

export type InkBlendMode = 'source-over' | 'multiply' | 'darken' | 'screen' | 'overlay';

export type PressureSimulationMode =
  | 'velocity-flex'
  | 'calligraphic-taper'
  | 'hardware'
  | 'constant';

export interface InkEffectPreset {
  id: string;
  name: string;
  category: 'fountain' | 'highlighter' | 'calligraphy';
  description: string;
  tool: InkTool;
  width: number;
  opacity: number;
  smoothing: number;
  pressureEnabled: boolean;
  pressureMode: PressureSimulationMode;
  pressureSensitivity: number;
  blendMode: InkBlendMode;
  nibAngle: number;
  taperEnds: boolean;
  inkFlow: number;
  suggestedColor?: string;
}

export interface InkPoint {
  x: number;
  y: number;
  p: number; // pressure 0..1
  tx?: number; // tiltX
  ty?: number; // tiltY
  t: number; // timestamp offset ms
}

export interface Stroke {
  id: string;
  tool: InkTool;
  color: string;
  width: number;
  opacity: number;
  smoothing: number;
  pressureEnabled: boolean;
  tiltEnabled: boolean;
  points: InkPoint[];
  zIndex: number;
  groupId?: string;
  locked?: boolean;
  recognizedText?: string;
  isStraightLine?: boolean;
  blendMode?: InkBlendMode;
  pressureMode?: PressureSimulationMode;
  pressureSensitivity?: number;
  nibAngle?: number;
  taperEnds?: boolean;
  inkFlow?: number;
  presetId?: string;
}

export type ElementType =
  | 'shape'
  | 'arrow'
  | 'connector'
  | 'text'
  | 'sticky'
  | 'image'
  | 'table'
  | 'code'
  | 'equation'
  | 'link'
  | 'stamp'
  | 'signature'
  | 'checklist'
  | 'chart'
  | 'diagram-node';

export type FontFamilyId =
  | 'sans'
  | 'serif'
  | 'mono'
  | 'caveat'
  | 'kalam'
  | 'patrick-hand'
  | 'architects-daughter'
  | 'shadows-into-light'
  | 'indie-flower'
  | 'dancing-script';

export interface CanvasElementStyle {
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  fontSize?: number;
  fontFamily?: FontFamilyId;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline';
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  dashed?: boolean;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  locked?: boolean;
  groupId?: string;
  style: CanvasElementStyle;
  data: Record<string, any>;
}

export interface AudioMarker {
  id: string;
  timestampMs: number;
  label: string;
  pageY?: number;
}

export interface AudioClip {
  id: string;
  title: string;
  assetId?: string;
  dataUrl?: string;
  durationMs: number;
  createdAt: number;
  transcript: string;
  markers: AudioMarker[];
}

export interface PageComment {
  id: string;
  author: string;
  authorColor: string;
  text: string;
  x: number;
  y: number;
  resolved: boolean;
  createdAt: number;
}

export interface PdfPageSource {
  assetId: string;
  fileName: string;
  pageIndex: number; // 0-based
  totalPages: number;
  rotation: number; // 0, 90, 180, 270
  extractedText: string;
  previewDataUrl?: string;
}

export interface Page {
  id: string;
  notebookId: string;
  sectionId: string;
  pageNumber: number;
  title: string;
  template: PaperTemplate;
  paperColor: string;
  paperSize: PaperSize;
  orientation: PaperOrientation;
  margins: number;
  showPageNumber: boolean;
  continuousScroll: boolean;
  strokes: Stroke[];
  elements: CanvasElement[];
  documentHtml?: string;
  documentText?: string;
  documentFont?: FontFamilyId;
  documentFontSize?: number;
  documentLineHeight?: '1.2' | '1.4' | '1.65' | '1.9' | '2.2';
  baselineLocked?: boolean;
  showMarginGuides?: boolean;
  wordGoal?: number;
  handwritingText: string;
  ocrText: string;
  tags: string[];
  pdfSource?: PdfPageSource;
  audioClips: AudioClip[];
  comments: PageComment[];
  bookmarked?: boolean;
  bookmarkLabel?: string;
  version: number;
  updatedAt: number;
  createdAt: number;
}

export interface SectionDivider {
  id: string;
  notebookId: string;
  title: string;
  color: string;
  order: number;
}

export interface Collaborator {
  email: string;
  name: string;
  role: 'owner' | 'editor' | 'viewer';
  color: string;
}

export interface Notebook {
  id: string;
  title: string;
  subtitle?: string;
  folderId: string | null;
  coverId: string;
  coverImageUrl?: string;
  coverColor: string;
  defaultTemplate: PaperTemplate;
  defaultPaperColor: string;
  defaultPaperSize: PaperSize;
  defaultOrientation: PaperOrientation;
  tags: string[];
  isFavorite?: boolean;
  isLocked?: boolean;
  encryptedSalt?: string;
  encryptedData?: string;
  shareToken?: string;
  collaborators: Collaborator[];
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  isSmartFolder?: boolean;
  smartQuery?: string;
  order: number;
}

export interface Flashcard {
  id: string;
  deckName: string;
  notebookId?: string;
  pageId?: string;
  front: string;
  back: string;
  tags: string[];
  interval: number; // days
  repetition: number;
  easeFactor: number;
  nextReviewAt: number;
  lastReviewedAt?: number;
  createdAt: number;
}

export interface Citation {
  id: string;
  key: string;
  title: string;
  authors: string;
  year: string;
  venue: string;
  url?: string;
  doi?: string;
  notes?: string;
  notebookId?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
  priority: 'low' | 'medium' | 'high';
  recurring?: 'none' | 'daily' | 'weekly' | 'monthly';
  notebookId?: string;
  category: string;
  createdAt: number;
}

export interface HabitItem {
  id: string;
  name: string;
  targetPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD
  color: string;
}

export interface TimeBlock {
  id: string;
  date: string; // YYYY-MM-DD
  startHour: number; // e.g. 9.5 = 09:30
  durationHours: number;
  title: string;
  category: 'deep-work' | 'study' | 'meeting' | 'review' | 'break';
  notebookId?: string;
}

export interface GoalItem {
  id: string;
  title: string;
  metric: string;
  current: number;
  target: number;
  deadline: string;
}

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  filters: {
    notebookId?: string;
    tag?: string;
    hasPdf?: boolean;
    hasAudio?: boolean;
    hasHandwriting?: boolean;
  };
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: 'on-tag-added' | 'on-pdf-import' | 'on-task-complete' | 'on-page-created';
  triggerValue: string;
  action: 'create-task' | 'add-tag' | 'create-flashcard-stub' | 'notify';
  actionValue: string;
  runsCount: number;
}

export interface PageVersionSnapshot {
  id: string;
  pageId: string;
  notebookId: string;
  label: string;
  createdAt: number;
  snapshot: Pick<Page, 'title' | 'template' | 'strokes' | 'elements' | 'handwritingText' | 'tags'>;
}

export interface ReusableComponent {
  id: string;
  name: string;
  category: 'diagram' | 'stamp' | 'layout' | 'citation';
  elements: CanvasElement[];
  strokes: Stroke[];
  createdAt: number;
}

export interface PluginExtension {
  id: string;
  name: string;
  description: string;
  author: string;
  version: string;
  enabled: boolean;
  hook: 'export-markdown' | 'word-ink-metrics' | 'bibtex-sync' | 'custom-grid';
  config: Record<string, any>;
}

export interface WorkspaceSettings {
  theme: ThemeMode;
  accentColor: string;
  fontScale: 'compact' | 'standard' | 'editorial';
  palmRejection: boolean;
  holdToSnapShapes: boolean;
  straightLineAssist: boolean;
  continuousScrollDefault: boolean;
  showRuler: boolean;
  showProtractor: boolean;
  autosaveIntervalMs: number;
  encryptionEnabled: boolean;
  customPalette: string[];
  toolbarPosition: 'top' | 'left';
  gestures: {
    twoFingerTapUndo: boolean;
    threeFingerTapRedo: boolean;
    pinchZoom: boolean;
  };
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: number;
}

export interface WorkspaceState {
  version: number;
  updatedAt: number;
  folders: Folder[];
  notebooks: Notebook[];
  sections: SectionDivider[];
  pages: Page[];
  flashcards: Flashcard[];
  citations: Citation[];
  tasks: TaskItem[];
  habits: HabitItem[];
  timeBlocks: TimeBlock[];
  goals: GoalItem[];
  savedSearches: SavedSearch[];
  automationRules: AutomationRule[];
  reusableComponents: ReusableComponent[];
  plugins: PluginExtension[];
  versions: PageVersionSnapshot[];
  settings: WorkspaceSettings;
}
