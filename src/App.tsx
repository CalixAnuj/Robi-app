import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react';
import { BridgeModal } from './components/BridgeModal';
import { Header } from './components/Header';
import { InstallAppModal } from './components/InstallAppModal';
import { MobileNav } from './components/MobileNav';
import {
  CelebrationModal,
  QuickLogModal,
  SettingsModal,
  WheelCategoryModal,
} from './components/Modals';
import { ToastStack } from './components/ToastStack';
import { AdminDashboardView } from './components/views/AdminDashboardView';
import { FocusView } from './components/views/FocusView';
import { GridView } from './components/views/GridView';
import { HomeView } from './components/views/HomeView';
import { LifeWheelView } from './components/views/LifeWheelView';
import { ObsidianView } from './components/views/ObsidianView';
import { ScheduleView } from './components/views/ScheduleView';
import { ShopView } from './components/views/ShopView';
import { YearsView } from './components/views/YearsView';
import { applyAdminActionToState } from './lib/adminActions';
import { robiAudio, type AmbientTrackId } from './lib/audio';
import { broadcastState, subscribeBridgeMessages } from './lib/bridge';
import { launchConfetti } from './lib/confetti';
import {
  ASCENSION_DAYS_REQUIRED,
  MAX_MISSIONS_PER_DAY,
  SHOP_CATALOG,
  STORAGE_KEY,
} from './lib/constants';
import { addDays, getTodayKey } from './lib/date';
import {
  applyMissedPenaltyOnce,
  archiveAndRolloverYear,
  awardXp,
  buildObsidianMarkdown,
  buildObsidianUri,
  checkAndApplyMissedPenalties,
  checkYearRollover,
  computeLifeWheel,
  evaluateSecretQuestAndAscension,
  getLevelProgress,
  getLog,
  isDayMainCheckedOff,
  migrateState,
  parseObsidianMarkdown,
  pushFeed,
} from './lib/engine';
import {
  checkIsServerAdmin,
  deletePendingGrant,
  isVerifiedSuperAdminUser,
  markCloudDocExists,
  saveCloudState,
  signInCustomTokenIfPresent,
  signInWithGoogle,
  signOutCloud,
  subscribeAuth,
  subscribeCloudState,
  subscribePendingGrants,
  testConnection,
  upsertUserProfile,
} from './lib/firebase';
import { createCleanRealState, createEmptyDailyLog } from './lib/sampleData';
import { applyThemeAndAccent, nextThemeMode } from './lib/theme';
import { useOnlineStatus, usePWAInstall } from './lib/usePWA';
import type {
  AppState,
  CelebrationPayload,
  HabitType,
  LifeWheelCategoryId,
  MissionPriority,
  ObsidianSettings,
  SyncStatus,
  ThemeMode,
  TimeBlock,
  ToastItem,
  ViewId,
} from './lib/types';

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const hydrated = raw ? migrateState(JSON.parse(raw)) : migrateState(null);
    const today = getTodayKey();
    const rolled = checkYearRollover(hydrated, today);
    return checkAndApplyMissedPenalties(rolled, today);
  } catch {
    return migrateState(null);
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ViewId>('home');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [wheelWindow, setWheelWindow] = useState<7 | 30>(7);

  // Modals
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [selectedWheelCatId, setSelectedWheelCatId] = useState<LifeWheelCategoryId | null>(null);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const [lastChestResult, setLastChestResult] = useState<string | null>(null);

  // PWA install & offline status
  const pwa = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Audio / Background Music
  const [musicPlaying, setMusicPlaying] = useState(false);

  // External .html JSON file bridge
  const bridgeFileRef = useRef<{
    name: string;
    createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
    getFile: () => Promise<File>;
  } | null>(null);
  const [linkedFileName, setLinkedFileName] = useState<string | null>(null);
  const [lastBridgeSync, setLastBridgeSync] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Firebase Sync & Admin Verification
  const [user, setUser] = useState<User | null>(null);
  const [isServerAdmin, setIsServerAdmin] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncRetryNonce, setSyncRetryNonce] = useState(0);
  const isServerAdminUidRef = useRef<string | null>(null);
  const claimingGrantIdsRef = useRef<Set<string>>(new Set());
  const skipNextRemoteSaveRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // EXCLUSIVE Super Admin (yogitasvarpe@gmail.com only). Delegated admins NEVER get dashboard access.
  const isSuperAdmin = isVerifiedSuperAdminUser(user);
  const isAdmin = Boolean(user && !user.isAnonymous && (isSuperAdmin || isServerAdmin));
  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;

  // Force redirect away from Owner Dashboard for any non-super-admin
  useEffect(() => {
    if (!isSuperAdmin && activeView === 'admin') {
      setActiveView('home');
    }
  }, [isSuperAdmin, activeView]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 3600);
  }, []);

  // Short shimmer hydration pass & handle PWA shortcut launch URLs
  useEffect(() => {
    const t = window.setTimeout(() => setHydrated(true), 140);
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      const view = params.get('view');
      if (action === 'quicklog') setQuickLogOpen(true);
      if (view === 'focus' || view === 'grid' || view === 'wheel' || view === 'schedule' || view === 'shop' || view === 'years' || view === 'obsidian') {
        setActiveView(view);
      }
    } catch {
      // Ignore malformed query string
    }
    return () => window.clearTimeout(t);
  }, []);

  // Automatically flush & reconnect cloud sync when returning online on Android/iOS
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    if (!prevOnlineRef.current && isOnline && user) {
      setSyncRetryNonce((n) => n + 1);
      saveCloudState(user.uid, stateRef.current)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
          notify('Back online — synced your offline progress!', 'success');
        })
        .catch(() => {});
    }
    prevOnlineRef.current = isOnline;
  }, [isOnline, user, notify]);

  // Apply theme & translucent accent CSS tokens
  useEffect(() => {
    applyThemeAndAccent(state.theme, state.accentHex);
  }, [state.theme, state.accentHex]);

  // Sync audio preferences to Web Audio engine
  useEffect(() => {
    robiAudio.configure({
      sfxEnabled: state.audio.sfxEnabled,
      sfxVolume: state.audio.sfxVolume,
      musicVolume: state.audio.musicVolume,
      trackId: state.audio.trackId,
    });
  }, [state.audio]);

  // Persist to localStorage & broadcast to connected .html files
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
    broadcastState(state);

    // Auto-write linked robi-data.json if connected
    const handle = bridgeFileRef.current;
    if (handle) {
      const timer = window.setTimeout(async () => {
        try {
          const w = await handle.createWritable();
          await w.write(JSON.stringify(state, null, 2));
          await w.close();
          setLastBridgeSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } catch {
          // Ignore transient permission loss
        }
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [state]);

  // Listen for live commands from connected external .html files
  useEffect(() => {
    return subscribeBridgeMessages((msg) => {
      if (msg.type === 'ROBI_GET_STATE') {
        broadcastState(stateRef.current);
      } else if (msg.type === 'ROBI_SET_STATE' && msg.payload && typeof msg.payload === 'object') {
        const incoming = migrateState(msg.payload);
        setState((local) => ((incoming.updatedAtMs || 0) > (local.updatedAtMs || 0) ? incoming : local));
      } else if (msg.type === 'ROBI_TOGGLE_HABIT' && msg.habitId) {
        const dateKey = msg.dateStr || getTodayKey();
        const hid = msg.habitId;
        setState((prev) => {
          const log = getLog(prev, dateKey);
          const nextHabits = { ...log.habits };
          if (nextHabits[hid] === 'done') delete nextHabits[hid];
          else nextHabits[hid] = 'done';
          return {
            ...prev,
            isSampleData: false,
            logs: { ...prev.logs, [dateKey]: { ...log, habits: nextHabits } },
            updatedAtMs: Date.now(),
          };
        });
      } else if (msg.type === 'ROBI_LOG_WATER' && typeof msg.deltaMl === 'number') {
        const dateKey = msg.dateStr || getTodayKey();
        const delta = msg.deltaMl;
        setState((prev) => {
          const log = getLog(prev, dateKey);
          return {
            ...prev,
            isSampleData: false,
            logs: {
              ...prev.logs,
              [dateKey]: {
                ...log,
                vitals: { ...log.vitals, waterMl: Math.max(0, log.vitals.waterMl + delta) },
              },
            },
            updatedAtMs: Date.now(),
          };
        });
      }
    });
  }, []);

  // Escape closes modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickLogOpen(false);
        setSettingsOpen(false);
        setBridgeOpen(false);
        setInstallOpen(false);
        setSelectedWheelCatId(null);
        setCelebration(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Firebase startup connection check + auth listener + optional custom token
  useEffect(() => {
    testConnection().catch(() => {});
    signInCustomTokenIfPresent().catch(() => {});
    let active = true;
    const unsub = subscribeAuth((u) => {
      setUser(u);
      // Clear previous admin claim immediately on any auth transition
      setIsServerAdmin(false);
      isServerAdminUidRef.current = u?.uid ?? null;
      if (!u) {
        setSyncStatus('local');
        setSyncError(null);
      } else if (!u.isAnonymous) {
        const targetUid = u.uid;
        upsertUserProfile(u, false).catch(() => {});
        checkIsServerAdmin(targetUid)
          .then((ok) => {
            if (active && isServerAdminUidRef.current === targetUid) {
              setIsServerAdmin(ok);
            }
          })
          .catch(() => {
            if (active && isServerAdminUidRef.current === targetUid) {
              setIsServerAdmin(false);
            }
          });
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [syncRetryNonce]);

  // Firestore real-time subscription
  useEffect(() => {
    if (!user) return;
    setSyncStatus('syncing');
    setSyncError(null);

    const unsub = subscribeCloudState(
      user.uid,
      (remote) => {
        if (remote) {
          markCloudDocExists(user.uid);
          setState((local) => {
            const localTs = local.updatedAtMs || 0;
            const remoteTs = remote.updatedAtMs || 0;
            if (remoteTs > localTs) {
              skipNextRemoteSaveRef.current = true;
              return migrateState(remote);
            }
            return local;
          });
        }
        setSyncStatus('synced');
        setSyncError(null);
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err.message.includes('Quota') ? 'Daily cloud sync quota reached. Saved locally.' : 'Cloud sync disconnected. Changes stay saved locally.');
      }
    );
    return unsub;
  }, [user, syncRetryNonce]);

  // Automatically claim any pending grants sent by the Owner Dashboard
  useEffect(() => {
    if (!user || user.isAnonymous) return;
    const unsub = subscribePendingGrants(user.uid, (grants) => {
      grants.forEach((g) => {
        if (claimingGrantIdsRef.current.has(g.id)) return;
        claimingGrantIdsRef.current.add(g.id);
        setState((prev) => applyAdminActionToState(prev, g.type, g.amount, g.label).nextState);
        deletePendingGrant(user.uid, g.id).catch(() => {
          claimingGrantIdsRef.current.delete(g.id);
        });
        notify(g.label || 'Received reward from Owner!', 'success');
      });
    });
    return unsub;
  }, [user, syncRetryNonce, notify]);

  // Debounced cloud save
  useEffect(() => {
    if (!user) return;
    if (skipNextRemoteSaveRef.current) {
      skipNextRemoteSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    setSyncStatus('syncing');
    saveTimerRef.current = window.setTimeout(() => {
      saveCloudState(user.uid, state)
        .then(() => {
          upsertUserProfile(user, true).catch(() => {});
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch(() => {
          setSyncStatus('error');
          setSyncError('Cloud save failed. Changes remain safe in local storage.');
        });
    }, 1200);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, user]);

  // Helper to replace sample data cleanly when user takes their first real action
  const ensureRealState = useCallback((prev: AppState): AppState => {
    if (!prev.isSampleData) return prev;
    notify('Sample data cleared — tracking your real progress now.', 'info');
    return createCleanRealState(prev, selectedDate);
  }, [notify, selectedDate]);

  // Helper to handle post-action XP, level-up confetti, secret quest, and ascension
  const finalizeCheckEffects = useCallback(
    (
      base: AppState,
      wasMainChecked: boolean,
      dateStr: string,
      opts?: { xpBase?: number; xpKey?: string; xpReason?: string }
    ): AppState => {
      let next = base;
      const log = next.logs[dateStr] ?? createEmptyDailyLog();
      let xpKeys = [...log.xpAwardedKeys];
      let leveledUpAny = false;
      let latestLevel = getLevelProgress(next).level;
      let totalGems = 0;

      if (opts?.xpBase && opts.xpKey && !xpKeys.includes(opts.xpKey)) {
        xpKeys.push(opts.xpKey);
        next = {
          ...next,
          logs: { ...next.logs, [dateStr]: { ...log, xpAwardedKeys: xpKeys } },
        };
        const res = awardXp(next, opts.xpBase, opts.xpReason ?? 'Activity logged');
        next = res.nextState;
        if (res.leveledUp) {
          leveledUpAny = true;
          latestLevel = res.newLevel;
          totalGems += res.gemsEarned;
        }
      }

      const nowMainChecked = isDayMainCheckedOff(next, dateStr);
      const justCompletedFullDay = !wasMainChecked && nowMainChecked;

      if (justCompletedFullDay) {
        const curLog = next.logs[dateStr] ?? createEmptyDailyLog();
        const fullKey = 'full_main_day';
        if (!curLog.xpAwardedKeys.includes(fullKey)) {
          next = {
            ...next,
            logs: {
              ...next.logs,
              [dateStr]: { ...curLog, xpAwardedKeys: [...curLog.xpAwardedKeys, fullKey] },
            },
          };
          const res = awardXp(next, 25, 'Full Main-Habit Day Check-off');
          next = res.nextState;
          if (res.leveledUp) {
            leveledUpAny = true;
            latestLevel = res.newLevel;
            totalGems += res.gemsEarned;
          }
        }
        if (next.rpg.inventory.confettiUnlocked) {
          launchConfetti();
        }
        robiAudio.playDayComplete();
        notify('Day checked off on your 365-day grid!', 'success');
      }

      const sqEval = evaluateSecretQuestAndAscension(next, dateStr, justCompletedFullDay);
      next = sqEval.nextState;

      if (sqEval.triggeredAscended) {
        launchConfetti(['#fbbf24', '#a855f7', '#38bdf8', '#ffffff']);
        robiAudio.playLevelUp();
        setCelebration({
          kind: 'ascended',
          headline: 'Ascended Ending Unlocked',
          subline: 'You shattered the Level 100 ceiling. Infinite levels (Lv.101+) and the golden-violet Ascended Aura are now yours.',
          rewardText: '+250 Gems · Ascended Aura Equipped',
        });
      } else if (sqEval.triggeredUnlock) {
        launchConfetti();
        robiAudio.playLevelUp();
        setCelebration({
          kind: 'secret_quest',
          headline: 'You have unlocked a new quest.',
          subline: `The Ascension Trial has begun. Check off ${ASCENSION_DAYS_REQUIRED} full Main-Habit days to shatter the Level 100 ceiling.`,
          rewardText: sqEval.nextState.rpg.secretQuest.unlockReason ?? undefined,
        });
      } else if (leveledUpAny) {
        if (next.rpg.inventory.confettiUnlocked) launchConfetti();
        robiAudio.playLevelUp();
        notify(`Level Up! Reached Lv.${latestLevel} (+${totalGems} Gems)`, 'success');
      }

      return { ...next, updatedAtMs: Date.now() };
    },
    [notify]
  );

  // ─── Action Handlers ───
  const handleAddHabit = (title: string, type: HabitType, restEligible: boolean) => {
    setState((prev) => {
      const base = ensureRealState(prev);
      const newHabit = {
        id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title,
        type,
        restEligible,
        createdAt: selectedDate,
      };
      return {
        ...base,
        habits: [...base.habits, newHabit],
        feed: pushFeed(base, `Added ${type === 'main' ? 'Main Habit' : 'Side Quest'}: ${title}`, undefined, 'neutral'),
        updatedAtMs: Date.now(),
      };
    });
    notify(`Added "${title}".`, 'success');
  };

  const handleToggleHabit = (habitId: string) => {
    setState((prev) => {
      const base = prev;
      const habit = base.habits.find((h) => h.id === habitId);
      if (!habit) return prev;
      const wasChecked = isDayMainCheckedOff(base, selectedDate);
      const log = getLog(base, selectedDate);
      const current = log.habits[habitId];
      const nextHabits = { ...log.habits };
      let xpOpts: { xpBase?: number; xpKey?: string; xpReason?: string } | undefined;

      if (current === 'done') {
        delete nextHabits[habitId];
        robiAudio.playUncheck();
      } else {
        nextHabits[habitId] = 'done';
        robiAudio.playCheck();
        xpOpts = {
          xpBase: habit.type === 'main' ? 10 : 5,
          xpKey: `habit_${habitId}`,
          xpReason: `Completed ${habit.type === 'main' ? 'Main Habit' : 'Side Quest'}: ${habit.title}`,
        };
      }

      const updated: AppState = {
        ...base,
        isSampleData: false,
        logs: { ...base.logs, [selectedDate]: { ...log, habits: nextHabits } },
      };
      return finalizeCheckEffects(updated, wasChecked, selectedDate, xpOpts);
    });
  };

  const handleRestHabit = (habitId: string) => {
    setState((prev) => {
      const habit = prev.habits.find((h) => h.id === habitId);
      if (!habit || habit.type !== 'main') return prev;
      const wasChecked = isDayMainCheckedOff(prev, selectedDate);
      const log = getLog(prev, selectedDate);
      const current = log.habits[habitId];
      const nextHabits = { ...log.habits };
      let restPasses = prev.rpg.inventory.restPasses;

      if (current === 'rest') {
        delete nextHabits[habitId];
      } else {
        if (!habit.restEligible) {
          if (restPasses <= 0) {
            notify('Buy a Guilt-Free Rest Pass in the Shop to rest this habit.', 'warning');
            return prev;
          }
          restPasses -= 1;
        }
        nextHabits[habitId] = 'rest';
      }

      const updated: AppState = {
        ...prev,
        isSampleData: false,
        rpg: {
          ...prev.rpg,
          inventory: { ...prev.rpg.inventory, restPasses },
        },
        logs: { ...prev.logs, [selectedDate]: { ...log, habits: nextHabits } },
        feed: pushFeed(
          prev,
          current === 'rest' ? `Removed Rest Day: ${habit.title}` : `Rest Day logged: ${habit.title}`,
          !habit.restEligible && current !== 'rest' ? '-1 Pass' : 'Streak kept',
          'warning'
        ),
      };
      return finalizeCheckEffects(updated, wasChecked, selectedDate);
    });
  };

  const handleDeleteHabit = (habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
      feed: pushFeed(prev, 'Deleted habit', undefined, 'neutral'),
      updatedAtMs: Date.now(),
    }));
  };

  const handleClearPushups = (amount: number) => {
    setState((prev) => {
      const nextOwed = Math.max(0, prev.rpg.pushupsOwed - amount);
      return {
        ...prev,
        rpg: { ...prev.rpg, pushupsOwed: nextOwed },
        feed: pushFeed(
          prev,
          nextOwed === 0 ? 'All penalty pushups cleared!' : `Cleared ${amount} penalty pushups (${nextOwed} left)`,
          `-${amount}`,
          'positive'
        ),
        updatedAtMs: Date.now(),
      };
    });
    notify(`Cleared ${amount} pushups!`, 'success');
  };

  const handleUpdateVitals = (patch: Partial<ReturnType<typeof getLog>['vitals']>) => {
    setState((prev) => {
      const base = ensureRealState(prev);
      const log = getLog(base, selectedDate);
      return {
        ...base,
        logs: {
          ...base.logs,
          [selectedDate]: {
            ...log,
            vitals: { ...log.vitals, ...patch },
          },
        },
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleAddMission = (title: string, priority: MissionPriority) => {
    setState((prev) => {
      const base = ensureRealState(prev);
      const log = getLog(base, selectedDate);
      if (log.missions.length >= MAX_MISSIONS_PER_DAY) return base;
      const newMission = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title,
        priority,
        done: false,
        createdAt: selectedDate,
      };
      return {
        ...base,
        logs: {
          ...base.logs,
          [selectedDate]: { ...log, missions: [...log.missions, newMission] },
        },
        feed: pushFeed(base, `Added Mission (${priority}): ${title}`, undefined, 'neutral'),
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleToggleMission = (missionId: string) => {
    setState((prev) => {
      const log = getLog(prev, selectedDate);
      const target = log.missions.find((m) => m.id === missionId);
      if (!target) return prev;
      const wasChecked = isDayMainCheckedOff(prev, selectedDate);
      const nextDone = !target.done;
      const nextMissions = log.missions.map((m) => (m.id === missionId ? { ...m, done: nextDone } : m));
      const updated: AppState = {
        ...prev,
        isSampleData: false,
        logs: { ...prev.logs, [selectedDate]: { ...log, missions: nextMissions } },
      };
      return finalizeCheckEffects(
        updated,
        wasChecked,
        selectedDate,
        nextDone
          ? { xpBase: 10, xpKey: `mission_${missionId}`, xpReason: `Completed Mission: ${target.title}` }
          : undefined
      );
    });
  };

  const handleDeleteMission = (missionId: string) => {
    setState((prev) => {
      const log = getLog(prev, selectedDate);
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [selectedDate]: { ...log, missions: log.missions.filter((m) => m.id !== missionId) },
        },
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleUpdateCheckIn = (patch: Partial<ReturnType<typeof getLog>['checkIn']>) => {
    setState((prev) => {
      const base = ensureRealState(prev);
      const log = getLog(base, selectedDate);
      return {
        ...base,
        logs: {
          ...base.logs,
          [selectedDate]: { ...log, checkIn: { ...log.checkIn, ...patch } },
        },
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleUpdateBrainDump = (brainDump: string) => {
    setState((prev) => {
      const log = getLog(prev, selectedDate);
      return {
        ...prev,
        logs: { ...prev.logs, [selectedDate]: { ...log, brainDump } },
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleSendBrainDumpToObsidian = () => {
    const md = buildObsidianMarkdown(state, selectedDate);
    const uri = buildObsidianUri(state, selectedDate, md, 'write');
    const a = document.createElement('a');
    a.href = uri;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    notify('Sent daily note & Brain Dump to Obsidian URI.', 'success');
  };

  const handleSaveQuickLog = (payload: {
    dietQuality: number | null;
    sleepHours: number | null;
    waterMl: number;
    readingPages: number;
    mood: number | null;
    energy: number | null;
    habitIdsDone: string[];
  }) => {
    setState((prev) => {
      const base = ensureRealState(prev);
      const wasChecked = isDayMainCheckedOff(base, selectedDate);
      const log = getLog(base, selectedDate);
      const nextHabits = { ...log.habits };
      for (const h of base.habits) {
        if (payload.habitIdsDone.includes(h.id)) {
          nextHabits[h.id] = 'done';
        } else if (nextHabits[h.id] === 'done') {
          delete nextHabits[h.id];
        }
      }
      const updated: AppState = {
        ...base,
        logs: {
          ...base.logs,
          [selectedDate]: {
            ...log,
            habits: nextHabits,
            vitals: {
              dietQuality: payload.dietQuality,
              sleepHours: payload.sleepHours,
              waterMl: payload.waterMl,
              readingPages: payload.readingPages,
            },
            checkIn: {
              ...log.checkIn,
              mood: payload.mood,
              energy: payload.energy,
            },
            quickLogged: true,
          },
        },
      };
      return finalizeCheckEffects(updated, wasChecked, selectedDate, {
        xpBase: 10,
        xpKey: 'quick_log',
        xpReason: 'Daily Quick-Log saved',
      });
    });
    notify('Quick Log saved!', 'success');
  };

  const handleCompleteFocus = useCallback(
    (minutes: number, mode: string, missionId?: string) => {
      setState((prev) => {
        const base = ensureRealState(prev);
        const wasChecked = isDayMainCheckedOff(base, selectedDate);
        const log = getLog(base, selectedDate);
        const session = {
          id: `fs_${Date.now()}`,
          minutes,
          mode,
          missionId,
          completedAt: new Date().toISOString(),
        };
        const updated: AppState = {
          ...base,
          logs: {
            ...base.logs,
            [selectedDate]: {
              ...log,
              focusSessions: [session, ...log.focusSessions],
              focusMinutes: log.focusMinutes + minutes,
            },
          },
        };
        return finalizeCheckEffects(updated, wasChecked, selectedDate, {
          xpBase: 15,
          xpKey: `focus_${session.id}`,
          xpReason: `Completed ${minutes}m Focus (${mode})`,
        });
      });
      robiAudio.playFocusEnd();
      notify(`Focus session complete! +${minutes} min logged.`, 'success');
    },
    [ensureRealState, finalizeCheckEffects, notify, selectedDate]
  );

  // Schedule handlers
  const handleAddBlock = (block: Omit<TimeBlock, 'id' | 'done'>) => {
    setState((prev) => {
      const base = ensureRealState(prev);
      const item: TimeBlock = { ...block, id: `tb_${Date.now()}`, done: false };
      return {
        ...base,
        schedule: [...base.schedule, item],
        feed: pushFeed(base, `Scheduled: ${block.title}`, `${block.startTime}–${block.endTime}`, 'neutral'),
        updatedAtMs: Date.now(),
      };
    });
    notify('Time block added.', 'success');
  };

  const handleToggleBlock = (id: string) => {
    setState((prev) => ({
      ...prev,
      schedule: prev.schedule.map((b) => (b.id === id ? { ...b, done: !b.done } : b)),
      updatedAtMs: Date.now(),
    }));
  };

  const handleDeleteBlock = (id: string) => {
    setState((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((b) => b.id !== id),
      updatedAtMs: Date.now(),
    }));
  };

  // Shop handlers
  const handlePurchase = (itemId: string) => {
    const item = SHOP_CATALOG.find((i) => i.id === itemId);
    if (!item) return;

    setState((prev) => {
      const canAfford =
        item.currency === 'gems' ? prev.rpg.gems >= item.cost : prev.rpg.spendableXp >= item.cost;
      if (!canAfford) {
        notify(`Not enough ${item.currency === 'gems' ? 'Gems' : 'XP'}.`, 'warning');
        return prev;
      }

      let gems = prev.rpg.gems - (item.currency === 'gems' ? item.cost : 0);
      let spendableXp = prev.rpg.spendableXp - (item.currency === 'xp' ? item.cost : 0);
      let inventory = { ...prev.rpg.inventory };
      let next: AppState = prev;
      let chestMsg: string | null = null;

      if (item.id === 'streak_freeze_shield') {
        inventory.shields += 1;
        notify('Purchased 1 Streak Freeze Shield.', 'success');
      } else if (item.id === 'xp_elixir_24h') {
        inventory.elixirExpiresAt = Date.now() + 24 * 3600000;
        notify('2x XP Elixir activated for 24 hours!', 'success');
      } else if (item.id === 'rest_pass') {
        inventory.restPasses += 1;
        notify('Purchased 1 Guilt-Free Rest Pass.', 'success');
      } else if (item.id === 'victory_confetti') {
        inventory.confettiUnlocked = true;
        launchConfetti();
        notify('Victory Confetti FX unlocked!', 'success');
      } else if (item.category === 'title') {
        if (!inventory.ownedTitles.includes(item.id)) {
          inventory.ownedTitles = [...inventory.ownedTitles, item.id];
        }
        inventory.equippedTitle = item.id;
        notify(`Unlocked & equipped title: ${item.name}`, 'success');
      } else if (item.category === 'aura') {
        if (!inventory.ownedAuras.includes(item.id)) {
          inventory.ownedAuras = [...inventory.ownedAuras, item.id];
        }
        inventory.equippedAura = item.id;
        notify(`Unlocked & equipped aura: ${item.name}`, 'success');
      } else if (item.id === 'mystery_lucky_chest') {
        const roll = Math.random();
        if (roll < 0.04 && !prev.rpg.secretQuest.unlocked) {
          chestMsg = 'JACKPOT (4%)! You uncovered the Secret Cap-Break Quest!';
          next = {
            ...prev,
            rpg: {
              ...prev.rpg,
              gems,
              spendableXp,
              inventory,
              secretQuest: {
                ...prev.rpg.secretQuest,
                unlocked: true,
                unlockedAt: new Date().toISOString(),
                unlockReason: 'Mystery Lucky Chest (4%)',
                seenUnlockModal: false,
              },
            },
            feed: pushFeed(prev, 'Mystery Chest unlocked Secret Cap-Break Quest!', 'JACKPOT', 'accent'),
            updatedAtMs: Date.now(),
          };
          setLastChestResult(chestMsg);
          launchConfetti();
          setCelebration({
            kind: 'secret_quest',
            headline: 'You have unlocked a new quest.',
            subline: `The Ascension Trial has begun via Mystery Chest luck! Check off ${ASCENSION_DAYS_REQUIRED} full Main-Habit days to break Lv.100.`,
          });
          return next;
        } else if (roll < 0.34) {
          const bonus = 45 + Math.floor(Math.random() * 40);
          gems += bonus;
          chestMsg = `Lucky Chest opened: +${bonus} bonus Gems!`;
        } else if (roll < 0.68) {
          inventory.shields += 1;
          chestMsg = 'Lucky Chest opened: +1 Streak Freeze Shield!';
        } else {
          const xpSurge = 120;
          spendableXp += xpSurge;
          chestMsg = `Lucky Chest opened: +${xpSurge} Spendable XP Surge!`;
        }
        setLastChestResult(chestMsg);
        notify(chestMsg, 'success');
      }

      robiAudio.playCoin();
      return {
        ...next,
        rpg: { ...next.rpg, gems, spendableXp, inventory },
        feed: pushFeed(next, `Purchased ${item.name}`, `-${item.cost} ${item.currency.toUpperCase()}`, 'accent'),
        updatedAtMs: Date.now(),
      };
    });
  };

  // Obsidian Import
  const handleImportMarkdown = (md: string) => {
    const parsed = parseObsidianMarkdown(md);
    setState((prev) => {
      const base = ensureRealState(prev);
      const log = getLog(base, selectedDate);
      const nextHabits = { ...log.habits };
      for (const hc of parsed.habitChecks) {
        const match = base.habits.find((h) => h.title.toLowerCase() === hc.title.toLowerCase());
        if (match) nextHabits[match.id] = hc.status;
      }
      const nextMissions =
        parsed.missions.length > 0
          ? parsed.missions.slice(0, MAX_MISSIONS_PER_DAY).map((m, idx) => ({
              id: `m_imp_${Date.now()}_${idx}`,
              title: m.title,
              priority: m.priority,
              done: m.done,
              createdAt: selectedDate,
            }))
          : log.missions;

      return {
        ...base,
        logs: {
          ...base.logs,
          [selectedDate]: {
            ...log,
            habits: nextHabits,
            missions: nextMissions,
            vitals: { ...log.vitals, ...parsed.vitals },
            checkIn: { ...log.checkIn, ...parsed.checkIn },
            brainDump: parsed.brainDump ?? log.brainDump,
          },
        },
        feed: pushFeed(base, `Imported Obsidian note for ${selectedDate}`, 'Synced', 'accent'),
        updatedAtMs: Date.now(),
      };
    });
    notify(`Imported Markdown into ${selectedDate}.`, 'success');
  };

  // Cloud auth handlers
  const handleSignInCloud = async () => {
    try {
      await signInWithGoogle();
      notify('Signed in with Google — cloud sync active.', 'success');
    } catch {
      notify('Google Sign-In was cancelled or blocked.', 'warning');
    }
  };

  const handleSignOutCloud = async () => {
    await signOutCloud();
    setSyncStatus('local');
    notify('Signed out. Data stays in local storage.', 'info');
  };

  const handleReconnectCloud = () => {
    setSyncRetryNonce((n) => n + 1);
    notify('Reconnecting to cloud sync…', 'info');
  };

  // Admin Powers (strictly verified admin only)
  const assertAdmin = () => {
    if (!isAdminRef.current) {
      notify('Admin access required.', 'danger');
      return false;
    }
    return true;
  };

  const handleAdminGrantQuest = () => {
    if (!assertAdmin()) return;
    setState((prev) => ({
      ...prev,
      rpg: {
        ...prev.rpg,
        secretQuest: {
          ...prev.rpg.secretQuest,
          unlocked: true,
          unlockedAt: new Date().toISOString(),
          unlockReason: 'Admin Power Grant',
          seenUnlockModal: false,
        },
      },
      feed: pushFeed(prev, 'Admin granted Secret Cap-Break Quest', 'Trial', 'accent'),
      updatedAtMs: Date.now(),
    }));
    launchConfetti();
    setCelebration({
      kind: 'secret_quest',
      headline: 'You have unlocked a new quest.',
      subline: `The Ascension Trial is now active. Check off ${ASCENSION_DAYS_REQUIRED} full Main-Habit days to shatter the Level 100 ceiling.`,
    });
  };

  const handleAdminForceBreakCap = () => {
    if (!assertAdmin()) return;
    setState((prev) => {
      const ownedAuras = prev.rpg.inventory.ownedAuras.includes('aura_ascended')
        ? prev.rpg.inventory.ownedAuras
        : [...prev.rpg.inventory.ownedAuras, 'aura_ascended'];
      return {
        ...prev,
        rpg: {
          ...prev.rpg,
          gems: prev.rpg.gems + 250,
          inventory: { ...prev.rpg.inventory, ownedAuras, equippedAura: 'aura_ascended' },
          secretQuest: {
            ...prev.rpg.secretQuest,
            unlocked: true,
            completed: true,
            progressDays: ASCENSION_DAYS_REQUIRED,
            completedAt: new Date().toISOString(),
          },
        },
        feed: pushFeed(prev, 'Admin forced Level 100 Cap-Break!', '+250 Gems', 'accent'),
        updatedAtMs: Date.now(),
      };
    });
    launchConfetti(['#fbbf24', '#a855f7', '#38bdf8']);
    setCelebration({
      kind: 'ascended',
      headline: 'Ascended Ending Unlocked',
      subline: 'Level 100 cap shattered! Infinite levels (Lv.101+) and Ascended Aura equipped.',
      rewardText: '+250 Gems',
    });
  };

  const handleAdminGrantResources = () => {
    if (!assertAdmin()) return;
    setState((prev) => {
      const res = awardXp({ ...prev, rpg: { ...prev.rpg, gems: prev.rpg.gems + 100 } }, 500, 'Admin Bonus Grant');
      return res.nextState;
    });
    notify('Granted +100 Gems and +500 XP.', 'success');
  };

  const handleAdminArchiveReset = () => {
    if (!assertAdmin()) return;
    setState((prev) => archiveAndRolloverYear(prev, prev.currentYear + 1, getTodayKey()));
    notify('Archived season & advanced to next year!', 'success');
  };

  const handleAdminTestPenalty = () => {
    if (!assertAdmin()) return;
    setState((prev) => applyMissedPenaltyOnce(prev, 1, 'Admin Test Penalty').nextState);
    robiAudio.playWarning();
    notify('Applied test missed-day penalty.', 'warning');
  };

  // Audio handlers
  const handleToggleMusic = () => {
    const next = !musicPlaying;
    robiAudio.setMusicPlaying(next);
    setMusicPlaying(next);
  };

  const handleToggleSfx = () => {
    setState((prev) => {
      const nextEnabled = !prev.audio.sfxEnabled;
      if (nextEnabled) robiAudio.playClick();
      return { ...prev, audio: { ...prev.audio, sfxEnabled: nextEnabled }, updatedAtMs: Date.now() };
    });
  };

  const handleSelectTrack = (trackId: AmbientTrackId) => {
    robiAudio.playClick();
    setState((prev) => ({ ...prev, audio: { ...prev.audio, trackId }, updatedAtMs: Date.now() }));
  };

  // External .html Bridge JSON file handlers
  const handleLinkJsonFile = async () => {
    const win = window as unknown as {
      showSaveFilePicker?: (opts?: unknown) => Promise<{
        name: string;
        createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
        getFile: () => Promise<File>;
      }>;
    };
    if (typeof win.showSaveFilePicker !== 'function') {
      notify('Direct file linking requires Chrome/Edge. Use Download companion HTML or Export JSON instead.', 'warning');
      return;
    }
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: 'robi-data.json',
        types: [{ description: 'robi JSON Data', accept: { 'application/json': ['.json'] } }],
      });
      bridgeFileRef.current = handle;
      setLinkedFileName(handle.name);
      const w = await handle.createWritable();
      await w.write(JSON.stringify(stateRef.current, null, 2));
      await w.close();
      setLastBridgeSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      robiAudio.playCoin();
      notify(`Linked live file: ${handle.name}`, 'success');
    } catch {
      notify('File linking cancelled.', 'info');
    }
  };

  const handlePushJsonFile = async () => {
    const handle = bridgeFileRef.current;
    if (!handle) return;
    try {
      const w = await handle.createWritable();
      await w.write(JSON.stringify(stateRef.current, null, 2));
      await w.close();
      setLastBridgeSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      notify(`Pushed live data to ${handle.name}`, 'success');
    } catch {
      notify('Failed to write linked JSON file.', 'danger');
    }
  };

  const handlePullJsonFile = async () => {
    const handle = bridgeFileRef.current;
    if (!handle) return;
    try {
      const file = await handle.getFile();
      const parsed = migrateState(JSON.parse(await file.text()));
      setState(parsed);
      setLastBridgeSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      notify(`Pulled latest data from ${handle.name}`, 'success');
    } catch {
      notify('Could not read linked JSON file.', 'warning');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'robi-data.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported robi-data.json', 'success');
  };

  const handleImportJson = (jsonText: string) => {
    try {
      const parsed = migrateState(JSON.parse(jsonText));
      setState(parsed);
      robiAudio.playCheck();
      notify('Imported JSON state seamlessly!', 'success');
    } catch {
      notify('Invalid JSON file.', 'danger');
    }
  };

  const lifeWheel = useMemo(
    () => computeLifeWheel(state, selectedDate, wheelWindow),
    [state, selectedDate, wheelWindow]
  );
  const selectedWheelCat = useMemo(
    () => (selectedWheelCatId ? lifeWheel.categories.find((c) => c.id === selectedWheelCatId) ?? null : null),
    [selectedWheelCatId, lifeWheel]
  );

  const levelInfo = getLevelProgress(state);

  return (
    <div className="min-h-screen relative overflow-x-hidden" style={{ backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      {/* Ambient GPU-accelerated mesh orbs behind Liquid Glass Mode */}
      {state.theme === 'glass' && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
          <div
            className="absolute -top-28 -left-24 w-[48vw] h-[48vw] rounded-full opacity-45 blur-3xl robi-orb-a"
            style={{ background: 'radial-gradient(circle, var(--accent-solid), transparent 70%)' }}
          />
          <div
            className="absolute top-1/4 -right-28 w-[44vw] h-[44vw] rounded-full opacity-40 blur-3xl robi-orb-b"
            style={{ background: 'radial-gradient(circle, #38bdf8, transparent 70%)' }}
          />
          <div
            className="absolute -bottom-32 left-1/4 w-[50vw] h-[50vw] rounded-full opacity-35 blur-3xl robi-orb-c"
            style={{ background: 'radial-gradient(circle, #a855f7, transparent 70%)' }}
          />
          <div
            className="absolute top-2/3 right-1/3 w-[34vw] h-[34vw] rounded-full opacity-25 blur-3xl robi-orb-a"
            style={{ background: 'radial-gradient(circle, #f43f5e, transparent 70%)', animationDelay: '-6s' }}
          />
        </div>
      )}

      <div className="relative z-10 flex flex-col min-h-screen">
        <Header
          activeView={activeView}
          onSelectView={(v) => {
            robiAudio.playClick();
            setActiveView(v);
          }}
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          onShiftDate={(d) => {
            robiAudio.playClick();
            setSelectedDate((cur) => addDays(cur, d));
          }}
          level={levelInfo.level}
          gems={state.rpg.gems}
          equippedTitle={state.rpg.inventory.equippedTitle}
          equippedAura={state.rpg.inventory.equippedAura}
          ascended={levelInfo.capBroken}
          theme={state.theme}
          onCycleTheme={() => {
            robiAudio.playClick();
            setState((prev) => ({ ...prev, theme: nextThemeMode(prev.theme), updatedAtMs: Date.now() }));
          }}
          syncStatus={syncStatus}
          cloudUserEmail={user?.email ?? null}
          onGoogleSignIn={handleSignInCloud}
          onSyncClick={() => {
            if (!user) handleSignInCloud();
            else setSettingsOpen(true);
          }}
          onOpenBridge={() => setBridgeOpen(true)}
          onOpenQuickLog={() => {
            robiAudio.playClick();
            setQuickLogOpen(true);
          }}
          onOpenSettings={() => {
            robiAudio.playClick();
            setSettingsOpen(true);
          }}
          isSuperAdmin={isSuperAdmin}
          onOpenInstall={() => setInstallOpen(true)}
          isInstalled={pwa.isInstalled}
          sfxEnabled={state.audio.sfxEnabled}
          sfxVolume={state.audio.sfxVolume}
          musicPlaying={musicPlaying}
          musicVolume={state.audio.musicVolume}
          trackId={state.audio.trackId}
          onToggleSfx={handleToggleSfx}
          onChangeSfxVolume={(v) =>
            setState((prev) => ({ ...prev, audio: { ...prev.audio, sfxVolume: v }, updatedAtMs: Date.now() }))
          }
          onToggleMusic={handleToggleMusic}
          onChangeMusicVolume={(v) =>
            setState((prev) => ({ ...prev, audio: { ...prev.audio, musicVolume: v }, updatedAtMs: Date.now() }))
          }
          onSelectTrack={handleSelectTrack}
        />

        {/* Sample Data Notice Banner */}
        {state.isSampleData && (
          <div className="max-w-[1400px] w-full mx-auto px-3 sm:px-6 pt-3">
            <div
              className="rounded-xl px-4 py-2 text-center text-xs italic"
              style={{ backgroundColor: 'var(--accent-tint)', border: '1px solid var(--accent-border)', color: 'var(--text-primary)' }}
            >
              Sample Data For Illustrative Purposes. Add Your Data to start improving
            </div>
          </div>
        )}

        {/* Non-blocking Cloud Sync Error Banner */}
        {syncError && (
          <div className="max-w-[1400px] w-full mx-auto px-3 sm:px-6 pt-3">
            <div className="rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-amber-500/12 border border-amber-500/35 text-amber-300">
              <span className="inline-flex items-center gap-2">
                <CloudOff className="w-4 h-4 shrink-0" />
                {syncError}
              </span>
              <button
                type="button"
                onClick={handleReconnectCloud}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-amber-500/20 hover:bg-amber-500/30 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </div>
          </div>
        )}

        {/* Mobile inline Date Picker */}
        <div className="md:hidden max-w-[1400px] w-full mx-auto px-3 pt-3">
          <div className="flex items-center justify-between gap-2 robi-card px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDays(d, -1))}
              className="px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            >
              Prev
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-mono-num font-semibold focus:outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDays(d, 1))}
              className="px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            >
              Next
            </button>
          </div>
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-3 sm:px-6 pt-4 pb-24 lg:pb-10">
          {!hydrated ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="robi-skeleton h-72 lg:col-span-4" />
              <div className="robi-skeleton h-72 lg:col-span-5" />
              <div className="robi-skeleton h-72 lg:col-span-3" />
              <div className="robi-skeleton h-56 lg:col-span-6" />
              <div className="robi-skeleton h-56 lg:col-span-6" />
            </div>
          ) : activeView === 'home' ? (
            <HomeView
              state={state}
              selectedDate={selectedDate}
              lifeWheel={lifeWheel}
              onAddHabit={handleAddHabit}
              onToggleHabit={handleToggleHabit}
              onRestHabit={handleRestHabit}
              onDeleteHabit={handleDeleteHabit}
              onClearPushups={handleClearPushups}
              onUpdateVitals={handleUpdateVitals}
              onAddMission={handleAddMission}
              onToggleMission={handleToggleMission}
              onDeleteMission={handleDeleteMission}
              onUpdateCheckIn={handleUpdateCheckIn}
              onUpdateBrainDump={handleUpdateBrainDump}
              onSendBrainDumpToObsidian={handleSendBrainDumpToObsidian}
              onOpenQuickLog={() => setQuickLogOpen(true)}
              onSelectWheelCategory={(id) => setSelectedWheelCatId(id)}
              onNavigate={setActiveView}
            />
          ) : activeView === 'schedule' ? (
            <ScheduleView
              state={state}
              onAddBlock={handleAddBlock}
              onToggleBlock={handleToggleBlock}
              onDeleteBlock={handleDeleteBlock}
            />
          ) : activeView === 'wheel' ? (
            <LifeWheelView
              wheel={lifeWheel}
              windowDays={wheelWindow}
              onChangeWindow={setWheelWindow}
              onSelectCategory={(id) => setSelectedWheelCatId(id)}
            />
          ) : activeView === 'focus' ? (
            <FocusView
              state={state}
              selectedDate={selectedDate}
              onCompleteSession={handleCompleteFocus}
            />
          ) : activeView === 'grid' ? (
            <GridView
              state={state}
              onJumpToDate={(d) => {
                setSelectedDate(d);
                setActiveView('home');
              }}
            />
          ) : activeView === 'shop' ? (
            <ShopView
              state={state}
              lastChestResult={lastChestResult}
              onPurchase={handlePurchase}
              onEquipTitle={(id) =>
                setState((prev) => ({
                  ...prev,
                  rpg: { ...prev.rpg, inventory: { ...prev.rpg.inventory, equippedTitle: id } },
                  updatedAtMs: Date.now(),
                }))
              }
              onEquipAura={(id) =>
                setState((prev) => ({
                  ...prev,
                  rpg: { ...prev.rpg, inventory: { ...prev.rpg.inventory, equippedAura: id } },
                  updatedAtMs: Date.now(),
                }))
              }
            />
          ) : activeView === 'years' ? (
            <YearsView state={state} />
          ) : activeView === 'admin' && isSuperAdmin ? (
            <AdminDashboardView
              currentUserUid={user?.uid ?? null}
              isSuperAdmin={isSuperAdmin}
              onNotify={notify}
              onOwnWorkspaceUpdated={(nextState) => {
                skipNextRemoteSaveRef.current = true;
                setState(nextState);
              }}
            />
          ) : (
            <ObsidianView
              state={state}
              selectedDate={selectedDate}
              onUpdateSettings={(patch: Partial<ObsidianSettings>) =>
                setState((prev) => ({
                  ...prev,
                  obsidian: { ...prev.obsidian, ...patch },
                  updatedAtMs: Date.now(),
                }))
              }
              onImportMarkdown={handleImportMarkdown}
              onNotify={notify}
            />
          )}
        </main>

        <MobileNav
          activeView={activeView}
          onSelectView={(v) => {
            robiAudio.playClick();
            setActiveView(v);
          }}
          onOpenQuickLog={() => setQuickLogOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenBridge={() => setBridgeOpen(true)}
          onGoogleSignIn={handleSignInCloud}
          cloudUserEmail={user?.email ?? null}
          level={levelInfo.level}
          gems={state.rpg.gems}
          ascended={levelInfo.capBroken}
          isSuperAdmin={isSuperAdmin}
          onOpenInstall={() => setInstallOpen(true)}
          isInstalled={pwa.isInstalled}
        />

        <QuickLogModal
          open={quickLogOpen}
          onClose={() => setQuickLogOpen(false)}
          state={state}
          selectedDate={selectedDate}
          onSave={handleSaveQuickLog}
        />

        <WheelCategoryModal
          category={selectedWheelCat}
          onClose={() => setSelectedWheelCatId(null)}
          onQuickAction={(catId) => {
            if (catId === 'consistency') setActiveView('grid');
            else if (catId === 'intellect') setActiveView('focus');
            else setQuickLogOpen(true);
          }}
        />

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          state={state}
          syncStatus={syncStatus}
          cloudEmail={user?.email ?? null}
          onSetTheme={(theme: ThemeMode) => {
            robiAudio.playClick();
            setState((prev) => ({ ...prev, theme, updatedAtMs: Date.now() }));
          }}
          onSetAccent={(accentHex: string) => setState((prev) => ({ ...prev, accentHex, updatedAtMs: Date.now() }))}
          onSignInCloud={handleSignInCloud}
          onSignOutCloud={handleSignOutCloud}
          onReconnectCloud={handleReconnectCloud}
          onOpenBridge={() => setBridgeOpen(true)}
          onOpenInstall={() => setInstallOpen(true)}
          isInstalled={pwa.isInstalled}
          sfxEnabled={state.audio.sfxEnabled}
          musicPlaying={musicPlaying}
          onToggleSfx={handleToggleSfx}
          onToggleMusic={handleToggleMusic}
          onTrashSampleData={() => {
            setState((prev) => createCleanRealState(prev, getTodayKey()));
            notify('Sample data deleted. Fresh workspace ready!', 'info');
          }}
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          onOpenAdminDashboard={() => {
            if (isSuperAdmin) setActiveView('admin');
          }}
          onAdminGrantQuest={handleAdminGrantQuest}
          onAdminForceBreakCap={handleAdminForceBreakCap}
          onAdminGrantResources={handleAdminGrantResources}
          onAdminArchiveReset={handleAdminArchiveReset}
          onAdminTestPenalty={handleAdminTestPenalty}
        />

        <BridgeModal
          open={bridgeOpen}
          onClose={() => setBridgeOpen(false)}
          state={state}
          linkedFileName={linkedFileName}
          lastBridgeSync={lastBridgeSync}
          onLinkJsonFile={handleLinkJsonFile}
          onPushJsonFile={handlePushJsonFile}
          onPullJsonFile={handlePullJsonFile}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onNotify={notify}
        />

        <InstallAppModal
          open={installOpen}
          onClose={() => setInstallOpen(false)}
          isInstallable={pwa.isInstallable}
          isInstalled={pwa.isInstalled}
          isIOS={pwa.isIOS}
          isAndroid={pwa.isAndroid}
          onInstall={pwa.install}
          cloudUserEmail={user?.email ?? null}
          onGoogleSignIn={handleSignInCloud}
          onNotify={notify}
        />

        {!isOnline && (
          <div
            role="status"
            className="fixed bottom-20 lg:bottom-5 left-4 z-50 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/95 text-slate-950 shadow-lg"
          >
            <WifiOff className="w-3.5 h-3.5" />
            Offline — saved locally &amp; will sync
          </div>
        )}

        <CelebrationModal payload={celebration} onClose={() => setCelebration(null)} />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </div>
    </div>
  );
}
