import { CanvasElement, InkPoint, Stroke } from '../types/folio';

export interface RecognizedShape {
  kind: 'line' | 'arrow' | 'rectangle' | 'circle' | 'ellipse' | 'triangle';
  x: number;
  y: number;
  width: number;
  height: number;
  x2?: number;
  y2?: number;
}

function perpendicularDistance(pt: InkPoint, lineStart: InkPoint, lineEnd: InkPoint): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  const t = ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / lenSq;
  const projX = lineStart.x + t * dx;
  const projY = lineStart.y + t * dy;
  return Math.hypot(pt.x - projX, pt.y - projY);
}

export function simplifyRDP(points: InkPoint[], epsilon: number): InkPoint[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyRDP(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyRDP(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export function detectGeometricShape(points: InkPoint[]): RecognizedShape | null {
  if (points.length < 4) return null;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  if (diag < 24 || pathLen < 24) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const endToEnd = Math.hypot(last.x - first.x, last.y - first.y);
  const isClosed = endToEnd < Math.max(28, diag * 0.28);

  // Straight line check
  if (!isClosed && endToEnd / pathLen > 0.9) {
    return {
      kind: 'line',
      x: first.x,
      y: first.y,
      width: last.x - first.x,
      height: last.y - first.y,
      x2: last.x,
      y2: last.y,
    };
  }

  // Simplify polygon
  const simplified = simplifyRDP(points, Math.max(6, diag * 0.055));

  if (isClosed) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(1, width / 2);
    const ry = Math.max(1, height / 2);
    let ellipseErr = 0;
    for (const pt of points) {
      const normDist = Math.hypot((pt.x - cx) / rx, (pt.y - cy) / ry);
      ellipseErr += Math.abs(normDist - 1);
    }
    const meanEllipseErr = ellipseErr / points.length;
    const vertices = simplified.length - (Math.hypot(simplified[0].x - simplified[simplified.length - 1].x, simplified[0].y - simplified[simplified.length - 1].y) < 25 ? 1 : 0);

    if (meanEllipseErr < 0.17) {
      const aspect = width / Math.max(1, height);
      if (aspect > 0.82 && aspect < 1.22) {
        const size = (width + height) / 2;
        return { kind: 'circle', x: cx - size / 2, y: cy - size / 2, width: size, height: size };
      }
      return { kind: 'ellipse', x: minX, y: minY, width, height };
    }

    if (vertices === 3) {
      return { kind: 'triangle', x: minX, y: minY, width, height };
    }
    if (vertices >= 4 && vertices <= 6) {
      return { kind: 'rectangle', x: minX, y: minY, width, height };
    }
    return { kind: 'rectangle', x: minX, y: minY, width, height };
  }

  // Arrow heuristic: mostly straight main stem with sharp turn at tip
  if (simplified.length >= 3 && simplified.length <= 5) {
    const stemLen = Math.hypot(simplified[1].x - simplified[0].x, simplified[1].y - simplified[0].y);
    if (stemLen > diag * 0.55) {
      return {
        kind: 'arrow',
        x: first.x,
        y: first.y,
        width: simplified[1].x - first.x,
        height: simplified[1].y - first.y,
        x2: simplified[1].x,
        y2: simplified[1].y,
      };
    }
  }

  return null;
}

export function shapeToCanvasElement(shape: RecognizedShape, color: string, strokeWidth: number, zIndex: number): CanvasElement {
  if (shape.kind === 'line' || shape.kind === 'arrow') {
    const x1 = shape.x;
    const y1 = shape.y;
    const x2 = shape.x2 ?? shape.x + shape.width;
    const y2 = shape.y2 ?? shape.y + shape.height;
    const minX = Math.min(x1, x2);
    const minY = Math.min(y1, y2);
    return {
      id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: shape.kind === 'arrow' ? 'arrow' : 'shape',
      x: minX,
      y: minY,
      width: Math.max(12, Math.abs(x2 - x1)),
      height: Math.max(12, Math.abs(y2 - y1)),
      rotation: 0,
      zIndex,
      style: {
        strokeColor: color,
        fillColor: 'transparent',
        strokeWidth: Math.max(1.5, strokeWidth),
        opacity: 1,
      },
      data: {
        shapeKind: shape.kind,
        relX1: x1 - minX,
        relY1: y1 - minY,
        relX2: x2 - minX,
        relY2: y2 - minY,
      },
    };
  }

  return {
    id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'shape',
    x: shape.x,
    y: shape.y,
    width: Math.max(16, shape.width),
    height: Math.max(16, shape.height),
    rotation: 0,
    zIndex,
    style: {
      strokeColor: color,
      fillColor: 'transparent',
      strokeWidth: Math.max(1.5, strokeWidth),
      opacity: 1,
    },
    data: { shapeKind: shape.kind },
  };
}

// Lightweight local geometric handwriting classifier ($1 unistroke + multi-stroke spatial heuristic)
interface CharTemplate {
  char: string;
  pts: [number, number][];
}

function resample(pts: { x: number; y: number }[], n = 32): { x: number; y: number }[] {
  if (pts.length === 0) return [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (total < 1e-3) return Array(n).fill(pts[0]);
  const step = total / (n - 1);
  const out = [{ ...pts[0] }];
  let accum = 0;
  const src = pts.map((p) => ({ ...p }));
  for (let i = 1; i < src.length; i++) {
    let d = Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y);
    while (accum + d >= step) {
      const t = (step - accum) / d;
      const nx = src[i - 1].x + t * (src[i].x - src[i - 1].x);
      const ny = src[i - 1].y + t * (src[i].y - src[i - 1].y);
      const np = { x: nx, y: ny };
      out.push(np);
      src.splice(i, 0, np);
      accum = 0;
      d = Math.hypot(src[i + 1].x - np.x, src[i + 1].y - np.y);
      i++;
    }
    accum += d;
  }
  while (out.length < n) out.push({ ...src[src.length - 1] });
  return out.slice(0, n);
}

function normalizePts(pts: { x: number; y: number }[]): { x: number; y: number }[] {
  const resampled = resample(pts, 32);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of resampled) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const scale = Math.max(maxX - minX, maxY - minY, 1);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return resampled.map((p) => ({ x: (p.x - cx) / scale, y: (p.y - cy) / scale }));
}

const CHAR_TEMPLATES: CharTemplate[] = [
  { char: 'O', pts: [[0, -0.5], [-0.45, -0.35], [-0.5, 0], [-0.4, 0.38], [0, 0.5], [0.4, 0.38], [0.5, 0], [0.4, -0.38], [0, -0.5]] },
  { char: 'C', pts: [[0.4, -0.35], [0, -0.5], [-0.45, -0.25], [-0.5, 0], [-0.4, 0.35], [0, 0.5], [0.45, 0.35]] },
  { char: 'L', pts: [[-0.3, -0.5], [-0.3, 0], [-0.3, 0.5], [0.1, 0.5], [0.45, 0.5]] },
  { char: 'I', pts: [[0, -0.5], [0, -0.15], [0, 0.2], [0, 0.5]] },
  { char: 'V', pts: [[-0.45, -0.5], [-0.2, 0], [0, 0.5], [0.2, 0], [0.45, -0.5]] },
  { char: 'U', pts: [[-0.4, -0.5], [-0.4, 0.15], [-0.2, 0.45], [0.2, 0.45], [0.4, 0.15], [0.4, -0.5]] },
  { char: 'S', pts: [[0.35, -0.4], [0, -0.5], [-0.35, -0.35], [-0.2, -0.05], [0.2, 0.05], [0.35, 0.35], [0, 0.5], [-0.35, 0.4]] },
  { char: 'Z', pts: [[-0.4, -0.5], [0.4, -0.5], [0, 0], [-0.4, 0.5], [0.4, 0.5]] },
  { char: 'N', pts: [[-0.4, 0.5], [-0.4, -0.5], [0, 0], [0.4, 0.5], [0.4, -0.5]] },
  { char: 'M', pts: [[-0.45, 0.5], [-0.45, -0.5], [0, 0.1], [0.45, -0.5], [0.45, 0.5]] },
  { char: 'W', pts: [[-0.45, -0.5], [-0.25, 0.5], [0, -0.1], [0.25, 0.5], [0.45, -0.5]] },
  { char: '2', pts: [[-0.35, -0.3], [0, -0.5], [0.35, -0.3], [0.1, 0.1], [-0.4, 0.5], [0.4, 0.5]] },
  { char: '3', pts: [[-0.35, -0.4], [0.2, -0.5], [0.35, -0.2], [0, 0], [0.35, 0.25], [0.1, 0.5], [-0.35, 0.4]] },
  { char: '7', pts: [[-0.4, -0.5], [0.4, -0.5], [0.1, 0], [-0.2, 0.5]] },
  { char: '8', pts: [[0, -0.5], [-0.3, -0.25], [0.3, 0.25], [0, 0.5], [-0.3, 0.25], [0.3, -0.25], [0, -0.5]] },
  { char: 'A', pts: [[-0.4, 0.5], [0, -0.5], [0.4, 0.5]] },
  { char: 'D', pts: [[-0.35, -0.5], [-0.35, 0.5], [0.2, 0.4], [0.45, 0], [0.2, -0.4], [-0.35, -0.5]] },
  { char: 'P', pts: [[-0.35, 0.5], [-0.35, -0.5], [0.2, -0.45], [0.35, -0.2], [0.1, 0], [-0.35, 0]] },
  { char: 'R', pts: [[-0.35, 0.5], [-0.35, -0.5], [0.2, -0.45], [0.3, -0.2], [-0.35, 0], [0.35, 0.5]] },
  { char: 'B', pts: [[-0.35, -0.5], [-0.35, 0.5], [0.25, 0.4], [0.3, 0.15], [-0.35, 0], [0.25, -0.2], [0.2, -0.45], [-0.35, -0.5]] },
  { char: 'G', pts: [[0.35, -0.35], [0, -0.5], [-0.45, -0.2], [-0.45, 0.3], [0, 0.5], [0.4, 0.3], [0.4, 0.05], [0.05, 0.05]] },
  { char: 'E', pts: [[0.35, -0.5], [-0.35, -0.5], [-0.35, 0], [0.2, 0], [-0.35, 0], [-0.35, 0.5], [0.35, 0.5]] },
];

const NORMALIZED_TEMPLATES = CHAR_TEMPLATES.map((t) => ({
  char: t.char,
  pts: normalizePts(t.pts.map(([x, y]) => ({ x, y }))),
}));

function classifyCluster(clusterStrokes: Stroke[]): string {
  if (clusterStrokes.length === 1) {
    const raw = clusterStrokes[0].points;
    if (raw.length < 2) return '.';
    const norm = normalizePts(raw);
    let bestChar = '';
    let bestScore = Infinity;
    for (const tmpl of NORMALIZED_TEMPLATES) {
      let dist = 0;
      for (let i = 0; i < norm.length; i++) {
        dist += Math.hypot(norm[i].x - tmpl.pts[i].x, norm[i].y - tmpl.pts[i].y);
      }
      if (dist < bestScore) {
        bestScore = dist;
        bestChar = tmpl.char;
      }
    }
    return bestScore < 14 ? bestChar : '';
  }

  // Multi-stroke common letters (T, H, F, X, K, +, =)
  if (clusterStrokes.length === 2) {
    const s1 = clusterStrokes[0].points;
    const s2 = clusterStrokes[1].points;
    const b1 = boxOf(s1);
    const b2 = boxOf(s2);
    const h1 = b1.h > b1.w * 1.5;
    const w1 = b1.w > b1.h * 1.5;
    const h2 = b2.h > b2.w * 1.5;
    const w2 = b2.w > b2.h * 1.5;
    if ((w1 && h2) || (w2 && h1)) {
      const horiz = w1 ? b1 : b2;
      const vert = h1 ? b1 : b2;
      if (horiz.cy < vert.minY + vert.h * 0.35) return 'T';
      return '+';
    }
    if (w1 && w2) return '=';
    return 'X';
  }
  if (clusterStrokes.length === 3) return 'H';
  return '';
}

function boxOf(pts: InkPoint[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

export function recognizeHandwritingStrokes(strokes: Stroke[]): string {
  const inkStrokes = strokes.filter((s) => s.tool !== 'highlighter' && s.points.length >= 2);
  if (inkStrokes.length === 0) return '';

  // Sort strokes top-to-bottom into lines, then left-to-right into character clusters
  const boxes = inkStrokes.map((s) => ({ stroke: s, box: boxOf(s.points) }));
  boxes.sort((a, b) => a.box.minY - b.box.minY);

  const lines: typeof boxes[] = [];
  for (const item of boxes) {
    const lastLine = lines[lines.length - 1];
    if (!lastLine) {
      lines.push([item]);
    } else {
      const avgCy = lastLine.reduce((acc, x) => acc + x.box.cy, 0) / lastLine.length;
      const avgH = Math.max(24, lastLine.reduce((acc, x) => acc + x.box.h, 0) / lastLine.length);
      if (Math.abs(item.box.cy - avgCy) < avgH * 0.9) {
        lastLine.push(item);
      } else {
        lines.push([item]);
      }
    }
  }

  const recognizedLines: string[] = [];
  for (const line of lines) {
    line.sort((a, b) => a.box.minX - b.box.minX);
    const clusters: typeof boxes[] = [];
    for (const item of line) {
      const prev = clusters[clusters.length - 1];
      if (!prev) {
        clusters.push([item]);
      } else {
        const prevMaxX = Math.max(...prev.map((x) => x.box.maxX));
        const prevMinX = Math.min(...prev.map((x) => x.box.minX));
        const overlap = item.box.minX <= prevMaxX + 4 && item.box.maxX >= prevMinX - 4;
        if (overlap) {
          prev.push(item);
        } else {
          clusters.push([item]);
        }
      }
    }

    let lineStr = '';
    let prevMaxX = -Infinity;
    for (const cluster of clusters) {
      const cMinX = Math.min(...cluster.map((c) => c.box.minX));
      const cMaxX = Math.max(...cluster.map((c) => c.box.maxX));
      const avgCharW = Math.max(18, cluster.reduce((acc, c) => acc + c.box.w, 0) / cluster.length);
      if (prevMaxX > -Infinity && cMinX - prevMaxX > avgCharW * 0.85 && lineStr.length > 0) {
        lineStr += ' ';
      }
      const ch = classifyCluster(cluster.map((c) => c.stroke));
      if (ch) lineStr += ch;
      prevMaxX = cMaxX;
    }
    if (lineStr.trim()) recognizedLines.push(lineStr.trim());
  }

  return recognizedLines.join('\n');
}
