import React, { useMemo, useState } from 'react';
import { Check, Flame, Trophy } from 'lucide-react';
import { MONTHS_SHORT } from '../../lib/constants';
import { formatDisplayDate, getTodayKey, getYearDayEntries } from '../../lib/date';
import {
  getDailyScore,
  getMainHabitDayStats,
  getYearConsistencyStats,
  hasRestOnDate,
  hasSideQuestOnDate,
} from '../../lib/engine';
import type { AppState } from '../../lib/types';

interface GridViewProps {
  state: AppState;
  onJumpToDate: (dateStr: string) => void;
}

export const GridView: React.FC<GridViewProps> = ({ state, onJumpToDate }) => {
  const [monthFilter, setMonthFilter] = useState<'all' | number>('all');
  const [inspectedDate, setInspectedDate] = useState<string>(getTodayKey());
  const today = getTodayKey();

  const stats = useMemo(
    () => getYearConsistencyStats(state, state.currentYear, today),
    [state, today]
  );

  const dayEntries = useMemo(() => {
    const all = getYearDayEntries(state.currentYear);
    return monthFilter === 'all' ? all : all.filter((d) => d.month === monthFilter);
  }, [state.currentYear, monthFilter]);

  const inspectedInfo = useMemo(() => {
    const main = getMainHabitDayStats(state, inspectedDate);
    const daily = getDailyScore(state, inspectedDate);
    const rest = hasRestOnDate(state, inspectedDate);
    const side = hasSideQuestOnDate(state, inspectedDate);
    return { main, daily, rest, side };
  }, [state, inspectedDate]);

  return (
    <div className="space-y-5 robi-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">{state.currentYear} Consistency Grid</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Days check off automatically when all Main Habits are completed or marked Rest Day. Click any tile to jump to that date.
          </p>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="robi-card p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Days Checked</div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1">
            {stats.checkedDays}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              / {stats.totalDays}
            </span>
          </div>
        </div>
        <div className="robi-card p-4">
          <div className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            <Flame className="w-3.5 h-3.5 text-amber-500" /> Current Streak
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1">{stats.currentStreak}d</div>
        </div>
        <div className="robi-card p-4">
          <div className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            <Trophy className="w-3.5 h-3.5 accent-text" /> Longest Streak
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1">{stats.longestStreak}d</div>
        </div>
        <div className="robi-card p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Completion Rate</div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1">{stats.completionRate}%</div>
        </div>
      </div>

      {/* Month Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setMonthFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold press-scale cursor-pointer shrink-0 ${
            monthFilter === 'all' ? 'accent-tint-box' : ''
          }`}
          style={
            monthFilter === 'all'
              ? { color: 'var(--accent-solid)' }
              : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
          }
        >
          All
        </button>
        {MONTHS_SHORT.map((m, idx) => {
          const active = monthFilter === idx;
          return (
            <button
              key={m}
              type="button"
              onClick={() => setMonthFilter(idx)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold press-scale cursor-pointer shrink-0 ${
                active ? 'accent-tint-box' : ''
              }`}
              style={
                active
                  ? { color: 'var(--accent-solid)' }
                  : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
              }
            >
              {m}
            </button>
          );
        })}
      </div>

      {/* Inspector Strip */}
      <div className="robi-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display text-sm font-bold">{formatDisplayDate(inspectedDate)}</span>
          <span style={{ color: 'var(--text-muted)' }}>·</span>
          <span className="font-mono-num">
            Main: {inspectedInfo.main.fulfilled}/{inspectedInfo.main.total}
          </span>
          <span style={{ color: 'var(--text-muted)' }}>·</span>
          <span className="font-mono-num">Score: {inspectedInfo.daily.score}%</span>
          {inspectedInfo.rest && (
            <>
              <span style={{ color: 'var(--text-muted)' }}>·</span>
              <span className="text-amber-500 font-semibold">Rest Day logged</span>
            </>
          )}
          {inspectedInfo.side && (
            <>
              <span style={{ color: 'var(--text-muted)' }}>·</span>
              <span className="text-emerald-500 font-semibold">Side Quest logged</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => onJumpToDate(inspectedDate)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold accent-tint-box press-scale cursor-pointer whitespace-nowrap"
          style={{ color: 'var(--accent-solid)' }}
        >
          Open on Dashboard
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: 'var(--accent-solid)' }} /> Checked Off
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Rest Day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Side Quest
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded" style={{ border: '2px solid var(--accent-solid)' }} /> Today
        </span>
      </div>

      {/* Numbered Day Tiles Grid */}
      <div className="robi-card p-3.5 sm:p-5">
        <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-14 lg:grid-cols-20 gap-1.5">
          {dayEntries.map((d) => {
            const main = getMainHabitDayStats(state, d.dateStr);
            const checked = main.checkedOff;
            const hasRest = hasRestOnDate(state, d.dateStr);
            const hasSide = hasSideQuestOnDate(state, d.dateStr);
            const isToday = d.dateStr === today;
            const isFuture = d.dateStr > today;

            return (
              <button
                key={d.dateStr}
                type="button"
                onMouseEnter={() => setInspectedDate(d.dateStr)}
                onFocus={() => setInspectedDate(d.dateStr)}
                onClick={() => {
                  setInspectedDate(d.dateStr);
                  onJumpToDate(d.dateStr);
                }}
                title={`${d.dateStr} — ${checked ? 'Checked Off' : `${main.fulfilled}/${main.total} Main`}`}
                className={`relative aspect-square min-h-[36px] rounded-lg flex flex-col items-center justify-center font-mono-num text-[10px] font-semibold cursor-pointer press-scale ${
                  checked ? 'robi-pop' : ''
                }`}
                style={{
                  backgroundColor: checked
                    ? 'var(--accent-solid)'
                    : isFuture
                    ? 'transparent'
                    : 'var(--bg-surface-alt)',
                  color: checked
                    ? 'var(--accent-fg)'
                    : isFuture
                    ? 'var(--text-muted)'
                    : 'var(--text-secondary)',
                  border: isToday
                    ? '2px solid var(--accent-solid)'
                    : '1px solid var(--border-subtle)',
                  opacity: isFuture && !checked ? 0.45 : 1,
                }}
              >
                {checked ? (
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                ) : (
                  <span>{monthFilter === 'all' ? d.dayNumber : d.dayOfMonth}</span>
                )}
                {hasRest && (
                  <span
                    className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400"
                    aria-hidden="true"
                  />
                )}
                {hasSide && (
                  <span
                    className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
