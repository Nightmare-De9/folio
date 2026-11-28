import {
  InkBlendMode,
  InkEffectPreset,
  InkPoint,
  PaperOrientation,
  PaperSize,
  PaperTemplate,
  PressureSimulationMode,
  Stroke,
} from '../types/folio';

export const INK_BLEND_OPTIONS: { id: InkBlendMode; label: string; hint: string }[] = [
  { id: 'multiply', label: 'Multiply', hint: 'Preserves dark text & ink on light paper' },
  { id: 'darken', label: 'Darken', hint: 'Keeps darker pigment without double-tinting' },
  { id: 'screen', label: 'Screen', hint: 'Luminous highlight on dark/charcoal paper' },
  { id: 'overlay', label: 'Overlay', hint: 'High-contrast tonal tint over notes' },
  { id: 'source-over', label: 'Normal', hint: 'Translucent glaze above existing strokes' },
];

export const PRESSURE_MODE_OPTIONS: { id: PressureSimulationMode; label: string; hint: string }[] = [
  { id: 'velocity-flex', label: 'Velocity Flex', hint: 'Simulates split-nib flex from speed & downstrokes' },
  { id: 'calligraphic-taper', label: 'Tapered Nib', hint: 'Adds fine entry/exit hairlines & swell' },
  { id: 'hardware', label: 'Stylus Hardware', hint: 'Uses raw pen pressure from stylus hardware' },
  { id: 'constant', label: 'Uniform', hint: 'Steady technical monoline width' },
];

