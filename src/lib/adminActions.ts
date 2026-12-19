import { ASCENSION_DAYS_REQUIRED } from './constants';
import { getTodayKey } from './date';
import { applyMissedPenaltyOnce, archiveAndRolloverYear, awardXp, pushFeed } from './engine';
import type { AdminGrantType, AppState } from './types';

export interface GrantApplyResult {
  nextState: AppState;
  summary: string;
}

/**
 * Pure state transformer used both when the Super Admin updates a user's
 * synced cloud workspace directly AND when a target user automatically claims
 * a pending grant from `/users/{uid}/grants/{grantId}`.
 */
export function applyAdminActionToState(
  prev: AppState,
  type: AdminGrantType,
  amount: number,
  label: string
): GrantApplyResult {
  const safeAmount = Math.max(0, Math.min(1_000_000, Math.floor(Number.isFinite(amount) ? amount : 0)));
  const today = getTodayKey();

  switch (type) {
    case 'gems': {
      const nextGems = prev.rpg.gems + safeAmount;
      return {
        nextState: {
          ...prev,
          rpg: { ...prev.rpg, gems: nextGems },
          feed: pushFeed(prev, label || `Admin granted +${safeAmount} Gems`, `+${safeAmount} Gems`, 'accent'),
          updatedAtMs: Date.now(),
        },
        summary: `Granted +${safeAmount} Gems`,
      };
    }

    case 'xp': {
      const res = awardXp(prev, safeAmount, label || `Admin XP Grant`);
      return {
        nextState: {
          ...res.nextState,
          updatedAtMs: Date.now(),
        },
        summary: `Granted +${safeAmount} XP`,
      };
    }

    case 'grant_quest': {
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
            secretQuest: {
              ...prev.rpg.secretQuest,
              unlocked: true,
              unlockedAt: new Date().toISOString(),
              unlockReason: label || 'Super Admin Quest Grant',
              seenUnlockModal: false,
            },
          },
          feed: pushFeed(prev, label || 'Cap-Break Secret Quest granted', 'Trial Active', 'accent'),
          updatedAtMs: Date.now(),
        },
        summary: 'Granted Cap-Break Quest (Ascension Trial)',
      };
    }

    case 'force_break_cap': {
      const ownedAuras = prev.rpg.inventory.ownedAuras.includes('aura_ascended')
        ? prev.rpg.inventory.ownedAuras
        : [...prev.rpg.inventory.ownedAuras, 'aura_ascended'];
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
            gems: prev.rpg.gems + 250,
            inventory: {
              ...prev.rpg.inventory,
              ownedAuras,
              equippedAura: 'aura_ascended',
            },
            secretQuest: {
              ...prev.rpg.secretQuest,
              unlocked: true,
              completed: true,
              progressDays: ASCENSION_DAYS_REQUIRED,
              completedAt: new Date().toISOString(),
            },
          },
          feed: pushFeed(prev, label || 'Level 100 Cap Shattered!', '+250 Gems', 'accent'),
          updatedAtMs: Date.now(),
        },
        summary: 'Force-broke Lv.100 cap (+250 Gems & Ascended Aura)',
      };
    }

    case 'reset_quest': {
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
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
          feed: pushFeed(prev, label || 'Secret Quest reset by owner', 'Reset', 'warning'),
          updatedAtMs: Date.now(),
        },
        summary: 'Reset Secret Quest status',
      };
    }

    case 'penalty': {
      const res = applyMissedPenaltyOnce(prev, Math.max(1, safeAmount || 1), label || 'Admin Penalty');
      return {
        nextState: {
          ...res.nextState,
          updatedAtMs: Date.now(),
        },
        summary: `Applied missed-day penalty`,
      };
    }

    case 'clear_pushups': {
      return {
        nextState: {
          ...prev,
          rpg: { ...prev.rpg, pushupsOwed: 0 },
          feed: pushFeed(prev, label || 'Pushups debt cleared by owner', 'Cleared', 'positive'),
          updatedAtMs: Date.now(),
        },
        summary: 'Cleared pushups owed',
      };
    }

    case 'archive_year': {
      const next = archiveAndRolloverYear(prev, prev.currentYear + 1, today);
      return {
        nextState: {
          ...next,
          updatedAtMs: Date.now(),
        },
        summary: `Archived ${prev.currentYear} & started ${prev.currentYear + 1}`,
      };
    }

    case 'shield': {
      const qty = Math.max(1, safeAmount || 1);
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
            inventory: {
              ...prev.rpg.inventory,
              shields: prev.rpg.inventory.shields + qty,
            },
          },
          feed: pushFeed(prev, label || `Granted +${qty} Freeze Shield`, `+${qty} Shield`, 'positive'),
          updatedAtMs: Date.now(),
        },
        summary: `Granted +${qty} Streak Freeze Shield`,
      };
    }

    case 'rest_pass': {
      const qty = Math.max(1, safeAmount || 1);
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
            inventory: {
              ...prev.rpg.inventory,
              restPasses: prev.rpg.inventory.restPasses + qty,
            },
          },
          feed: pushFeed(prev, label || `Granted +${qty} Rest Pass`, `+${qty} Pass`, 'positive'),
          updatedAtMs: Date.now(),
        },
        summary: `Granted +${qty} Guilt-Free Rest Pass`,
      };
    }

    case 'elixir_24h': {
      const baseMs = Math.max(Date.now(), prev.rpg.inventory.elixirExpiresAt ?? 0);
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
            inventory: {
              ...prev.rpg.inventory,
              elixirExpiresAt: baseMs + 24 * 60 * 60 * 1000,
            },
          },
          feed: pushFeed(prev, label || 'Granted 24h 2x XP Elixir', '2x XP', 'accent'),
          updatedAtMs: Date.now(),
        },
        summary: 'Granted 24h 2x XP Elixir',
      };
    }

    case 'confetti': {
      return {
        nextState: {
          ...prev,
          rpg: {
            ...prev.rpg,
            inventory: {
              ...prev.rpg.inventory,
              confettiUnlocked: true,
            },
          },
          feed: pushFeed(prev, label || 'Unlocked Victory Confetti FX', 'FX', 'accent'),
          updatedAtMs: Date.now(),
        },
        summary: 'Unlocked Victory Confetti FX',
      };
    }
  }
}
