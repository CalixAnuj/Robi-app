import {
  ASCENSION_DAYS_REQUIRED,
  DEFAULT_ACCENT_HEX,
  DEFAULT_OBSIDIAN_SETTINGS,
  LIFE_WHEEL_META,
  READING_GOAL_PAGES,
  SCHEMA_VERSION,
  SLEEP_GOAL_HOURS,
  STANDARD_MAX_LEVEL,
  WATER_GOAL_ML,
  XP_PER_LEVEL,
} from './constants';
import { addDays, diffDays, getDaysInYear, getTodayKey, getYearDayEntries, parseDateKey } from './date';
import { createEmptyDailyLog, createSampleState } from './sampleData';
import type {
  AppState,
  DailyLog,
  FeedEntry,
  LifeWheelCategoryId,
  LifeWheelCategoryScore,
  LifeWheelResult,
  LifeWheelRipple,
  YearArchive,
} from './types';

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

export function getLog(state: AppState, dateStr: string): DailyLog {
  return state.logs[dateStr] ?? createEmptyDailyLog();
}

export function pushFeed(state: AppState, text: string, delta?: string, tone: FeedEntry['tone'] = 'neutral'): FeedEntry[] {
  const entry: FeedEntry = {
    id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    text,
    delta,
    tone,
  };
  return [entry, ...state.feed].slice(0, 24);
}

export function getMainHabits(state: AppState) {
  return state.habits.filter((h) => h.type === 'main');
}

export function getSideHabits(state: AppState) {
  return state.habits.filter((h) => h.type === 'side');
}

export function getMainHabitDayStats(state: AppState, dateStr: string) {
  const mains = getMainHabits(state);
  const log = state.logs[dateStr];
  let fulfilled = 0;
  let rested = 0;
  for (const h of mains) {
    const st = log?.habits?.[h.id];
    if (st === 'done') fulfilled++;
    if (st === 'rest') {
      fulfilled++;
      rested++;
    }
  }
  const checkedOff = mains.length > 0 && fulfilled === mains.length;
  return { total: mains.length, fulfilled, rested, checkedOff };
}

export function isDayMainCheckedOff(state: AppState, dateStr: string): boolean {
  return getMainHabitDayStats(state, dateStr).checkedOff;
}

export function hasSideQuestOnDate(state: AppState, dateStr: string): boolean {
  const sides = getSideHabits(state);
  const log = state.logs[dateStr];
  if (!log) return false;
  return sides.some((h) => log.habits?.[h.id] === 'done');
}

export function hasRestOnDate(state: AppState, dateStr: string): boolean {
  const mains = getMainHabits(state);
  const log = state.logs[dateStr];
  if (!log) return false;
  return mains.some((h) => log.habits?.[h.id] === 'rest');
}

