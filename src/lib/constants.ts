import type { LifeWheelCategoryId, ObsidianSettings, ShopCatalogItem } from './types';

export const SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'robi_life_os_state_v2';
export const XP_PER_LEVEL = 200;
export const STANDARD_MAX_LEVEL = 100;
export const WATER_GOAL_ML = 2500;
export const READING_GOAL_PAGES = 30;
export const SLEEP_GOAL_HOURS = 8;
export const MAX_MISSIONS_PER_DAY = 4;
export const ASCENSION_DAYS_REQUIRED = 7;

export const DEFAULT_ACCENT_HEX = '#6366f1';

export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Lime', hex: '#84cc16' },
];

export const SCHEDULE_COLOR_TAGS: { name: string; hex: string }[] = [
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Sky', hex: '#0ea5e9' },
  { name: 'Violet', hex: '#a855f7' },
];

export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const LIFE_WHEEL_META: {
  id: LifeWheelCategoryId;
  label: string;
  shortLabel: string;
  quickActionLabel: string;
}[] = [
  { id: 'diet', label: 'Diet & Nutrition', shortLabel: 'Diet', quickActionLabel: 'Log Diet & Water' },
  { id: 'habits', label: 'Habits', shortLabel: 'Habits', quickActionLabel: 'Check Habits' },
  { id: 'consistency', label: 'Consistency', shortLabel: 'Consistency', quickActionLabel: 'View 365 Grid' },
  { id: 'intellect', label: 'Intellect', shortLabel: 'Intellect', quickActionLabel: 'Log Reading / Focus' },
  { id: 'fitness', label: 'Fitness / Energy', shortLabel: 'Fitness', quickActionLabel: 'Log Energy & Workout' },
  { id: 'mindfulness', label: 'Mindfulness / Sleep', shortLabel: 'Sleep', quickActionLabel: 'Log Sleep & Mood' },
];

export const POMODORO_PRESETS: { id: string; label: string; minutes: number; breakMinutes: number }[] = [
  { id: 'classic', label: '25 / 5', minutes: 25, breakMinutes: 5 },
  { id: 'deep', label: '50 / 10', minutes: 50, breakMinutes: 10 },
  { id: 'sprint', label: '15m Sprint', minutes: 15, breakMinutes: 3 },
];

export const SHOP_CATALOG: ShopCatalogItem[] = [
  {
    id: 'streak_freeze_shield',
    name: 'Streak Freeze Shield',
    description: 'Auto-blocks a missed Main Habit penalty and consumes 1 shield instead of applying pushups or XP loss.',
    cost: 35,
    currency: 'gems',
    category: 'consumable',
  },
  {
    id: 'xp_elixir_24h',
    name: '2x XP Elixir (24h)',
    description: 'Doubles all earned XP across habits, missions, focus sessions, and day check-offs for 24 hours.',
    cost: 40,
    currency: 'gems',
    category: 'consumable',
  },
  {
    id: 'mystery_lucky_chest',
    name: 'Mystery Lucky Chest',
    description: 'Rolls bonus Gems, an XP Surge, a Streak Freeze Shield, or a rare 4% chance to unlock the Secret Cap-Break Quest.',
    cost: 30,
    currency: 'gems',
    category: 'consumable',
  },
  {
    id: 'rest_pass',
    name: 'Guilt-Free Rest Pass',
    description: 'Lets you apply a Rest Day to any Main Habit—even those not normally marked rest-eligible.',
    cost: 20,
    currency: 'gems',
    category: 'consumable',
  },
  {
    id: 'victory_confetti',
    name: 'Victory Confetti FX',
    description: 'Unlocks celebratory confetti bursts whenever you complete a full day check-off or level up.',
    cost: 150,
    currency: 'xp',
    category: 'fx',
  },
  {
    id: 'title_iron_will',
    name: 'Iron Will',
    description: 'Equippable title displayed beside robi in the top header.',
    cost: 50,
    currency: 'gems',
    category: 'title',
  },
  {
    id: 'title_shadow_monk',
    name: 'Shadow Monk',
    description: 'Equippable title displayed beside robi in the top header.',
    cost: 80,
    currency: 'gems',
    category: 'title',
  },
  {
    id: 'title_obsidian_sage',
    name: 'Obsidian Sage',
    description: 'Equippable title displayed beside robi in the top header.',
    cost: 120,
    currency: 'gems',
    category: 'title',
  },
  {
    id: 'aura_neon_pulse',
    name: 'Neon Pulse',
    description: 'Equippable accent halo pulsing around the robi orbital ring and Daily Score card.',
    cost: 65,
    currency: 'gems',
    category: 'aura',
  },
  {
    id: 'aura_solar_gold',
    name: 'Solar Gold',
    description: 'Equippable golden halo around the robi orbital ring and Daily Score card.',
    cost: 110,
    currency: 'gems',
    category: 'aura',
  },
  {
    id: 'aura_void_prism',
    name: 'Void Prism',
    description: 'Equippable violet-cyan prismatic halo around the robi orbital ring and Daily Score card.',
    cost: 160,
    currency: 'gems',
    category: 'aura',
  },
];

export const DEFAULT_OBSIDIAN_SETTINGS: ObsidianSettings = {
  vaultName: 'robi-vault',
  dailyFolder: 'Daily Notes',
  customTags: 'robi, life-os, daily',
  uriMode: 'standard',
  includeFrontmatter: true,
  includeDataview: true,
};

export const TITLE_MAP: Record<string, string> = {
  title_iron_will: 'Iron Will',
  title_shadow_monk: 'Shadow Monk',
  title_obsidian_sage: 'Obsidian Sage',
};

export const AURA_MAP: Record<string, string> = {
  aura_neon_pulse: 'Neon Pulse',
  aura_solar_gold: 'Solar Gold',
  aura_void_prism: 'Void Prism',
  aura_ascended: 'Ascended',
};
