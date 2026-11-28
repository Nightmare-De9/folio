import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { Notebook, Page } from '../types/folio';
import { getPageDimensions } from './inkEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ImportedPdfPageData {
  pageIndex: number;
  width: number;
  height: number;
  extractedText: string;
  previewDataUrl: string;
}

export async function parseAndRenderPdf(
  fileBuffer: ArrayBuffer,
  maxPages = 40
): Promise<{ totalPages: number; pages: ImportedPdfPageData[] }> {
  const loadingTask = pdfjsLib.getDocument({ data: fileBuffer.slice(0) });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const limit = Math.min(totalPages, maxPages);
  const pages: ImportedPdfPageData[] = [];

  for (let i = 1; i <= limit; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale: 1.5 });
    const textContent = await page.getTextContent();
    const extractedText = textContent.items
      .map((item: any) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
    }

    pages.push({
      pageIndex: i - 1,
      width: Math.round(viewport.width / 1.5),
      height: Math.round(viewport.height / 1.5),
      extractedText,
      previewDataUrl: canvas.toDataURL('image/jpeg', 0.86),
    });
  }

  return { totalPages, pages };
}

function hexToPdfRgb(hex: string) {
  const clean = (hex || '#141412').replace('#', '');
  if (clean.length !== 6) return rgb(0.08, 0.08, 0.07);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

export async function exportNotebookToPdf(
  notebook: Notebook,
  pages: Page[],
  fetchAssetBuffer?: (assetId: string) => Promise<ArrayBuffer | null>
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  outDoc.setTitle(notebook.title);
  outDoc.setCreator('FOLIO Editorial Studio');
  const fontSans = await outDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await outDoc.embedFont(StandardFonts.Courier);

  const loadedPdfCache = new Map<string, PDFDocument>();

  for (const page of pages) {
    const dims = getPageDimensions(page.paperSize, page.orientation);
    let pdfPage;

    if (page.pdfSource?.assetId && fetchAssetBuffer) {
      let srcDoc = loadedPdfCache.get(page.pdfSource.assetId);
      if (!srcDoc) {
        const buf = await fetchAssetBuffer(page.pdfSource.assetId);
        if (buf) {
          srcDoc = await PDFDocument.load(buf);
          loadedPdfCache.set(page.pdfSource.assetId, srcDoc);
        }
      }
      if (srcDoc && page.pdfSource.pageIndex < srcDoc.getPageCount()) {
        const [copied] = await outDoc.copyPages(srcDoc, [page.pdfSource.pageIndex]);
        if (page.pdfSource.rotation) {
          copied.setRotation(degrees(page.pdfSource.rotation));
        }
        pdfPage = outDoc.addPage(copied);
      }
    }

    if (!pdfPage) {
      pdfPage = outDoc.addPage([dims.width, dims.height]);
      pdfPage.drawRectangle({
        x: 0,
        y: 0,
        width: dims.width,
        height: dims.height,
        color: hexToPdfRgb(page.paperColor || '#FFFFFF'),
      });
    }

    const { width: pw, height: ph } = pdfPage.getSize();
    const scaleX = pw / dims.width;
    const scaleY = ph / dims.height;

    if (page.documentText && page.documentText.trim()) {
      pdfPage.drawText(page.documentText.slice(0, 2400), {
        x: Math.max(36, page.margins * scaleX),
        y: ph - Math.max(54, page.margins * scaleY),
        size: 11,
        font: fontSans,
        color: hexToPdfRgb(page.paperColor?.toLowerCase() === '#1c1d20' ? '#F3F2EE' : '#141412'),
        maxWidth: Math.max(120, pw - Math.max(72, page.margins * 2 * scaleX)),
        lineHeight: 16,
      });
    }

    // Draw strokes preserving vector handwriting
    for (const stroke of page.strokes) {
      if (stroke.points.length < 2) continue;
      const color = hexToPdfRgb(stroke.color);
      const opacity = stroke.tool === 'highlighter' ? Math.min(0.35, stroke.opacity) : stroke.opacity;
      const thickness = Math.max(0.6, stroke.width * scaleX);
      for (let i = 0; i < stroke.points.length - 1; i++) {
        const a = stroke.points[i];
        const b = stroke.points[i + 1];
        pdfPage.drawLine({
          start: { x: a.x * scaleX, y: ph - a.y * scaleY },
          end: { x: b.x * scaleX, y: ph - b.y * scaleY },
          thickness,
          color,
          opacity,
        });
      }
    }

    // Draw elements (text, shapes, stickies, signatures)
    for (const el of page.elements) {
      const ex = el.x * scaleX;
      const ey = ph - (el.y + el.height) * scaleY;
      const ew = el.width * scaleX;
      const eh = el.height * scaleY;

      if (el.type === 'shape') {
        const kind = el.data?.shapeKind || 'rectangle';
        if (kind === 'circle' || kind === 'ellipse') {
          pdfPage.drawEllipse({
            x: ex + ew / 2,
            y: ey + eh / 2,
            xScale: ew / 2,
            yScale: eh / 2,
            borderColor: hexToPdfRgb(el.style.strokeColor),
            borderWidth: el.style.strokeWidth,
          });
        } else if (kind === 'line') {
          const x1 = (el.x + (el.data?.relX1 ?? 0)) * scaleX;
          const y1 = ph - (el.y + (el.data?.relY1 ?? 0)) * scaleY;
          const x2 = (el.x + (el.data?.relX2 ?? el.width)) * scaleX;
          const y2 = ph - (el.y + (el.data?.relY2 ?? el.height)) * scaleY;
          pdfPage.drawLine({
            start: { x: x1, y: y1 },
            end: { x: x2, y: y2 },
            thickness: el.style.strokeWidth,
            color: hexToPdfRgb(el.style.strokeColor),
          });
        } else {
          pdfPage.drawRectangle({
            x: ex,
            y: ey,
            width: ew,
            height: eh,
            borderColor: hexToPdfRgb(el.style.strokeColor),
            borderWidth: el.style.strokeWidth,
          });
        }
      } else if (el.type === 'text' || el.type === 'sticky' || el.type === 'code' || el.type === 'equation' || el.type === 'diagram-node') {
        if (el.type === 'sticky' || el.type === 'diagram-node') {
          pdfPage.drawRectangle({
            x: ex,
            y: ey,
            width: ew,
            height: eh,
            color: el.style.fillColor && el.style.fillColor !== 'transparent' ? hexToPdfRgb(el.style.fillColor) : rgb(0.98, 0.96, 0.88),
            borderColor: hexToPdfRgb(el.style.strokeColor),
            borderWidth: 0.75,
          });
        }
        const text = String(el.data?.text || el.data?.label || el.data?.code || '').slice(0, 600);
        if (text) {
          pdfPage.drawText(text, {
            x: ex + 8,
            y: ey + eh - 18,
            size: Math.min(14, Math.max(9, (el.style.fontSize || 12) * scaleX)),
            font: el.type === 'code' ? fontMono : fontSans,
            color: hexToPdfRgb(el.style.textColor || '#141412'),
            maxWidth: Math.max(40, ew - 16),
          });
        }
      } else if (el.type === 'signature' && Array.isArray(el.data?.strokes)) {
        for (const s of el.data.strokes) {
          for (let i = 0; i < s.length - 1; i++) {
            const a = s[i];
            const b = s[i + 1];
            pdfPage.drawLine({
              start: { x: (el.x + a.x) * scaleX, y: ph - (el.y + a.y) * scaleY },
              end: { x: (el.x + b.x) * scaleX, y: ph - (el.y + b.y) * scaleY },
              thickness: 1.5,
              color: hexToPdfRgb(el.style.strokeColor),
            });
          }
        }
      }
    }

    if (page.showPageNumber) {
      pdfPage.drawText(`${notebook.title} · ${String(page.pageNumber).padStart(2, '0')}`, {
        x: 32,
        y: 18,
        size: 8,
        font: fontMono,
        color: rgb(0.45, 0.45, 0.43),
      });
    }
  }

  return await outDoc.save();
}

export async function mergePdfBuffers(buffers: ArrayBuffer[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const buf of buffers) {
    const src = await PDFDocument.load(buf);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return await merged.save();
}

export async function splitPdfBuffer(buffer: ArrayBuffer, pageIndices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(buffer);
  const out = await PDFDocument.create();
  const valid = pageIndices.filter((idx) => idx >= 0 && idx < src.getPageCount());
  const copied = await out.copyPages(src, valid);
  copied.forEach((p) => out.addPage(p));
  return await out.save();
}
