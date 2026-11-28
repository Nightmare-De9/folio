# FOLIO — Your Entire Thinking Space. One Canvas.

<p align="center">
  <strong>WRITE. DRAW. THINK. CONNECT.</strong>
</p>

<p align="center">
  A digital notebook that doesn't make you choose between handwriting, typed notes, sketching, PDFs, and everything in between.
</p>

<p align="center">
  <a href="https://github.com/Nightmare-De9/folio">GitHub</a> ·
  <a href="#-the-experience">The Experience</a> ·
  <a href="#-everything-in-one-workspace">Features</a> ·
  <a href="#-get-started">Get Started</a>
</p>

---

You shouldn't need five different apps to capture one idea.

One app for notes. Another for handwriting. Something else for PDFs. A separate tool for diagrams. And somehow, you're expected to keep everything connected.

**FOLIO brings it all together.**

A local-first digital notebook, handwriting studio, PDF workspace, rich-text editor, and interconnected knowledge system — designed around one simple idea:

**Your thoughts deserve a workspace, not another folder of disconnected files.**

Built with precision. Designed with intention. Made for the way people actually think.

---

## ✳ The Experience

### One page. Every way to think.

**01 — Write without limits.**

<sub>THE WRITING STUDIO</sub>

A powerful rich-text editor living directly inside your notebook. Switch between typing and handwriting without breaking your flow.

- Live Markdown shortcuts and rich-text formatting.
- Seven handwriting fonts alongside editorial typography.
- Headings, tables, quotes, lists, code, and inline images.
- Find & Replace, document outlines, and typewriter scrolling.
- Live page metrics and physical-page overflow awareness.
- Ink-to-Text support for combining handwritten and typed notes.

**02 — Make your handwriting digital.**

<sub>CAM-TO-INK · OPTICAL WEBCAM PEN</sub>

No drawing tablet? No problem.

FOLIO's optical pen tracking turns an ordinary pen and a sheet of paper into a live digital writing input.

Your webcam observes the pen. Computer vision tracks its movement. Your strokes appear on the digital canvas.

- Perspective correction through planar homography.
- Four-corner calibration with printable fiducial targets.
- Automatic pen-contact detection and manual calibration.
- Lifted-pen and pressing-pen state detection.
- Camera mirroring, rotation, and coordinate transformations.
- Dark nib and color-tip sampling.
- EMA-based tracking stabilization.

**03 — Draw like you mean it.**

<sub>THE INK CANVAS</sub>

A vector-based writing and drawing environment with instruments that feel different because they are different.

- Pen, Fountain Pen, Ballpoint, Graphite Pencil, Highlighter, Brush Pen, and Calligraphy Pen.
- Velocity-sensitive fountain pen strokes.
- Lasso selection and precision object manipulation.
- Eight-handle resizing with aspect-ratio and symmetric-resize controls.
- Rotation with 15° snapping.
- Automatic shape recognition.
- Ruler, Protractor, Grid Snap, and Laser Pointer.
- Vector signature pad.
- High-resolution PNG and PDF exports.

Every page maintains its own independent undo and redo history. Your work stays organized, even when your ideas don't.

**04 — Your PDFs belong here, too.**

<sub>THE PDF WORKSPACE</sub>

Stop treating PDFs as attachments you have to leave your notebook to work with.

Bring documents directly into FOLIO and make them part of your workspace.

- Multi-page PDF imports with page-range selection.
- OCR and searchable text indexing.
- Side-by-side PDF and notebook Split View.
- Rotate, duplicate, merge, and split workflows.
- Annotation-preserving PDF exports.

Read, annotate, reference, and organize without constantly switching contexts.

**05 — Connect the dots.**

<sub>THE KNOWLEDGE SYSTEM</sub>

Your notes shouldn't exist as isolated islands.

FOLIO makes your knowledge interconnected and discoverable.

- `[[Wikilinks]]` for bidirectional note connections.
- `#tags` for contextual organization.
- Interactive Knowledge Graph visualization.
- Universal full-text search.
- Daily and weekly planners.
- APA, MLA, Chicago, and BibTeX citations.
- SM-2 spaced-repetition flashcards.
- Built-in Pomodoro study timer.

