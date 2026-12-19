import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Compass,
  Crown,
  Gem,
  Grid3X3,
  Home,
  Link2,
  Loader2,
  Moon,
  NotebookPen,
  RefreshCw,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Timer,
  Zap,
} from 'lucide-react';
import type { AmbientTrackId } from '../lib/audio';
import { TITLE_MAP } from '../lib/constants';
import { getTodayKey } from '../lib/date';
import type { SyncStatus, ThemeMode, ViewId } from '../lib/types';
import { AudioPopover } from './AudioPopover';
import { BrandMark } from './BrandMark';

export const NAV_ITEMS: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'wheel', label: 'Life Wheel', icon: Compass },
  { id: 'focus', label: 'Focus', icon: Timer },
  { id: 'grid', label: '365 Grid', icon: Grid3X3 },
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'years', label: 'Years', icon: Archive },
  { id: 'obsidian', label: 'Obsidian', icon: NotebookPen },
];

interface HeaderProps {
  activeView: ViewId;
  onSelectView: (v: ViewId) => void;
  selectedDate: string;
  onChangeDate: (d: string) => void;
  onShiftDate: (delta: number) => void;
  level: number;
  gems: number;
  equippedTitle: string | null;
  equippedAura: string | null;
  ascended: boolean;
  theme: ThemeMode;
  onCycleTheme: () => void;
  syncStatus: SyncStatus;
  cloudUserEmail: string | null;
  onGoogleSignIn: () => void;
  onSyncClick: () => void;
  onOpenBridge: () => void;
  onOpenQuickLog: () => void;
  onOpenSettings: () => void;
  sfxEnabled: boolean;
  sfxVolume: number;
  musicPlaying: boolean;
  musicVolume: number;
  trackId: AmbientTrackId;
  onToggleSfx: () => void;
  onChangeSfxVolume: (v: number) => void;
  onToggleMusic: () => void;
  onChangeMusicVolume: (v: number) => void;
  onSelectTrack: (id: AmbientTrackId) => void;
  isSuperAdmin?: boolean;
  onOpenInstall?: () => void;
  isInstalled?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  selectedDate,
  onChangeDate,
  onShiftDate,
  level,
  gems,
  equippedTitle,
  equippedAura,
  ascended,
  theme,
  onCycleTheme,
  syncStatus,
  cloudUserEmail,
  onGoogleSignIn,
  onSyncClick,
  onOpenBridge,
  onOpenQuickLog,
  onOpenSettings,
  sfxEnabled,
  sfxVolume,
  musicPlaying,
  musicVolume,
  trackId,
  onToggleSfx,
  onChangeSfxVolume,
  onToggleMusic,
  onChangeMusicVolume,
  onSelectTrack,
  isSuperAdmin = false,
  onOpenInstall,
  isInstalled = false,
}) => {
  const navItems = isSuperAdmin
    ? [...NAV_ITEMS, { id: 'admin' as ViewId, label: 'Admin', icon: Crown }]
    : NAV_ITEMS;
  const today = getTodayKey();
  const navRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    const updatePill = () => {
      const container = navRef.current;
      const activeBtn = btnRefs.current[activeView];
      if (!container || !activeBtn) return;
      const cRect = container.getBoundingClientRect();
      const bRect = activeBtn.getBoundingClientRect();
      setPillStyle({
        left: bRect.left - cRect.left + container.scrollLeft,
        width: bRect.width,
        ready: true,
      });
    };
    updatePill();
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [activeView, isSuperAdmin]);

  const titleLabel = equippedTitle ? TITLE_MAP[equippedTitle] : null;
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Sparkles;
  const themeLabel = theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'Glass';

  return (
    <header
      className="sticky top-0 z-40 robi-frosted border-b pt-safe"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6">
        {/* Top Row */}
        <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand + Orbital Ring + Optional Equipped Title */}
          <button
            type="button"
            onClick={() => onSelectView('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
            aria-label="Go to robi home dashboard"
          >
            <BrandMark auraId={equippedAura} ascended={ascended} size={36} />
            <div className="flex flex-col items-start leading-none">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg sm:text-xl font-bold tracking-tight">robi</span>
                {titleLabel && (
                  <span
                    className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-md accent-tint-box whitespace-nowrap"
                    style={{ color: 'var(--accent-solid)' }}
                  >
                    {titleLabel}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Adaptive Life OS
              </span>
            </div>
          </button>

          {/* Date Selector (desktop inline) */}
          <div
            className="hidden md:flex items-center gap-1 p-1 rounded-xl shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => onShiftDate(-1)}
              className="w-8 h-8 rounded-lg flex items-center justify-center press-scale cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="bg-transparent text-xs font-mono-num px-1.5 h-8 focus:outline-none cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Select date"
            />
            <button
              type="button"
              onClick={() => onShiftDate(1)}
              className="w-8 h-8 rounded-lg flex items-center justify-center press-scale cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => onChangeDate(today)}
                className="px-2.5 h-7 rounded-lg text-[11px] font-semibold accent-tint-box press-scale cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--accent-solid)' }}
              >
                Today
              </button>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Level & Gems Shortcut */}
            <button
              type="button"
              onClick={() => onSelectView('shop')}
              className="hidden sm:inline-flex items-center gap-2 px-3 h-9 rounded-xl text-xs font-mono-num font-semibold press-scale cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              title="Open Rewards Shop"
            >
              <span className="accent-text">
                Lv.{level}
                {ascended ? ' ✦' : ''}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>|</span>
              <span className="inline-flex items-center gap-1 text-amber-500">
                <Gem className="w-3.5 h-3.5" />
                {gems}
              </span>
            </button>

            {/* Quick-Log CTA */}
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="accent-btn inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-9 min-w-[40px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Quick Log</span>
            </button>

            {/* Theme Cycle */}
            <button
              type="button"
              onClick={onCycleTheme}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 h-9 min-w-[38px] rounded-xl text-xs font-medium press-scale cursor-pointer shrink-0 whitespace-nowrap"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              title={`Theme: ${themeLabel} (click to cycle)`}
              aria-label={`Cycle theme mode (currently ${themeLabel})`}
            >
              <ThemeIcon className="w-4 h-4 accent-text" />
              <span className="hidden xl:inline">{themeLabel}</span>
            </button>

            {/* Audio / Background Music Popover */}
            <AudioPopover
              sfxEnabled={sfxEnabled}
              sfxVolume={sfxVolume}
              musicPlaying={musicPlaying}
              musicVolume={musicVolume}
              trackId={trackId}
              onToggleSfx={onToggleSfx}
              onChangeSfxVolume={onChangeSfxVolume}
              onToggleMusic={onToggleMusic}
              onChangeMusicVolume={onChangeMusicVolume}
              onSelectTrack={onSelectTrack}
            />

            {/* Connect External .html File Bridge */}
            <button
              type="button"
              onClick={onOpenBridge}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl press-scale cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              aria-label="Connect external HTML file"
              title="Connect external .html file"
            >
              <Link2 className="w-4 h-4" />
            </button>

            {/* Install App (Android / iOS / Desktop) */}
            {onOpenInstall && !isInstalled && (
              <button
                type="button"
                onClick={onOpenInstall}
                className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl press-scale cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                aria-label="Install robi app on Android, iOS, or Desktop"
                title="Install robi on Android / iOS / Desktop"
              >
                <Smartphone className="w-4 h-4 accent-text" />
              </button>
            )}

            {/* Google Sign-In / Sync Status */}
            {!cloudUserEmail ? (
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-semibold press-scale cursor-pointer shrink-0 whitespace-nowrap"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}
                title="Sign in with Google to sync across devices"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.49 12.27c0-.82-.07-1.6-.2-2.36H12v4.47h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.72Z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"/>
                  <path fill="#FBBC05" d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"/>
                  <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75Z"/>
                </svg>
                <span className="hidden md:inline">Sign in</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSyncClick}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-medium press-scale cursor-pointer shrink-0 whitespace-nowrap"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                title={`Signed in as ${cloudUserEmail} (${syncStatus})`}
              >
                {syncStatus === 'syncing' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin accent-text" />
                ) : syncStatus === 'synced' ? (
                  <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                ) : syncStatus === 'error' ? (
                  <CloudOff className="w-3.5 h-3.5 text-rose-500" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                )}
                <span className="hidden xl:inline max-w-[92px] truncate" style={{ color: 'var(--text-secondary)' }}>
                  {cloudUserEmail.split('@')[0]}
                </span>
              </button>
            )}

            {/* Settings */}
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl press-scale cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              aria-label="Open Settings"
              title="Settings & Appearance"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Gliding Horizontal Tab Bar */}
        <nav className="hidden lg:flex items-center pb-2.5" aria-label="Primary views">
          <div ref={navRef} className="relative flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}>
            {pillStyle.ready && (
              <span
                aria-hidden="true"
                className="absolute top-1 bottom-1 rounded-lg pointer-events-none"
                style={{
                  left: pillStyle.left,
                  width: pillStyle.width,
                  backgroundColor: 'var(--accent-tint-strong)',
                  border: '1px solid var(--accent-border)',
                  transition: 'left 260ms cubic-bezier(0.16, 1, 0.3, 1), width 260ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            )}
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    btnRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className="relative z-10 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150"
                  style={{ color: active ? 'var(--accent-solid)' : 'var(--text-secondary)' }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
};