export const INK_EFFECT_PRESETS: InkEffectPreset[] = [
  {
    id: 'fountain-flex',
    name: 'Classic Flex Nib',
    category: 'fountain',
    description: 'Responsive downstroke swell with velocity-based hairline contrast',
    tool: 'fountain',
    width: 3.4,
    opacity: 1,
    smoothing: 0.5,
    pressureEnabled: true,
    pressureMode: 'velocity-flex',
    pressureSensitivity: 1.3,
    blendMode: 'source-over',
    nibAngle: 35,
    taperEnds: true,
    inkFlow: 0.86,
  },
  {
    id: 'fountain-copperplate',
    name: 'Copperplate Swell',
    category: 'fountain',
    description: 'Pointed nib flex with pronounced tapered entry & exit flicks',
    tool: 'fountain',
    width: 3.8,
    opacity: 1,
    smoothing: 0.56,
    pressureEnabled: true,
    pressureMode: 'calligraphic-taper',
    pressureSensitivity: 1.65,
    blendMode: 'source-over',
    nibAngle: 45,
    taperEnds: true,
    inkFlow: 0.94,
  },
  {
    id: 'fountain-architect',
    name: 'Architect Fine',
    category: 'fountain',
    description: 'Controlled steady flow for crisp architectural annotation',
    tool: 'fountain',
    width: 2.2,
    opacity: 0.96,
    smoothing: 0.42,
    pressureEnabled: false,
    pressureMode: 'constant',
    pressureSensitivity: 0.5,
    blendMode: 'source-over',
    nibAngle: 35,
    taperEnds: false,
    inkFlow: 0.78,
  },
  {
    id: 'hl-multiply',
    name: 'Archival Multiply',
    category: 'highlighter',
    description: 'Zero-wash highlight that keeps black ink sharp underneath',
    tool: 'highlighter',
    width: 18,
    opacity: 0.36,
    smoothing: 0.45,
    pressureEnabled: false,
    pressureMode: 'constant',
    pressureSensitivity: 0.5,
    blendMode: 'multiply',
    nibAngle: 0,
    taperEnds: false,
    inkFlow: 0.72,
    suggestedColor: '#F59E0B',
  },
  {
    id: 'hl-darken',
    name: 'Crisp Darken',
    category: 'highlighter',
    description: 'Maintains deep ink contrast without darkening overlapping passes',
    tool: 'highlighter',
    width: 16,
    opacity: 0.42,
    smoothing: 0.45,
    pressureEnabled: false,
    pressureMode: 'constant',
    pressureSensitivity: 0.5,
    blendMode: 'darken',
    nibAngle: 0,
    taperEnds: false,
    inkFlow: 0.75,
    suggestedColor: '#0D9488',
  },
  {
    id: 'hl-screen',
    name: 'Dark-Paper Screen',
    category: 'highlighter',
    description: 'Glowing translucent marker calibrated for charcoal sheets',
    tool: 'highlighter',
    width: 18,
    opacity: 0.48,
    smoothing: 0.45,
    pressureEnabled: false,
    pressureMode: 'constant',
    pressureSensitivity: 0.5,
    blendMode: 'screen',
    nibAngle: 0,
    taperEnds: false,
    inkFlow: 0.82,
    suggestedColor: '#38BDF8',
  },
  {
    id: 'hl-overlay',
    name: 'Editorial Overlay',
    category: 'highlighter',
    description: 'Rich tonal glaze that boosts contrast across ink and margins',
    tool: 'highlighter',
    width: 20,
    opacity: 0.38,
    smoothing: 0.5,
    pressureEnabled: false,
    pressureMode: 'constant',
    pressureSensitivity: 0.5,
    blendMode: 'overlay',
    nibAngle: 0,
    taperEnds: false,
    inkFlow: 0.75,
    suggestedColor: '#E11D48',
  },
  {
    id: 'cal-italic',
    name: 'Italic 35° Nib',
    category: 'calligraphy',
    description: 'Traditional broad-edge italic nib held at a 35° slant',
    tool: 'calligraphy',
    width: 7.5,
    opacity: 0.98,
    smoothing: 0.55,
    pressureEnabled: true,
    pressureMode: 'velocity-flex',
    pressureSensitivity: 1.0,
    blendMode: 'source-over',
    nibAngle: 35,
    taperEnds: true,
    inkFlow: 0.88,
  },
  {
    id: 'cal-uncial',
    name: 'Uncial 15° Chisel',
    category: 'calligraphy',
    description: 'Flat 15° manuscript nib for heavy horizontals & delicate verticals',
    tool: 'calligraphy',
    width: 9,
    opacity: 0.96,
    smoothing: 0.5,
    pressureEnabled: true,
    pressureMode: 'velocity-flex',
    pressureSensitivity: 0.9,
    blendMode: 'source-over',
    nibAngle: 15,
    taperEnds: false,
    inkFlow: 0.86,
  },
  {
    id: 'cal-sumi-brush',
    name: 'Sumi Tapered Brush',
    category: 'calligraphy',
    description: 'Expressive pointed calligraphy brush with dramatic stroke taper',
    tool: 'brush',
    width: 7.2,
    opacity: 0.96,
    smoothing: 0.62,
    pressureEnabled: true,
    pressureMode: 'calligraphic-taper',
    pressureSensitivity: 1.55,
    blendMode: 'source-over',
    nibAngle: 45,
    taperEnds: true,
    inkFlow: 0.95,
  },
];

export function getPageDimensions(size: PaperSize, orientation: PaperOrientation): { width: number; height: number } {
  let w = 794; // A4 @ 96dpi
  let h = 1123;
  switch (size) {
    case 'Letter':
      w = 816;
      h = 1056;
      break;
    case 'Legal':
      w = 816;
      h = 1344;
      break;
    case 'Square':
      w = 900;
      h = 900;
      break;
    case 'Infinite':
      w = 1800;
      h = 1400;
      break;
    case 'A4':
    default:
      w = 794;
      h = 1123;
      break;
  }
  if (orientation === 'landscape' && size !== 'Square') {
    return { width: h, height: w };
  }
  return { width: w, height: h };
}

