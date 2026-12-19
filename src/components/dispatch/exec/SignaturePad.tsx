'use client';
import {useEffect, useRef, type PointerEvent, type RefObject} from 'react';
import {RotateCcw} from 'lucide-react';

/** PNG of what is drawn on the pad, on white paper. */
export const signatureFile = (c: HTMLCanvasElement | null) =>
  new Promise<File | null>(resolve => {
    if (!c) return resolve(null);
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    const ctx = out.getContext('2d');
    if (!ctx) return resolve(null);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(c, 0, 0);
    out.toBlob(b => resolve(b ? new File([b], 'signature.png', {type: 'image/png'}) : null), 'image/png');
  });

/** Pointer-drawn signature. The parent keeps `drawn` and clears by setting it to false. */
export function SignaturePad({canvas, drawn, onDrawn}: {canvas: RefObject<HTMLCanvasElement | null>; drawn: boolean; onDrawn: () => void}) {
  const drawing = useRef(false);

  /** Sizing the backing store also clears it. */
  const fit = (c: HTMLCanvasElement | null) => {
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#111318';
  };
  useEffect(() => {
    if (!drawn) fit(canvas.current);
  }, [drawn, canvas]);

  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  return (
    <div className="relative mt-3 h-[144px] rounded-xl border border-line bg-white">
      {drawn ? null : (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-[0.8rem] text-[#8b909a]">
          <span className="inline-flex items-center gap-1.5">
            <RotateCcw size={13} /> Sign here
          </span>
        </span>
      )}
      <canvas
        ref={canvas}
        aria-label="Signature pad"
        className="absolute inset-0 size-full cursor-crosshair touch-none rounded-xl"
        onPointerDown={e => {
          const ctx = e.currentTarget.getContext('2d');
          if (!ctx) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const [x, y] = at(e);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 0.1, y + 0.1);
          ctx.stroke();
          if (!drawn) onDrawn();
        }}
        onPointerMove={e => {
          const ctx = drawing.current ? e.currentTarget.getContext('2d') : null;
          if (!ctx) return;
          const [x, y] = at(e);
          ctx.lineTo(x, y);
          ctx.stroke();
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
        onPointerCancel={() => {
          drawing.current = false;
        }}
      />
    </div>
  );
}
