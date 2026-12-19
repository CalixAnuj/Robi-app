import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  onInstall: () => Promise<boolean>;
  cloudUserEmail: string | null;
  onGoogleSignIn: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

type PlatformTab = 'android' | 'ios' | 'desktop';

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  isAndroid,
  onInstall,
  cloudUserEmail,
  onGoogleSignIn,
  onNotify,
}) => {
  const [tab, setTab] = useState<PlatformTab>(() =>
    isIOS ? 'ios' : isAndroid ? 'android' : 'android'
  );
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (isIOS) setTab('ios');
    else if (isAndroid) setTab('android');
    else setTab('desktop');
  }, [open, isIOS, isAndroid]);

  if (!open) return null;

  const handleNativeInstall = async () => {
    setInstalling(true);
    const ok = await onInstall();
    setInstalling(false);
    if (ok) {
      onNotify('robi installed! Launch it anytime from your home screen.', 'success');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="robi-modal w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 robi-fade-up"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="robi app icon"
              className="w-12 h-12 rounded-2xl shrink-0 border"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold leading-tight">
                Install robi App
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Android, iPhone, iPad &amp; Desktop — full-screen &amp; offline-ready
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            aria-label="Close install guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Already Installed State */}
        {isInstalled && (
          <div className="robi-card-alt p-3.5 flex items-center gap-2.5 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold">
              robi is running as an installed app on this device!
            </span>
          </div>
        )}

        {/* Direct One-Tap Install (Android / Chromium Desktop) */}
        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={handleNativeInstall}
            disabled={installing}
            className="accent-btn w-full h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {installing ? 'Installing…' : 'Install robi Now'}
          </button>
        )}

        {/* Platform Switcher */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'android', label: 'Android' },
              { id: 'ios', label: 'iOS / iPad' },
              { id: 'desktop', label: 'Desktop' },
            ] as const
          ).map(({ id, label }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-10 rounded-xl text-xs font-semibold press-scale cursor-pointer ${
                  active ? 'accent-tint-box' : ''
                }`}
                style={
                  active
                    ? { color: 'var(--accent-solid)' }
                    : {
                        backgroundColor: 'var(--bg-surface-alt)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Platform Step-by-Step Guides */}
        {tab === 'android' && (
          <div className="robi-card-alt p-4 space-y-3 text-xs leading-relaxed">
            <div className="font-semibold flex items-center gap-2 text-sm">
              <Smartphone className="w-4 h-4 accent-text" />
              Install on Android (Chrome / Edge / Brave)
            </div>
            <ol className="space-y-2.5" style={{ color: 'var(--text-secondary)' }}>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full accent-tint-box flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent-solid)' }}>
                  1
                </span>
                <span>
                  {isInstallable
                    ? 'Tap the "Install robi Now" button above for instant one-tap install.'
                    : 'Open this page in Chrome on your Android phone.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full accent-tint-box flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent-solid)' }}>
                  2
                </span>
                <span className="inline-flex items-center flex-wrap gap-1">
                  Tap the menu icon <MoreVertical className="w-3.5 h-3.5 inline accent-text" /> in the top-right corner.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full accent-tint-box flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent-solid)' }}>
                  3
                </span>
                <span>
                  Tap <strong style={{ color: 'var(--text-primary)' }}>Install app</strong> (or <strong style={{ color: 'var(--text-primary)' }}>Add to Home screen</strong>) and confirm.
                </span>
              </li>
            </ol>
          </div>
        )}

        {tab === 'ios' && (
          <div className="robi-card-alt p-4 space-y-3 text-xs leading-relaxed">
            <div className="font-semibold flex items-center gap-2 text-sm">
              <Smartphone className="w-4 h-4 accent-text" />
              Install on iPhone &amp; iPad (Safari)
            </div>
            <ol className="space-y-2.5" style={{ color: 'var(--text-secondary)' }}>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full accent-tint-box flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent-solid)' }}>
                  1
                </span>
                <span>
                  Open this URL in <strong style={{ color: 'var(--text-primary)' }}>Safari</strong> (iOS requires Safari to install home screen apps).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full accent-tint-box flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent-solid)' }}>
                  2
                </span>
                <span className="inline-flex items-center flex-wrap gap-1">
                  Tap the <strong style={{ color: 'var(--text-primary)' }}>Share</strong> button <Share className="w-3.5 h-3.5 inline accent-text" /> in the toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full accent-tint-box flex items-center justify-center font-mono-num text-[11px] font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent-solid)' }}>
                  3
                </span>
                <span className="inline-flex items-center flex-wrap gap-1">
                  Scroll down and tap <strong style={{ color: 'var(--text-primary)' }}>Add to Home Screen</strong> <PlusSquare className="w-3.5 h-3.5 inline accent-text" />, then tap <strong style={{ color: 'var(--text-primary)' }}>Add</strong>.
                </span>
              </li>
            </ol>
          </div>
        )}

        {tab === 'desktop' && (
          <div className="robi-card-alt p-4 space-y-2.5 text-xs leading-relaxed">
            <div className="font-semibold text-sm">Install on Windows, macOS &amp; Linux</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              In Chrome, Edge, or Brave, click the <strong style={{ color: 'var(--text-primary)' }}>Install</strong> icon on the right side of the address bar (or click <strong style={{ color: 'var(--text-primary)' }}>Install robi Now</strong> above when available). On macOS Safari, use <strong style={{ color: 'var(--text-primary)' }}>File → Add to Dock</strong>.
            </p>
          </div>
        )}

        {/* Cross-Device Sync & Offline Guarantee */}
        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <div className="robi-card-alt p-3 flex items-start gap-2">
              <Cloud className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>Live Cross-Device Sync</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  Sign in with the same Google account on Android, iOS, and Desktop.
                </div>
              </div>
            </div>
            <div className="robi-card-alt p-3 flex items-start gap-2">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>Works Offline Too</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  Check off habits offline—changes sync automatically when back online.
                </div>
              </div>
            </div>
          </div>

          {!cloudUserEmail ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoogleSignIn();
              }}
              className="w-full h-10 rounded-xl text-xs font-semibold press-scale cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-strong)' }}
            >
              Sign In with Google to Sync Across Devices
            </button>
          ) : (
            <div className="text-[11px] text-center font-mono-num" style={{ color: 'var(--text-muted)' }}>
              Synced to {cloudUserEmail}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-center pt-1" style={{ color: 'var(--text-muted)' }}>
            Need store binaries (<span className="font-mono-num">.apk</span>, <span className="font-mono-num">.aab</span>, <span className="font-mono-num">.ipa</span>)? This project is Capacitor-ready (<span className="font-mono-num">app.robi.lifeos</span>) with an automated GitHub Actions build workflow in <span className="font-mono-num">.github/workflows/build-mobile.yml</span>. See <span className="font-mono-num">MOBILE_BUILD.md</span>.
          </p>
        </div>
      </div>
    </div>
  );
};
