import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  Download,
  FlipHorizontal,
  FlipVertical,
  Grid3x3,
  GripHorizontal,
  Hand,
  Maximize2,
  Minimize2,
  PenTool,
  RefreshCw,
  RotateCw,
  Scan,
  Sparkles,
  Undo2,
  VideoOff,
  Wand2,
  X,
} from 'lucide-react';
import { InkPoint } from '../../types/folio';
import { generateCamCalibrationGridDataUrl } from '../../utils/inkEngine';

interface Point2D {
  x: number;
  y: number;
}

export interface CamCursorState {
  x: number;
  y: number;
  isDown: boolean;
  confidence: number;
}

interface FeatureVec {
  coreDark: number;
  pinchRatio: number;
  sharpness: number;
  shadowRing: number;
}

interface CamToInkPanelProps {
  dims: { width: number; height: number };
  strokeColor: string;
  hasCamStrokes: boolean;
  onClose: () => void;
  onCursorUpdate: (cursor: CamCursorState | null) => void;
  onStreamPoints: (pts: InkPoint[]) => void;
  onCommitStroke: (pts: InkPoint[]) => void;
  onUndoLastStroke: () => void;
  onSmoothRecentStrokes: () => void;
  onRecognizeCamInk: () => Promise<{ transcribedText: string; detectedKind?: string; summary?: string } | null>;
  onInsertRecognizedText: (text: string) => void;
  onNotify?: (msg: string) => void;
}

type TrackingMode = 'dark-nib' | 'color-tip';
type ContactMode = 'optical' | 'spacebar' | 'always';
type MountPreset = 'top-bezel' | 'overhead' | 'overhead-180';

const ANALYSIS_W = 320;
const ANALYSIS_H = 240;

function computeQuadToUnitHomography(src: [Point2D, Point2D, Point2D, Point2D]): number[] | null {
  const dst: [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[maxRow][col])) maxRow = row;
    }
    if (Math.abs(A[maxRow][col]) < 1e-8) return null;
    [A[col], A[maxRow]] = [A[maxRow], A[col]];
    [b[col], b[maxRow]] = [b[maxRow], b[col]];

    const pivot = A[col][col];
    for (let j = col; j < n; j++) A[col][j] /= pivot;
    b[col] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = A[row][col];
      for (let j = col; j < n; j++) A[row][j] -= factor * A[col][j];
      b[row] -= factor * b[col];
    }
  }

  return [...b, 1];
}

function mapPointViaHomography(H: number[], nx: number, ny: number): Point2D | null {
  const denom = H[6] * nx + H[7] * ny + H[8];
  if (Math.abs(denom) < 1e-6) return null;
  return {
    x: (H[0] * nx + H[1] * ny + H[2]) / denom,
    y: (H[3] * nx + H[4] * ny + H[5]) / denom,
  };
}

