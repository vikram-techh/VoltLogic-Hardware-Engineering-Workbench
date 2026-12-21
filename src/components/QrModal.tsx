import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../utils/audio';
import { copyTextToClipboard } from '../utils/electronics';

interface QrModalProps {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
  summary: string;
}

export function QrModal({ open, onClose, url, title }: QrModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    setError(null);
    QRCode.toCanvas(
      canvasRef.current,
      url,
      {
        width: 248,
        margin: 2,
        color: {
          dark: '#06090f',
          light: '#f8fafc',
        },
        errorCorrectionLevel: 'M',
      },
      (err) => {
        if (err) {
          setError('Unable to encode QR payload for this URL.');
        }
      }
    );
  }, [open, url]);

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      playSfx('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    playSfx('click');
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = `voltlogic-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div
        className="vl-panel vl-modal-enter relative w-full max-w-md rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="qr-modal-title" className="font-display text-lg font-bold text-white">
                Lab-to-Phone Handoff
              </h2>
              <p className="text-xs text-slate-400">{title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="rounded-lg border border-slate-700/60 bg-slate-900/70 p-1.5 text-slate-400 transition-colors hover:border-cyan-400/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center">
          <div className="relative rounded-2xl border border-cyan-400/35 bg-white p-3 shadow-[0_0_32px_rgba(6,182,212,0.18)]">
            {error ? (
              <div className="flex h-[248px] w-[248px] items-center justify-center p-4 text-center text-xs text-slate-700">
                {error}
              </div>
            ) : (
              <canvas ref={canvasRef} className="block rounded-lg" />
            )}
          </div>
          <p className="mt-3 text-center text-xs leading-relaxed text-slate-400">
            Scan with your phone camera to open this exact calculation state during a lab session, breadboard build, or viva.
          </p>
        </div>

        <div className="mt-4 rounded-lg border border-slate-700/70 bg-slate-950/80 px-3 py-2">
          <p className="truncate font-mono text-[11px] text-cyan-300">{url}</p>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-cyan-500/50 bg-cyan-500/20 px-4 py-2.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/30"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied URL' : 'Copy Link'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/80 px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
          >
            <Download className="h-4 w-4" />
            <span>Save PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
