# FOLIO — Swiss Editorial Digital Notebook & Knowledge Workspace

Repository: [https://github.com/Nightmare-De9/folio.git](https://github.com/Nightmare-De9/folio.git)  
**Made by Vishwajith S**

FOLIO is a full-stack, local-first digital notebook, handwriting studio, PDF workspace, rich text editor, and interconnected knowledge system crafted with minimalist Swiss editorial aesthetics.

---

## Key Capabilities

### 1. Aligned Rich Text Editor + Ink Canvas (`Rule-Lock` Engine)
- **Zero-Shift Alignment**: Page dimensions, title slots, margins, and paper rule offsets share a single coordinate source (`getTemplateTextLayout`) across the live DOM rich text editor, canvas ink layer, and high-DPI PNG/PDF exports.
- **Rule Lock (`baselineLocked`)**: Lock rich text line spacing (`line-height`) directly onto `Ruled` (32px), `Cornell` (28px), `Grid` / `Dotted` (24px), or `Daily Planner` (34px) lines.
- **Margin Frame Guides & Overflow Warning**: Toggle dashed printable margin guides (`showMarginGuides`) and see immediate sheet-overflow notices when typed prose exceeds physical page height.
- **7 Handwriting Fonts + Editorial Faces**: Caveat, Kalam, Patrick Hand, Architects Daughter, Shadows Into Light, Indie Flower, Dancing Script, Fraunces Serif, Plus Jakarta Sans, and JetBrains Mono.
- **Rich Formatting**: Live Markdown (`#`, `##`, `###`, `>`, `-`, `1.`, `[]`, `---`, `` `code` ``), inline HTML tables, inline image insertion, Find & Replace (`Ctrl/Cmd + F`), headings outline jump, typewriter focus scrolling, live page text metrics, and Ink-to-Text append.

### 2. Cam-to-Ink Optical Webcam Pen (`Shift + C`)
Turn any ordinary pen and sheet of paper into a live digital stylus without owning a drawing tablet:
- **Exact Left-to-Right Mirroring**: `Mirror X` (active by default for front/laptop cameras), `Mirror Y`, and `0° / 90° / 180° / 270°` rotation transform both the preview and computer-vision tracking buffer identically so strokes appear on canvas **exactly as written**.
- **Printable Custom Calibration Grid PNG**: Download a high-DPI optical calibration sheet featuring 4 corner fiducial targets (`TL`, `TR`, `BR`, `BL`), reference rules, center crosshair, and `TOP EDGE ↑` indicator, or drag the 4-corner ROI handles manually onto any blank paper.
- **Planar Homography Transform**: Exact 3×3 perspective warp maps angled webcam viewpoints directly to upright notebook page coordinates.
- **Press-Down vs. Lifted Pen State**: Supports **Auto Contact** (shadow-compactness + contrast calibration with hysteresis + `Calibrate Lifted` / `Calibrate Pressing` buttons), **Space / Touch Pad** hold-to-ink override, and **Always Ink** mode, plus Dark Nib or Color Tip sampling and EMA jitter smoothing.

### 3. Writing Studio & Vector Canvas
- **7 Ink Instruments**: Pen, Fountain Pen (velocity-pressure flex), Ballpoint, Textured Graphite Pencil, Highlighter (`multiply` / `darken` / `screen` blend modes), Brush Pen, and 35° Calligraphy Pen.
- **Precision Manipulation**: 8-handle resize (`Shift` aspect lock, `Alt` symmetric center resize), top rotation handle (15° snap), Lasso selection, shape auto-recognition, Ruler, Protractor, 12px Grid Snap, Laser Pointer, vector Signature Pad, and composite high-DPI PNG / PDF export.
- **Per-Page Undo/Redo Isolation**: Switching sheets preserves independent undo/redo history stacks per page.

### 4. PDF Workspace, Knowledge Graph & Study Studio
- Import multi-page PDFs with range selection, OCR/text indexing, side-by-side Split View, rotate/duplicate/merge/split workflows, and annotation-preserving PDF export.
- Bidirectional `[[Wikilinks]]`, `#tags`, interactive Knowledge Graph visualization, universal full-text search, SM-2 spaced repetition flashcards, Pomodoro study timer, APA/MLA/Chicago/BibTeX citations, daily/weekly planners, and AES-256-GCM local notebook encryption + WebSocket collaboration.

### 5. Editorial 404 Route Handling
- Navigating to any unrecognized path or hash (e.g. `#/404`) displays an editorial 404 index screen (`NotFoundPage`) with quick actions to return to the studio workspace, landing overview, or help guide.

---

## Keyboard Shortcuts Highlights

| Shortcut | Action |
| --- | --- |
| `T` or `Ctrl/Cmd + E` | Toggle inline rich text editor inside the active page |
| `Shift + C` | Toggle Cam-to-Ink Optical Webcam Pen studio |
| `Space` (in Cam-to-Ink) | Hold to ink onto canvas / release to lift pen |
| `Ctrl/Cmd + K` | Open Universal Command Palette |
| `Ctrl/Cmd + Shift + F` | Toggle Cinema Focus Mode |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` | Undo / Redo per page |
| `Ctrl/Cmd + F` | Find & Replace inside active page text editor |
| `?` or `Ctrl/Cmd + /` | View all 45+ keyboard shortcuts |

---

## Local Development

```bash
git clone https://github.com/Nightmare-De9/folio.git
cd folio
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Credits

**Made by Vishwajith S**  
Source repository: [https://github.com/Nightmare-De9/folio.git](https://github.com/Nightmare-De9/folio.git)
