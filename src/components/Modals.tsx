import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Crown,
  Link2,
  LogOut,
  Moon,
  Music,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { ACCENT_PRESETS } from '../lib/constants';
import { getLog } from '../lib/engine';
import { normalizeHex } from '../lib/theme';
import type {
  AppState,
  CelebrationPayload,
  LifeWheelCategoryScore,
  SyncStatus,
  ThemeMode,
} from '../lib/types';

/* ─── Quick-Log Drawer (<30s) ─── */
interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  selectedDate: string;
  onSave: (payload: {
    dietQuality: number | null;
    sleepHours: number | null;
    waterMl: number;
    readingPages: number;
    mood: number | null;
    energy: number | null;
    habitIdsDone: string[];
  }) => void;
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  open,
  onClose,
  state,
  selectedDate,
  onSave,
}) => {
  const [diet, setDiet] = useState<number | null>(null);
  const [sleep, setSleep] = useState<string>('7.5');
  const [water, setWater] = useState<string>('2000');
  const [reading, setReading] = useState<string>('20');
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [habitIds, setHabitIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const log = getLog(state, selectedDate);
    setDiet(log.vitals.dietQuality);
    setSleep(log.vitals.sleepHours !== null ? String(log.vitals.sleepHours) : '');
    setWater(String(log.vitals.waterMl));
    setReading(String(log.vitals.readingPages));
    setMood(log.checkIn.mood);
    setEnergy(log.checkIn.energy);
    setHabitIds(
      state.habits
        .filter((h) => log.habits[h.id] === 'done')
        .map((h) => h.id)
    );
    setError('');
  }, [open, state, selectedDate]);

  if (!open) return null;

  const toggleHabit = (id: string) => {
    setHabitIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sleepNum = sleep.trim() === '' ? null : Number(sleep);
    const waterNum = Number(water);
    const readingNum = Number(reading);

    if (sleepNum !== null && (Number.isNaN(sleepNum) || sleepNum < 0 || sleepNum > 12)) {
      setError('Sleep must be between 0 and 12 hours.');
      return;
    }
    if (Number.isNaN(waterNum) || waterNum < 0 || waterNum > 10000) {
      setError('Water must be between 0 and 10000 ml.');
      return;
    }
    if (Number.isNaN(readingNum) || readingNum < 0 || readingNum > 1000) {
      setError('Reading pages must be between 0 and 1000.');
      return;
    }

    onSave({
      dietQuality: diet,
      sleepHours: sleepNum,
      waterMl: Math.round(waterNum),
      readingPages: Math.round(readingNum),
      mood,
      energy,
      habitIdsDone: habitIds,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="robi-modal w-full sm:max-w-lg rounded-b-none sm:rounded-b-[20px] max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 robi-fade-up"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Zap className="w-4 h-4 accent-text" />
              30-Second Quick Log
            </h2>
            <p className="text-xs mt-0.5 font-mono-num" style={{ color: 'var(--text-muted)' }}>
              {selectedDate} · +10 base XP on first log
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            aria-label="Close quick log"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Diet */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Diet Quality (1–5)</label>
            <div className="grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDiet(n)}
                  className="h-9 rounded-lg text-xs font-mono-num font-semibold cursor-pointer"
                  style={
                    diet === n
                      ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                      : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                  }
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Sleep */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Sleep (0–12h)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="12"
              value={sleep}
              onChange={(e) => setSleep(e.target.value)}
              placeholder="8.0"
              className="robi-input w-full h-9 px-3 text-xs font-mono-num"
            />
          </div>

          {/* Water */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Water (ml)</label>
            <input
              type="number"
              step="250"
              min="0"
              max="10000"
              value={water}
              onChange={(e) => setWater(e.target.value)}
              className="robi-input w-full h-9 px-3 text-xs font-mono-num"
            />
          </div>

          {/* Reading */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Reading (pages)</label>
            <input
              type="number"
              step="5"
              min="0"
              max="1000"
              value={reading}
              onChange={(e) => setReading(e.target.value)}
              className="robi-input w-full h-9 px-3 text-xs font-mono-num"
            />
          </div>

          {/* Mood */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Mood (1–5)</label>
            <div className="grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMood(n)}
                  className="h-9 rounded-lg text-xs font-mono-num font-semibold cursor-pointer"
                  style={
                    mood === n
                      ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                      : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                  }
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Energy */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Energy (1–5)</label>
            <div className="grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEnergy(n)}
                  className="h-9 rounded-lg text-xs font-mono-num font-semibold cursor-pointer"
                  style={
                    energy === n
                      ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                      : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                  }
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Habit Toggle Pills */}
        {state.habits.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold">Habits Completed</div>
            <div className="flex flex-wrap gap-2">
              {state.habits.map((h) => {
                const active = habitIds.includes(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHabit(h.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold press-scale cursor-pointer ${
                      active ? 'accent-tint-box' : ''
                    }`}
                    style={
                      active
                        ? { color: 'var(--accent-solid)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
                    }
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {h.title}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-10 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
          >
            Cancel
          </button>
          <button type="submit" className="accent-btn px-5 h-10 rounded-xl text-xs font-semibold cursor-pointer">
            Save Quick Log
          </button>
        </div>
      </form>
    </div>
  );
};

/* ─── Explainable Life Wheel Slice Modal ─── */
interface WheelCategoryModalProps {
  category: LifeWheelCategoryScore | null;
  onClose: () => void;
  onQuickAction: (categoryId: LifeWheelCategoryScore['id']) => void;
}

export const WheelCategoryModal: React.FC<WheelCategoryModalProps> = ({
  category,
  onClose,
  onQuickAction,
}) => {
  if (!category) return null;
  const pos = category.delta >= 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="robi-modal w-full max-w-md p-6 space-y-4 robi-fade-up"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold">{category.label}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Explainable score breakdown
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="robi-card-alt p-4 flex items-center justify-between">
          <div>
            <div className="font-mono-num text-4xl font-bold accent-text">{category.score}%</div>
            <div className="text-xs font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Raw {category.rawScore}% · Prev window {category.prevScore}%
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono-num text-xs font-bold ${
              pos ? 'text-emerald-400 bg-emerald-500/12' : 'text-rose-400 bg-rose-500/12'
            }`}
          >
            {pos ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            {pos ? `+${category.delta}` : category.delta}
          </span>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Score Drivers
          </div>
          <ul className="space-y-1.5">
            {category.drivers.map((d, i) => (
              <li
                key={i}
                className="text-xs px-3 py-2 rounded-lg"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                {d}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-10 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onQuickAction(category.id);
              onClose();
            }}
            className="accent-btn px-4 h-10 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {category.quickActionLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── Settings & Appearance Modal ─── */
interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  syncStatus: SyncStatus;
  cloudEmail: string | null;
  onSetTheme: (theme: ThemeMode) => void;
  onSetAccent: (hex: string) => void;
  onSignInCloud: () => void;
  onSignOutCloud: () => void;
  onReconnectCloud: () => void;
  onOpenBridge: () => void;
  onOpenInstall: () => void;
  isInstalled: boolean;
  sfxEnabled: boolean;
  musicPlaying: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onTrashSampleData: () => void;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  onOpenAdminDashboard: () => void;
  onAdminGrantQuest: () => void;
  onAdminForceBreakCap: () => void;
  onAdminGrantResources: () => void;
  onAdminArchiveReset: () => void;
  onAdminTestPenalty: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  state,
  syncStatus,
  cloudEmail,
  onSetTheme,
  onSetAccent,
  onSignInCloud,
  onSignOutCloud,
  onReconnectCloud,
  onOpenBridge,
  onOpenInstall,
  isInstalled,
  sfxEnabled,
  musicPlaying,
  onToggleSfx,
  onToggleMusic,
  onTrashSampleData,
  isAdmin,
  isSuperAdmin,
  onOpenAdminDashboard,
  onAdminGrantQuest,
  onAdminForceBreakCap,
  onAdminGrantResources,
  onAdminArchiveReset,
  onAdminTestPenalty,
}) => {
  const [hexInput, setHexInput] = useState(state.accentHex);
  const [hexError, setHexError] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setHexInput(state.accentHex);
      setHexError('');
    } else {
      setAdminOpen(false);
    }
  }, [open, state.accentHex]);

  useEffect(() => {
    if (!isAdmin && adminOpen) setAdminOpen(false);
  }, [isAdmin, adminOpen]);

  if (!open) return null;

  const applyHex = (val: string) => {
    setHexInput(val);
    const valid = normalizeHex(val);
    if (valid) {
      setHexError('');
      onSetAccent(valid);
    } else if (val.trim().length > 0) {
      setHexError('Enter a valid 3 or 6 digit hex color.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="robi-modal w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 robi-fade-up"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Settings & Appearance</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Mode Theme Toggle */}
        <div className="space-y-2">
          <label className="text-xs font-semibold">Theme Mode</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'dark', label: 'Dark', Icon: Moon },
                { id: 'light', label: 'Light', Icon: Sun },
                { id: 'glass', label: 'Liquid Glass', Icon: Sparkles },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = state.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSetTheme(id)}
                  className={`h-11 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold press-scale cursor-pointer ${
                    active ? 'accent-tint-box' : ''
                  }`}
                  style={
                    active
                      ? { color: 'var(--accent-solid)' }
                      : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color System */}
        <div className="space-y-3">
          <label className="text-xs font-semibold">Accent Color</label>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.hex}
                type="button"
                onClick={() => applyHex(p.hex)}
                className="w-8 h-8 rounded-xl cursor-pointer press-scale"
                style={{
                  backgroundColor: p.hex,
                  outline: state.accentHex.toLowerCase() === p.hex.toLowerCase() ? '2px solid var(--text-primary)' : 'none',
                  outlineOffset: 2,
                }}
                title={p.name}
                aria-label={`Accent ${p.name}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="color"
              value={normalizeHex(state.accentHex) ?? '#6366f1'}
              onChange={(e) => applyHex(e.target.value)}
              className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
              aria-label="Custom accent color picker"
            />
            <input
              type="text"
              value={hexInput}
              onChange={(e) => applyHex(e.target.value)}
              placeholder="#6366f1"
              className="robi-input flex-1 h-10 px-3 text-xs font-mono-num"
            />
          </div>
          {hexError && <p className="text-[11px] text-rose-400">{hexError}</p>}

          {/* Live 4-Token Preview Strip */}
          <div className="grid grid-cols-4 gap-2 text-[10px] font-mono-num font-semibold text-center">
            <div className="py-2 rounded-lg" style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }}>
              solid
            </div>
            <div className="py-2 rounded-lg" style={{ backgroundColor: 'var(--accent-tint)', color: 'var(--text-primary)' }}>
              tint
            </div>
            <div className="py-2 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--accent-border)' }}>
              border
            </div>
            <div className="py-2 rounded-lg" style={{ backgroundColor: 'var(--accent-glass)', color: 'var(--accent-fg)', backdropFilter: 'blur(8px)' }}>
              glass
            </div>
          </div>
        </div>

        {/* Cloud Sync */}
        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <Cloud className="w-4 h-4 accent-text" />
              Cloud Sync
            </span>
            <span className="font-mono-num capitalize" style={{ color: 'var(--text-muted)' }}>
              {syncStatus}
            </span>
          </div>
          {cloudEmail ? (
            <div className="robi-card-alt p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono-num">{cloudEmail}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onReconnectCloud}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <RefreshCw className="w-3 h-3" /> Reconnect
                </button>
                <button
                  type="button"
                  onClick={onSignOutCloud}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold text-rose-400 cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <LogOut className="w-3 h-3" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSignInCloud}
                className="accent-btn flex-1 h-10 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Sign In with Google to Sync
              </button>
              <button
                type="button"
                onClick={onReconnectCloud}
                className="h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Sound & External .html Bridge */}
        <div className="pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={onToggleSfx}
            className={`px-3 h-10 rounded-xl text-xs font-semibold flex items-center justify-between press-scale cursor-pointer ${
              sfxEnabled ? 'accent-tint-box' : ''
            }`}
            style={
              sfxEnabled
                ? { color: 'var(--accent-solid)' }
                : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
            }
          >
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" /> Sound FX
            </span>
            <span className="font-mono-num">{sfxEnabled ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`px-3 h-10 rounded-xl text-xs font-semibold flex items-center justify-between press-scale cursor-pointer ${
              musicPlaying ? 'accent-tint-box' : ''
            }`}
            style={
              musicPlaying
                ? { color: 'var(--accent-solid)' }
                : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
            }
          >
            <span className="inline-flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5" /> Ambient Music
            </span>
            <span className="font-mono-num">{musicPlaying ? 'Playing' : 'Paused'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBridge();
            }}
            className="sm:col-span-2 px-3 h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 press-scale cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
          >
            <Link2 className="w-3.5 h-3.5 accent-text" />
            Connect External .html File (HTML Bridge)
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInstall();
            }}
            className="sm:col-span-2 px-3 h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 accent-tint-box press-scale cursor-pointer"
            style={{ color: 'var(--accent-solid)' }}
          >
            <Smartphone className="w-3.5 h-3.5" />
            {isInstalled ? 'robi App Installed (View Info)' : 'Install App on Android & iOS'}
          </button>
        </div>

        {/* Trash Sample Data */}
        <div className="pt-3 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <div className="text-xs font-semibold">Reset / Trash Sample Data</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {state.isSampleData ? 'Sample data is currently active.' : 'Clear all illustrative logs and start fresh.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onTrashSampleData();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/35 press-scale cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Trash Sample Data
          </button>
        </div>

        {/* Collapsible Admin Powers (Strictly Verified Admin Only) */}
        {isAdmin && (
        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setAdminOpen((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer py-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Admin Powers</span>
              <span className="text-[10px] font-mono-num uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                {isSuperAdmin ? 'Owner' : 'Admin Only'}
              </span>
            </span>
            {adminOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {adminOpen && (
            <div className="space-y-2 pt-1">
              {cloudEmail && (
                <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {isSuperAdmin
                    ? `Owner verified: ${cloudEmail}`
                    : `Personal tools only (no dashboard access): ${cloudEmail}`}
                </p>
              )}
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminDashboard();
                  }}
                  className="accent-btn w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  Open Owner Admin Dashboard
                </button>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onAdminGrantQuest}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-left press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                Grant Cap-Break Quest
              </button>
              <button
                type="button"
                onClick={onAdminForceBreakCap}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-left press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                Force Break Lv.100
              </button>
              <button
                type="button"
                onClick={onAdminGrantResources}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-left press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                +100 Gems & +500 XP
              </button>
              <button
                type="button"
                onClick={onAdminArchiveReset}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-left press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                Archive & Reset Year
              </button>
              <button
                type="button"
                onClick={onAdminTestPenalty}
                className="sm:col-span-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-left text-rose-400 press-scale cursor-pointer bg-rose-500/10 border border-rose-500/30"
              >
                Test Missed-Day Penalty (+10 pushups / -20 XP)
              </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

/* ─── Secret Quest / Ascended Ending Celebration Modal ─── */
interface CelebrationModalProps {
  payload: CelebrationPayload | null;
  onClose: () => void;
}

export const CelebrationModal: React.FC<CelebrationModalProps> = ({ payload, onClose }) => {
  if (!payload) return null;

  const isAscended = payload.kind === 'ascended';
  const Icon = isAscended ? Crown : Sparkles;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`robi-modal max-w-md w-full p-7 text-center space-y-5 robi-pop ${
          isAscended ? 'aura-card-ascended' : 'aura-card-void_prism'
        }`}
      >
        <div
          className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center"
          style={{
            background: isAscended
              ? 'linear-gradient(135deg, #fbbf24, #a855f7)'
              : 'linear-gradient(135deg, var(--accent-solid), #a855f7)',
          }}
        >
          <Icon className="w-8 h-8 text-white" />
        </div>
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold leading-tight">{payload.headline}</h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {payload.subline}
          </p>
          {payload.rewardText && (
            <p className="text-xs font-mono-num font-bold text-amber-400 pt-1">
              {payload.rewardText}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="accent-btn w-full h-11 rounded-xl text-sm font-semibold cursor-pointer"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
