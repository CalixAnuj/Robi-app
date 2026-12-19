import React from 'react';
import { ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react';
import type { LifeWheelCategoryId, LifeWheelResult } from '../../lib/types';
import { RadarChart } from '../RadarChart';

interface LifeWheelViewProps {
  wheel: LifeWheelResult;
  windowDays: 7 | 30;
  onChangeWindow: (days: 7 | 30) => void;
  onSelectCategory: (id: LifeWheelCategoryId) => void;
}

export const LifeWheelView: React.FC<LifeWheelViewProps> = ({
  wheel,
  windowDays,
  onChangeWindow,
  onSelectCategory,
}) => {
  return (
    <div className="space-y-5 robi-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Dynamic Life Wheel</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Real-time weighted balance across 6 interconnected domains with rolling averages and cross-category ripples.
          </p>
        </div>
        <div
          className="inline-flex p-1 rounded-xl shrink-0 self-start sm:self-auto"
          style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
        >
          {([7, 30] as const).map((days) => {
            const active = windowDays === days;
            return (
              <button
                key={days}
                type="button"
                onClick={() => onChangeWindow(days)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold press-scale cursor-pointer whitespace-nowrap ${
                  active ? 'accent-tint-box' : ''
                }`}
                style={{ color: active ? 'var(--accent-solid)' : 'var(--text-secondary)' }}
              >
                {days}-Day Rolling
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Main Interactive Radar Chart */}
        <section className="robi-card p-6 lg:col-span-6 flex flex-col items-center justify-center gap-4">
          <div className="w-full flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {windowDays}-Day Balance vs Previous Window (dashed)
            </span>
            <span className="font-mono-num text-sm font-bold accent-text">{wheel.average}% avg</span>
          </div>
          <div className="w-full max-w-[380px]">
            <RadarChart
              categories={wheel.categories}
              size={360}
              onSelectCategory={onSelectCategory}
            />
          </div>
          <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
            Click any radar slice or category card to inspect exact score drivers, ripples, and decay.
          </p>
        </section>

        {/* Cross-Category Ripples & Rules */}
        <section className="robi-card p-6 lg:col-span-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 accent-text" />
            <h2 className="font-display text-lg font-bold">Cross-Category Ripples</h2>
          </div>

          <div className="space-y-2.5">
            {[
              {
                title: 'Clean Diet (≥70%)',
                effect: '+4% Fitness / Energy & +3% Intellect',
                active: wheel.ripples.some((r) => r.source === 'diet'),
              },
              {
                title: 'Strong Sleep & Mood (≥70%)',
                effect: '+5% Fitness / Energy & +4% Intellect',
                active: wheel.ripples.some((r) => r.source === 'mindfulness'),
              },
              {
                title: 'Consistency (≥70%)',
                effect: '+4% Habits & +3% Mindfulness / Sleep',
                active: wheel.ripples.some((r) => r.source === 'consistency'),
              },
            ].map((rule) => (
              <div
                key={rule.title}
                className="p-3.5 rounded-xl flex items-center justify-between gap-3"
                style={{
                  backgroundColor: rule.active ? 'var(--accent-tint)' : 'var(--bg-surface-alt)',
                  border: `1px solid ${rule.active ? 'var(--accent-border)' : 'var(--border-subtle)'}`,
                }}
              >
                <div>
                  <div className="text-sm font-semibold">{rule.title}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {rule.effect}
                  </div>
                </div>
                <span
                  className={`text-xs font-mono-num font-semibold shrink-0 ${
                    rule.active ? 'text-emerald-400' : ''
                  }`}
                  style={!rule.active ? { color: 'var(--text-muted)' } : undefined}
                >
                  {rule.active ? 'Active' : 'Locked'}
                </span>
              </div>
            ))}
          </div>

          <div className="robi-card-alt p-4 mt-auto text-xs space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
            <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Consistency Multiplier & Gentle Decay
            </div>
            <p>
              Sustained streaks boost Consistency directly (+2% per day, capped at +18%). Untouched recent days apply a soft -4% decay per missed day after 1 so one busy day never wipes out your progress.
            </p>
          </div>
        </section>
      </div>

      {/* 6 Explainable Category Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {wheel.categories.map((cat) => {
          const positive = cat.delta >= 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="robi-card p-4 text-left space-y-3 press-scale cursor-pointer hover:border-[var(--accent-border)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">{cat.label}</h3>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-mono-num font-semibold ${
                    positive ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {positive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {positive ? `+${cat.delta}` : cat.delta}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-mono-num text-3xl font-bold">{cat.score}%</span>
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  raw {cat.rawScore}%{cat.rippleBonus > 0 ? ` · +${cat.rippleBonus} ripple` : ''}
                  {cat.decayPenalty > 0 ? ` · -${cat.decayPenalty} decay` : ''}
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ring-track)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${cat.score}%`, backgroundColor: 'var(--accent-solid)' }}
                />
              </div>
              <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                {cat.drivers[0]}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