export function drawPaperTemplate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  template: PaperTemplate,
  paperColor: string,
  margins: number,
  pageNumber: number,
  showPageNumber: boolean
) {
  ctx.save();
  ctx.fillStyle = paperColor || '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const isDarkPaper = isColorDark(paperColor);
  const lineMajor = isDarkPaper ? 'rgba(255,255,255,0.13)' : 'rgba(20,20,18,0.11)';
  const lineMinor = isDarkPaper ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,18,0.055)';
  const marginAccent = isDarkPaper ? 'rgba(220,100,80,0.35)' : 'rgba(180,60,50,0.28)';
  const textMuted = isDarkPaper ? 'rgba(255,255,255,0.42)' : 'rgba(20,20,18,0.38)';

  const pad = Math.max(24, margins || 48);

  if (template === 'ruled') {
    const spacing = 32;
    ctx.strokeStyle = lineMinor;
    ctx.lineWidth = 1;
    for (let y = pad + 40; y < height - pad; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
    }
    ctx.strokeStyle = marginAccent;
    ctx.beginPath();
    ctx.moveTo(pad + 56, pad);
    ctx.lineTo(pad + 56, height - pad);
    ctx.stroke();
  } else if (template === 'dotted') {
    const spacing = 24;
    ctx.fillStyle = lineMajor;
    for (let x = pad; x <= width - pad; x += spacing) {
      for (let y = pad; y <= height - pad; y += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (template === 'grid') {
    const spacing = 24;
    ctx.strokeStyle = lineMinor;
    ctx.lineWidth = 0.75;
    for (let x = pad; x <= width - pad; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, height - pad);
      ctx.stroke();
    }
    for (let y = pad; y <= height - pad; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
    }
  } else if (template === 'graph') {
    const minor = 12;
    const major = 60;
    for (let x = pad; x <= width - pad; x += minor) {
      const isMajor = (x - pad) % major === 0;
      ctx.strokeStyle = isMajor ? lineMajor : lineMinor;
      ctx.lineWidth = isMajor ? 1 : 0.6;
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, height - pad);
      ctx.stroke();
    }
    for (let y = pad; y <= height - pad; y += minor) {
      const isMajor = (y - pad) % major === 0;
      ctx.strokeStyle = isMajor ? lineMajor : lineMinor;
      ctx.lineWidth = isMajor ? 1 : 0.6;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
    }
  } else if (template === 'cornell') {
    const topBarY = pad + 72;
    const cueX = pad + Math.round((width - pad * 2) * 0.28);
    const summaryY = height - pad - 150;

    ctx.strokeStyle = lineMajor;
    ctx.lineWidth = 1.25;
    // Header line
    ctx.beginPath();
    ctx.moveTo(pad, topBarY);
    ctx.lineTo(width - pad, topBarY);
    ctx.stroke();
    // Cue column
    ctx.beginPath();
    ctx.moveTo(cueX, topBarY);
    ctx.lineTo(cueX, summaryY);
    ctx.stroke();
    // Summary bar
    ctx.beginPath();
    ctx.moveTo(pad, summaryY);
    ctx.lineTo(width - pad, summaryY);
    ctx.stroke();

    // Ruled lines inside main area & summary
    ctx.strokeStyle = lineMinor;
    ctx.lineWidth = 0.8;
    for (let y = topBarY + 32; y < summaryY; y += 28) {
      ctx.beginPath();
      ctx.moveTo(cueX + 12, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
    }
    for (let y = summaryY + 36; y < height - pad; y += 28) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
    }

    ctx.fillStyle = textMuted;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TOPIC / DATE', pad, pad + 20);
    ctx.fillText('CUES & QUESTIONS', pad, topBarY + 20);
    ctx.fillText('LECTURE NOTES', cueX + 14, topBarY + 20);
    ctx.fillText('SYNTHESIS & SUMMARY', pad, summaryY + 20);
  } else if (template === 'music') {
    const staffGap = 9;
    const staveSpacing = 88;
    ctx.strokeStyle = lineMajor;
    ctx.lineWidth = 0.9;
    for (let y = pad + 44; y < height - pad - 48; y += staveSpacing) {
      for (let s = 0; s < 5; s++) {
        ctx.beginPath();
        ctx.moveTo(pad, y + s * staffGap);
        ctx.lineTo(width - pad, y + s * staffGap);
        ctx.stroke();
      }
    }
  } else if (template === 'planner-daily') {
    const midX = Math.round(width * 0.56);
    ctx.strokeStyle = lineMajor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, pad + 54);
    ctx.lineTo(width - pad, pad + 54);
    ctx.moveTo(midX, pad + 54);
    ctx.lineTo(midX, height - pad);
    ctx.stroke();

    ctx.fillStyle = textMuted;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DAILY SCHEDULE', pad, pad + 42);
    ctx.fillText('PRIORITIES & NOTES', midX + 18, pad + 42);

    ctx.strokeStyle = lineMinor;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    for (let h = 7; h <= 21; h++) {
      const idx = h - 7;
      const y = pad + 84 + idx * 54;
      if (y > height - pad - 20) break;
      ctx.fillText(`${String(h).padStart(2, '0')}:00`, pad, y + 4);
      ctx.beginPath();
      ctx.moveTo(pad + 44, y);
      ctx.lineTo(midX - 16, y);
      ctx.stroke();
    }
    for (let y = pad + 90; y < height - pad - 20; y += 34) {
      ctx.beginPath();
      ctx.moveTo(midX + 18, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
    }
  } else if (template === 'planner-weekly') {
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const colW = (width - pad * 2) / 2;
    const rowH = (height - pad * 2 - 44) / 4;
    ctx.strokeStyle = lineMajor;
    ctx.lineWidth = 1;
    ctx.fillStyle = textMuted;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';

    for (let i = 0; i < 8; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = pad + col * colW;
      const y = pad + 44 + row * rowH;
      ctx.strokeRect(x, y, colW, rowH);
      ctx.fillText(i < 7 ? days[i] : 'WEEKLY REVIEW', x + 12, y + 20);
    }
  }

  if (showPageNumber) {
    ctx.fillStyle = textMuted;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    const label = String(pageNumber).padStart(2, '0');
    ctx.fillText(label, width - pad - 18, height - 22);
  }

  ctx.restore();
}