export function getHabitStreak(state: AppState, habitId: string, upToDate: string): number {
  let streak = 0;
  let cursor = upToDate;
  const startLog = state.logs[cursor];
  // If today is not yet completed, check ending yesterday so live streak stays visible
  if (!startLog?.habits?.[habitId]) {
    cursor = addDays(cursor, -1);
  }
  for (let i = 0; i < 400; i++) {
    const status = state.logs[cursor]?.habits?.[habitId];
    if (status === 'done' || status === 'rest') {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function getYearConsistencyStats(state: AppState, year: number, todayStr: string = getTodayKey()) {
  const entries = getYearDayEntries(year);
  const totalDays = entries.length;
  let checkedDays = 0;
  let longestStreak = 0;
  let running = 0;
  let elapsedDays = 0;

  for (const e of entries) {
    const isChecked = isDayMainCheckedOff(state, e.dateStr);
    if (isChecked) {
      checkedDays++;
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
    if (e.dateStr <= todayStr) {
      elapsedDays++;
    }
  }

  // Current streak ending today or yesterday
  let currentStreak = 0;
  let cursor = todayStr;
  if (!isDayMainCheckedOff(state, cursor)) {
    cursor = addDays(cursor, -1);
  }
  for (let i = 0; i < 400; i++) {
    if (isDayMainCheckedOff(state, cursor)) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  const denominator = Math.max(1, elapsedDays > 0 ? elapsedDays : totalDays);
  const completionRate = Math.round((checkedDays / denominator) * 100);
  return { checkedDays, totalDays, currentStreak, longestStreak, completionRate, elapsedDays };
}

export function getDailyScore(state: AppState, dateStr: string) {
  const log = getLog(state, dateStr);
  const totalHabits = state.habits.length;
  const completedHabits = state.habits.filter((h) => log.habits[h.id] === 'done' || log.habits[h.id] === 'rest').length;
  const totalMissions = log.missions.length;
  const completedMissions = log.missions.filter((m) => m.done).length;
  const focusSessions = log.focusSessions.length;

  let points = 0;
  let possible = 0;

  // Habits weight: 45
  if (totalHabits > 0) {
    possible += 45;
    points += (completedHabits / totalHabits) * 45;
  }
  // Missions weight: 20
  if (totalMissions > 0) {
    possible += 20;
    points += (completedMissions / totalMissions) * 20;
  }
  // Vitals weight: 25 (diet 7, water 6, sleep 6, reading 6)
  possible += 25;
  if (log.vitals.dietQuality !== null) points += (log.vitals.dietQuality / 5) * 7;
  points += Math.min(1, log.vitals.waterMl / WATER_GOAL_ML) * 6;
  if (log.vitals.sleepHours !== null) {
    const sleepRatio = clamp(1 - Math.abs(log.vitals.sleepHours - SLEEP_GOAL_HOURS) / 5, 0, 1);
    points += sleepRatio * 6;
  }
  points += Math.min(1, log.vitals.readingPages / READING_GOAL_PAGES) * 6;

  // Focus & Check-in weight: 10
  possible += 10;
  if (log.focusMinutes >= 25) points += 5;
  else if (log.focusMinutes > 0) points += 2.5;
  if (log.checkIn.mood !== null && log.checkIn.energy !== null) points += 5;
  else if (log.checkIn.mood !== null || log.checkIn.energy !== null) points += 2.5;

  const score = possible > 0 ? Math.round(clamp((points / possible) * 100)) : 0;
  const checksDone = completedHabits + completedMissions + (focusSessions > 0 ? 1 : 0);
  const checksTotal = totalHabits + totalMissions + 1;

  let grade: 'Warming Up' | 'Steady' | 'Strong' | 'Elite' = 'Warming Up';
  if (score >= 85) grade = 'Elite';
  else if (score >= 68) grade = 'Strong';
  else if (score >= 45) grade = 'Steady';

  return {
    score,
    grade,
    checksDone,
    checksTotal,
    completedHabits,
    totalHabits,
    completedMissions,
    totalMissions,
    focusSessions,
    focusMinutes: log.focusMinutes,
  };
}

function getWindowDates(endDateStr: string, windowDays: number): string[] {
  const dates: string[] = [];
  for (let i = windowDays - 1; i >= 0; i--) {
    dates.push(addDays(endDateStr, -i));
  }
  return dates;
}

function hasAnyActivityOnDate(state: AppState, dateStr: string): boolean {
  const log = state.logs[dateStr];
  if (!log) return false;
  return (
    Object.keys(log.habits).length > 0 ||
    log.vitals.dietQuality !== null ||
    log.vitals.waterMl > 0 ||
    log.vitals.sleepHours !== null ||
    log.vitals.readingPages > 0 ||
    log.checkIn.mood !== null ||
    log.checkIn.energy !== null ||
    log.focusMinutes > 0 ||
    log.missions.some((m) => m.done)
  );
}

function computeRawWheelForWindow(state: AppState, endDateStr: string, windowDays: number) {
  const dates = getWindowDates(endDateStr, windowDays);
  const totalHabits = state.habits.length;

  let dietSum = 0;
  let dietDays = 0;
  let waterSum = 0;
  let habitRatioSum = 0;
  let habitActiveDays = 0;
  let mainCheckedDays = 0;
  let readingPagesTotal = 0;
  let focusMinutesTotal = 0;
  let missionDoneTotal = 0;
  let energySum = 0;
  let energyDays = 0;
  let workoutHits = 0;
  let sleepSum = 0;
  let sleepDays = 0;
  let moodSum = 0;
  let moodDays = 0;
  let activeDays = 0;

  for (const d of dates) {
    const log = state.logs[d];
    const active = hasAnyActivityOnDate(state, d);
    if (active) activeDays++;
    if (isDayMainCheckedOff(state, d)) mainCheckedDays++;
    if (!log) continue;

    if (log.vitals.dietQuality !== null) {
      dietSum += (log.vitals.dietQuality / 5) * 100;
      dietDays++;
    }
    waterSum += Math.min(1, log.vitals.waterMl / WATER_GOAL_ML) * 100;

    if (totalHabits > 0) {
      const done = state.habits.filter((h) => log.habits[h.id] === 'done' || log.habits[h.id] === 'rest').length;
      habitRatioSum += (done / totalHabits) * 100;
      if (done > 0) habitActiveDays++;
    }

    readingPagesTotal += log.vitals.readingPages;
    focusMinutesTotal += log.focusMinutes;
    missionDoneTotal += log.missions.filter((m) => m.done).length;

    if (log.checkIn.energy !== null) {
      energySum += (log.checkIn.energy / 5) * 100;
      energyDays++;
    }
    const workoutHabit = state.habits.find((h) => /gym|run|workout|train|fitness|exercise|walk/i.test(h.title));
    if (workoutHabit && (log.habits[workoutHabit.id] === 'done' || log.habits[workoutHabit.id] === 'rest')) {
      workoutHits++;
    }

    if (log.vitals.sleepHours !== null) {
      const score = clamp(100 - Math.abs(log.vitals.sleepHours - SLEEP_GOAL_HOURS) * 18);
      sleepSum += score;
      sleepDays++;
    }
    if (log.checkIn.mood !== null) {
      moodSum += (log.checkIn.mood / 5) * 100;
      moodDays++;
    }
  }

  // Gentle decay: count trailing untouched days in the window; -4% per missed day after 1
  let trailingMissed = 0;
  for (let i = dates.length - 1; i >= 0; i--) {
    if (!hasAnyActivityOnDate(state, dates[i])) trailingMissed++;
    else break;
  }
  const decayPenalty = trailingMissed > 1 ? Math.min(28, (trailingMissed - 1) * 4) : 0;

  const yearStats = getYearConsistencyStats(state, parseDateKey(endDateStr).getFullYear(), endDateStr);
  const streakBoost = Math.min(18, yearStats.currentStreak * 2);

  // Rolling baseline so a single missed day causes a gentle dip
  const denomDays = Math.max(1, Math.min(windowDays, Math.max(activeDays, windowDays === 7 ? 5 : 14)));

  const dietScore =
    dietDays > 0 || waterSum > 0
      ? clamp((dietDays > 0 ? dietSum / dietDays : 40) * 0.65 + (waterSum / denomDays) * 0.35)
      : 0;

  const habitsScore = totalHabits > 0 ? clamp(habitRatioSum / denomDays) : 0;

  const consistencyScore = clamp((mainCheckedDays / denomDays) * 65 + (activeDays / denomDays) * 20 + streakBoost);

  const readingTarget = denomDays * READING_GOAL_PAGES * 0.8;
  const focusTarget = denomDays * 30;
  const readingComponent = Math.min(100, (readingPagesTotal / Math.max(1, readingTarget)) * 100);
  const focusComponent = Math.min(100, (focusMinutesTotal / Math.max(1, focusTarget)) * 100);
  const missionBonus = Math.min(15, missionDoneTotal * 3);
  const intellectScore =
    readingPagesTotal > 0 || focusMinutesTotal > 0 || missionDoneTotal > 0
      ? clamp(readingComponent * 0.45 + focusComponent * 0.45 + missionBonus)
      : 0;

  const workoutComponent = Math.min(100, (workoutHits / denomDays) * 100);
  const energyComponent = energyDays > 0 ? energySum / energyDays : 0;
  const fitnessScore =
    energyDays > 0 || workoutHits > 0 ? clamp(energyComponent * 0.55 + workoutComponent * 0.45) : 0;

  const sleepComponent = sleepDays > 0 ? sleepSum / sleepDays : 0;
  const moodComponent = moodDays > 0 ? moodSum / moodDays : 0;
  const mindfulnessScore =
    sleepDays > 0 || moodDays > 0
      ? clamp(sleepComponent * 0.55 + moodComponent * 0.45)
      : 0;

  const raw: Record<LifeWheelCategoryId, number> = {
    diet: Math.round(dietScore),
    habits: Math.round(habitsScore),
    consistency: Math.round(consistencyScore),
    intellect: Math.round(intellectScore),
    fitness: Math.round(fitnessScore),
    mindfulness: Math.round(mindfulnessScore),
  };

  // Cross-category ripples
  const ripples: LifeWheelRipple[] = [];
  const rippleBonuses: Record<LifeWheelCategoryId, number> = {
    diet: 0,
    habits: 0,
    consistency: 0,
    intellect: 0,
    fitness: 0,
    mindfulness: 0,
  };

  if (raw.diet >= 70) {
    rippleBonuses.fitness += 4;
    rippleBonuses.intellect += 3;
    ripples.push(
      {
        source: 'diet',
        sourceLabel: 'Clean Diet',
        target: 'fitness',
        targetLabel: 'Fitness / Energy',
        bonus: 4,
        ruleText: 'Clean Diet (≥70%) → +4% Fitness / Energy',
      },
      {
        source: 'diet',
        sourceLabel: 'Clean Diet',
        target: 'intellect',
        targetLabel: 'Intellect',
        bonus: 3,
        ruleText: 'Clean Diet (≥70%) → +3% Intellect',
      }
    );
  }
  if (raw.mindfulness >= 70) {
    rippleBonuses.fitness += 5;
    rippleBonuses.intellect += 4;
    ripples.push(
      {
        source: 'mindfulness',
        sourceLabel: 'Sleep & Mood',
        target: 'fitness',
        targetLabel: 'Fitness / Energy',
        bonus: 5,
        ruleText: 'Strong Sleep & Mood (≥70%) → +5% Fitness / Energy',
      },
      {
        source: 'mindfulness',
        sourceLabel: 'Sleep & Mood',
        target: 'intellect',
        targetLabel: 'Intellect',
        bonus: 4,
        ruleText: 'Strong Sleep & Mood (≥70%) → +4% Intellect',
      }
    );
  }
  if (raw.consistency >= 70) {
    rippleBonuses.habits += 4;
    rippleBonuses.mindfulness += 3;
    ripples.push(
      {
        source: 'consistency',
        sourceLabel: 'Consistency',
        target: 'habits',
        targetLabel: 'Habits',
        bonus: 4,
        ruleText: 'Consistency (≥70%) → +4% Habits',
      },
      {
        source: 'consistency',
        sourceLabel: 'Consistency',
        target: 'mindfulness',
        targetLabel: 'Mindfulness / Sleep',
        bonus: 3,
        ruleText: 'Consistency (≥70%) → +3% Mindfulness / Sleep',
      }
    );
  }

  const finalScores: Record<LifeWheelCategoryId, number> = {
    diet: Math.round(clamp(raw.diet + rippleBonuses.diet - (raw.diet > 0 ? decayPenalty : 0))),
    habits: Math.round(clamp(raw.habits + rippleBonuses.habits - (raw.habits > 0 ? decayPenalty : 0))),
    consistency: Math.round(clamp(raw.consistency + rippleBonuses.consistency - (raw.consistency > 0 ? decayPenalty : 0))),
    intellect: Math.round(clamp(raw.intellect + rippleBonuses.intellect - (raw.intellect > 0 ? decayPenalty : 0))),
    fitness: Math.round(clamp(raw.fitness + rippleBonuses.fitness - (raw.fitness > 0 ? decayPenalty : 0))),
    mindfulness: Math.round(clamp(raw.mindfulness + rippleBonuses.mindfulness - (raw.mindfulness > 0 ? decayPenalty : 0))),
  };

  return {
    raw,
    finalScores,
    ripples,
    rippleBonuses,
    decayPenalty,
    stats: {
      activeDays,
      dietDays,
      waterSum,
      habitActiveDays,
      mainCheckedDays,
      readingPagesTotal,
      focusMinutesTotal,
      missionDoneTotal,
      energyDays,
      workoutHits,
      sleepDays,
      moodDays,
      streakBoost,
      currentStreak: yearStats.currentStreak,
      trailingMissed,
    },
  };
}

export function computeLifeWheel(state: AppState, endDateStr: string, windowDays: 7 | 30 = 7): LifeWheelResult {
  const curr = computeRawWheelForWindow(state, endDateStr, windowDays);
  const prevEnd = addDays(endDateStr, -windowDays);
  const prev = computeRawWheelForWindow(state, prevEnd, windowDays);

  const categories: LifeWheelCategoryScore[] = LIFE_WHEEL_META.map((meta) => {
    const score = curr.finalScores[meta.id];
    const prevScore = prev.finalScores[meta.id];
    const drivers: string[] = [];

    if (meta.id === 'diet') {
      drivers.push(`Diet logged on ${curr.stats.dietDays} of ${windowDays} days`);
      drivers.push(`Avg hydration contribution: ${Math.round(curr.stats.waterSum / windowDays)}% of daily 2500 ml goal`);
    } else if (meta.id === 'habits') {
      drivers.push(`Active habit logging on ${curr.stats.habitActiveDays} of ${windowDays} days`);
      drivers.push(`Tracking ${state.habits.length} active habit${state.habits.length === 1 ? '' : 's'}`);
    } else if (meta.id === 'consistency') {
      drivers.push(`${curr.stats.mainCheckedDays} full Main-Habit day check-off${curr.stats.mainCheckedDays === 1 ? '' : 's'}`);
      drivers.push(`Current streak boost: +${curr.stats.streakBoost}% (${curr.stats.currentStreak}d streak)`);
    } else if (meta.id === 'intellect') {
      drivers.push(`Reading logged: ${curr.stats.readingPagesTotal} pages`);
      drivers.push(`Focus time: ${curr.stats.focusMinutesTotal} min · Missions completed: ${curr.stats.missionDoneTotal}`);
    } else if (meta.id === 'fitness') {
      drivers.push(`Energy check-ins: ${curr.stats.energyDays} day${curr.stats.energyDays === 1 ? '' : 's'}`);
      drivers.push(`Training / mobility logs: ${curr.stats.workoutHits} day${curr.stats.workoutHits === 1 ? '' : 's'}`);
    } else if (meta.id === 'mindfulness') {
      drivers.push(`Sleep logged: ${curr.stats.sleepDays} night${curr.stats.sleepDays === 1 ? '' : 's'} (vs 8h target)`);
      drivers.push(`Mood check-ins: ${curr.stats.moodDays} day${curr.stats.moodDays === 1 ? '' : 's'}`);
    }

    const incomingRipples = curr.ripples.filter((r) => r.target === meta.id);
    for (const rp of incomingRipples) {
      drivers.push(`Ripple bonus: +${rp.bonus}% from ${rp.sourceLabel}`);
    }
    if (curr.decayPenalty > 0 && curr.raw[meta.id] > 0) {
      drivers.push(`Gentle decay: -${curr.decayPenalty}% (${curr.stats.trailingMissed} untouched recent days)`);
    }

    return {
      id: meta.id,
      label: meta.label,
      shortLabel: meta.shortLabel,
      score,
      prevScore,
      delta: score - prevScore,
      rawScore: curr.raw[meta.id],
      rippleBonus: curr.rippleBonuses[meta.id],
      decayPenalty: curr.raw[meta.id] > 0 ? curr.decayPenalty : 0,
      drivers,
      quickActionLabel: meta.quickActionLabel,
    };
  });

  const average = Math.round(categories.reduce((acc, c) => acc + c.score, 0) / categories.length);
  return { categories, ripples: curr.ripples, average, windowDays };
}

export function isElixirActive(state: AppState, nowMs: number = Date.now()): boolean {
  return Boolean(state.rpg.inventory.elixirExpiresAt && state.rpg.inventory.elixirExpiresAt > nowMs);
}

export function getXpMultiplier(state: AppState, nowMs: number = Date.now()): number {
  const base = state.rpg.pastYearMultiplier || 1.0;
  const elixir = isElixirActive(state, nowMs) ? 2 : 1;
  return Number((base * elixir).toFixed(2));
}

export function getLevelProgress(state: AppState) {
  const capBroken = state.rpg.secretQuest.completed;
  const maxLvl = capBroken ? Infinity : STANDARD_MAX_LEVEL;
  const rawLevel = Math.floor(Math.max(0, state.rpg.xp) / XP_PER_LEVEL) + 1;
  const level = Math.min(rawLevel, maxLvl);
  const atStandardCap = !capBroken && level >= STANDARD_MAX_LEVEL;
  const xpIntoLevel = atStandardCap ? XP_PER_LEVEL : Math.max(0, state.rpg.xp) % XP_PER_LEVEL;
  const percent = atStandardCap ? 100 : Math.round((xpIntoLevel / XP_PER_LEVEL) * 100);
  return { level, xpIntoLevel, xpNeeded: XP_PER_LEVEL, percent, capBroken, atStandardCap };
}

export function awardXp(
  state: AppState,
  baseAmount: number,
  reason: string,
  nowMs: number = Date.now()
): { nextState: AppState; xpApplied: number; leveledUp: boolean; newLevel: number; gemsEarned: number } {
  const mult = getXpMultiplier(state, nowMs);
  const xpApplied = Math.max(0, Math.round(baseAmount * mult));
  const prevLevel = getLevelProgress(state).level;

  const newTotalXp = Math.max(0, state.rpg.xp + xpApplied);
  const newSpendableXp = Math.max(0, state.rpg.spendableXp + xpApplied);

  const capBroken = state.rpg.secretQuest.completed;
  const rawNewLevel = Math.floor(newTotalXp / XP_PER_LEVEL) + 1;
  const newLevel = capBroken ? rawNewLevel : Math.min(STANDARD_MAX_LEVEL, rawNewLevel);

  let gemsEarned = 0;
  let leveledUp = false;
  if (newLevel > prevLevel) {
    leveledUp = true;
    for (let lvl = prevLevel + 1; lvl <= newLevel; lvl++) {
      gemsEarned += 10;
      if (lvl % 10 === 0) gemsEarned += 40;
    }
  }

  let feed = pushFeed(state, reason, `+${xpApplied} XP`, 'positive');
  if (leveledUp) {
    const temp: AppState = { ...state, feed };
    feed = pushFeed(temp, `Reached Level ${newLevel}`, `+${gemsEarned} Gems`, 'accent');
  }

  return {
    nextState: {
      ...state,
      rpg: {
        ...state.rpg,
        level: newLevel,
        xp: newTotalXp,
        spendableXp: newSpendableXp,
        gems: state.rpg.gems + gemsEarned,
      },
      feed,
      updatedAtMs: nowMs,
    },
    xpApplied,
    leveledUp,
    newLevel,
    gemsEarned,
  };
}

export function applyMissedPenaltyOnce(
  state: AppState,
  missedCount: number,
  label: string
): { nextState: AppState; blockedByShields: number; penaltiesApplied: number } {
  if (missedCount <= 0) return { nextState: state, blockedByShields: 0, penaltiesApplied: 0 };
  let shields = state.rpg.inventory.shields;
  let blockedByShields = 0;
  let penaltiesApplied = 0;

  for (let i = 0; i < missedCount; i++) {
    if (shields > 0) {
      shields--;
      blockedByShields++;
    } else {
      penaltiesApplied++;
    }
  }

  const pushupsAdd = penaltiesApplied * 10;
  const xpPenalty = penaltiesApplied * 20;
  const nextXp = Math.max(0, state.rpg.xp - xpPenalty);
  const nextSpendable = Math.max(0, state.rpg.spendableXp - xpPenalty);
  const rawLvl = Math.floor(nextXp / XP_PER_LEVEL) + 1;
  const nextLevel = state.rpg.secretQuest.completed ? rawLvl : Math.min(STANDARD_MAX_LEVEL, rawLvl);

  let feed = state.feed;
  if (blockedByShields > 0) {
    feed = pushFeed(
      { ...state, feed },
      `Streak Freeze Shield blocked ${blockedByShields} missed habit${blockedByShields === 1 ? '' : 's'}`,
      `-${blockedByShields} Shield`,
      'warning'
    );
  }
  if (penaltiesApplied > 0) {
    feed = pushFeed(
      { ...state, feed },
      `${label}: ${penaltiesApplied} missed Main Habit${penaltiesApplied === 1 ? '' : 's'} (+${pushupsAdd} pushups)`,
      `-${xpPenalty} XP`,
      'danger'
    );
  }

  return {
    nextState: {
      ...state,
      rpg: {
        ...state.rpg,
        xp: nextXp,
        spendableXp: nextSpendable,
        level: nextLevel,
        pushupsOwed: state.rpg.pushupsOwed + pushupsAdd,
        penaltyXpApplied: state.rpg.penaltyXpApplied + xpPenalty,
        inventory: {
          ...state.rpg.inventory,
          shields,
        },
      },
      feed,
      updatedAtMs: Date.now(),
    },
    blockedByShields,
    penaltiesApplied,
  };
}

export function checkAndApplyMissedPenalties(state: AppState, todayStr: string = getTodayKey()): AppState {
  if (state.isSampleData) return state;
  const mains = getMainHabits(state);
  if (mains.length === 0) {
    return state.rpg.lastActiveDate === todayStr
      ? state
      : { ...state, rpg: { ...state.rpg, lastActiveDate: todayStr } };
  }
  if (!state.rpg.lastActiveDate || state.rpg.lastActiveDate >= todayStr) {
    return state;
  }

  const gap = Math.min(14, diffDays(state.rpg.lastActiveDate, todayStr));
  if (gap <= 0) return state;

  let missedCount = 0;
  for (let i = 0; i < gap; i++) {
    const checkDate = addDays(state.rpg.lastActiveDate, i);
    if (checkDate >= todayStr) break;
    const log = state.logs[checkDate];
    for (const h of mains) {
      if (h.createdAt > checkDate) continue;
      const st = log?.habits?.[h.id];
      if (st !== 'done' && st !== 'rest') {
        missedCount++;
      }
    }
  }

  const updated = applyMissedPenaltyOnce(state, missedCount, 'Missed Day Check').nextState;
  return {
    ...updated,
    rpg: {
      ...updated.rpg,
      lastActiveDate: todayStr,
    },
  };
}

export function getPastYearMultiplier(checkedDays: number, totalDays: number): number {
  const ratio = Math.min(1, Math.max(0, checkedDays / Math.max(1, totalDays)));
  return Number((1.0 + ratio * 1.5).toFixed(2));
}

export function archiveAndRolloverYear(state: AppState, targetYear: number, todayStr: string = getTodayKey()): AppState {
  const prevYear = state.currentYear;
  const stats = getYearConsistencyStats(state, prevYear, `${prevYear}-12-31`);
  const earnedMultiplier = getPastYearMultiplier(stats.checkedDays, stats.totalDays);

  const archive: YearArchive = {
    year: prevYear,
    checkedDays: stats.checkedDays,
    totalDays: stats.totalDays,
    longestStreak: stats.longestStreak,
    finalLevel: getLevelProgress(state).level,
    totalXp: state.rpg.xp,
    capBroken: state.rpg.secretQuest.completed,
    earnedMultiplier,
    archivedAt: new Date().toISOString(),
  };

  const keptLogs: Record<string, DailyLog> = {};
  for (const [k, v] of Object.entries(state.logs)) {
    if (k.startsWith(`${targetYear}-`)) keptLogs[k] = v;
  }

  const nextState: AppState = {
    ...state,
    currentYear: targetYear,
    logs: keptLogs,
    archives: [archive, ...state.archives.filter((a) => a.year !== prevYear)],
    rpg: {
      ...state.rpg,
      level: 1,
      xp: 0,
      pastYearMultiplier: earnedMultiplier,
      pushupsOwed: 0,
      penaltyXpApplied: 0,
      lastActiveDate: todayStr,
      secretQuest: {
        ...state.rpg.secretQuest,
        progressDays: 0,
        creditedDates: [],
      },
    },
    feed: pushFeed(state, `Season ${prevYear} archived — ${targetYear} started`, `${earnedMultiplier.toFixed(2)}x XP`, 'accent'),
    updatedAtMs: Date.now(),
  };

  return nextState;
}

export function checkYearRollover(state: AppState, todayStr: string = getTodayKey()): AppState {
  if (state.isSampleData) return state;
  const currentCalYear = parseDateKey(todayStr).getFullYear();
  if (currentCalYear > state.currentYear) {
    return archiveAndRolloverYear(state, currentCalYear, todayStr);
  }
  return state;
}

export function evaluateSecretQuestAndAscension(
  state: AppState,
  dateStr: string,
  justCompletedFullDay: boolean,
  sourceLuckRoll?: number
): { nextState: AppState; triggeredUnlock: boolean; triggeredAscended: boolean } {
  let sq = { ...state.rpg.secretQuest };
  let triggeredUnlock = false;
  let triggeredAscended = false;
  let gems = state.rpg.gems;
  let inventory = { ...state.rpg.inventory };
  let feed = state.feed;

  if (!sq.unlocked) {
    const yearStats = getYearConsistencyStats(state, state.currentYear, dateStr);
    const featUnlocked = yearStats.currentStreak >= 30 || yearStats.checkedDays >= 100;
    const luckUnlocked = justCompletedFullDay && (sourceLuckRoll !== undefined ? sourceLuckRoll < 0.015 : Math.random() < 0.015);
    if (featUnlocked || luckUnlocked) {
      sq = {
        ...sq,
        unlocked: true,
        unlockedAt: new Date().toISOString(),
        unlockReason: featUnlocked
          ? yearStats.currentStreak >= 30
            ? '30-Day Consistency Streak'
            : '100 Checked Days Milestone'
          : 'Rare Day Check-off Blessing (1.5%)',
        seenUnlockModal: false,
      };
      triggeredUnlock = true;
      feed = pushFeed({ ...state, feed }, 'Secret Quest Unlocked: The Ascension Trial', 'Lv.100+ Path', 'accent');
    }
  } else if (!sq.completed && justCompletedFullDay) {
    if (!sq.creditedDates.includes(dateStr)) {
      const creditedDates = [...sq.creditedDates, dateStr];
      const progressDays = Math.min(ASCENSION_DAYS_REQUIRED, creditedDates.length);
      sq = { ...sq, creditedDates, progressDays };
      if (progressDays >= ASCENSION_DAYS_REQUIRED) {
        sq.completed = true;
        sq.completedAt = new Date().toISOString();
        gems += 250;
        if (!inventory.ownedAuras.includes('aura_ascended')) {
          inventory.ownedAuras = [...inventory.ownedAuras, 'aura_ascended'];
        }
        inventory.equippedAura = 'aura_ascended';
        triggeredAscended = true;
        feed = pushFeed({ ...state, feed }, 'Ascended Ending Unlocked! Level 100 Cap Shattered', '+250 Gems', 'accent');
      } else {
        feed = pushFeed(
          { ...state, feed },
          `Ascension Trial progress: ${progressDays}/${ASCENSION_DAYS_REQUIRED} days`,
          'Trial',
          'accent'
        );
      }
    }
  }

  return {
    nextState: {
      ...state,
      rpg: {
        ...state.rpg,
        gems,
        inventory,
        secretQuest: sq,
      },
      feed,
    },
    triggeredUnlock,
    triggeredAscended,
  };
}

export function buildObsidianMarkdown(state: AppState, dateStr: string): string {
  const log = getLog(state, dateStr);
  const wheel = computeLifeWheel(state, dateStr, 7);
  const daily = getDailyScore(state, dateStr);
  const tags = state.obsidian.customTags
    .split(',')
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean);

  const lines: string[] = [];

  if (state.obsidian.includeFrontmatter) {
    lines.push('---');
    lines.push(`date: ${dateStr}`);
    lines.push(`daily_score: ${daily.score}`);
    lines.push(`grade: "${daily.grade}"`);
    lines.push(`level: ${getLevelProgress(state).level}`);
    lines.push(`mood: ${log.checkIn.mood ?? ''}`);
    lines.push(`energy: ${log.checkIn.energy ?? ''}`);
    lines.push(`sleep_hours: ${log.vitals.sleepHours ?? ''}`);
    lines.push(`water_ml: ${log.vitals.waterMl}`);
    lines.push(`diet_quality: ${log.vitals.dietQuality ?? ''}`);
    lines.push(`reading_pages: ${log.vitals.readingPages}`);
    lines.push(`focus_minutes: ${log.focusMinutes}`);
    if (tags.length > 0) {
      lines.push(`tags: [${tags.join(', ')}]`);
    }
    lines.push('---');
    lines.push('');
  }

  lines.push(`# robi Daily Note — ${dateStr}`);
  lines.push('');

  if (state.obsidian.includeDataview) {
    lines.push('## Life Wheel Snapshot (7d)');
    for (const c of wheel.categories) {
      const sign = c.delta >= 0 ? `+${c.delta}` : `${c.delta}`;
      lines.push(`- wheel_${c.id}:: ${c.score} (${sign} vs prev)`);
    }
    lines.push(`- focus_minutes:: ${log.focusMinutes}`);
    lines.push(`- daily_score:: ${daily.score}%`);
    lines.push('');
  }

  lines.push('## Habits');
  const mains = getMainHabits(state);
  const sides = getSideHabits(state);
  if (state.habits.length === 0) {
    lines.push('- _No habits configured yet._');
  } else {
    for (const h of mains) {
      const st = log.habits[h.id];
      const box = st === 'done' ? 'x' : st === 'rest' ? '~' : ' ';
      const suffix = st === 'rest' ? ' (Rest Day)' : '';
      lines.push(`- [${box}] [Main] ${h.title}${suffix}`);
    }
    for (const h of sides) {
      const st = log.habits[h.id];
      const box = st === 'done' ? 'x' : ' ';
      lines.push(`- [${box}] [Side] ${h.title}`);
    }
  }
  lines.push('');

  lines.push('## Top Missions');
  if (log.missions.length === 0) {
    lines.push('- _No missions logged._');
  } else {
    for (const m of log.missions) {
      lines.push(`- [${m.done ? 'x' : ' '}] (${m.priority}) ${m.title}`);
    }
  }
  lines.push('');

  lines.push('## Mood & Energy Check-In');
  lines.push(`- Mood: ${log.checkIn.mood ?? '-'}/5`);
  lines.push(`- Energy: ${log.checkIn.energy ?? '-'}/5`);
  if (log.checkIn.note.trim()) {
    lines.push(`- Note: ${log.checkIn.note.trim()}`);
  }
  lines.push('');

  lines.push('## Brain Dump');
  lines.push(log.brainDump.trim() ? log.brainDump.trim() : '_Empty._');
  lines.push('');

  return lines.join('\n');
}

export function buildObsidianUri(
  state: AppState,
  noteName: string,
  content: string,
  action: 'open' | 'write'
): string {
  const vault = encodeURIComponent(state.obsidian.vaultName.trim() || 'robi-vault');
  const folder = state.obsidian.dailyFolder.trim().replace(/^\/+|\/+$/g, '');
  const fullPath = folder ? `${folder}/${noteName}` : noteName;
  const file = encodeURIComponent(fullPath);

  if (state.obsidian.uriMode === 'advanced') {
    if (action === 'open') {
      return `obsidian://adv-uri?vault=${vault}&filepath=${file}.md`;
    }
    return `obsidian://adv-uri?vault=${vault}&filepath=${file}.md&data=${encodeURIComponent(content)}&mode=overwrite`;
  }

  if (action === 'open') {
    return `obsidian://open?vault=${vault}&file=${file}`;
  }
  return `obsidian://new?vault=${vault}&file=${file}&content=${encodeURIComponent(content)}&overwrite=true`;
}

export interface ParsedObsidianImport {
  vitals: Partial<DailyLog['vitals']>;
  checkIn: Partial<DailyLog['checkIn']>;
  habitChecks: { title: string; status: 'done' | 'rest' }[];
  missions: { title: string; priority: 'P1' | 'P2' | 'P3'; done: boolean }[];
  brainDump?: string;
}

export function parseObsidianMarkdown(md: string): ParsedObsidianImport {
  const out: ParsedObsidianImport = {
    vitals: {},
    checkIn: {},
    habitChecks: [],
    missions: [],
  };

  // Frontmatter parsing
  const fmMatch = md.match(/^---\s*\n([\s\S]*?)\n---/);
  if (fmMatch) {
    const fmLines = fmMatch[1].split('\n');
    for (const line of fmLines) {
      const m = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
      if (!m) continue;
      const key = m[1].trim();
      const val = m[2].trim();
      const num = Number(val);
      if (key === 'water_ml' && !Number.isNaN(num) && val !== '') out.vitals.waterMl = Math.max(0, Math.round(num));
      if (key === 'diet_quality' && !Number.isNaN(num) && val !== '') out.vitals.dietQuality = Math.min(5, Math.max(1, Math.round(num)));
      if (key === 'sleep_hours' && !Number.isNaN(num) && val !== '') out.vitals.sleepHours = Math.min(12, Math.max(0, num));
      if (key === 'reading_pages' && !Number.isNaN(num) && val !== '') out.vitals.readingPages = Math.max(0, Math.round(num));
      if (key === 'mood' && !Number.isNaN(num) && val !== '') out.checkIn.mood = Math.min(5, Math.max(1, Math.round(num)));
      if (key === 'energy' && !Number.isNaN(num) && val !== '') out.checkIn.energy = Math.min(5, Math.max(1, Math.round(num)));
    }
  }

  // Checkboxes in Habits / Missions
  const sectionMatches = md.split(/^##\s+/m);
  for (const sec of sectionMatches) {
    const firstNl = sec.indexOf('\n');
    if (firstNl === -1) continue;
    const heading = sec.slice(0, firstNl).trim().toLowerCase();
    const body = sec.slice(firstNl + 1);

    if (heading.includes('habit')) {
      for (const line of body.split('\n')) {
        const cm = line.match(/^-\s*\[([ xX~])\]\s*(?:\[(?:Main|Side)\]\s*)?(.+)$/);
        if (!cm) continue;
        const mark = cm[1].toLowerCase();
        const title = cm[2].replace(/\(Rest Day\)/i, '').trim();
        if (mark === 'x') out.habitChecks.push({ title, status: 'done' });
        else if (mark === '~') out.habitChecks.push({ title, status: 'rest' });
      }
    } else if (heading.includes('mission')) {
      for (const line of body.split('\n')) {
        const mm = line.match(/^-\s*\[([ xX])\]\s*(?:\((P[123])\)\s*)?(.+)$/);
        if (!mm) continue;
        out.missions.push({
          done: mm[1].toLowerCase() === 'x',
          priority: (mm[2] as 'P1' | 'P2' | 'P3') || 'P2',
          title: mm[3].trim(),
        });
      }
    } else if (heading.includes('brain dump')) {
      const cleaned = body.trim();
      if (cleaned && cleaned !== '_Empty._') out.brainDump = cleaned;
    } else if (heading.includes('check-in')) {
      const noteMatch = body.match(/-\s*Note:\s*(.+)/);
      if (noteMatch) out.checkIn.note = noteMatch[1].trim();
    }
  }

  return out;
}

export function migrateState(raw: unknown): AppState {
  const today = getTodayKey();
  if (!raw || typeof raw !== 'object') {
    return createSampleState(today);
  }
  const obj = raw as Partial<AppState>;
  const sample = createSampleState(today);

  return {
    schemaVersion: SCHEMA_VERSION,
    currentYear: typeof obj.currentYear === 'number' ? obj.currentYear : sample.currentYear,
    theme: obj.theme === 'light' || obj.theme === 'glass' || obj.theme === 'dark' ? obj.theme : 'dark',
    accentHex: typeof obj.accentHex === 'string' && obj.accentHex.startsWith('#') ? obj.accentHex : DEFAULT_ACCENT_HEX,
    isSampleData: Boolean(obj.isSampleData),
    habits: Array.isArray(obj.habits) ? obj.habits : sample.habits,
    logs: obj.logs && typeof obj.logs === 'object' ? obj.logs : {},
    schedule: Array.isArray(obj.schedule) ? obj.schedule : [],
    rpg: {
      level: typeof obj.rpg?.level === 'number' ? obj.rpg.level : 1,
      xp: typeof obj.rpg?.xp === 'number' ? obj.rpg.xp : 0,
      spendableXp: typeof obj.rpg?.spendableXp === 'number' ? obj.rpg.spendableXp : 0,
      gems: typeof obj.rpg?.gems === 'number' ? obj.rpg.gems : 0,
      pastYearMultiplier: typeof obj.rpg?.pastYearMultiplier === 'number' ? obj.rpg.pastYearMultiplier : 1.0,
      pushupsOwed: typeof obj.rpg?.pushupsOwed === 'number' ? obj.rpg.pushupsOwed : 0,
      penaltyXpApplied: typeof obj.rpg?.penaltyXpApplied === 'number' ? obj.rpg.penaltyXpApplied : 0,
      lastActiveDate: typeof obj.rpg?.lastActiveDate === 'string' ? obj.rpg.lastActiveDate : today,
      inventory: {
        shields: typeof obj.rpg?.inventory?.shields === 'number' ? obj.rpg.inventory.shields : 0,
        restPasses: typeof obj.rpg?.inventory?.restPasses === 'number' ? obj.rpg.inventory.restPasses : 0,
        elixirExpiresAt:
          typeof obj.rpg?.inventory?.elixirExpiresAt === 'number' ? obj.rpg.inventory.elixirExpiresAt : null,
        confettiUnlocked: Boolean(obj.rpg?.inventory?.confettiUnlocked),
        ownedTitles: Array.isArray(obj.rpg?.inventory?.ownedTitles) ? obj.rpg.inventory.ownedTitles : [],
        ownedAuras: Array.isArray(obj.rpg?.inventory?.ownedAuras) ? obj.rpg.inventory.ownedAuras : [],
        equippedTitle: typeof obj.rpg?.inventory?.equippedTitle === 'string' ? obj.rpg.inventory.equippedTitle : null,
        equippedAura: typeof obj.rpg?.inventory?.equippedAura === 'string' ? obj.rpg.inventory.equippedAura : null,
      },
      secretQuest: {
        unlocked: Boolean(obj.rpg?.secretQuest?.unlocked),
        unlockedAt: typeof obj.rpg?.secretQuest?.unlockedAt === 'string' ? obj.rpg.secretQuest.unlockedAt : null,
        unlockReason: typeof obj.rpg?.secretQuest?.unlockReason === 'string' ? obj.rpg.secretQuest.unlockReason : null,
        progressDays: typeof obj.rpg?.secretQuest?.progressDays === 'number' ? obj.rpg.secretQuest.progressDays : 0,
        creditedDates: Array.isArray(obj.rpg?.secretQuest?.creditedDates) ? obj.rpg.secretQuest.creditedDates : [],
        completed: Boolean(obj.rpg?.secretQuest?.completed),
        completedAt: typeof obj.rpg?.secretQuest?.completedAt === 'string' ? obj.rpg.secretQuest.completedAt : null,
        seenUnlockModal: Boolean(obj.rpg?.secretQuest?.seenUnlockModal),
      },
    },
    archives: Array.isArray(obj.archives) ? obj.archives : [],
    obsidian: {
      ...DEFAULT_OBSIDIAN_SETTINGS,
      ...(obj.obsidian && typeof obj.obsidian === 'object' ? obj.obsidian : {}),
    },
    audio: {
      sfxEnabled: typeof obj.audio?.sfxEnabled === 'boolean' ? obj.audio.sfxEnabled : true,
      sfxVolume: typeof obj.audio?.sfxVolume === 'number' ? obj.audio.sfxVolume : 0.45,
      musicVolume: typeof obj.audio?.musicVolume === 'number' ? obj.audio.musicVolume : 0.28,
      trackId:
        obj.audio?.trackId === 'ambient_pad' ||
        obj.audio?.trackId === 'lofi_rain' ||
        obj.audio?.trackId === 'deep_focus' ||
        obj.audio?.trackId === 'cosmic_drift'
          ? obj.audio.trackId
          : 'ambient_pad',
    },
    feed: Array.isArray(obj.feed) ? obj.feed.slice(0, 24) : [],
    updatedAtMs: typeof obj.updatedAtMs === 'number' ? obj.updatedAtMs : Date.now(),
  };
}
