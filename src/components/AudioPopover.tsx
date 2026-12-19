import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { AMBIENT_TRACKS, type AmbientTrackId } from '../lib/audio';

interface AudioPopoverProps {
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
}

export const AudioPopover: React.FC<AudioPopoverProps> = ({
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
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center justify-center gap-1.5 px-2.5 h-9 min-w-[38px] rounded-xl text-xs font-medium press-scale cursor-pointer ${
          musicPlaying ? 'accent-tint-box' : ''
        }`}
        style={
          musicPlaying
            ? { color: 'var(--accent-solid)' }
            : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
        }
        aria-label="Sound effects and background music"
        title="Sound & Ambient Music"
      >
        {musicPlaying ? (
          <Music className="w-4 h-4 accent-text" />
        ) : sfxEnabled ? (
          <Headphones className="w-4 h-4" />
        ) : (
          <VolumeX className="w-4 h-4 opacity-60" />
        )}
        {musicPlaying && (
          <span className="hidden xl:inline-flex items-end gap-[2px] h-3" aria-hidden="true">
            <span className="w-[2px] bg-[var(--accent-solid)] rounded-full robi-eq-1" />
            <span className="w-[2px] bg-[var(--accent-solid)] rounded-full robi-eq-2" />
            <span className="w-[2px] bg-[var(--accent-solid)] rounded-full robi-eq-3" />
          </span>
        )}
      </button>

      {open && (
        <div className="robi-modal absolute right-0 top-11 w-[290px] p-4 space-y-4 z-50 robi-fade-up">
          {/* Background Music */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold flex items-center gap-1.5">
                <Music className="w-4 h-4 accent-text" />
                Background Music
              </span>
              <button
                type="button"
                onClick={onToggleMusic}
                className="accent-btn inline-flex items-center gap-1 px-3 h-7 rounded-lg text-[11px] font-semibold cursor-pointer"
              >
                {musicPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {musicPlaying ? 'Pause' : 'Play'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {AMBIENT_TRACKS.map((tr) => {
                const active = trackId === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => onSelectTrack(tr.id)}
                    className={`p-2 rounded-lg text-left press-scale cursor-pointer ${
                      active ? 'accent-tint-box' : ''
                    }`}
                    style={
                      active
                        ? { color: 'var(--accent-solid)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }
                    }
                  >
                    <div className="text-[11px] font-semibold leading-tight">{tr.name}</div>
                    <div className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                      {tr.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={musicVolume}
                onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                className="robi-range flex-1 cursor-pointer"
                aria-label="Music volume"
              />
              <span className="font-mono-num text-[10px] w-7 text-right" style={{ color: 'var(--text-muted)' }}>
                {Math.round(musicVolume * 100)}%
              </span>
            </div>
          </div>

          {/* Sound Effects */}
          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Sound Effects (SFX)</span>
              <button
                type="button"
                onClick={onToggleSfx}
                className={`px-2.5 h-7 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  sfxEnabled ? 'accent-tint-box' : ''
                }`}
                style={
                  sfxEnabled
                    ? { color: 'var(--accent-solid)' }
                    : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }
                }
              >
                {sfxEnabled ? 'On' : 'Muted'}
              </button>
            </div>
            <div className="flex items-center gap-2.5">
              {sfxEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0 opacity-50" />
              )}
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={sfxVolume}
                disabled={!sfxEnabled}
                onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
                className="robi-range flex-1 cursor-pointer disabled:opacity-40"
                aria-label="Sound effects volume"
              />
              <span className="font-mono-num text-[10px] w-7 text-right" style={{ color: 'var(--text-muted)' }}>
                {Math.round(sfxVolume * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
