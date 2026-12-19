import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  NotebookPen,
  RefreshCw,
  Send,
  Upload,
} from 'lucide-react';
import { buildObsidianMarkdown, buildObsidianUri } from '../../lib/engine';
import type { AppState, ObsidianSettings } from '../../lib/types';

interface DirectoryHandleLike {
  name: string;
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<DirectoryHandleLike>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<{
    createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
    getFile: () => Promise<File>;
  }>;
}

interface ObsidianViewProps {
  state: AppState;
  selectedDate: string;
  onUpdateSettings: (patch: Partial<ObsidianSettings>) => void;
  onImportMarkdown: (md: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export const ObsidianView: React.FC<ObsidianViewProps> = ({
  state,
  selectedDate,
  onUpdateSettings,
  onImportMarkdown,
  onNotify,
}) => {
  const [vaultError, setVaultError] = useState('');
  const [vaultHandle, setVaultHandle] = useState<DirectoryHandleLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const markdown = useMemo(() => buildObsidianMarkdown(state, selectedDate), [state, selectedDate]);

  const validateVault = () => {
    if (!state.obsidian.vaultName.trim()) {
      setVaultError('Vault name is required for Obsidian URIs.');
      return false;
    }
    setVaultError('');
    return true;
  };

  const openUri = (action: 'open' | 'write') => {
    if (!validateVault()) return;
    const uri = buildObsidianUri(state, selectedDate, markdown, action);
    const link = document.createElement('a');
    link.href = uri;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify(
      action === 'open' ? 'Opening daily note in Obsidian…' : "Sending today's snapshot to Obsidian…",
      'info'
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      onNotify('Markdown copied to clipboard.', 'success');
    } catch {
      onNotify('Could not copy automatically. Select preview text manually.', 'warning');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedDate}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${selectedDate}.md`, 'success');
  };

  const handleConnectFolder = async () => {
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<DirectoryHandleLike> }).showDirectoryPicker;
    if (typeof picker !== 'function') {
      onNotify('Your browser does not support direct folder access. Use Download .md or Obsidian URI.', 'warning');
      return;
    }
    try {
      const handle = await picker();
      setVaultHandle(handle);
      onNotify(`Connected local vault folder: ${handle.name}`, 'success');
    } catch {
      onNotify('Folder connection cancelled.', 'info');
    }
  };

  const handleWriteToVault = async () => {
    if (!vaultHandle) {
      onNotify('Connect a local vault folder first.', 'warning');
      return;
    }
    try {
      let targetDir = vaultHandle;
      const folderParts = state.obsidian.dailyFolder
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean);
      for (const part of folderParts) {
        targetDir = await targetDir.getDirectoryHandle(part, { create: true });
      }
      const fileHandle = await targetDir.getFileHandle(`${selectedDate}.md`, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(markdown);
      await writable.close();
      onNotify(`Wrote ${selectedDate}.md to local vault.`, 'success');
    } catch {
      onNotify('Failed to write to local vault folder.', 'danger');
    }
  };

  const handlePullFromVault = async () => {
    if (!vaultHandle) {
      onNotify('Connect a local vault folder first.', 'warning');
      return;
    }
    try {
      let targetDir = vaultHandle;
      const folderParts = state.obsidian.dailyFolder
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean);
      for (const part of folderParts) {
        targetDir = await targetDir.getDirectoryHandle(part, { create: false });
      }
      const fileHandle = await targetDir.getFileHandle(`${selectedDate}.md`, { create: false });
      const file = await fileHandle.getFile();
      const text = await file.text();
      onImportMarkdown(text);
    } catch {
      onNotify(`No note found for ${selectedDate}.md in connected vault.`, 'warning');
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportMarkdown(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 robi-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold">Obsidian Sync</h1>
        <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Export, open, write, or pull daily notes with YAML frontmatter, Dataview fields, Life Wheel snapshots, and Brain Dumps.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Settings & Actions */}
        <section className="robi-card p-5 lg:col-span-5 space-y-4">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <NotebookPen className="w-4 h-4 accent-text" />
            Vault Settings
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Vault Name</label>
              <input
                type="text"
                value={state.obsidian.vaultName}
                onChange={(e) => {
                  onUpdateSettings({ vaultName: e.target.value });
                  if (vaultError) setVaultError('');
                }}
                placeholder="e.g., robi-vault"
                className="robi-input w-full h-10 px-3 text-xs font-mono-num"
              />
              {vaultError && <p className="text-[11px] text-rose-400 mt-1">{vaultError}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Daily Notes Folder</label>
              <input
                type="text"
                value={state.obsidian.dailyFolder}
                onChange={(e) => onUpdateSettings({ dailyFolder: e.target.value })}
                placeholder="e.g., Daily Notes"
                className="robi-input w-full h-10 px-3 text-xs font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Custom Tags (comma-separated)</label>
              <input
                type="text"
                value={state.obsidian.customTags}
                onChange={(e) => onUpdateSettings({ customTags: e.target.value })}
                placeholder="robi, life-os, daily"
                className="robi-input w-full h-10 px-3 text-xs font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">URI Mode</label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ uriMode: 'standard' })}
                  className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    state.obsidian.uriMode === 'standard' ? 'accent-tint-box' : ''
                  }`}
                  style={{ color: state.obsidian.uriMode === 'standard' ? 'var(--accent-solid)' : 'var(--text-secondary)' }}
                >
                  Standard URI
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ uriMode: 'advanced' })}
                  className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    state.obsidian.uriMode === 'advanced' ? 'accent-tint-box' : ''
                  }`}
                  style={{ color: state.obsidian.uriMode === 'advanced' ? 'var(--accent-solid)' : 'var(--text-secondary)' }}
                >
                  Advanced URI
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span>Include YAML Frontmatter</span>
                <input
                  type="checkbox"
                  checked={state.obsidian.includeFrontmatter}
                  onChange={(e) => onUpdateSettings({ includeFrontmatter: e.target.checked })}
                  className="accent-[var(--accent-solid)] w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span>Include Dataview & Life Wheel Fields</span>
                <input
                  type="checkbox"
                  checked={state.obsidian.includeDataview}
                  onChange={(e) => onUpdateSettings({ includeDataview: e.target.checked })}
                  className="accent-[var(--accent-solid)] w-4 h-4"
                />
              </label>
            </div>
          </div>

          {/* One-Click Actions */}
          <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => openUri('write')}
              className="accent-btn w-full h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send Today's Snapshot to Obsidian
            </button>
            <button
              type="button"
              onClick={() => openUri('open')}
              className="w-full h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 press-scale cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Daily Note in Obsidian
            </button>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleConnectFolder}
                className="w-full h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <FolderOpen className="w-3.5 h-3.5 accent-text" />
                {vaultHandle ? `Connected: ${vaultHandle.name}` : 'Connect Local Desktop Vault'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleWriteToVault}
                  disabled={!vaultHandle}
                  className="h-9 rounded-xl text-xs font-semibold press-scale cursor-pointer disabled:opacity-45"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  Write to Vault
                </button>
                <button
                  type="button"
                  onClick={handlePullFromVault}
                  disabled={!vaultHandle}
                  className="h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 press-scale cursor-pointer disabled:opacity-45"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  <RefreshCw className="w-3 h-3" /> Pull
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Markdown Preview */}
        <section className="robi-card p-5 lg:col-span-7 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Live Markdown Preview</h2>
              <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {state.obsidian.dailyFolder ? `${state.obsidian.dailyFolder}/` : ''}
                {selectedDate}.md
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <Copy className="w-3.5 h-3.5" /> Copy MD
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <Download className="w-3.5 h-3.5" /> Download .md
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-xs font-semibold accent-tint-box press-scale cursor-pointer"
                style={{ color: 'var(--accent-solid)' }}
              >
                <Upload className="w-3.5 h-3.5" /> Import .md
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,text/markdown,text/plain"
                onChange={handleFileImport}
                className="hidden"
              />
            </div>
          </div>

          <pre
            className="flex-1 min-h-[360px] max-h-[520px] overflow-auto rounded-xl p-4 font-mono-num text-xs leading-relaxed whitespace-pre-wrap"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            {markdown}
          </pre>
        </section>
      </div>
    </div>
  );
};
