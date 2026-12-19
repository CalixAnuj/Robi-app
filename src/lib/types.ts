export type ThemeMode = 'dark' | 'light' | 'glass';

export type ViewId =
  | 'home'
  | 'schedule'
  | 'wheel'
  | 'focus'
  | 'grid'
  | 'shop'
  | 'years'
  | 'obsidian'
  | 'admin';

export type HabitType = 'main' | 'side';
export type HabitLogStatus = 'done' | 'rest';
export type MissionPriority = 'P1' | 'P2' | 'P3';
export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export type LifeWheelCategoryId =
  | 'diet'
  | 'habits'
  | 'consistency'
  | 'intellect'
  | 'fitness'
  | 'mindfulness';

export interface Habit {
  id: string;
  title: string;
  type: HabitType;
  restEligible: boolean;
  createdAt: string; // YYYY-MM-DD
}

export interface Mission {
  id: string;
  title: string;
  priority: MissionPriority;
  done: boolean;
  createdAt: string;
}

export interface Vitals {
  dietQuality: number | null; // 1..5
  waterMl: number; // goal 2500
  sleepHours: number | null; // 0..12 step 0.5
  readingPages: number; // goal 30
}

export interface CheckIn {
  mood: number | null; // 1..5
  energy: number | null; // 1..5
  note: string;
}

export interface FocusSession {
  id: string;
  minutes: number;
  mode: string;
  missionId?: string;
  completedAt: string;
}

export interface DailyLog {
  habits: Record<string, HabitLogStatus>;
  missions: Mission[];
  vitals: Vitals;
  checkIn: CheckIn;
  brainDump: string;
  focusSessions: FocusSession[];
  focusMinutes: number;
  xpAwardedKeys: string[]; // unique daily XP award deduplication
  quickLogged: boolean;
}

export interface TimeBlock {
  id: string;
  day: number; // 0 = Mon .. 6 = Sun
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  title: string;
  color: string; // hex
  done: boolean;
}

export interface FeedEntry {
  id: string;
  timestamp: string; // ISO
  text: string;
  delta?: string; // e.g. "+10 XP", "-20 XP"
  tone: 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';
}

export interface YearArchive {
  year: number;
  checkedDays: number;
  totalDays: number;
  longestStreak: number;
  finalLevel: number;
  totalXp: number;
  capBroken: boolean;
  earnedMultiplier: number;
  archivedAt: string;
}

export interface SecretQuestState {
  unlocked: boolean;
  unlockedAt: string | null;
  unlockReason: string | null;
  progressDays: number; // 0..7
  creditedDates: string[];
  completed: boolean;
  completedAt: string | null;
  seenUnlockModal: boolean;
}

export interface ObsidianSettings {
  vaultName: string;
  dailyFolder: string;
  customTags: string;
  uriMode: 'standard' | 'advanced';
  includeFrontmatter: boolean;
  includeDataview: boolean;
}

export interface InventoryState {
  shields: number;
  restPasses: number;
  elixirExpiresAt: number | null; // ms timestamp
  confettiUnlocked: boolean;
  ownedTitles: string[];
  ownedAuras: string[];
  equippedTitle: string | null;
  equippedAura: string | null;
}

export interface RpgState {
  level: number;
  xp: number; // XP within current season (total)
  spendableXp: number;
  gems: number;
  pastYearMultiplier: number; // 1.00 .. 2.50
  pushupsOwed: number;
  penaltyXpApplied: number;
  lastActiveDate: string; // YYYY-MM-DD
  inventory: InventoryState;
  secretQuest: SecretQuestState;
}

export interface AudioSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  trackId: 'ambient_pad' | 'lofi_rain' | 'deep_focus' | 'cosmic_drift';
}

export interface AppState {
  schemaVersion: number;
  currentYear: number;
  theme: ThemeMode;
  accentHex: string;
  isSampleData: boolean;
  habits: Habit[];
  logs: Record<string, DailyLog>;
  schedule: TimeBlock[];
  rpg: RpgState;
  archives: YearArchive[];
  obsidian: ObsidianSettings;
  audio: AudioSettings;
  feed: FeedEntry[];
  updatedAtMs: number;
}

export interface LifeWheelRipple {
  source: LifeWheelCategoryId;
  sourceLabel: string;
  target: LifeWheelCategoryId;
  targetLabel: string;
  bonus: number;
  ruleText: string;
}

export interface LifeWheelCategoryScore {
  id: LifeWheelCategoryId;
  label: string;
  shortLabel: string;
  score: number; // 0..100
  prevScore: number; // 0..100
  delta: number;
  rawScore: number;
  rippleBonus: number;
  decayPenalty: number;
  drivers: string[];
  quickActionLabel: string;
}

export interface LifeWheelResult {
  categories: LifeWheelCategoryScore[];
  ripples: LifeWheelRipple[];
  average: number;
  windowDays: 7 | 30;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warning' | 'danger';
}

export interface ShopCatalogItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  currency: 'gems' | 'xp';
  category: 'consumable' | 'fx' | 'title' | 'aura';
  badge?: string;
}

export interface CelebrationPayload {
  kind: 'secret_quest' | 'ascended' | 'level_up';
  headline: string;
  subline: string;
  rewardText?: string;
}

export type AdminGrantType =
  | 'gems'
  | 'xp'
  | 'grant_quest'
  | 'force_break_cap'
  | 'reset_quest'
  | 'penalty'
  | 'clear_pushups'
  | 'archive_year'
  | 'shield'
  | 'rest_pass'
  | 'elixir_24h'
  | 'confetti';

export interface DirectoryUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  providerId: string;
  hasWorkspace: boolean;
  createdAtMs: number;
  lastSeenAtMs: number;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  grantedAtMs: number;
}

export interface AdminGrant {
  id: string;
  targetUserId: string;
  type: AdminGrantType;
  amount: number;
  label: string;
  grantedBy: string;
  createdAtMs: number;
}