export function isColorDark(hex: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export function smoothPoints(points: InkPoint[], smoothing: number): InkPoint[] {
  if (points.length < 3 || smoothing <= 0) return points;
  const factor = Math.min(0.85, Math.max(0.05, smoothing));
  const result: InkPoint[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    result.push({
      x: curr.x * (1 - factor * 0.5) + ((prev.x + next.x) / 2) * (factor * 0.5),
      y: curr.y * (1 - factor * 0.5) + ((prev.y + next.y) / 2) * (factor * 0.5),
      p: curr.p * 0.7 + ((prev.p + next.p) / 2) * 0.3,
      tx: curr.tx,
      ty: curr.ty,
      t: curr.t,
    });
  }
  result.push(points[points.length - 1]);
  return result;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function computePointPressure(pts: InkPoint[], index: number, stroke: Stroke): number {
  const len = pts.length;
  const mode: PressureSimulationMode =
    stroke.pressureMode ?? (stroke.pressureEnabled ? 'velocity-flex' : 'constant');
  const sensitivity = Math.max(0.15, Math.min(2.2, stroke.pressureSensitivity ?? 1.0));
  const taperEnds = stroke.taperEnds ?? (mode === 'calligraphic-taper');

  let taper = 1;
  if (taperEnds && len >= 4) {
    const entryWindow = Math.min(5, Math.max(2, len * 0.16));
    const exitWindow = Math.min(6, Math.max(2.5, len * 0.2));
    const entry = smoothstep((index + 0.35) / entryWindow);
    const exit = smoothstep((len - 1 - index + 0.35) / exitWindow);
    taper = 0.22 + 0.78 * Math.min(entry, exit);
  }

  if (!stroke.pressureEnabled || mode === 'constant') {
    return 0.55 * (taperEnds ? taper : 1);
  }

  const prev = pts[Math.max(0, index - 1)];
  const curr = pts[index];
  const next = pts[Math.min(len - 1, index + 1)];

  if (mode === 'hardware') {
    const raw = curr.p > 0 ? curr.p : 0.55;
    const scaled = Math.max(0.08, Math.min(1.25, 0.55 + (raw - 0.55) * sensitivity));
    return scaled * taper;
  }

  // Velocity & directional downstroke flex simulation (works with mouse, trackpad, or stylus)
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(1, next.t - prev.t);
  const velocity = Math.min(2.8, dist / dt);

  // Slower motion yields higher nib pressure; fast flicks yield hairline strokes
  const velPressure = Math.max(0.22, Math.min(0.95, 0.92 - velocity * 0.34));

  // Downstrokes (dy > 0) naturally spread split fountain-pen tines wider than upstrokes
  const dirBias = dist > 0.4 ? (dy / dist) * 0.2 : 0;

  // Blend in hardware stylus pressure when present and distinct from mouse default (0.55 / 0.5)
  const hasRealHardware = curr.p > 0.01 && Math.abs(curr.p - 0.55) > 0.03 && Math.abs(curr.p - 0.5) > 0.03;
  const simulated = Math.max(0.15, Math.min(1.05, velPressure + dirBias));
  const combined = hasRealHardware ? curr.p * 0.65 + simulated * 0.35 : simulated;

  const adjusted = Math.max(0.1, Math.min(1.3, 0.55 + (combined - 0.55) * sensitivity));
  return adjusted * taper;
}

export function renderStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, isSelected = false) {
  const pts = stroke.smoothing > 0 ? smoothPoints(stroke.points, stroke.smoothing) : stroke.points;
  if (pts.length === 0) return;

  const effectiveBlend: InkBlendMode =
    stroke.blendMode ?? (stroke.tool === 'highlighter' ? 'multiply' : 'source-over');
  const inkFlow = Math.max(0.35, Math.min(1, stroke.inkFlow ?? 0.85));

  ctx.save();
  ctx.lineCap = stroke.tool === 'calligraphy' ? 'butt' : 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = stroke.opacity;
  ctx.globalCompositeOperation = effectiveBlend;

  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;

  if (pts.length === 1) {
    const p = pts[0];
    if (stroke.tool === 'calligraphy') {
      const nibAngle = ((stroke.nibAngle ?? 35) * Math.PI) / 180;
      const dx = Math.cos(nibAngle) * (stroke.width * 0.65);
      const dy = Math.sin(nibAngle) * (stroke.width * 0.65);
      ctx.lineWidth = Math.max(1.5, stroke.width * 0.25);
      ctx.beginPath();
      ctx.moveTo(p.x - dx, p.y - dy);
      ctx.lineTo(p.x + dx, p.y + dy);
      ctx.stroke();
    } else {
      const r = Math.max(0.75, (stroke.width * (stroke.pressureEnabled ? 0.5 + p.p : 1)) / 2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (stroke.tool === 'highlighter') {
    // Single continuous non-overlapping path so blend modes & alpha never double-tint at vertices
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  } else if (stroke.tool === 'calligraphy') {
    const nibAngle = ((stroke.nibAngle ?? 35) * Math.PI) / 180;
    const dx = Math.cos(nibAngle) * (stroke.width * 0.65);
    const dy = Math.sin(nibAngle) * (stroke.width * 0.65);
    const pressures = pts.map((_, idx) => computePointPressure(pts, idx, stroke));

    ctx.lineWidth = 0.65;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const scaleA = stroke.pressureEnabled ? 0.5 + pressures[i] * 0.85 : 1;
      const scaleB = stroke.pressureEnabled ? 0.5 + pressures[i + 1] * 0.85 : 1;

      ctx.beginPath();
      ctx.moveTo(a.x - dx * scaleA, a.y - dy * scaleA);
      ctx.lineTo(a.x + dx * scaleA, a.y + dy * scaleA);
      ctx.lineTo(b.x + dx * scaleB, b.y + dy * scaleB);
      ctx.lineTo(b.x - dx * scaleB, b.y - dy * scaleB);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (stroke.tool === 'pencil') {
    // Tactile graphite grain
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const pA = computePointPressure(pts, i, stroke);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(dist / 2));
      const w = stroke.width * (stroke.pressureEnabled ? 0.45 + pA * 0.85 : 1);
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        ctx.globalAlpha = stroke.opacity * (0.42 + seed * 0.48) * (0.7 + inkFlow * 0.3);
        ctx.beginPath();
        ctx.arc(x + (seed - 0.5) * w * 0.35, y + ((1 - seed) - 0.5) * w * 0.35, Math.max(0.6, w * 0.48), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (
    stroke.tool === 'fountain' ||
    stroke.tool === 'brush' ||
    stroke.pressureEnabled ||
    stroke.taperEnds
  ) {
    const pressures = pts.map((_, idx) => computePointPressure(pts, idx, stroke));
    const mode: PressureSimulationMode =
      stroke.pressureMode ?? (stroke.pressureEnabled ? 'velocity-flex' : 'constant');

    if (mode === 'constant' && !stroke.taperEnds) {
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    } else {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const avgP = (pressures[i] + pressures[i + 1]) / 2;

        let widthFactor = 1;
        if (stroke.tool === 'fountain') {
          widthFactor = 0.3 + avgP * 1.15;
        } else if (stroke.tool === 'brush') {
          widthFactor = 0.18 + avgP * 1.48;
        } else if (stroke.tool === 'ballpoint') {
          widthFactor = 0.72 + avgP * 0.45;
        } else {
          widthFactor = 0.45 + avgP * 0.95;
        }

        if (stroke.tiltEnabled && (a.tx || a.ty)) {
          const tiltMag = Math.min(45, Math.hypot(a.tx || 0, a.ty || 0));
          widthFactor *= 1 + tiltMag / 70;
        }

        // Subtle fountain/brush wet-ink pooling variation based on inkFlow & pressure
        if (stroke.tool === 'fountain' || stroke.tool === 'brush') {
          const flowMod = 0.74 + inkFlow * 0.26 * Math.min(1.15, 0.7 + avgP * 0.45);
          ctx.globalAlpha = Math.min(1, stroke.opacity * flowMod);
        }

        ctx.lineWidth = Math.max(0.65, stroke.width * widthFactor);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        ctx.quadraticCurveTo(a.x, a.y, midX, midY);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  } else {
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  if (isSelected) {
    const box = getStrokeBoundingBox(stroke);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(box.minX - 4, box.minY - 4, box.width + 8, box.height + 8);
  }

  ctx.restore();
}

export function getStrokeBoundingBox(stroke: Stroke) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of stroke.points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function strokeIntersectsCircle(stroke: Stroke, cx: number, cy: number, radius: number): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) return Math.hypot(pts[0].x - cx, pts[0].y - cy) <= radius + stroke.width / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    if (distanceToSegment(cx, cy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= radius + stroke.width / 2) {
      return true;
    }
  }
  return false;
}

export function splitStrokeByEraser(stroke: Stroke, cx: number, cy: number, radius: number): Stroke[] {
  const chunks: InkPoint[][] = [];
  let current: InkPoint[] = [];
  const threshold = radius + stroke.width * 0.5;
  for (const pt of stroke.points) {
    const inside = Math.hypot(pt.x - cx, pt.y - cy) <= threshold;
    if (inside) {
      if (current.length >= 2) chunks.push(current);
      current = [];
    } else {
      current.push(pt);
    }
  }
  if (current.length >= 2) chunks.push(current);
  return chunks.map((pts, idx) => ({
    ...stroke,
    id: idx === 0 ? stroke.id : `${stroke.id}_seg_${Date.now()}_${idx}`,
    points: pts,
  }));
}

export function isPointInPolygon(x: number, y: number, polygon: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export interface TemplateTextLayout {
  titleTop: number;
  titleLeft: number;
  titleRight: number;
  titleHeight: number;
  bodyTop: number;
  bodyLeft: number;
  bodyRight: number;
  bodyBottom: number;
  baselinePitch: number;
  hasRules: boolean;
}

/**
 * Single source of truth aligning InlineTextLayer, PNG export, and Margin Guides
 * directly onto drawPaperTemplate() lines and columns.
 */
export function getTemplateTextLayout(
  template: PaperTemplate,
  margins: number,
  dims: { width: number; height: number }
): TemplateTextLayout {
  const pad = Math.max(24, margins || 48);

  if (template === 'ruled') {
    // drawPaperTemplate draws first rule at pad + 40, then every 32px; red margin line at pad + 56
    return {
      titleTop: pad + 6,
      titleLeft: pad + 64,
      titleRight: pad,
      titleHeight: 34,
      bodyTop: pad + 40,
      bodyLeft: pad + 64,
      bodyRight: pad,
      bodyBottom: pad + 24,
      baselinePitch: 32,
      hasRules: true,
    };
  }

  if (template === 'cornell') {
    const topBarY = pad + 72;
    const cueX = pad + Math.round((dims.width - pad * 2) * 0.28);
    // drawPaperTemplate draws lecture note lines starting at topBarY + 32 every 28px; summary at height - pad - 150
    return {
      titleTop: pad + 24,
      titleLeft: pad,
      titleRight: pad,
      titleHeight: 44,
      bodyTop: topBarY + 32,
      bodyLeft: cueX + 14,
      bodyRight: pad,
      bodyBottom: pad + 154,
      baselinePitch: 28,
      hasRules: true,
    };
  }

  if (template === 'grid' || template === 'dotted') {
    return {
      titleTop: pad,
      titleLeft: pad + 6,
      titleRight: pad + 6,
      titleHeight: 36,
      bodyTop: pad + 48,
      bodyLeft: pad + 6,
      bodyRight: pad + 6,
      bodyBottom: pad + 24,
      baselinePitch: 24,
      hasRules: true,
    };
  }

  if (template === 'planner-daily') {
    const midX = Math.round(dims.width * 0.56);
    return {
      titleTop: pad,
      titleLeft: pad,
      titleRight: pad,
      titleHeight: 42,
      bodyTop: pad + 64,
      bodyLeft: midX + 18,
      bodyRight: pad,
      bodyBottom: pad + 24,
      baselinePitch: 34,
      hasRules: true,
    };
  }

  return {
    titleTop: pad,
    titleLeft: pad + 4,
    titleRight: pad + 4,
    titleHeight: 40,
    bodyTop: pad + 52,
    bodyLeft: pad + 4,
    bodyRight: pad + 4,
    bodyBottom: pad + 32,
    baselinePitch: 28,
    hasRules: template === 'graph',
  };
}

/**
 * Generates a high-DPI printable Custom Calibration Grid PNG for FOLIO Cam-to-Ink
 * optical pen tracking with 4 corner fiducial targets, rule guides, and orientation header.
 */
export function generateCamCalibrationGridDataUrl(width = 1240, height = 1754): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const margin = 84;
  const innerW = width - margin * 2;
  const innerH = height - margin * 2;

  // Subtle calibration dot/grid inside active paper area
  ctx.strokeStyle = 'rgba(20, 20, 18, 0.08)';
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = margin; x <= width - margin; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, height - margin);
    ctx.stroke();
  }
  for (let y = margin; y <= height - margin; y += step) {
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(width - margin, y);
    ctx.stroke();
  }

  // Active writing frame border
  ctx.strokeStyle = '#141412';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(margin, margin, innerW, innerH);

  // Center crosshair
  const cx = width / 2;
  const cy = height / 2;
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy);
  ctx.lineTo(cx + 28, cy);
  ctx.moveTo(cx, cy - 28);
  ctx.lineTo(cx, cy + 28);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.stroke();

  // 4 Corner Optical Fiducial Targets (for automatic/manual quad alignment)
  const corners = [
    { x: margin, y: margin, label: 'TL' },
    { x: width - margin, y: margin, label: 'TR' },
    { x: width - margin, y: height - margin, label: 'BR' },
    { x: margin, y: height - margin, label: 'BL' },
  ];

  for (const c of corners) {
    ctx.fillStyle = '#141412';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#141412';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    const lx = c.x < cx ? c.x - 36 : c.x + 22;
    const ly = c.y < cy ? c.y - 22 : c.y + 34;
    ctx.fillText(c.label, lx, ly);
  }

  // Header & Orientation instructions
  ctx.fillStyle = '#141412';
  ctx.font = '700 22px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('FOLIO · CAM-TO-INK OPTICAL CALIBRATION GRID', margin, 48);
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillStyle = '#52525B';
  ctx.fillText('TOP EDGE  ↑   Align 4 corner targets inside Cam-to-Ink ROI · Write normally with dark pen', margin, height - 34);

  return canvas.toDataURL('image/png');
}

