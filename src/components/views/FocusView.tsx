import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Plus, RotateCcw, Timer } from 'lucide-react';
import { POMODORO_PRESETS } from '../../lib/constants';
import { getLog } from '../../lib/engine';
import type { AppState } from '../../lib/types';
import { ProgressRing } from '../ProgressRing';

interface FocusViewProps {
  state: AppState;
  selectedDate: string;
  onCompleteSession: (minutes: number, mode: string, missionId?: string) => void;
}

export const FocusView: React.FC<FocusViewProps> = ({
  state,
  selectedDate,
  onCompleteSession,
}) => {
  const [presetId, setPresetId] = useState(POMODORO_PRESETS[0].id);
  const preset = POMODORO_PRESETS.find((p) => p.id === presetId) ?? POMODORO_PRESETS[0];

  const [secondsLeft, setSecondsLeft] = useState(preset.minutes * 60);
  const [running, setRunning] = useState(false);
  const [missionId, setMissionId] = useState<string>('');
  const completedGuardRef = useRef(false);

  const log = getLog(state, selectedDate);
  const totalSeconds = preset.minutes * 60;
  const elapsedPercent = ((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100;

  useEffect(() => {
    setRunning(false);
    setSecondsLeft(preset.minutes * 60);
    completedGuardRef.current = false;
  }, [preset.minutes]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          if (!completedGuardRef.current) {
            completedGuardRef.current = true;
            onCompleteSession(preset.minutes, preset.label, missionId || undefined);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, preset.minutes, preset.label, missionId, onCompleteSession]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(preset.minutes * 60);
    completedGuardRef.current = false;
  };

  return (
    <div className="space-y-5 robi-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold">Focus Timer</h1>
        <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Completed sessions feed your Intellect and Consistency scores and award +15 base XP.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Timer Card */}
        <section className="robi-card p-6 sm:p-8 lg:col-span-7 flex flex-col items-center gap-6">
          {/* Preset Switcher */}
          <div
            className="inline-flex p-1 rounded-xl"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
          >
            {POMODORO_PRESETS.map((p) => {
              const active = p.id === presetId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold press-scale cursor-pointer whitespace-nowrap ${
                    active ? 'accent-tint-box' : ''
                  }`}
                  style={{ color: active ? 'var(--accent-solid)' : 'var(--text-secondary)' }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Countdown Ring */}
          <ProgressRing percent={elapsedPercent} size={236} strokeWidth={13}>
            <span className="font-mono-num text-5xl font-bold tracking-tight">{formatted}</span>
            <span className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
              {running ? 'In Deep Focus' : secondsLeft === 0 ? 'Session Complete' : `${preset.minutes}m / ${preset.breakMinutes}m break`}
            </span>
          </ProgressRing>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (secondsLeft === 0) {
                  handleReset();
                  setRunning(true);
                } else {
                  setRunning((r) => !r);
                }
              }}
              className="accent-btn inline-flex items-center gap-2 px-6 h-11 rounded-xl text-sm font-semibold cursor-pointer"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : secondsLeft < totalSeconds && secondsLeft > 0 ? 'Resume' : 'Start Focus'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl text-xs font-semibold press-scale cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => onCompleteSession(5, '5m Manual Sprint', missionId || undefined)}
              className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl text-xs font-semibold press-scale cursor-pointer accent-tint-box"
              style={{ color: 'var(--accent-solid)' }}
            >
              <Plus className="w-4 h-4" />
              5m Sprint
            </button>
          </div>
        </section>

        {/* Linker & Today's Stats */}
        <section className="robi-card p-6 lg:col-span-5 flex flex-col gap-5">
          <div>
            <label className="block text-xs font-semibold mb-2">Active Mission Link</label>
            <select
              value={missionId}
              onChange={(e) => setMissionId(e.target.value)}
              className="robi-input w-full h-11 px-3 text-sm"
            >
              <option value="">Unlinked focus session</option>
              {log.missions.map((m) => (
                <option key={m.id} value={m.id}>
                  ({m.priority}) {m.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="robi-card-alt p-4">
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Focus Minutes</div>
              <div className="font-mono-num text-3xl font-bold mt-1">{log.focusMinutes}</div>
            </div>
            <div className="robi-card-alt p-4">
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Sessions Today</div>
              <div className="font-mono-num text-3xl font-bold mt-1">{log.focusSessions.length}</div>
            </div>
          </div>

          <div className="space-y-2 flex-1">
            <h2 className="font-display text-sm font-bold flex items-center gap-1.5">
              <Timer className="w-4 h-4 accent-text" />
              Today's Log
            </h2>
            {log.focusSessions.length === 0 ? (
              <p className="text-xs py-6 text-center robi-card-alt" style={{ color: 'var(--text-muted)' }}>
                No sessions completed on {selectedDate} yet.
              </p>
            ) : (
              <ul className="space-y-2 max-h-[200px] overflow-y-auto">
                {log.focusSessions.map((s) => {
                  const linked = s.missionId ? log.missions.find((m) => m.id === s.missionId) : null;
                  return (
                    <li
                      key={s.id}
                      className="robi-card-alt px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold">{s.mode}</div>
                        {linked && (
                          <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {linked.title}
                          </div>
                        )}
                      </div>
                      <span className="font-mono-num font-bold accent-text shrink-0">+{s.minutes}m</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
