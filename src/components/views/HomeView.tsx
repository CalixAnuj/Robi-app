import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Flame,
  Gem,
  Minus,
  Moon,
  Plus,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  MAX_MISSIONS_PER_DAY,
  READING_GOAL_PAGES,
  SLEEP_GOAL_HOURS,
  STANDARD_MAX_LEVEL,
  WATER_GOAL_ML,
} from '../../lib/constants';
import { addDays, formatFeedTime } from '../../lib/date';
import {
  getDailyScore,
  getHabitStreak,
  getLevelProgress,
  getLog,
  getMainHabitDayStats,
  getMainHabits,
  getSideHabits,
  getXpMultiplier,
  getYearConsistencyStats,
  isElixirActive,
} from '../../lib/engine';
import type {
  AppState,
  Habit,
  HabitType,
  LifeWheelCategoryId,
  LifeWheelResult,
  MissionPriority,
  ViewId,
} from '../../lib/types';
import { ProgressRing } from '../ProgressRing';
import { RadarChart } from '../RadarChart';

interface HomeViewProps {
  state: AppState;
  selectedDate: string;
  lifeWheel: LifeWheelResult;
  onAddHabit: (title: string, type: HabitType, restEligible: boolean) => void;
  onToggleHabit: (habitId: string) => void;
  onRestHabit: (habitId: string) => void;
  onDeleteHabit: (habitId: string) => void;
  onClearPushups: (amount: number) => void;
  onUpdateVitals: (patch: Partial<ReturnType<typeof getLog>['vitals']>) => void;
  onAddMission: (title: string, priority: MissionPriority) => void;
  onToggleMission: (missionId: string) => void;
  onDeleteMission: (missionId: string) => void;
  onUpdateCheckIn: (patch: Partial<ReturnType<typeof getLog>['checkIn']>) => void;
  onUpdateBrainDump: (text: string) => void;
  onSendBrainDumpToObsidian: () => void;
  onOpenQuickLog: () => void;
  onSelectWheelCategory: (id: LifeWheelCategoryId) => void;
  onNavigate: (view: ViewId) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  selectedDate,
  lifeWheel,
  onAddHabit,
  onToggleHabit,
  onRestHabit,
  onDeleteHabit,
  onClearPushups,
  onUpdateVitals,
  onAddMission,
  onToggleMission,
  onDeleteMission,
  onUpdateCheckIn,
  onUpdateBrainDump,
  onSendBrainDumpToObsidian,
  onOpenQuickLog,
  onSelectWheelCategory,
  onNavigate,
}) => {
  const [habitTitle, setHabitTitle] = useState('');
  const [habitType, setHabitType] = useState<HabitType>('main');
  const [restEligible, setRestEligible] = useState(false);
  const [habitError, setHabitError] = useState('');

  const [missionTitle, setMissionTitle] = useState('');
  const [missionPriority, setMissionPriority] = useState<MissionPriority>('P1');
  const [missionError, setMissionError] = useState('');

  const log = getLog(state, selectedDate);
  const daily = getDailyScore(state, selectedDate);
  const levelInfo = getLevelProgress(state);
  const xpMult = getXpMultiplier(state);
  const elixirOn = isElixirActive(state);
  const yearStats = getYearConsistencyStats(state, state.currentYear, selectedDate);
  const mainStats = getMainHabitDayStats(state, selectedDate);
  const mains = getMainHabits(state);
  const sides = getSideHabits(state);

  const auraClass = levelInfo.capBroken
    ? 'aura-card-ascended'
    : state.rpg.inventory.equippedAura === 'aura_neon_pulse'
    ? 'aura-card-neon_pulse'
    : state.rpg.inventory.equippedAura === 'aura_solar_gold'
    ? 'aura-card-solar_gold'
    : state.rpg.inventory.equippedAura === 'aura_void_prism'
    ? 'aura-card-void_prism'
    : '';

  const rollingDates = Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6));

  const submitHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = habitTitle.trim();
    if (!trimmed) {
      setHabitError('Enter a habit name.');
      return;
    }
    if (trimmed.length > 60) {
      setHabitError('Keep habit name under 60 characters.');
      return;
    }
    setHabitError('');
    onAddHabit(trimmed, habitType, habitType === 'main' ? restEligible : false);
    setHabitTitle('');
    setRestEligible(false);
  };

  const submitMission = (e: React.FormEvent) => {
    e.preventDefault();
    if (log.missions.length >= MAX_MISSIONS_PER_DAY) {
      setMissionError(`Max ${MAX_MISSIONS_PER_DAY} missions per day.`);
      return;
    }
    const trimmed = missionTitle.trim();
    if (!trimmed) {
      setMissionError('Enter a mission title.');
      return;
    }
    setMissionError('');
    onAddMission(trimmed, missionPriority);
    setMissionTitle('');
  };

  const renderHabitRow = (h: Habit) => {
    const status = log.habits[h.id];
    const done = status === 'done';
    const rested = status === 'rest';
    const streak = getHabitStreak(state, h.id, selectedDate);
    const canRest = h.type === 'main' && (h.restEligible || state.rpg.inventory.restPasses > 0 || rested);

    return (
      <div
        key={h.id}
        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-colors duration-150"
        style={{
          backgroundColor: done || rested ? 'var(--bg-surface-hover)' : 'var(--bg-surface-alt)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <button
          type="button"
          onClick={() => onToggleHabit(h.id)}
          className="w-7 h-7 min-w-[28px] rounded-lg flex items-center justify-center press-scale cursor-pointer shrink-0"
          style={
            done
              ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
              : rested
              ? { backgroundColor: 'rgba(245, 158, 11, 0.2)', border: '1px solid rgba(245, 158, 11, 0.5)', color: '#f59e0b' }
              : { backgroundColor: 'transparent', border: '1px solid var(--border-strong)' }
          }
          aria-label={`Toggle ${h.title}`}
        >
          {done && <Check className="w-4 h-4 stroke-[2.5]" />}
          {rested && <Moon className="w-3.5 h-3.5" />}
        </button>

        <div className="min-w-0 flex-1">
          <div
            className={`text-sm font-medium truncate ${done ? 'line-through opacity-75' : ''}`}
            style={{ color: 'var(--text-primary)' }}
          >
            {h.title}
          </div>
          <div className="flex items-center gap-1 mt-1" aria-label="7-day completion history">
            {rollingDates.map((d) => {
              const st = state.logs[d]?.habits?.[h.id];
              return (
                <span
                  key={d}
                  title={`${d}: ${st === 'done' ? 'Done' : st === 'rest' ? 'Rest Day' : 'Open'}`}
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor:
                      st === 'done'
                        ? 'var(--accent-solid)'
                        : st === 'rest'
                        ? '#f59e0b'
                        : 'var(--ring-track)',
                  }}
                />
              );
            })}
            <span className="text-[11px] font-mono-num ml-1.5" style={{ color: 'var(--text-muted)' }}>
              {streak}d
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canRest && (
            <button
              type="button"
              onClick={() => onRestHabit(h.id)}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold press-scale cursor-pointer whitespace-nowrap"
              style={
                rested
                  ? { backgroundColor: 'rgba(245, 158, 11, 0.22)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.45)' }
                  : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }
              }
              title={
                h.restEligible
                  ? 'Mark Rest Day (preserves streak)'
                  : `Use 1 Guilt-Free Rest Pass (${state.rpg.inventory.restPasses} owned)`
              }
            >
              Rest
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteHabit(h.id)}
            className="w-7 h-7 rounded-lg flex items-center justify-center opacity-50 hover:opacity-100 hover:text-rose-400 cursor-pointer"
            aria-label={`Delete ${h.title}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5 robi-fade-up">
      {/* Top Season Status Bar */}
      <section className="robi-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-5">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span
            className="px-2.5 py-1 rounded-lg font-mono-num text-xs font-bold whitespace-nowrap shrink-0 accent-tint-box"
            style={{ color: 'var(--accent-solid)' }}
          >
            Lv. {levelInfo.level}
            {levelInfo.capBroken ? ' ✦' : ''}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <span className="font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
                {state.currentYear} Season · {levelInfo.capBroken ? 'Ascended Infinite Levels' : `Max Lv.${STANDARD_MAX_LEVEL} by Dec 31`}
              </span>
              <span className="font-mono-num shrink-0" style={{ color: 'var(--text-muted)' }}>
                {levelInfo.atStandardCap
                  ? 'CAP'
                  : `${levelInfo.xpIntoLevel}/${levelInfo.xpNeeded} XP`}
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ring-track)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${levelInfo.percent}%`,
                  background: levelInfo.capBroken
                    ? 'linear-gradient(90deg, #fbbf24, #a855f7, #38bdf8)'
                    : 'var(--accent-solid)',
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-mono-num">
          <span className="px-2.5 py-1 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}>
            {xpMult.toFixed(2)}x XP
          </span>
          {elixirOn && (
            <span className="px-2.5 py-1 rounded-lg font-semibold text-emerald-500 bg-emerald-500/12 border border-emerald-500/30">
              2x Boost Active
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
            title="Streak Freeze Shields"
          >
            <Shield className="w-3.5 h-3.5 text-sky-400" />
            {state.rpg.inventory.shields}
          </span>
          {state.rpg.secretQuest.unlocked && (
            <button
              type="button"
              onClick={() => onNavigate('years')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-amber-400 bg-amber-500/15 border border-amber-500/35 press-scale cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {state.rpg.secretQuest.completed
                ? 'Ascended'
                : `Trial ${state.rpg.secretQuest.progressDays}/7`}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold press-scale cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <Gem className="w-3.5 h-3.5 text-amber-500" />
            <span>{state.rpg.gems} Shop</span>
          </button>
        </div>
      </section>

      {/* Penalty Alert Banner */}
      {state.rpg.pushupsOwed > 0 && (
        <section className="rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-500/12 border border-rose-500/35">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-rose-400">
                Penalty Active · {state.rpg.pushupsOwed} pushups owed
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Total XP penalty applied: <span className="font-mono-num">-{state.rpg.penaltyXpApplied} XP</span>. Clear sets of 10 to settle your debt.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onClearPushups(10)}
            className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold press-scale cursor-pointer whitespace-nowrap shrink-0"
          >
            Done 10 Pushups
          </button>
        </section>
      )}

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Daily Score Ring Card */}
        <article className={`robi-card p-5 lg:col-span-4 flex flex-col items-center justify-between gap-4 ${auraClass}`}>
          <div className="w-full flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Daily Score</h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg accent-tint-box" style={{ color: 'var(--accent-solid)' }}>
              {daily.grade}
            </span>
          </div>

          <ProgressRing percent={daily.score} size={156} strokeWidth={12}>
            <span className="font-display font-bold text-4xl font-mono-num leading-none">
              {daily.score}%
            </span>
            <span className="text-[11px] font-mono-num mt-1" style={{ color: 'var(--text-muted)' }}>
              {daily.checksDone}/{daily.checksTotal} checks
            </span>
          </ProgressRing>

          <div className="w-full space-y-2.5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="robi-card-alt py-2 px-1">
                <div className="font-mono-num text-sm font-bold">{daily.completedHabits}/{daily.totalHabits}</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Habits</div>
              </div>
              <div className="robi-card-alt py-2 px-1">
                <div className="font-mono-num text-sm font-bold">{daily.completedMissions}/{daily.totalMissions}</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Missions</div>
              </div>
              <div className="robi-card-alt py-2 px-1">
                <div className="font-mono-num text-sm font-bold">{daily.focusMinutes}m</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Focus</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('grid')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-mono-num press-scale cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>365-Day Consistency</span>
              <span className="font-semibold accent-text inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                {yearStats.checkedDays}/{yearStats.totalDays} · {yearStats.currentStreak}d
              </span>
            </button>
          </div>
        </article>

        {/* Daily Habits Card */}
        <article className="robi-card p-5 lg:col-span-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Daily Habits</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Main habits lock in your 365-day checkmark
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold whitespace-nowrap ${
                mainStats.checkedOff
                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/35'
                  : 'accent-tint-box'
              }`}
              style={!mainStats.checkedOff ? { color: 'var(--accent-solid)' } : undefined}
            >
              {mainStats.checkedOff ? '✓ Day Checked' : `${mainStats.fulfilled}/${mainStats.total} Main`}
            </span>
          </div>

          {state.habits.length === 0 ? (
            <div className="robi-card-alt p-6 text-center space-y-1">
              <p className="text-sm font-medium">No habits yet</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Add your first Main Habit or Side Quest below to start tracking streaks.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-0.5">
              {mains.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold tracking-wide" style={{ color: 'var(--text-muted)' }}>
                    Main Habits
                  </div>
                  {mains.map(renderHabitRow)}
                </div>
              )}
              {sides.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold tracking-wide" style={{ color: 'var(--text-muted)' }}>
                    Side Quests
                  </div>
                  {sides.map(renderHabitRow)}
                </div>
              )}
            </div>
          )}

          {/* Add Habit Form */}
          <form onSubmit={submitHabit} className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={habitTitle}
                onChange={(e) => {
                  setHabitTitle(e.target.value);
                  if (habitError) setHabitError('');
                }}
                placeholder="Add habit (e.g., Gym, Meditation)..."
                className="robi-input flex-1 px-3 py-2 text-xs min-h-[38px]"
              />
              <button
                type="submit"
                disabled={!habitTitle.trim()}
                className="accent-btn px-3.5 h-[38px] rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex p-0.5 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => setHabitType('main')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    habitType === 'main' ? 'accent-tint-box' : ''
                  }`}
                  style={{ color: habitType === 'main' ? 'var(--accent-solid)' : 'var(--text-muted)' }}
                >
                  Main Habit
                </button>
                <button
                  type="button"
                  onClick={() => setHabitType('side')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    habitType === 'side' ? 'accent-tint-box' : ''
                  }`}
                  style={{ color: habitType === 'side' ? 'var(--accent-solid)' : 'var(--text-muted)' }}
                >
                  Side Quest
                </button>
              </div>
              {habitType === 'main' && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={restEligible}
                    onChange={(e) => setRestEligible(e.target.checked)}
                    className="accent-[var(--accent-solid)]"
                  />
                  Rest Day eligible
                </label>
              )}
            </div>
            {habitError && <p className="text-[11px] text-rose-400">{habitError}</p>}
          </form>
        </article>

        {/* Mini Dynamic Life Wheel Card */}
        <article className="robi-card p-5 lg:col-span-3 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">Life Wheel</h2>
            <button
              type="button"
              onClick={() => onNavigate('wheel')}
              className="text-xs font-semibold accent-text inline-flex items-center gap-1 cursor-pointer hover:opacity-80 whitespace-nowrap"
            >
              Full View
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-center my-auto">
            <RadarChart
              categories={lifeWheel.categories}
              size={250}
              compact
              onSelectCategory={onSelectWheelCategory}
            />
          </div>
          <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
            7-day avg: <span className="font-mono-num font-semibold" style={{ color: 'var(--text-primary)' }}>{lifeWheel.average}%</span> · Click any slice to inspect
          </p>
        </article>

        {/* Vitals Trackers Card */}
        <article className="robi-card p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">Vitals Trackers</h2>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold accent-tint-box press-scale cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--accent-solid)' }}
            >
              <Zap className="w-3.5 h-3.5" />
              30s Log
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Diet Quality */}
            <div className="robi-card-alt p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Diet Quality</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {log.vitals.dietQuality ? `${log.vitals.dietQuality}/5` : '—'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = log.vitals.dietQuality === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onUpdateVitals({ dietQuality: n })}
                      className="h-9 rounded-lg text-xs font-mono-num font-semibold press-scale cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                          : { backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
                      }
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Water */}
            <div className="robi-card-alt p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Water</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {log.vitals.waterMl} / {WATER_GOAL_ML} ml
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ring-track)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, (log.vitals.waterMl / WATER_GOAL_ML) * 100)}%`, backgroundColor: '#0ea5e9' }}
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateVitals({ waterMl: Math.max(0, log.vitals.waterMl - 250) })}
                  className="flex-1 h-8 rounded-lg text-xs font-mono-num font-semibold flex items-center justify-center gap-1 press-scale cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <Minus className="w-3 h-3" /> 250
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateVitals({ waterMl: log.vitals.waterMl + 250 })}
                  className="flex-1 h-8 rounded-lg text-xs font-mono-num font-semibold flex items-center justify-center gap-1 press-scale cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <Plus className="w-3 h-3" /> 250
                </button>
              </div>
            </div>

            {/* Sleep */}
            <div className="robi-card-alt p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Sleep</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {log.vitals.sleepHours !== null ? `${log.vitals.sleepHours.toFixed(1)}h` : '—'} vs {SLEEP_GOAL_HOURS}h
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={log.vitals.sleepHours ?? 0}
                onChange={(e) => onUpdateVitals({ sleepHours: Number(e.target.value) })}
                className="robi-range w-full cursor-pointer"
                aria-label="Sleep hours"
              />
              <div className="flex justify-between text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                <span>0h</span>
                <span>6h</span>
                <span>8h</span>
                <span>12h</span>
              </div>
            </div>

            {/* Reading */}
            <div className="robi-card-alt p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Reading</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {log.vitals.readingPages} / {READING_GOAL_PAGES} pgs
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ring-track)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, (log.vitals.readingPages / READING_GOAL_PAGES) * 100)}%`, backgroundColor: '#10b981' }}
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateVitals({ readingPages: Math.max(0, log.vitals.readingPages - 5) })}
                  className="flex-1 h-8 rounded-lg text-xs font-mono-num font-semibold flex items-center justify-center gap-1 press-scale cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <Minus className="w-3 h-3" /> 5 pgs
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateVitals({ readingPages: log.vitals.readingPages + 5 })}
                  className="flex-1 h-8 rounded-lg text-xs font-mono-num font-semibold flex items-center justify-center gap-1 press-scale cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                >
                  <Plus className="w-3 h-3" /> 5 pgs
                </button>
              </div>
            </div>
          </div>
        </article>

        {/* Top 4 Missions Card */}
        <article className="robi-card p-5 lg:col-span-6 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Top 4 Missions</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                High-leverage objectives capped at {MAX_MISSIONS_PER_DAY} per day
              </p>
            </div>
            <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              {log.missions.length}/{MAX_MISSIONS_PER_DAY}
            </span>
          </div>

          <div className="space-y-2 flex-1">
            {log.missions.length === 0 ? (
              <div className="robi-card-alt p-5 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                No missions set for this day. Add your top priority below.
              </div>
            ) : (
              log.missions.map((m) => {
                const pStyle =
                  m.priority === 'P1'
                    ? 'text-rose-400 bg-rose-500/12 border-rose-500/35'
                    : m.priority === 'P2'
                    ? 'text-amber-400 bg-amber-500/12 border-amber-500/35'
                    : 'text-sky-400 bg-sky-500/12 border-sky-500/35';
                return (
                  <div
                    key={m.id}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
                    style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleMission(m.id)}
                      className="w-6 h-6 rounded-md flex items-center justify-center press-scale cursor-pointer shrink-0"
                      style={
                        m.done
                          ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                          : { border: '1px solid var(--border-strong)' }
                      }
                      aria-label={`Toggle mission ${m.title}`}
                    >
                      {m.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold border ${pStyle} shrink-0`}>
                      {m.priority}
                    </span>
                    <span className={`text-sm flex-1 truncate ${m.done ? 'line-through opacity-60' : ''}`}>
                      {m.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteMission(m.id)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center opacity-50 hover:opacity-100 hover:text-rose-400 cursor-pointer shrink-0"
                      aria-label={`Delete mission ${m.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={submitMission} className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              <select
                value={missionPriority}
                onChange={(e) => setMissionPriority(e.target.value as MissionPriority)}
                className="robi-input h-[38px] px-2 text-xs font-mono-num font-semibold"
                aria-label="Mission priority"
              >
                <option value="P1">P1</option>
                <option value="P2">P2</option>
                <option value="P3">P3</option>
              </select>
              <input
                type="text"
                value={missionTitle}
                onChange={(e) => {
                  setMissionTitle(e.target.value);
                  if (missionError) setMissionError('');
                }}
                disabled={log.missions.length >= MAX_MISSIONS_PER_DAY}
                placeholder={log.missions.length >= MAX_MISSIONS_PER_DAY ? 'Daily limit of 4 reached' : 'Add priority mission...'}
                className="robi-input flex-1 px-3 h-[38px] text-xs disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!missionTitle.trim() || log.missions.length >= MAX_MISSIONS_PER_DAY}
                className="accent-btn px-3.5 h-[38px] rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              >
                Add
              </button>
            </div>
            {missionError && <p className="text-[11px] text-rose-400">{missionError}</p>}
          </form>
        </article>

        {/* Mood & Energy Check-In */}
        <article className="robi-card p-5 lg:col-span-4 space-y-4">
          <h2 className="font-display text-base font-bold">Mood & Energy Check-In</h2>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">Mood</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {log.checkIn.mood ? `${log.checkIn.mood}/5` : '—'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onUpdateCheckIn({ mood: n })}
                    className="h-9 rounded-lg font-mono-num text-xs font-semibold press-scale cursor-pointer"
                    style={
                      log.checkIn.mood === n
                        ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
                    }
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">Energy</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {log.checkIn.energy ? `${log.checkIn.energy}/5` : '—'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onUpdateCheckIn({ energy: n })}
                    className="h-9 rounded-lg font-mono-num text-xs font-semibold press-scale cursor-pointer"
                    style={
                      log.checkIn.energy === n
                        ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-fg)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
                    }
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Reflection Note</label>
              <input
                type="text"
                value={log.checkIn.note}
                onChange={(e) => onUpdateCheckIn({ note: e.target.value })}
                placeholder="One honest line about today..."
                className="robi-input w-full px-3 h-10 text-xs"
              />
            </div>
          </div>
        </article>

        {/* Brain Dump */}
        <article className="robi-card p-5 lg:col-span-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">Brain Dump</h2>
            <button
              type="button"
              onClick={onSendBrainDumpToObsidian}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold accent-tint-box press-scale cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--accent-solid)' }}
            >
              <Send className="w-3 h-3" />
              Send to Obsidian
            </button>
          </div>
          <textarea
            value={log.brainDump}
            onChange={(e) => onUpdateBrainDump(e.target.value)}
            placeholder="Capture raw thoughts, links, reminders..."
            className="robi-input flex-1 min-h-[150px] p-3 font-mono-num text-xs leading-relaxed resize-none"
          />
        </article>

        {/* Recent Changes Feed */}
        <article className="robi-card p-5 lg:col-span-4 flex flex-col gap-3">
          <h2 className="font-display text-base font-bold">Recent Changes</h2>
          {state.feed.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--text-muted)' }}>
              Actions, XP gains, penalties, and ripples appear here.
            </p>
          ) : (
            <ul className="space-y-2 max-h-[185px] overflow-y-auto pr-1">
              {state.feed.slice(0, 12).map((entry) => {
                const deltaColor =
                  entry.tone === 'positive'
                    ? 'text-emerald-400'
                    : entry.tone === 'danger'
                    ? 'text-rose-400'
                    : entry.tone === 'warning'
                    ? 'text-amber-400'
                    : entry.tone === 'accent'
                    ? 'accent-text'
                    : '';
                return (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2 text-xs py-1.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="leading-snug" style={{ color: 'var(--text-primary)' }}>
                        {entry.text}
                      </p>
                      <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        {formatFeedTime(entry.timestamp)}
                      </span>
                    </div>
                    {entry.delta && (
                      <span className={`font-mono-num font-semibold shrink-0 whitespace-nowrap ${deltaColor}`}>
                        {entry.delta}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      </div>
    </div>
  );
};
