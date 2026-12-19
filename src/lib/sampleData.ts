import { DEFAULT_ACCENT_HEX, DEFAULT_OBSIDIAN_SETTINGS, SCHEMA_VERSION } from './constants';
import { addDays, getTodayKey, parseDateKey } from './date';
import type { AppState, DailyLog } from './types';

export function createEmptyDailyLog(): DailyLog {
  return {
    habits: {},
    missions: [],
    vitals: {
      dietQuality: null,
      waterMl: 0,
      sleepHours: null,
      readingPages: 0,
    },
    checkIn: {
      mood: null,
      energy: null,
      note: '',
    },
    brainDump: '',
    focusSessions: [],
    focusMinutes: 0,
    xpAwardedKeys: [],
    quickLogged: false,
  };
}

export function createSampleState(todayStr: string = getTodayKey()): AppState {
  const year = parseDateKey(todayStr).getFullYear();
  const created = addDays(todayStr, -7);

  const habits = [
    { id: 'h_gym', title: 'Gym & Mobility', type: 'main' as const, restEligible: true, createdAt: created },
    { id: 'h_reading', title: 'Reading (30 pgs)', type: 'main' as const, restEligible: false, createdAt: created },
    { id: 'h_diet', title: 'Clean Diet', type: 'main' as const, restEligible: false, createdAt: created },
    { id: 'h_water', title: '3L Water', type: 'side' as const, restEligible: false, createdAt: created },
    { id: 'h_review', title: 'Evening Review', type: 'side' as const, restEligible: false, createdAt: created },
  ];

  const logs: Record<string, DailyLog> = {};
  const patterns: {
    gym: 'done' | 'rest' | null;
    reading: 'done' | null;
    diet: 'done' | null;
    water: 'done' | null;
    review: 'done' | null;
    dietQ: number;
    waterMl: number;
    sleep: number;
    pages: number;
    mood: number;
    energy: number;
    focusMin: number;
    note: string;
  }[] = [
    { gym: 'done', reading: 'done', diet: 'done', water: 'done', review: 'done', dietQ: 4, waterMl: 2500, sleep: 7.5, pages: 32, mood: 4, energy: 4, focusMin: 50, note: 'Strong start to the week.' },
    { gym: 'done', reading: 'done', diet: 'done', water: 'done', review: null, dietQ: 4, waterMl: 2250, sleep: 7.0, pages: 28, mood: 4, energy: 3, focusMin: 25, note: 'Steady deep work block.' },
    { gym: 'rest', reading: 'done', diet: 'done', water: 'done', review: 'done', dietQ: 5, waterMl: 2750, sleep: 8.5, pages: 35, mood: 5, energy: 4, focusMin: 50, note: 'Active recovery day paid off.' },
    { gym: 'done', reading: 'done', diet: 'done', water: null, review: 'done', dietQ: 4, waterMl: 2000, sleep: 7.5, pages: 30, mood: 4, energy: 4, focusMin: 40, note: 'Solid lift, slight afternoon dip.' },
    { gym: 'done', reading: 'done', diet: null, water: 'done', review: 'done', dietQ: 3, waterMl: 2500, sleep: 6.5, pages: 22, mood: 3, energy: 3, focusMin: 25, note: 'Late dinner; focus recovered after sprint.' },
    { gym: 'done', reading: 'done', diet: 'done', water: 'done', review: 'done', dietQ: 5, waterMl: 2750, sleep: 8.0, pages: 36, mood: 5, energy: 5, focusMin: 75, note: 'Locked in all main habits.' },
    { gym: 'done', reading: 'done', diet: 'done', water: 'done', review: null, dietQ: 4, waterMl: 1750, sleep: 7.5, pages: 20, mood: 4, energy: 4, focusMin: 25, note: 'Morning energy feels crisp.' },
  ];

  for (let i = 0; i < 7; i++) {
    const offset = i - 6; // -6 .. 0 (today)
    const dStr = addDays(todayStr, offset);
    const p = patterns[i];
    const log = createEmptyDailyLog();
    if (p.gym) log.habits.h_gym = p.gym;
    if (p.reading) log.habits.h_reading = p.reading;
    if (p.diet) log.habits.h_diet = p.diet;
    if (p.water) log.habits.h_water = p.water;
    if (p.review) log.habits.h_review = p.review;

    log.vitals = {
      dietQuality: p.dietQ,
      waterMl: p.waterMl,
      sleepHours: p.sleep,
      readingPages: p.pages,
    };
    log.checkIn = {
      mood: p.mood,
      energy: p.energy,
      note: p.note,
    };
    log.focusMinutes = p.focusMin;
    log.focusSessions =
      p.focusMin > 0
        ? [
            {
              id: `fs_sample_${i}`,
              minutes: p.focusMin,
              mode: p.focusMin >= 50 ? '50 / 10' : '25 / 5',
              completedAt: `${dStr}T10:30:00.000Z`,
            },
          ]
        : [];
    log.quickLogged = true;

    if (offset === 0) {
      log.missions = [
        { id: 'm_1', title: 'Ship weekly product review deck', priority: 'P1', done: true, createdAt: dStr },
        { id: 'm_2', title: 'Finish Chapter 4 notes in Obsidian', priority: 'P2', done: false, createdAt: dStr },
        { id: 'm_3', title: 'Evening 25-min mobility stretch', priority: 'P3', done: false, createdAt: dStr },
      ];
      log.brainDump = '- Draft Q1 priorities before Sunday review\n- Pair evening reading with herbal tea\n- Keep morning phone off for first 30m';
    } else if (offset === -1) {
      log.missions = [
        { id: 'm_y1', title: 'Complete strength session', priority: 'P1', done: true, createdAt: dStr },
        { id: 'm_y2', title: 'Prep lunches for 3 days', priority: 'P2', done: true, createdAt: dStr },
      ];
    }

    logs[dStr] = log;
  }

  const nowIso = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    currentYear: year,
    theme: 'dark',
    accentHex: DEFAULT_ACCENT_HEX,
    isSampleData: true,
    habits,
    logs,
    schedule: [
      { id: 'tb_1', day: 0, startTime: '07:00', endTime: '08:00', title: 'Strength Training', color: '#10b981', done: true },
      { id: 'tb_2', day: 0, startTime: '09:00', endTime: '11:00', title: 'Deep Work Sprint', color: '#6366f1', done: true },
      { id: 'tb_3', day: 1, startTime: '18:30', endTime: '19:15', title: 'Reading & Notes', color: '#a855f7', done: false },
      { id: 'tb_4', day: 2, startTime: '07:00', endTime: '07:45', title: 'Zone 2 Run', color: '#0ea5e9', done: false },
      { id: 'tb_5', day: 3, startTime: '09:00', endTime: '10:30', title: 'Strategy Block', color: '#6366f1', done: false },
      { id: 'tb_6', day: 4, startTime: '16:00', endTime: '17:00', title: 'Weekly Obsidian Review', color: '#f59e0b', done: false },
      { id: 'tb_7', day: 6, startTime: '17:00', endTime: '18:00', title: 'Plan Next Week', color: '#10b981', done: false },
    ],
    rpg: {
      level: 3,
      xp: 485,
      spendableXp: 285,
      gems: 75,
      pastYearMultiplier: 1.0,
      pushupsOwed: 0,
      penaltyXpApplied: 0,
      lastActiveDate: todayStr,
      inventory: {
        shields: 1,
        restPasses: 1,
        elixirExpiresAt: null,
        confettiUnlocked: false,
        ownedTitles: [],
        ownedAuras: [],
        equippedTitle: null,
        equippedAura: null,
      },
      secretQuest: {
        unlocked: false,
        unlockedAt: null,
        unlockReason: null,
        progressDays: 0,
        creditedDates: [],
        completed: false,
        completedAt: null,
        seenUnlockModal: false,
      },
    },
    archives: [],
    obsidian: { ...DEFAULT_OBSIDIAN_SETTINGS },
    audio: {
      sfxEnabled: true,
      sfxVolume: 0.45,
      musicVolume: 0.28,
      trackId: 'ambient_pad',
    },
    feed: [
      { id: 'f_1', timestamp: nowIso, text: 'Completed Main Habit: Clean Diet', delta: '+10 XP', tone: 'positive' },
      { id: 'f_2', timestamp: nowIso, text: 'Logged 25m Focus Session', delta: '+15 XP', tone: 'accent' },
      { id: 'f_3', timestamp: nowIso, text: 'Clean Diet ripple boosted Fitness & Intellect', delta: '+4% / +3%', tone: 'neutral' },
    ],
    updatedAtMs: Date.now(),
  };
}

