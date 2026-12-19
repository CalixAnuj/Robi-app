import React from 'react';
import { Archive, Crown, Flame, Sparkles, Trophy } from 'lucide-react';
import { ASCENSION_DAYS_REQUIRED, STANDARD_MAX_LEVEL } from '../../lib/constants';
import { getTodayKey } from '../../lib/date';
import { getLevelProgress, getPastYearMultiplier, getYearConsistencyStats } from '../../lib/engine';
import type { AppState } from '../../lib/types';

interface YearsViewProps {
  state: AppState;
}

export const YearsView: React.FC<YearsViewProps> = ({ state }) => {
  const today = getTodayKey();
  const levelInfo = getLevelProgress(state);
  const yearStats = getYearConsistencyStats(state, state.currentYear, today);
  const projectedMult = getPastYearMultiplier(yearStats.checkedDays, yearStats.totalDays);
  const sq = state.rpg.secretQuest;

  return (
    <div className="space-y-5 robi-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold">Hall of Seasons</h1>
        <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Automatic Jan 1 reset archives each completed year, resets Level to 1, and awards a permanent Past-Year XP Multiplier (1.00x–2.50x).
        </p>
      </div>

      {/* Current Season Summary */}
      <section className="robi-card p-5 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Current Season</div>
          <div className="font-display text-3xl font-bold mt-1">{state.currentYear}</div>
          <div className="text-xs font-mono-num mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Lv.{levelInfo.level} {levelInfo.capBroken ? '✦ Infinite' : `/ ${STANDARD_MAX_LEVEL}`}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Past-Year XP Multiplier</div>
          <div className="font-mono-num text-3xl font-bold accent-text mt-1">
            {state.rpg.pastYearMultiplier.toFixed(2)}x
          </div>
          <div className="text-xs font-mono-num mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Next year proj: {projectedMult.toFixed(2)}x
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Checked Days</div>
          <div className="font-mono-num text-3xl font-bold mt-1">
            {yearStats.checkedDays}/{yearStats.totalDays}
          </div>
          <div className="text-xs font-mono-num mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Longest streak: {yearStats.longestStreak}d
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Cap-Break Status</div>
          <div className={`font-display text-xl font-bold mt-2 ${sq.completed ? 'text-amber-400' : sq.unlocked ? 'accent-text' : ''}`}>
            {sq.completed ? 'Ascended' : sq.unlocked ? 'Trial Active' : 'Locked (Lv.100)'}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {sq.completed ? 'Lv.101+ unlocked' : sq.unlocked ? `${sq.progressDays}/${ASCENSION_DAYS_REQUIRED} days` : '30d streak or luck'}
          </div>
        </div>
      </section>

      {/* Ascension Trial Card (shown when unlocked) */}
      {sq.unlocked && (
        <section
          className={`robi-card p-5 sm:p-6 space-y-4 ${
            sq.completed ? 'aura-card-ascended' : 'aura-card-void_prism'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {sq.completed ? (
                <Crown className="w-6 h-6 text-amber-400" />
              ) : (
                <Sparkles className="w-6 h-6 accent-text" />
              )}
              <div>
                <h2 className="font-display text-lg font-bold">
                  {sq.completed ? 'Ascended Ending Unlocked' : 'The Ascension Trial'}
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {sq.unlockReason ? `Unlocked via: ${sq.unlockReason}` : 'Secret Cap-Break Quest'}
                </p>
              </div>
            </div>
            <span className="font-mono-num text-sm font-bold text-amber-400">
              {sq.completed ? 'Complete' : `${sq.progressDays} / ${ASCENSION_DAYS_REQUIRED} Days`}
            </span>
          </div>

          <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--ring-track)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${(sq.progressDays / ASCENSION_DAYS_REQUIRED) * 100}%`,
                background: 'linear-gradient(90deg, #fbbf24, #a855f7, #38bdf8)',
              }}
            />
          </div>

          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {sq.completed
              ? 'You shattered the Level 100 ceiling! Rewarded +250 Gems, the golden-violet Ascended Aura, and infinite progression (Lv.101+).'
              : 'Check off 7 full Main-Habit days after unlocking to shatter the Level 100 cap, claim +250 Gems, and equip the Ascended Aura.'}
          </p>
        </section>
      )}

      {/* Past Archived Seasons */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <Archive className="w-4 h-4 accent-text" />
          Archived Seasons
        </h2>

        {state.archives.length === 0 ? (
          <div className="robi-card p-8 text-center space-y-2">
            <Trophy className="w-8 h-8 mx-auto opacity-40" />
            <p className="text-sm font-semibold">No archived years yet</p>
            <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
              When the calendar rolls over to January 1, your {state.currentYear} season stats will be saved here automatically along with your earned XP multiplier.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.archives.map((arch) => (
              <article key={arch.year} className="robi-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-2xl font-bold">{arch.year}</span>
                  <span className="font-mono-num text-xs font-bold accent-text">
                    {arch.earnedMultiplier.toFixed(2)}x XP earned
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="robi-card-alt p-2.5">
                    <div style={{ color: 'var(--text-muted)' }}>Checked</div>
                    <div className="font-mono-num font-bold mt-0.5">
                      {arch.checkedDays}/{arch.totalDays}
                    </div>
                  </div>
                  <div className="robi-card-alt p-2.5">
                    <div style={{ color: 'var(--text-muted)' }}>Final Level</div>
                    <div className="font-mono-num font-bold mt-0.5">
                      Lv.{arch.finalLevel}
                      {arch.capBroken ? ' ✦' : ''}
                    </div>
                  </div>
                  <div className="robi-card-alt p-2.5">
                    <div className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <Flame className="w-3 h-3 text-amber-500" /> Streak
                    </div>
                    <div className="font-mono-num font-bold mt-0.5">{arch.longestStreak}d</div>
                  </div>
                  <div className="robi-card-alt p-2.5">
                    <div style={{ color: 'var(--text-muted)' }}>Total XP</div>
                    <div className="font-mono-num font-bold mt-0.5">{arch.totalXp}</div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
