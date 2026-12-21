import { Check, Copy, Link2, QrCode, Star } from 'lucide-react';
import { useState } from 'react';
import { playSfx } from '../utils/audio';
import { copyTextToClipboard } from '../utils/electronics';
import { QrModal } from './QrModal';

interface ToolActionBarProps {
  toolId: string;
  title: string;
  subtitle: string;
  isPinned: boolean;
  onTogglePin: () => void;
  shareUrl: string;
  summaryText: string;
}

export function ToolActionBar({
  title,
  subtitle,
  isPinned,
  onTogglePin,
  shareUrl,
  summaryText,
}: ToolActionBarProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      playSfx('copy');
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleCopySummary = async () => {
    const full = `${summaryText}\n\nOpen in VoltLogic: ${shareUrl}`;
    const ok = await copyTextToClipboard(full);
    if (ok) {
      playSfx('copy');
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 border-b border-slate-700/50 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSfx(isPinned ? 'toggleOff' : 'toggleOn');
              onTogglePin();
            }}
            aria-pressed={isPinned}
            title={isPinned ? 'Remove from favorites' : 'Pin to favorites bar'}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
              isPinned
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.18)]'
                : 'border-slate-700/70 bg-slate-900/75 text-slate-300 hover:border-amber-400/40 hover:text-amber-200'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isPinned ? 'fill-amber-300 text-amber-300' : ''}`} />
            <span>{isPinned ? 'Pinned' : 'Pin'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700/70 bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-200 transition-all hover:border-emerald-400/50 hover:text-emerald-200"
          >
            {copiedSummary ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span>{copiedSummary ? 'Summary Copied' : 'Copy Summary'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700/70 bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-200 transition-all hover:border-cyan-400/50 hover:text-cyan-200"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <Link2 className="h-3.5 w-3.5 text-cyan-400" />
            )}
            <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click');
              setQrOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3 py-2 text-xs font-medium text-cyan-200 transition-all hover:bg-cyan-500/25 hover:shadow-[0_0_16px_rgba(6,182,212,0.28)]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR Code</span>
          </button>
        </div>
      </div>

      <QrModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        url={shareUrl}
        title={title}
        summary={summaryText}
      />
    </>
  );
}
