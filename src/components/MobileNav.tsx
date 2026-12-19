import React, { useState } from 'react';
import { MoreHorizontal, X, Gem, Link2, Settings, Zap, Cloud, Crown, Smartphone } from 'lucide-react';
import type { ViewId } from '../lib/types';
import { NAV_ITEMS } from './Header';

interface MobileNavProps {
  activeView: ViewId;
  onSelectView: (v: ViewId) => void;
  onOpenQuickLog: () => void;
  onOpenSettings: () => void;
  onOpenBridge: () => void;
  onGoogleSignIn: () => void;
  cloudUserEmail: string | null;
  level: number;
  gems: number;
  ascended: boolean;
  isSuperAdmin?: boolean;
  onOpenInstall?: () => void;
  isInstalled?: boolean;
}

const PRIMARY_MOBILE: ViewId[] = ['home', 'wheel', 'focus', 'grid'];

export const MobileNav: React.FC<MobileNavProps> = ({
  activeView,
  onSelectView,
  onOpenQuickLog,
  onOpenSettings,
  onOpenBridge,
  onGoogleSignIn,
  cloudUserEmail,
  level,
  gems,
  ascended,
  isSuperAdmin = false,
  onOpenInstall,
  isInstalled = false,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryItems = NAV_ITEMS.filter((i) => PRIMARY_MOBILE.includes(i.id));
  const extraItems = isSuperAdmin
    ? [
        ...NAV_ITEMS.filter((i) => !PRIMARY_MOBILE.includes(i.id)),
        { id: 'admin' as ViewId, label: 'Owner Admin', icon: Crown },
      ]
    : NAV_ITEMS.filter((i) => !PRIMARY_MOBILE.includes(i.id));
  const isExtraActive = extraItems.some((i) => i.id === activeView);

  return (
    <>
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="robi-modal w-full rounded-b-none rounded-t-3xl p-5 pb-safe space-y-4 robi-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full mx-auto opacity-30" style={{ backgroundColor: 'var(--text-secondary)' }} />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono-num">
                <span className="font-bold accent-text">
                  Lv.{level}
                  {ascended ? ' ✦' : ''}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                  <Gem className="w-3.5 h-3.5" />
                  {gems}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)' }}
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {extraItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      setMoreOpen(false);
                    }}
                    className={`min-h-[48px] px-4 rounded-xl flex items-center gap-2.5 text-sm font-semibold press-scale cursor-pointer ${
                      active ? 'accent-tint-box' : ''
                    }`}
                    style={
                      active
                        ? { color: 'var(--accent-solid)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenBridge();
                }}
                className="min-h-[46px] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <Link2 className="w-4 h-4 accent-text" />
                Connect .html
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  if (cloudUserEmail) onOpenSettings();
                  else onGoogleSignIn();
                }}
                className="min-h-[46px] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <Cloud className="w-4 h-4 accent-text" />
                {cloudUserEmail ? 'Synced' : 'Google Sign-In'}
              </button>
            </div>
            {onOpenInstall && !isInstalled && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenInstall();
                }}
                className="w-full min-h-[46px] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold accent-tint-box press-scale cursor-pointer"
                style={{ color: 'var(--accent-solid)' }}
              >
                <Smartphone className="w-4 h-4" />
                Install robi App (Android / iOS)
              </button>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenQuickLog();
                }}
                className="accent-btn min-h-[46px] rounded-xl flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                Quick Log
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenSettings();
                }}
                className="min-h-[46px] rounded-xl flex items-center justify-center gap-2 text-sm font-semibold press-scale cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
              >
                <Settings className="w-4 h-4" />
                Settings
              </button>
            </div>
          </div>
        </div>
      )}

      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 robi-frosted border-t pb-safe"
        style={{ borderColor: 'var(--border-subtle)' }}
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-14 px-1 items-center">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl press-scale cursor-pointer"
                style={{ color: active ? 'var(--accent-solid)' : 'var(--text-muted)' }}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight leading-none">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl press-scale cursor-pointer"
            style={{ color: isExtraActive || moreOpen ? 'var(--accent-solid)' : 'var(--text-muted)' }}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-semibold tracking-tight leading-none">More</span>
          </button>
        </div>
      </nav>
    </>
  );
};
