import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  Link2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { generateBridgeSnippet, generateCompanionHtml } from '../lib/bridge';
import type { AppState } from '../lib/types';

interface BridgeModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  linkedFileName: string | null;
  lastBridgeSync: string | null;
  onLinkJsonFile: () => void;
  onPushJsonFile: () => void;
  onPullJsonFile: () => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const BridgeModal: React.FC<BridgeModalProps> = ({
  open,
  onClose,
  state,
  linkedFileName,
  lastBridgeSync,
  onLinkJsonFile,
  onPushJsonFile,
  onPullJsonFile,
  onExportJson,
  onImportJson,
  onNotify,
}) => {
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const snippet = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return generateBridgeSnippet(origin);
  }, []);

  if (!open) return null;

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedSnippet(true);
      onNotify('Bridge snippet copied! Paste it into your .html file.', 'success');
      window.setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      onNotify('Could not copy automatically. Select and copy the code manually.', 'warning');
    }
  };

  const handleDownloadCompanion = () => {
    const html = generateCompanionHtml(state);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'robi-companion.html';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded robi-companion.html — open it anywhere to connect!', 'success');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="robi-modal w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 robi-fade-up"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Link2 className="w-5 h-5 accent-text" />
              Connect External .html File
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Share live robi data seamlessly with another local or hosted HTML page via BroadcastChannel, postMessage, or a linked JSON file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            aria-label="Close bridge modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Option 1: Connected Companion HTML */}
        <section className="robi-card-alt p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">1. Download Live Companion .html</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                A standalone glass-styled HTML dashboard pre-wired to read &amp; toggle robi habits and water live.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadCompanion}
              className="accent-btn inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download robi-companion.html
            </button>
          </div>
        </section>

        {/* Option 2: Live Shared JSON File */}
        <section className="robi-card-alt p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <FileJson className="w-4 h-4 accent-text" />
                2. Link Shared robi-data.json File
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {linkedFileName
                  ? `Auto-writing live updates to ${linkedFileName}${lastBridgeSync ? ` · last synced ${lastBridgeSync}` : ''}`
                  : 'Best for connecting an external file:// HTML page. Works in Chromium browsers with instant fallback.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onLinkJsonFile}
              className="px-3.5 h-9 rounded-xl text-xs font-semibold accent-tint-box press-scale cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--accent-solid)' }}
            >
              {linkedFileName ? 'Relink File' : 'Link Local JSON File'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onPushJsonFile}
              disabled={!linkedFileName}
              className="px-3 h-8 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              Push Now
            </button>
            <button
              type="button"
              onClick={onPullJsonFile}
              disabled={!linkedFileName}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <RefreshCw className="w-3 h-3" /> Pull Now
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <Download className="w-3 h-3" /> Export JSON
            </button>
            <label
              className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <Upload className="w-3 h-3" /> Import JSON
              <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>
        </section>

        {/* Option 3: Embed Snippet */}
        <section className="robi-card-alt p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Code2 className="w-4 h-4 accent-text" />
                3. Embed Snippet in Your Existing .html
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Real-time two-way sync via <span className="font-mono-num">window.robiBridge</span> (BroadcastChannel + postMessage + localStorage).
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopySnippet}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold accent-tint-box press-scale cursor-pointer shrink-0"
              style={{ color: 'var(--accent-solid)' }}
            >
              {copiedSnippet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSnippet ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre
            className="max-h-48 overflow-auto p-3 rounded-xl font-mono-num text-[11px] leading-relaxed"
            style={{ backgroundColor: 'var(--bg-base)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            {snippet}
          </pre>
        </section>
      </div>
    </div>
  );
};