Build a personal knowledge system that grows with every idea you capture.

---

## ⚡ Everything in One Workspace

| Capability | What it brings |
|:---|:---|
| Rich Text | Markdown, formatting, tables, images, and outlines |
| Digital Ink | Seven specialized drawing instruments |
| Optical Pen | Webcam-based real-world pen tracking |
| Calibration | Perspective correction and printable calibration sheets |
| PDF Studio | Import, annotate, organize, and export |
| Knowledge Graph | Wikilinks, tags, and connected notes |
| Study Tools | Flashcards, citations, and Pomodoro |
| Planning | Daily and weekly planning |
| Search | Universal full-text discovery |
| Security | AES-256-GCM local notebook encryption |
| Collaboration | WebSocket-based collaboration |
| Export | High-DPI PNG and PDF |

---

## ◈ Precision Is a Feature

FOLIO isn't just a collection of tools placed inside one interface. Its underlying systems are designed to work together.

### The Rule-Lock Engine

Typed text and handwritten ink should occupy the same physical page without drifting apart.

FOLIO uses a shared coordinate source, `getTemplateTextLayout`, to synchronize page dimensions, title slots, margins, and paper-rule offsets across the rich-text DOM, canvas ink layer, and high-DPI exports.

With `baselineLocked`, text line-height can align directly with the selected paper template:

| Paper Template | Baseline |
|:---|---:|
| Ruled | 32px |
| Cornell | 28px |
| Grid | 24px |
| Dotted | 24px |
| Daily Planner | 34px |

The result: typed text and handwritten content that behave like they belong on the same sheet.

### The Optical Tracking Engine

The Cam-to-Ink system uses planar homography to transform an angled webcam perspective into upright notebook coordinates.

A four-corner region of interest defines the paper plane. Calibration establishes the coordinate mapping. Tracking and contact detection turn physical pen movement into digital ink.

The camera preview and tracking buffer share the same mirroring and rotation transformations, keeping the displayed pen position consistent with the resulting strokes.

### The Export Engine

What you see on the page should be what you get when you export it.

FOLIO synchronizes its page layout across the editor, canvas, and high-resolution output pipeline, preserving alignment and visual consistency.

---

## ⌨️ Your Keyboard. Your Workflow.

FOLIO includes 45+ keyboard shortcuts so you can spend less time navigating and more time creating.

| Shortcut | Action |
|:---|:---|
| `T` / `Ctrl + E` | Toggle inline rich-text editor |
| `Shift + C` | Open Cam-to-Ink studio |
| `Space` | Hold to ink in Cam-to-Ink mode |
| `Ctrl + K` | Open Command Palette |
| `Ctrl + Shift + F` | Toggle Cinema Focus Mode |
| `Ctrl + Z` | Undo |
| `Ctrl + Shift + Z` | Redo |
| `Ctrl + F` | Find & Replace |
| `?` / `Ctrl + /` | View all keyboard shortcuts |

*On macOS, use `Cmd` instead of `Ctrl` where applicable.*

---

## 🚀 Get Started

Getting FOLIO running locally takes just a few commands.

**Prerequisites:** Node.js and npm.

```bash
git clone https://github.com/Nightmare-De9/folio.git

cd folio

npm install

npm run dev
```

### Build for production

```bash
npm run build
```

---

## ◇ Built Around a Philosophy

FOLIO takes inspiration from Swiss editorial design: deliberate spacing, strong typographic hierarchy, restrained visual noise, and interfaces that prioritize content over decoration.

The goal isn't to make another productivity dashboard.

It's to create a space where writing feels natural, drawing feels immediate, documents feel integrated, and knowledge feels connected.

**Less switching. Less friction. More thinking.**

---

## Made with Intent.

**FOLIO** is created by **Vishwajith S**.

<p align="center">
  <strong>One workspace. Every way to think.</strong>
  <br/>
  <a href="https://github.com/Nightmare-De9/folio">github.com/Nightmare-De9/folio</a>
</p>

<p align="center">
  <sub>Designed to hold your thoughts. Built to connect them.</sub>
</p>