export function createCleanRealState(prev: AppState, todayStr: string = getTodayKey()): AppState {
  const year = parseDateKey(todayStr).getFullYear();
  return {
    schemaVersion: SCHEMA_VERSION,
    currentYear: year,
    theme: prev.theme,
    accentHex: prev.accentHex,
    isSampleData: false,
    habits: [],
    logs: {},
    schedule: [],
    rpg: {
      level: 1,
      xp: 0,
      spendableXp: 0,
      gems: 0,
      pastYearMultiplier: prev.rpg.pastYearMultiplier || 1.0,
      pushupsOwed: 0,
      penaltyXpApplied: 0,
      lastActiveDate: todayStr,
      inventory: {
        shields: 0,
        restPasses: 0,
        elixirExpiresAt: null,
        confettiUnlocked: false,
        ownedTitles: [],
        ownedAuras: [],
        equippedTitle: null,
        equippedAura: null,
      },
      secretQuest: {
        unlocked: false,
        unlockedAt: null,
        unlockReason: null,
        progressDays: 0,
        creditedDates: [],
        completed: false,
        completedAt: null,
        seenUnlockModal: false,
      },
    },
    archives: prev.archives ?? [],
    obsidian: { ...prev.obsidian },
    audio: prev.audio ?? {
      sfxEnabled: true,
      sfxVolume: 0.45,
      musicVolume: 0.28,
      trackId: 'ambient_pad',
    },
    feed: [
      {
        id: `f_init_${Date.now()}`,
        timestamp: new Date().toISOString(),
        text: 'Started fresh personal robi workspace',
        tone: 'accent',
      },
    ],
    updatedAtMs: Date.now(),
  };
}