function isInsideQuad(nx: number, ny: number, quad: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = quad.length - 1; i < quad.length; j = i++) {
    const xi = quad[i].x;
    const yi = quad[i].y;
    const xj = quad[j].x;
    const yj = quad[j].y;
    const hit = yi > ny !== yj > ny && nx < ((xj - xi) * (ny - yi)) / (yj - yi + 1e-9) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function scoreFeatureVector(
  f: FeatureVec,
  liftedCalib: FeatureVec | null,
  touchingCalib: FeatureVec | null
): number {
  if (liftedCalib && touchingCalib) {
    // Linear projection between calibrated Lifted (0..25) and Touching (75..100) centroids
    const dx = touchingCalib.coreDark - liftedCalib.coreDark;
    const dp = touchingCalib.pinchRatio - liftedCalib.pinchRatio;
    const ds = touchingCalib.sharpness - liftedCalib.sharpness;
    const dr = touchingCalib.shadowRing - liftedCalib.shadowRing;
    const normSq = dx * dx + dp * dp + ds * ds + dr * dr;
    if (normSq > 1e-4) {
      const midX = (touchingCalib.coreDark + liftedCalib.coreDark) * 0.5;
      const midP = (touchingCalib.pinchRatio + liftedCalib.pinchRatio) * 0.5;
      const midS = (touchingCalib.sharpness + liftedCalib.sharpness) * 0.5;
      const midR = (touchingCalib.shadowRing + liftedCalib.shadowRing) * 0.5;
      const proj =
        ((f.coreDark - midX) * dx +
          (f.pinchRatio - midP) * dp +
          (f.sharpness - midS) * ds +
          (f.shadowRing - midR) * dr) /
        normSq;
      // proj = -0.5 at liftedCalib, +0.5 at touchingCalib -> map to 0..100 (50 = boundary)
      return Math.max(0, Math.min(100, Math.round(50 + proj * 75)));
    }
  }
  // Physics heuristic prior to calibration: tight tip-shadow pinch + focus sharpness + core contrast
  const raw = f.pinchRatio * 44 + f.coreDark * 34 + f.sharpness * 28 - f.shadowRing * 12;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export const CamToInkPanel: React.FC<CamToInkPanelProps> = ({
  dims,
  strokeColor,
  hasCamStrokes,
  onClose,
  onCursorUpdate,
  onStreamPoints,
  onCommitStroke,
  onUndoLastStroke,
  onSmoothRecentStrokes,
  onRecognizeCamInk,
  onInsertRecognizedText,
  onNotify,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const bgFrameRef = useRef<Uint8ClampedArray | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('user');

  // Top-camera UI placement: docked cleanly ON TOP + draggable + compact strip mode
  const [compactTopStrip, setCompactTopStrip] = useState(false);
  const [panelTab, setPanelTab] = useState<'touch' | 'mount' | 'ai'>('touch');
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragPanelRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  // Camera Mount preset (default Top Bezel laptop cam looking down at desk)
  const [mountPreset, setMountPreset] = useState<MountPreset>('top-bezel');
  const [mirrorX, setMirrorX] = useState(true);
  const [mirrorY, setMirrorY] = useState(false);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);

  // 4-corner ROI Quad [TL, TR, BR, BL]
  const [quad, setQuad] = useState<[Point2D, Point2D, Point2D, Point2D]>([
    { x: 0.14, y: 0.14 },
    { x: 0.86, y: 0.14 },
    { x: 0.9, y: 0.88 },
    { x: 0.1, y: 0.88 },
  ]);
  const dragCornerIdxRef = useRef<number | null>(null);

  // Tracking & non-inking pen Touch-vs-Lift calibration state
  const [trackingMode, setTrackingMode] = useState<TrackingMode>('dark-nib');
  const [contactMode, setContactMode] = useState<ContactMode>('optical');
  const [targetColor, setTargetColor] = useState<{ r: number; g: number; b: number }>({ r: 22, g: 24, b: 30 });
  const [colorTolerance, setColorTolerance] = useState(46);
  const [darkThreshold, setDarkThreshold] = useState(112);
  const [penDownThreshold, setPenDownThreshold] = useState(50);
  const [smoothing, setSmoothing] = useState(0.5);
  const [hasBaseline, setHasBaseline] = useState(false);
  const [showCalibMatPreview, setShowCalibMatPreview] = useState(false);

  // Multi-frame Touch-vs-Lift optical model
  const latestFeatureRef = useRef<FeatureVec | null>(null);
  const [calibStage, setCalibStage] = useState<'idle' | 'sampling-lifted' | 'sampling-touching'>('idle');
  const calibStageRef = useRef<'idle' | 'sampling-lifted' | 'sampling-touching'>('idle');
  const calibSamplesRef = useRef<FeatureVec[]>([]);
  const [liftedCalib, setLiftedCalib] = useState<FeatureVec | null>(null);
  const [touchingCalib, setTouchingCalib] = useState<FeatureVec | null>(null);
  const liftedCalibRef = useRef<FeatureVec | null>(null);
  const touchingCalibRef = useRef<FeatureVec | null>(null);
  const onNotifyRef = useRef(onNotify);
  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);
  useEffect(() => {
    liftedCalibRef.current = liftedCalib;
  }, [liftedCalib]);
  useEffect(() => {
    touchingCalibRef.current = touchingCalib;
  }, [touchingCalib]);

  // AI Vision state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiHint, setAiHint] = useState<string | null>(null);
  const [aiTranscript, setAiTranscript] = useState<string>('');

  // Manual touch overrides (Spacebar or Tactile Pad)
  const [spacePressed, setSpacePressed] = useState(false);
  const [padPressed, setPadPressed] = useState(false);

  // Live diagnostics
  const [diag, setDiag] = useState({
    fps: 0,
    contactScore: 0,
    isDown: false,
    detected: false,
    canvasX: 0,
    canvasY: 0,
    pinch: 0,
    sharpness: 0,
  });

  // Smoothing & Hysteresis refs
  const smoothedNormRef = useRef<Point2D | null>(null);
  const smoothedScoreRef = useRef<number>(0);
  const activeStrokePtsRef = useRef<InkPoint[]>([]);
  const isPenDownRef = useRef(false);
  const downStreakRef = useRef(0);
  const upStreakRef = useRef(0);
  const lastSampleTimeRef = useRef(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    onCursorUpdate(null);
  }, [onCursorUpdate]);

  const startCamera = useCallback(
    async (deviceId?: string, mode?: 'user' | 'environment') => {
      stopCamera();
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is unavailable in this browser context.');
        return;
      }
      try {
        const videoConstraint: MediaTrackConstraints = deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: { ideal: mode || facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } };

        const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
        const list = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        setDevices(list.filter((d) => d.kind === 'videoinput'));
      } catch (err: any) {
        setCameraError(err?.message || 'Camera permission denied or no camera detected.');
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  // Spacebar manual override
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const target = document.activeElement as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Draggable header listener
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragPanelRef.current) return;
      const dx = e.clientX - dragPanelRef.current.sx;
      const dy = e.clientY - dragPanelRef.current.sy;
      setDragOffset({
        x: dragPanelRef.current.ox + dx,
        y: Math.max(-40, dragPanelRef.current.oy + dy),
      });
    };
    const onUp = () => {
      dragPanelRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const applyMountPreset = (preset: MountPreset) => {
    setMountPreset(preset);
    if (preset === 'top-bezel') {
      setFacingMode('user');
      setMirrorX(true);
      setMirrorY(false);
      setRotation(0);
      setQuad([
        { x: 0.16, y: 0.14 },
        { x: 0.84, y: 0.14 },
        { x: 0.92, y: 0.9 },
        { x: 0.08, y: 0.9 },
      ]);
      onNotify?.('Mount: Top Bezel (Mirror X ON · Trapezoid Desk Perspective)');
    } else if (preset === 'overhead') {
      setFacingMode('environment');
      setMirrorX(false);
      setMirrorY(false);
      setRotation(0);
      setQuad([
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.1 },
        { x: 0.9, y: 0.9 },
        { x: 0.1, y: 0.9 },
      ]);
      onNotify?.('Mount: Overhead Top-Down Desk (Distal Nib Tracking)');
    } else {
      setFacingMode('environment');
      setMirrorX(false);
      setMirrorY(false);
      setRotation(180);
      setQuad([
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.1 },
        { x: 0.9, y: 0.9 },
        { x: 0.1, y: 0.9 },
      ]);
      onNotify?.('Mount: Overhead 180° Flipped');
    }
  };

  const handleCaptureBaseline = () => {
    const work = workCanvasRef.current;
    if (!work) return;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const frame = ctx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H);
    bgFrameRef.current = new Uint8ClampedArray(frame.data);
    setHasBaseline(true);
    onNotify?.('Blank paper background locked — non-inking pen contrast maximized');
  };

  const beginCalibSampling = (mode: 'sampling-lifted' | 'sampling-touching') => {
    calibSamplesRef.current = [];
    calibStageRef.current = mode;
    setCalibStage(mode);
  };

  const handleAutoDetectGrid = () => {
    const work = workCanvasRef.current;
    if (!work) return;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const data = ctx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H).data;

    const findMarkerInRegion = (x0: number, y0: number, x1: number, y1: number, fallback: Point2D): Point2D => {
      let bestScore = 0;
      let bestX = fallback.x * ANALYSIS_W;
      let bestY = fallback.y * ANALYSIS_H;
      for (let y = Math.max(6, y0); y < Math.min(ANALYSIS_H - 6, y1); y += 2) {
        for (let x = Math.max(6, x0); x < Math.min(ANALYSIS_W - 6, x1); x += 2) {
          const idx = (y * ANALYSIS_W + x) * 4;
          const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          if (lum > 110) continue;
          let ringSum = 0;
          const offsets = [
            [-4, 0],
            [4, 0],
            [0, -4],
            [0, 4],
          ];
          for (const [ox, oy] of offsets) {
            const oIdx = ((y + oy) * ANALYSIS_W + (x + ox)) * 4;
            ringSum += 0.299 * data[oIdx] + 0.587 * data[oIdx + 1] + 0.114 * data[oIdx + 2];
          }
          const avgRing = ringSum / 4;
          const score = avgRing - lum;
          if (score > bestScore && avgRing > 135) {
            bestScore = score;
            bestX = x;
            bestY = y;
          }
        }
      }
      return bestScore > 45 ? { x: bestX / ANALYSIS_W, y: bestY / ANALYSIS_H } : fallback;
    };

    const halfW = Math.round(ANALYSIS_W * 0.45);
    const halfH = Math.round(ANALYSIS_H * 0.45);
    setQuad([
      findMarkerInRegion(8, 8, halfW, halfH, { x: 0.12, y: 0.12 }),
      findMarkerInRegion(ANALYSIS_W - halfW, 8, ANALYSIS_W - 8, halfH, { x: 0.88, y: 0.12 }),
      findMarkerInRegion(ANALYSIS_W - halfW, ANALYSIS_H - halfH, ANALYSIS_W - 8, ANALYSIS_H - 8, { x: 0.9, y: 0.9 }),
      findMarkerInRegion(8, ANALYSIS_H - halfH, halfW, ANALYSIS_H - 8, { x: 0.1, y: 0.9 }),
    ]);
    onNotify?.('Auto-snapped ROI onto calibration grid targets');
  };

  // Pure On-Device Computer Vision: Auto-detect bright white paper sheet quadrilateral corners [TL, TR, BR, BL]
  const handleAiCalibrateScene = async () => {
    const work = workCanvasRef.current;
    if (!work) {
      onNotify?.('Start camera first to auto-detect paper boundaries');
      return;
    }
    setAiBusy(true);
    setAiHint(null);
    try {
      const ctx = work.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const data = ctx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H).data;

      // Sample luminance percentile to adapt to room exposure
      const lums: number[] = [];
      for (let y = 8; y < ANALYSIS_H - 8; y += 6) {
        for (let x = 8; x < ANALYSIS_W - 8; x += 6) {
          const idx = (y * ANALYSIS_W + x) * 4;
          lums.push(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
        }
      }
      lums.sort((a, b) => a - b);
      const p75 = lums[Math.floor(lums.length * 0.72)] ?? 175;
      const paperLumMin = Math.max(135, p75 - 16);

      // Build coarse grid mask (step 4px) of neutral bright pixels (white/cream sheet)
      const step = 4;
      const gw = Math.floor(ANALYSIS_W / step);
      const gh = Math.floor(ANALYSIS_H / step);
      const mask = new Uint8Array(gw * gh);

      for (let gy = 1; gy < gh - 1; gy++) {
        for (let gx = 1; gx < gw - 1; gx++) {
          const x = gx * step;
          const y = gy * step;
          const idx = (y * ANALYSIS_W + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum >= paperLumMin && chroma < 55) {
            mask[gy * gw + gx] = 1;
          }
        }
      }

      // Filter isolated specular spots: require >= 5 bright neighbors in 3x3 neighborhood
      const sheetPts: { x: number; y: number }[] = [];
      for (let gy = 2; gy < gh - 2; gy++) {
        for (let gx = 2; gx < gw - 2; gx++) {
          if (!mask[gy * gw + gx]) continue;
          let count = 0;
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              if (mask[(gy + oy) * gw + (gx + ox)]) count++;
            }
          }
          if (count >= 6) {
            sheetPts.push({ x: (gx * step) / ANALYSIS_W, y: (gy * step) / ANALYSIS_H });
          }
        }
      }

      if (sheetPts.length >= 40) {
        let tl = sheetPts[0];
        let tr = sheetPts[0];
        let br = sheetPts[0];
        let bl = sheetPts[0];
        let minSum = Infinity;
        let maxSum = -Infinity;
        let maxDiffXMinusY = -Infinity;
        let maxDiffYMinusX = -Infinity;

        for (const p of sheetPts) {
          const s = p.x + p.y;
          const dxy = p.x - p.y;
          const dyx = p.y - p.x;
          if (s < minSum) { minSum = s; tl = p; }
          if (s > maxSum) { maxSum = s; br = p; }
          if (dxy > maxDiffXMinusY) { maxDiffXMinusY = dxy; tr = p; }
          if (dyx > maxDiffYMinusX) { maxDiffYMinusX = dyx; bl = p; }
        }

        const clamp01 = (v: number) => Math.max(0.03, Math.min(0.97, v));
        setQuad([
          { x: clamp01(tl.x), y: clamp01(tl.y) },
          { x: clamp01(tr.x), y: clamp01(tr.y) },
          { x: clamp01(br.x), y: clamp01(br.y) },
          { x: clamp01(bl.x), y: clamp01(bl.y) },
        ]);
        handleCaptureBaseline();
        setAiHint('Auto-framed blank paper corners locally & locked background baseline.');
        onNotify?.('Local CV aligned paper sheet corners & locked baseline');
      } else {
        setAiHint('Could not isolate bright sheet edges — drag TL/TR/BR/BL handles or snap to Custom Grid.');
        onNotify?.('Adjust lighting or drag 4 corner handles onto your paper');
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiTranscribe = async () => {
    setAiBusy(true);
    try {
      const result = await onRecognizeCamInk();
      if (result?.transcribedText) {
        setAiTranscript(result.transcribedText);
        onNotify?.('Recognized camera handwriting locally (offline)');
      } else {
        setAiHint('No handwriting strokes found on canvas yet.');
      }
    } catch (err: any) {
      setAiHint(err?.message || 'Local recognition failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleDownloadCalibrationGrid = () => {
    const url = generateCamCalibrationGridDataUrl(1240, 1754);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FOLIO_CamToInk_Calibration_Grid.png';
    a.click();
    onNotify?.('Downloaded printable Cam-to-Ink Calibration Grid PNG');
  };

  // Main 30-60fps Optical Tracking & Multi-Feature Touch-vs-Lift Loop
  useEffect(() => {
    if (!cameraActive) return;
    let rafId = 0;
    let frameCount = 0;
    let fpsTimer = performance.now();
    let currentFps = 0;

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const video = videoRef.current;
      const preview = previewCanvasRef.current;
      if (!video || !preview || video.readyState < 2) return;

      if (!workCanvasRef.current) {
        workCanvasRef.current = document.createElement('canvas');
        workCanvasRef.current.width = ANALYSIS_W;
        workCanvasRef.current.height = ANALYSIS_H;
      }
      const work = workCanvasRef.current;
      const wCtx = work.getContext('2d', { willReadFrequently: true });
      const pCtx = preview.getContext('2d');
      if (!wCtx || !pCtx) return;

      // Mirror & rotate synchronously so preview and CV coordinates match 1:1
      wCtx.save();
      wCtx.clearRect(0, 0, ANALYSIS_W, ANALYSIS_H);
      wCtx.translate(ANALYSIS_W / 2, ANALYSIS_H / 2);
      wCtx.scale(mirrorX ? -1 : 1, mirrorY ? -1 : 1);
      wCtx.rotate((rotation * Math.PI) / 180);
      const drawW = rotation === 90 || rotation === 270 ? ANALYSIS_H : ANALYSIS_W;
      const drawH = rotation === 90 || rotation === 270 ? ANALYSIS_W : ANALYSIS_H;
      wCtx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
      wCtx.restore();

      pCtx.clearRect(0, 0, ANALYSIS_W, ANALYSIS_H);
      pCtx.drawImage(work, 0, 0);

      const imgData = wCtx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H);
      const data = imgData.data;
      const bg = bgFrameRef.current;

      const minX = Math.max(4, Math.floor(Math.min(...quad.map((q) => q.x)) * ANALYSIS_W));
      const maxX = Math.min(ANALYSIS_W - 5, Math.ceil(Math.max(...quad.map((q) => q.x)) * ANALYSIS_W));
      const minY = Math.max(4, Math.floor(Math.min(...quad.map((q) => q.y)) * ANALYSIS_H));
      const maxY = Math.min(ANALYSIS_H - 5, Math.ceil(Math.max(...quad.map((q) => q.y)) * ANALYSIS_H));

      const candidates: { x: number; y: number; weight: number; lum: number }[] = [];

      for (let y = minY; y <= maxY; y += 2) {
        for (let x = minX; x <= maxX; x += 2) {
          const nx = x / ANALYSIS_W;
          const ny = y / ANALYSIS_H;
          if (!isInsideQuad(nx, ny, quad)) continue;

          const idx = (y * ANALYSIS_W + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          if (trackingMode === 'color-tip') {
            const dist = Math.hypot(r - targetColor.r, g - targetColor.g, b - targetColor.b);
            if (dist < colorTolerance) {
              candidates.push({ x, y, weight: 1 - dist / colorTolerance, lum });
            }
          } else {
            let bgDiff = 0;
            if (bg) {
              const bgLum = 0.299 * bg[idx] + 0.587 * bg[idx + 1] + 0.114 * bg[idx + 2];
              bgDiff = bgLum - lum;
            }
            const passesDark = bg
              ? bgDiff > Math.max(24, 118 - darkThreshold) && lum < 185
              : lum < darkThreshold;
            if (passesDark) {
              const weight = bg ? Math.min(1, bgDiff / 88) : Math.min(1, (darkThreshold - lum) / 60 + 0.2);
              candidates.push({ x, y, weight, lum });
            }
          }
        }
      }

      let tipNorm: Point2D | null = null;
      let rawContactScore = 0;
      let currentFeatures: FeatureVec | null = null;

      if (candidates.length > 0 && candidates.length < 4200) {
        let tipCluster: { x: number; y: number; weight: number; lum: number }[] = [];

        if (mountPreset === 'top-bezel') {
          // Top-bezel laptop webcam: pen enters from bottom -> uppermost narrow edge is the nib tip
          const sortedByY = [...candidates].sort((a, b) => a.y - b.y);
          tipCluster = sortedByY.slice(0, Math.max(1, Math.min(22, Math.ceil(sortedByY.length * 0.18))));
        } else {
          // Overhead top-down camera: find heavy grip/hand centroid first, then pick distal narrow tip farthest from grip
          let massX = 0;
          let massY = 0;
          let massW = 0;
          for (const c of candidates) {
            massX += c.x * c.weight;
            massY += c.y * c.weight;
            massW += c.weight;
          }
          const gx = massW > 0 ? massX / massW : ANALYSIS_W / 2;
          const gy = massW > 0 ? massY / massW : ANALYSIS_H / 2;
          const byDistFromGrip = [...candidates].sort(
            (a, b) => Math.hypot(b.x - gx, b.y - gy) - Math.hypot(a.x - gx, a.y - gy)
          );
          tipCluster = byDistFromGrip.slice(0, Math.max(1, Math.min(20, Math.ceil(byDistFromGrip.length * 0.16))));
        }

        let sumX = 0;
        let sumY = 0;
        let sumW = 0;
        let coreContrastSum = 0;

        for (const c of tipCluster) {
          sumX += c.x * c.weight;
          sumY += c.y * c.weight;
          sumW += c.weight;
          coreContrastSum += c.weight;
        }

        if (sumW > 0) {
          const cx = Math.round(sumX / sumW);
          const cy = Math.round(sumY / sumW);
          tipNorm = { x: cx / ANALYSIS_W, y: cy / ANALYSIS_H };

          // 1) Core tip darkness vs surrounding paper
          const coreDark = Math.min(1, coreContrastSum / tipCluster.length);

          // 2) Cast-shadow ring (6..14px around tip): separated cast shadows when pen is lifted increase shadowRing!
          let ringDarknessSum = 0;
          let ringCount = 0;
          const ringDirs = [
            [8, 0], [-8, 0], [0, 8], [0, -8],
            [7, 7], [-7, 7], [7, -7], [-7, -7],
            [12, 4], [-12, 4], [4, 12], [-4, 12],
          ];
          for (const [rx, ry] of ringDirs) {
            const px = Math.max(1, Math.min(ANALYSIS_W - 2, cx + rx));
            const py = Math.max(1, Math.min(ANALYSIS_H - 2, cy + ry));
            const rIdx = (py * ANALYSIS_W + px) * 4;
            const rLum = 0.299 * data[rIdx] + 0.587 * data[rIdx + 1] + 0.114 * data[rIdx + 2];
            if (bg) {
              const bgLum = 0.299 * bg[rIdx] + 0.587 * bg[rIdx + 1] + 0.114 * bg[rIdx + 2];
              ringDarknessSum += Math.max(0, Math.min(1, (bgLum - rLum) / 65));
            } else {
              ringDarknessSum += Math.max(0, Math.min(1, (205 - rLum) / 110));
            }
            ringCount++;
          }
          const shadowRing = ringCount > 0 ? ringDarknessSum / ringCount : 0;

          // 3) Tip-to-shadow convergence & cluster compactness
          let spread = 0;
          for (const c of tipCluster) spread += Math.hypot(c.x - cx, c.y - cy);
          const compactness = Math.max(0, 1 - spread / Math.max(1, tipCluster.length) / 20);
          const pinchRatio = Math.max(0, Math.min(1, (coreDark * 0.65 + compactness * 0.35) / (1 + shadowRing * 0.55)));

          // 4) Local luminance sharpness around nib plane
          let gradSum = 0;
          const pxL = Math.max(2, Math.min(ANALYSIS_W - 3, cx));
          const pyL = Math.max(2, Math.min(ANALYSIS_H - 3, cy));
          const lumAt = (x: number, y: number) => {
            const ii = (y * ANALYSIS_W + x) * 4;
            return 0.299 * data[ii] + 0.587 * data[ii + 1] + 0.114 * data[ii + 2];
          };
          gradSum += Math.abs(lumAt(pxL + 2, pyL) - lumAt(pxL - 2, pyL));
          gradSum += Math.abs(lumAt(pxL, pyL + 2) - lumAt(pxL, pyL - 2));
          const sharpness = Math.min(1, gradSum / 140);

          currentFeatures = { coreDark, pinchRatio, sharpness, shadowRing };
          latestFeatureRef.current = currentFeatures;

          // Collect guided multi-frame calibration samples if active
          if (calibStageRef.current !== 'idle') {
            calibSamplesRef.current.push(currentFeatures);
            if (calibSamplesRef.current.length >= 15) {
              const samples = calibSamplesRef.current;
              const avg: FeatureVec = {
                coreDark: samples.reduce((s, v) => s + v.coreDark, 0) / samples.length,
                pinchRatio: samples.reduce((s, v) => s + v.pinchRatio, 0) / samples.length,
                sharpness: samples.reduce((s, v) => s + v.sharpness, 0) / samples.length,
                shadowRing: samples.reduce((s, v) => s + v.shadowRing, 0) / samples.length,
              };
              if (calibStageRef.current === 'sampling-lifted') {
                liftedCalibRef.current = avg;
                setLiftedCalib(avg);
                onNotifyRef.current?.('Learned LIFTED pen baseline (15 frames)');
              } else {
                touchingCalibRef.current = avg;
                setTouchingCalib(avg);
                setPenDownThreshold(50);
                onNotifyRef.current?.('Learned TOUCHING paper baseline — Touch vs Lift active!');
              }
              calibStageRef.current = 'idle';
              setCalibStage('idle');
            }
          }

          rawContactScore = scoreFeatureVector(
            currentFeatures,
            liftedCalibRef.current,
            touchingCalibRef.current
          );
        }
      }

      smoothedScoreRef.current = smoothedScoreRef.current * 0.5 + rawContactScore * 0.5;
      const smoothScore = Math.round(smoothedScoreRef.current);

      const H = computeQuadToUnitHomography(quad);
      let mappedCanvasPt: Point2D | null = null;
      let airJump = false;

      if (tipNorm && H) {
        const prev = smoothedNormRef.current;
        if (prev && Math.hypot(tipNorm.x - prev.x, tipNorm.y - prev.y) > 0.16) {
          airJump = true;
        }
        const alpha = 1 - Math.min(0.88, Math.max(0.1, smoothing));
        const nextNorm =
          prev && !airJump
            ? { x: prev.x + (tipNorm.x - prev.x) * alpha, y: prev.y + (tipNorm.y - prev.y) * alpha }
            : tipNorm;
        smoothedNormRef.current = nextNorm;

        const unit = mapPointViaHomography(H, nextNorm.x, nextNorm.y);
        if (unit) {
          mappedCanvasPt = {
            x: Math.max(0, Math.min(dims.width, unit.x * dims.width)),
            y: Math.max(0, Math.min(dims.height, unit.y * dims.height)),
          };
        }
      } else {
        smoothedNormRef.current = null;
      }

      // If rapid air jump across paper, commit any open stroke immediately so lines never bridge
      if (airJump && isPenDownRef.current) {
        if (activeStrokePtsRef.current.length >= 2) {
          onCommitStroke([...activeStrokePtsRef.current]);
        } else {
          onStreamPoints([]);
        }
        activeStrokePtsRef.current = [];
        isPenDownRef.current = false;
        downStreakRef.current = 0;
      }

      // Multi-frame hysteresis contact state decision
      let targetDown = false;
      if (mappedCanvasPt) {
        if (contactMode === 'always') {
          targetDown = true;
        } else if (contactMode === 'spacebar') {
          targetDown = spacePressed || padPressed;
        } else if (spacePressed || padPressed) {
          targetDown = true;
        } else {
          const threshold = isPenDownRef.current ? Math.max(10, penDownThreshold - 6) : penDownThreshold;
          targetDown = smoothScore >= threshold;
        }
      }

      let nextDown = isPenDownRef.current;
      if (contactMode === 'always' || contactMode === 'spacebar' || spacePressed || padPressed) {
        nextDown = targetDown;
      } else {
        if (targetDown) {
          downStreakRef.current += 1;
          upStreakRef.current = 0;
          if (!isPenDownRef.current && downStreakRef.current >= 2) nextDown = true;
        } else {
          upStreakRef.current += 1;
          downStreakRef.current = 0;
          if (isPenDownRef.current && upStreakRef.current >= 3) nextDown = false;
        }
      }

      const now = performance.now();
      if (mappedCanvasPt) {
        onCursorUpdate({
          x: mappedCanvasPt.x,
          y: mappedCanvasPt.y,
          isDown: nextDown,
          confidence: smoothScore,
        });

        if (nextDown) {
          const prevPt = activeStrokePtsRef.current[activeStrokePtsRef.current.length - 1];
          const dt = Math.max(8, now - lastSampleTimeRef.current);
          const dist = prevPt ? Math.hypot(mappedCanvasPt.x - prevPt.x, mappedCanvasPt.y - prevPt.y) : 99;
          const speed = dist / dt;
          const simPressure = Math.max(0.28, Math.min(0.95, 0.88 - speed * 0.28));

          if (!prevPt || dist >= 1.8) {
            activeStrokePtsRef.current.push({
              x: mappedCanvasPt.x,
              y: mappedCanvasPt.y,
              p: simPressure,
              t: now,
            });
            onStreamPoints([...activeStrokePtsRef.current]);
          }
          isPenDownRef.current = true;
        } else if (isPenDownRef.current) {
          if (activeStrokePtsRef.current.length >= 2) {
            onCommitStroke([...activeStrokePtsRef.current]);
          } else {
            onStreamPoints([]);
          }
          activeStrokePtsRef.current = [];
          isPenDownRef.current = false;
        }
        lastSampleTimeRef.current = now;
      } else {
        onCursorUpdate(null);
        if (isPenDownRef.current) {
          if (activeStrokePtsRef.current.length >= 2) {
            onCommitStroke([...activeStrokePtsRef.current]);
          } else {
            onStreamPoints([]);
          }
          activeStrokePtsRef.current = [];
          isPenDownRef.current = false;
        }
      }

      // Draw ROI quad + TOP EDGE indicator + handles + live nib crosshair onto preview
      pCtx.save();
      pCtx.strokeStyle = nextDown ? '#10B981' : '#F59E0B';
      pCtx.lineWidth = 1.75;
      pCtx.beginPath();
      pCtx.moveTo(quad[0].x * ANALYSIS_W, quad[0].y * ANALYSIS_H);
      for (let i = 1; i < 4; i++) pCtx.lineTo(quad[i].x * ANALYSIS_W, quad[i].y * ANALYSIS_H);
      pCtx.closePath();
      pCtx.stroke();

      // Highlight top edge of paper ROI
      pCtx.strokeStyle = '#3B82F6';
      pCtx.lineWidth = 2.5;
      pCtx.beginPath();
      pCtx.moveTo(quad[0].x * ANALYSIS_W, quad[0].y * ANALYSIS_H);
      pCtx.lineTo(quad[1].x * ANALYSIS_W, quad[1].y * ANALYSIS_H);
      pCtx.stroke();

      const cornerLabels = ['TL', 'TR', 'BR', 'BL'];
      quad.forEach((c, idx) => {
        const px = c.x * ANALYSIS_W;
        const py = c.y * ANALYSIS_H;
        pCtx.fillStyle = '#FFFFFF';
        pCtx.strokeStyle = '#1E3A8A';
        pCtx.lineWidth = 2;
        pCtx.beginPath();
        pCtx.arc(px, py, 5.5, 0, Math.PI * 2);
        pCtx.fill();
        pCtx.stroke();
        pCtx.fillStyle = '#141412';
        pCtx.font = '700 8px monospace';
        pCtx.fillText(cornerLabels[idx], px + 7, py + 3);
      });

      if (smoothedNormRef.current) {
        const tx = smoothedNormRef.current.x * ANALYSIS_W;
        const ty = smoothedNormRef.current.y * ANALYSIS_H;
        pCtx.strokeStyle = nextDown ? '#10B981' : '#F59E0B';
        pCtx.lineWidth = 2;
        pCtx.beginPath();
        pCtx.arc(tx, ty, nextDown ? 6.5 : 10, 0, Math.PI * 2);
        pCtx.stroke();
        pCtx.fillStyle = nextDown ? '#10B981' : '#F59E0B';
        pCtx.beginPath();
        pCtx.arc(tx, ty, 2.5, 0, Math.PI * 2);
        pCtx.fill();
      }
      pCtx.restore();

      frameCount++;
      if (now - fpsTimer >= 350) {
        currentFps = Math.round((frameCount * 1000) / (now - fpsTimer));
        frameCount = 0;
        fpsTimer = now;
        setDiag({
          fps: currentFps,
          contactScore: smoothScore,
          isDown: nextDown,
          detected: Boolean(mappedCanvasPt),
          canvasX: mappedCanvasPt ? Math.round(mappedCanvasPt.x) : 0,
          canvasY: mappedCanvasPt ? Math.round(mappedCanvasPt.y) : 0,
          pinch: currentFeatures ? Math.round(currentFeatures.pinchRatio * 100) : 0,
          sharpness: currentFeatures ? Math.round(currentFeatures.sharpness * 100) : 0,
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    cameraActive,
    mirrorX,
    mirrorY,
    rotation,
    mountPreset,
    quad,
    trackingMode,
    contactMode,
    targetColor,
    colorTolerance,
    darkThreshold,
    penDownThreshold,
    smoothing,
    spacePressed,
    padPressed,
    dims.width,
    dims.height,
    onCursorUpdate,
    onStreamPoints,
    onCommitStroke,
  ]);

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    let closestIdx = -1;
    let closestDist = 0.085;
    quad.forEach((c, idx) => {
      const d = Math.hypot(c.x - nx, c.y - ny);
      if (d < closestDist) {
        closestDist = d;
        closestIdx = idx;
      }
    });
    if (closestIdx >= 0) {
      dragCornerIdxRef.current = closestIdx;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (trackingMode === 'color-tip' && workCanvasRef.current) {
      const ctx = workCanvasRef.current.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const px = Math.max(0, Math.min(ANALYSIS_W - 1, Math.round(nx * ANALYSIS_W)));
        const py = Math.max(0, Math.min(ANALYSIS_H - 1, Math.round(ny * ANALYSIS_H)));
        const d = ctx.getImageData(px, py, 1, 1).data;
        setTargetColor({ r: d[0], g: d[1], b: d[2] });
        onNotify?.(`Locked pen tip color RGB(${d[0]}, ${d[1]}, ${d[2]})`);
      }
    }
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragCornerIdxRef.current === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    const idx = dragCornerIdxRef.current;
    setQuad((prev) => {
      const copy = [...prev] as [Point2D, Point2D, Point2D, Point2D];
      copy[idx] = { x: nx, y: ny };
      return copy;
    });
  };

  const handlePreviewPointerUp = () => {
    dragCornerIdxRef.current = null;
  };

  return (
    <div
      className={`fixed top-14 left-1/2 z-50 flex flex-col overflow-hidden rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)]/98 shadow-2xl backdrop-blur-md ${
        compactTopStrip ? 'w-[480px] max-w-[96vw]' : 'w-[700px] max-w-[96vw]'
      }`}
      style={{
        transform: `translate(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px)`,
      }}
    >
      {/* Draggable Top Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragPanelRef.current = {
            sx: e.clientX,
            sy: e.clientY,
            ox: dragOffset.x,
            oy: dragOffset.y,
          };
        }}
        className="flex cursor-grab items-center justify-between border-b border-[var(--folio-border)] bg-[var(--folio-surface-alt)]/80 px-3 py-1.5 active:cursor-grabbing"
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="h-3.5 w-3.5 text-[var(--folio-ink-subtle)]" />
          <Camera className="h-3.5 w-3.5 text-[var(--folio-accent)]" />
          <span className="text-xs font-semibold text-[var(--folio-ink)]">Cam-to-Ink · Top Camera</span>
          <span
            className={`font-mono-tabular rounded px-1.5 py-0.5 text-[10px] font-semibold ${
              diag.isDown
                ? 'bg-emerald-600 text-white'
                : diag.detected
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                  : 'bg-black/10 text-[var(--folio-ink-muted)] dark:bg-white/10'
            }`}
          >
            {diag.isDown ? 'TOUCHING · WRITING' : diag.detected ? 'LIFTED · HOVERING' : 'SEEKING PEN'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndoLastStroke}
            className="rounded border border-[var(--folio-border)] p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
            title="Undo Last Camera Stroke"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCompactTopStrip((v) => !v)}
            className="rounded border border-[var(--folio-border)] p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
            title={compactTopStrip ? 'Expand Top Camera HUD' : 'Collapse to Slim Top Strip'}
          >
            {compactTopStrip ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded p-1 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface)] hover:text-[var(--folio-ink)]"
            aria-label="Close Cam-to-Ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <video ref={videoRef} playsInline muted className="hidden" />

      {/* Main Horizontal Top-Docked Layout: Camera on Top-Left, Smart Controls on Right */}
      <div className={`grid gap-3 p-2.5 ${compactTopStrip ? 'grid-cols-12 items-center' : 'grid-cols-1 sm:grid-cols-12'}`}>
        {/* Live Top Camera Feed */}
        <div className={`${compactTopStrip ? 'col-span-5' : 'sm:col-span-5'} overflow-hidden rounded-lg border border-[var(--folio-border)] bg-neutral-950`}>
          {cameraError ? (
            <div className="flex h-36 flex-col items-center justify-center gap-2 p-3 text-center text-xs text-neutral-300">
              <VideoOff className="h-5 w-5 text-red-400" />
              <p className="text-[10px] text-neutral-300">{cameraError}</p>
              <button
                type="button"
                onClick={() => startCamera()}
                className="inline-flex items-center gap-1 rounded bg-[var(--folio-accent)] px-2.5 py-1 text-[10px] font-medium text-white"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            </div>
          ) : (
            <canvas
              ref={previewCanvasRef}
              width={ANALYSIS_W}
              height={ANALYSIS_H}
              onPointerDown={handlePreviewPointerDown}
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={handlePreviewPointerUp}
              onPointerCancel={handlePreviewPointerUp}
              className={`block w-full cursor-crosshair touch-none ${compactTopStrip ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}
              title="Drag TL/TR/BR/BL corners to frame blank paper · Click nib in Color Tip mode"
            />
          )}

          {/* Touch-vs-Lift Live Bar */}
          <div className="border-t border-white/10 bg-neutral-900 px-2.5 py-1 text-[10px] text-neutral-300">
            <div className="flex items-center justify-between font-mono-tabular">
              <span>{diag.detected ? `(${diag.canvasX}, ${diag.canvasY})` : 'No nib'} · {diag.fps}fps</span>
              <span>Contact {diag.contactScore}/100</span>
            </div>
            <div className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
              <div
                className={`h-full transition-all duration-75 ${diag.isDown ? 'bg-emerald-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.min(100, Math.max(3, diag.contactScore))}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white"
                style={{ left: `${penDownThreshold}%` }}
                title={`Pen-Down Threshold (${penDownThreshold})`}
              />
            </div>
          </div>
        </div>

        {/* Right Column: Compact Strip or Tabbed Top Studio */}
        {compactTopStrip ? (
          <div className="col-span-7 flex flex-col gap-2 text-[11px]">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleAiCalibrateScene}
                disabled={aiBusy}
                className="inline-flex items-center justify-center gap-1 rounded border border-[var(--folio-accent)] bg-[var(--folio-accent)]/10 px-2 py-1.5 text-[10px] font-semibold text-[var(--folio-accent)] hover:bg-[var(--folio-accent)] hover:text-white disabled:opacity-50"
              >
                <Wand2 className="h-3 w-3" /> {aiBusy ? 'Scanning...' : 'Auto Paper'}
              </button>
              <button
                type="button"
                onClick={handleCaptureBaseline}
                className="inline-flex items-center justify-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-[10px] font-medium"
              >
                <Sparkles className="h-3 w-3" /> {hasBaseline ? 'Paper Locked' : 'Lock Blank Paper'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => beginCalibSampling('sampling-lifted')}
                className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-1 text-[10px] font-medium hover:border-[var(--folio-accent)]"
              >
                {calibStage === 'sampling-lifted' ? 'Sampling...' : liftedCalib ? '✓ Lifted Calibrated' : '1. Calibrate Lifted'}
              </button>
              <button
                type="button"
                onClick={() => beginCalibSampling('sampling-touching')}
                className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-1 text-[10px] font-medium hover:border-[var(--folio-accent)]"
              >
                {calibStage === 'sampling-touching' ? 'Sampling...' : touchingCalib ? '✓ Touch Calibrated' : '2. Calibrate Touching'}
              </button>
            </div>
            <button
              type="button"
              onPointerDown={() => setPadPressed(true)}
              onPointerUp={() => setPadPressed(false)}
              onPointerLeave={() => setPadPressed(false)}
              className={`w-full rounded border py-1.5 text-[10px] font-semibold select-none ${
                padPressed || spacePressed
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)]'
              }`}
            >
              {padPressed || spacePressed ? 'INKING ON SHEET...' : 'Hold Spacebar / Press Here to Ink'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 text-[11px] sm:col-span-7">
            {/* Compact Tab Bar */}
            <div className="flex items-center justify-between gap-1 border-b border-[var(--folio-border)] pb-1.5">
              <div className="flex items-center gap-1">
                {[
                  { id: 'touch' as const, label: 'Touch vs Lift' },
                  { id: 'mount' as const, label: 'Top Mount & Grid' },
                  { id: 'ai' as const, label: 'Local Vision CV' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPanelTab(tab.id)}
                    className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                      panelTab === tab.id
                        ? 'bg-[var(--folio-accent)] text-white'
                        : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCaptureBaseline}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium ${
                  hasBaseline
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] hover:border-[var(--folio-accent)]'
                }`}
                title="Click with empty blank paper visible so non-inking pen stands out cleanly"
              >
                <Sparkles className="h-3 w-3" /> {hasBaseline ? 'Paper Locked' : 'Lock Blank Paper'}
              </button>
            </div>

            {panelTab === 'touch' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'optical' as ContactMode, label: 'Auto Touch/Lift', icon: <Crosshair className="h-2.5 w-2.5" /> },
                    { id: 'spacebar' as ContactMode, label: 'Space / Pad', icon: <Hand className="h-2.5 w-2.5" /> },
                    { id: 'always' as ContactMode, label: 'Always Ink', icon: <PenTool className="h-2.5 w-2.5" /> },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setContactMode(m.id)}
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-medium ${
                        contactMode === m.id
                          ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                          : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink-muted)]'
                      }`}
                    >
                      {m.icon}
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>

                {/* Guided Non-Inking 2-Step Contact Classifier */}
                <div className="rounded-lg border border-[var(--folio-border)] bg-[var(--folio-surface-alt)]/60 p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-[var(--folio-ink)]">
                      Non-Inking Touch Classifier
                    </span>
                    <span className="font-mono-tabular text-[var(--folio-ink-muted)]">
                      Pinch {diag.pinch}% · Focus {diag.sharpness}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => beginCalibSampling('sampling-lifted')}
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-medium ${
                        calibStage === 'sampling-lifted'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-300'
                          : liftedCalib
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-[var(--folio-border)] bg-[var(--folio-surface)] hover:border-[var(--folio-accent)]'
                      }`}
                      title="Hold pen ~2cm lifted above blank paper and click"
                    >
                      {liftedCalib && <CheckCircle2 className="h-3 w-3" />}
                      {calibStage === 'sampling-lifted' ? 'Sampling Lifted...' : '1. Hold Lifted (0.5s)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => beginCalibSampling('sampling-touching')}
                      className={`inline-flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-medium ${
                        calibStage === 'sampling-touching'
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                          : touchingCalib
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-[var(--folio-border)] bg-[var(--folio-surface)] hover:border-[var(--folio-accent)]'
                      }`}
                      title="Rest pen tip gently touching the blank paper and click"
                    >
                      {touchingCalib && <CheckCircle2 className="h-3 w-3" />}
                      {calibStage === 'sampling-touching' ? 'Sampling Touch...' : '2. Touch Paper (0.5s)'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <label className="flex flex-col gap-0.5">
                      <span className="flex justify-between text-[10px] text-[var(--folio-ink-muted)]">
                        <span>Touch Sensitivity</span>
                        <span className="font-mono-tabular">{penDownThreshold}</span>
                      </span>
                      <input
                        type="range"
                        min={15}
                        max={85}
                        value={penDownThreshold}
                        onChange={(e) => setPenDownThreshold(Number(e.target.value))}
                        className="accent-[var(--folio-accent)]"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="flex justify-between text-[10px] text-[var(--folio-ink-muted)]">
                        <span>Stroke Stabilizer</span>
                        <span className="font-mono-tabular">{Math.round(smoothing * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={0.85}
                        step={0.05}
                        value={smoothing}
                        onChange={(e) => setSmoothing(Number(e.target.value))}
                        className="accent-[var(--folio-accent)]"
                      />
                    </label>
                  </div>
                </div>

                {/* Tactile / Spacebar Hold Pad */}
                <button
                  type="button"
                  onPointerDown={() => setPadPressed(true)}
                  onPointerUp={() => setPadPressed(false)}
                  onPointerLeave={() => setPadPressed(false)}
                  className={`w-full rounded-md border py-1.5 text-center text-[10px] font-semibold transition-colors select-none ${
                    padPressed || spacePressed
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink)] hover:border-[var(--folio-accent)]'
                  }`}
                  style={{ borderLeftWidth: 3, borderLeftColor: strokeColor }}
                >
                  {padPressed || spacePressed
                    ? 'WRITING INK TO CANVAS...'
                    : 'Hold Spacebar or Press Here to Ink (Optional Override)'}
                </button>
              </div>
            )}

            {panelTab === 'mount' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'top-bezel' as MountPreset, label: 'Top Bezel' },
                    { id: 'overhead' as MountPreset, label: 'Overhead Desk' },
                    { id: 'overhead-180' as MountPreset, label: 'Overhead 180°' },
                  ].map((mp) => (
                    <button
                      key={mp.id}
                      type="button"
                      onClick={() => applyMountPreset(mp.id)}
                      className={`rounded border py-1 text-[10px] font-medium ${
                        mountPreset === mp.id
                          ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white'
                          : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)] text-[var(--folio-ink-muted)]'
                      }`}
                    >
                      {mp.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMirrorX((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium ${
                        mirrorX ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white' : 'border-[var(--folio-border)]'
                      }`}
                    >
                      <FlipHorizontal className="h-3 w-3" /> Mirror X
                    </button>
                    <button
                      type="button"
                      onClick={() => setMirrorY((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium ${
                        mirrorY ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white' : 'border-[var(--folio-border)]'
                      }`}
                    >
                      <FlipVertical className="h-3 w-3" /> Flip Y
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                      className="inline-flex items-center gap-1 rounded border border-[var(--folio-border)] px-2 py-1 font-mono-tabular text-[10px]"
                    >
                      <RotateCw className="h-3 w-3" /> {rotation}°
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTrackingMode('dark-nib')}
                      className={`rounded border px-2 py-1 text-[10px] ${
                        trackingMode === 'dark-nib' ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white' : 'border-[var(--folio-border)]'
                      }`}
                    >
                      Dark Nib
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrackingMode('color-tip')}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] ${
                        trackingMode === 'color-tip' ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white' : 'border-[var(--folio-border)]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/60"
                        style={{ backgroundColor: `rgb(${targetColor.r},${targetColor.g},${targetColor.b})` }}
                      />
                      Color Tip
                    </button>
                  </div>
                </div>

                {trackingMode === 'dark-nib' ? (
                  <label className="flex flex-col gap-0.5">
                    <span className="flex justify-between text-[10px] text-[var(--folio-ink-muted)]">
                      <span>Nib Contrast Cutoff</span>
                      <span className="font-mono-tabular">{darkThreshold}</span>
                    </span>
                    <input
                      type="range"
                      min={35}
                      max={165}
                      value={darkThreshold}
                      onChange={(e) => setDarkThreshold(Number(e.target.value))}
                      className="accent-[var(--folio-accent)]"
                    />
                  </label>
                ) : (
                  <label className="flex flex-col gap-0.5">
                    <span className="flex justify-between text-[10px] text-[var(--folio-ink-muted)]">
                      <span>Color Tolerance (click feed to pick pen tip)</span>
                      <span className="font-mono-tabular">{colorTolerance}</span>
                    </span>
                    <input
                      type="range"
                      min={20}
                      max={110}
                      value={colorTolerance}
                      onChange={(e) => setColorTolerance(Number(e.target.value))}
                      className="accent-[var(--folio-accent)]"
                    />
                  </label>
                )}

                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={handleAutoDetectGrid}
                    className="inline-flex items-center justify-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-1 text-[10px] font-medium hover:border-[var(--folio-accent)]"
                  >
                    <Scan className="h-3 w-3" /> Snap Grid
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCalibrationGrid}
                    className="inline-flex items-center justify-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] py-1 text-[10px] font-medium hover:border-[var(--folio-accent)]"
                  >
                    <Download className="h-3 w-3" /> Grid PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCalibMatPreview((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-medium ${
                      showCalibMatPreview ? 'border-[var(--folio-accent)] bg-[var(--folio-accent)] text-white' : 'border-[var(--folio-border)] bg-[var(--folio-surface-alt)]'
                    }`}
                  >
                    <Grid3x3 className="h-3 w-3" /> {showCalibMatPreview ? 'Hide Mat' : 'Show Mat'}
                  </button>
                </div>

                {devices.length > 1 && (
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => {
                      setSelectedDeviceId(e.target.value);
                      startCamera(e.target.value);
                    }}
                    aria-label="Select camera device"
                    className="w-full rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1 text-[10px] outline-none"
                  >
                    <option value="">Default Camera</option>
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {panelTab === 'ai' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={handleAiCalibrateScene}
                    disabled={aiBusy || !cameraActive}
                    className="inline-flex items-center justify-center gap-1 rounded bg-[var(--folio-accent)] px-2 py-1.5 text-[10px] font-semibold text-white hover:opacity-95 disabled:opacity-50"
                    title="On-device computer vision detects blank paper corners locally (zero APIs)"
                  >
                    <Wand2 className="h-3 w-3" /> {aiBusy ? 'Scanning...' : 'Auto Paper'}
                  </button>
                  <button
                    type="button"
                    onClick={onSmoothRecentStrokes}
                    disabled={!hasCamStrokes}
                    className="inline-flex items-center justify-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-[10px] font-medium hover:border-[var(--folio-accent)] disabled:opacity-45"
                    title="Apply local optical curve smoothing to camera ink strokes"
                  >
                    <Sparkles className="h-3 w-3" /> Smooth Ink
                  </button>
                  <button
                    type="button"
                    onClick={handleAiTranscribe}
                    disabled={aiBusy || !hasCamStrokes}
                    className="inline-flex items-center justify-center gap-1 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2 py-1.5 text-[10px] font-medium hover:border-[var(--folio-accent)] disabled:opacity-45"
                    title="Recognize camera handwriting locally offline"
                  >
                    <PenTool className="h-3 w-3" /> Read Ink
                  </button>
                </div>

                {aiHint && (
                  <div className="rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] px-2.5 py-1.5 text-[10px] text-[var(--folio-ink-muted)]">
                    {aiHint}
                  </div>
                )}

                {aiTranscript ? (
                  <div className="space-y-1.5 rounded border border-[var(--folio-border)] bg-[var(--folio-surface-alt)] p-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--folio-ink)]">
                      <span>Local Ink Transcript</span>
                      <button
                        type="button"
                        onClick={() => onInsertRecognizedText(aiTranscript)}
                        className="rounded bg-[var(--folio-accent)] px-2 py-0.5 text-[10px] font-medium text-white"
                      >
                        Insert to Page
                      </button>
                    </div>
                    <textarea
                      value={aiTranscript}
                      onChange={(e) => setAiTranscript(e.target.value)}
                      rows={2}
                      className="w-full resize-none rounded border border-[var(--folio-border)] bg-[var(--folio-surface)] p-1.5 text-[11px] text-[var(--folio-ink)] outline-none"
                    />
                  </div>
                ) : (
                  <p className="text-[10px] leading-relaxed text-[var(--folio-ink-muted)]">
                    100% local on-device Computer Vision (zero external APIs). Point your top camera at blank paper, click <strong>Auto Paper</strong> to detect sheet corners, or convert strokes locally with <strong>Read Ink</strong>.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {showCalibMatPreview && !compactTopStrip && (
        <div className="border-t border-[var(--folio-border)] bg-white p-2 text-center text-[10px] text-neutral-700">
          <img
            src={generateCamCalibrationGridDataUrl(480, 640)}
            alt="FOLIO Cam-to-Ink Calibration Grid"
            className="mx-auto max-h-36 rounded border border-black/10 object-contain"
          />
          <p className="mt-1">Blue line = TOP EDGE. Align sheet corners with TL/TR/BR/BL or click Snap Grid.</p>
        </div>
      )}
    </div>
  );
};
