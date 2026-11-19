'use client';
import {useEffect, useRef, useState} from 'react';
import {CameraOff, QrCode, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';

type Detector = {detect: (src: HTMLVideoElement) => Promise<{rawValue: string}[]>};
type DetectorCtor = new (o: {formats: string[]}) => Detector;

/**
 * Opens the device camera and reads the challan QR with the browser's
 * BarcodeDetector (Chrome / Edge / Android). Where that is missing or the camera
 * is blocked, the operator can use the demo challan instead.
 */
export function ChallanScanner({open, onClose, onRead, demo}: {open: boolean; onClose: () => void; onRead: (value: string) => void; demo: string}) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'starting' | 'live' | 'nocam' | 'nodetector'>('starting');

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stop = false;
    setState('starting');
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false});
        if (stop) return stream.getTracks().forEach(t => t.stop());
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play().catch(() => undefined);
        }
        const Ctor = (window as unknown as {BarcodeDetector?: DetectorCtor}).BarcodeDetector;
        if (!Ctor) return setState('nodetector');
        setState('live');
        const det = new Ctor({formats: ['qr_code', 'code_128', 'ean_13']});
        const scan = async () => {
          if (stop || !video.current) return;
          try {
            const hit = (await det.detect(video.current))[0];
            if (hit?.rawValue) return onRead(hit.rawValue);
          } catch {
            /* frame not ready */
          }
          timer = window.setTimeout(scan, 350);
        };
        scan();
      } catch {
        setState('nocam');
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [open, onRead]);

  return (
    <Modal open={open} onClose={onClose} label="Scan challan QR" className="max-w-md">
      <div className="flex items-center justify-between p-4">
        <p className="font-semibold">Scan Challan QR</p>
        <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
          <X size={17} />
        </button>
      </div>
      <div className="relative mx-4 aspect-square overflow-hidden rounded-2xl bg-[#0b0d11]">
        <video ref={video} muted playsInline className="size-full object-cover" />
        {state === 'nocam' ? (
          <div className="absolute inset-0 grid place-content-center gap-2 p-6 text-center text-white/80">
            <CameraOff size={32} className="mx-auto" />
            <p className="text-[0.9rem]">Camera not available or permission denied.</p>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-white/80">
            <span className="scan-line absolute inset-x-2 h-0.5 rounded bg-brand shadow-[0_0_14px_var(--brand)]" />
          </div>
        )}
      </div>
      <p className="px-4 pt-3 text-center text-[0.84rem] text-ink-2">
        {state === 'live' ? 'Point at the QR printed on the delivery challan.' : state === 'nodetector' ? 'This browser cannot read QR codes from the camera — use a handheld scanner or the demo challan.' : state === 'starting' ? 'Starting camera…' : 'Use the handheld scanner or the demo challan.'}
      </p>
      <div className="p-4">
        <Button variant="outline" className="w-full" onClick={() => onRead(demo)}>
          <QrCode size={16} /> Use demo challan ({demo})
        </Button>
      </div>
    </Modal>
  );
}
