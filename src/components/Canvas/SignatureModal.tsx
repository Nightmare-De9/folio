import React, { useRef, useState } from 'react';
import { X, RotateCcw, Check } from 'lucide-react';

interface SignatureModalProps {
  onClose: () => void;
  onSave: (strokes: { x: number; y: number }[][], width: number, height: number) => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({ onClose, onSave }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const currentRef = useRef<{ x: number; y: number }[]>([]);
  const drawingRef = useRef(false);

  const redraw = (all: { x: number; y: number }[][]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#141412';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of all) {
      if (s.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
      ctx.stroke();
    }
  };

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl border border-[var(--folio-border)] bg-[var(--folio-surface)] p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--folio-border)] pb-3">
          <div>
            <h3 className="font-editorial text-lg font-semibold">Draw Ink Signature</h3>
            <p className="text-xs text-[var(--folio-ink-muted)]">Vector signature preserved on PDF export</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)]"
            aria-label="Close signature pad"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-[var(--folio-border-strong)] bg-white">
          <canvas
            ref={canvasRef}
            width={460}
            height={180}
            className="canvas-writing-surface h-44 w-full cursor-crosshair"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drawingRef.current = true;
              currentRef.current = [getPt(e)];
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current) return;
              currentRef.current.push(getPt(e));
              redraw([...strokes, currentRef.current]);
            }}
            onPointerUp={() => {
              if (!drawingRef.current) return;
              drawingRef.current = false;
              if (currentRef.current.length > 1) {
                const next = [...strokes, currentRef.current];
                setStrokes(next);
                redraw(next);
              }
              currentRef.current = [];
            }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setStrokes([]);
              redraw([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-border)] px-3 py-1.5 text-xs font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-alt)] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => {
                // Normalize to 220x86 box
                const scaled = strokes.map((s) => s.map((p) => ({ x: p.x * (220 / 460), y: p.y * (86 / 180) })));
                onSave(scaled, 220, 86);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--folio-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--folio-accent-contrast)] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Check className="h-3.5 w-3.5" />
              Insert Signature
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
