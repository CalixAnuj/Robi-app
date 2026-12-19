import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Crown,
  Flame,
  Gem,
  Loader2,
  Moon,
  NotebookPen,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { applyAdminActionToState } from '../../lib/adminActions';
import {
  AURA_MAP,
  ASCENSION_DAYS_REQUIRED,
  STANDARD_MAX_LEVEL,
  TITLE_MAP,
  WEEKDAYS_SHORT,
} from '../../lib/constants';
import { addDays, formatFeedTime, getTodayKey } from '../../lib/date';
import {
  getHabitStreak,
  getLevelProgress,
  getLog,
  getMainHabits,
  getSideHabits,
  getYearConsistencyStats,
  isElixirActive,
  migrateState,
} from '../../lib/engine';
import {
  fetchAllDirectoryUsers,
  fetchUserPendingGrants,
  fetchUserWorkspace,
  grantAdminRole,
  queueAdminGrantForUser,
  revokeAdminRole,
  subscribeAdminsRegistry,
  subscribeUserDirectory,
  SUPER_ADMIN_EMAIL,
  updateUserWorkspaceAsSuperAdmin,
} from '../../lib/firebase';
import type {
  AdminGrant,
  AdminGrantType,
  AdminRoleRecord,
  AppState,
  DirectoryUserProfile,
  ToastItem,
} from '../../lib/types';

interface AdminDashboardViewProps {
  currentUserUid: string | null;
  isSuperAdmin: boolean;
  onNotify: (msg: string, tone?: ToastItem['tone']) => void;
  onOwnWorkspaceUpdated?: (nextState: AppState) => void;
}

type FilterMode = 'all' | 'admins' | 'users' | 'synced' | 'ascended';
type SortMode = 'active' | 'level' | 'gems' | 'name';
type InspectorTab = 'habits' | 'goals' | 'schedule' | 'rpg' | 'seasons';

function isSafeHttpsUrl(url: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatRelativeTime(ms: number): string {
  if (!ms) return 'Never';
  const diff = Date.now() - ms;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return new Date(ms).toLocaleDateString();
}

function getInitials(name: string, email: string): string {
  const src = (name || email || 'U').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

const UserAvatar: React.FC<{ user: DirectoryUserProfile; size?: number }> = ({ user, size = 40 }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImg = isSafeHttpsUrl(user.photoURL) && !imgFailed;

  if (showImg) {
    return (
      <img
        src={user.photoURL!}
        alt={user.displayName || user.email}
        onError={() => setImgFailed(true)}
        className="rounded-xl object-cover shrink-0 border"
        style={{ width: size, height: size, borderColor: 'var(--border-subtle)' }}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <div
      className="rounded-xl shrink-0 flex items-center justify-center font-display font-bold accent-tint-box"
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.34)), color: 'var(--accent-solid)' }}
    >
      {getInitials(user.displayName, user.email)}
    </div>
  );
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  currentUserUid,
  isSuperAdmin,
  onNotify,
  onOwnWorkspaceUpdated,
}) => {
  const [users, setUsers] = useState<DirectoryUserProfile[]>([]);
  const [admins, setAdmins] = useState<AdminRoleRecord[]>([]);
  const [workspaces, setWorkspaces] = useState<Record<string, AppState | null>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [sort, setSort] = useState<SortMode>('active');

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('habits');
  const [pendingGrants, setPendingGrants] = useState<AdminGrant[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [customGems, setCustomGems] = useState('100');
  const [customXp, setCustomXp] = useState('500');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const today = getTodayKey();
  const rolling7 = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), [today]);

  const adminSet = useMemo(() => {
    const s = new Set<string>();
    admins.forEach((a) => s.add(a.uid));
    return s;
  }, [admins]);

  const loadWorkspacesForUsers = useCallback(async (userList: DirectoryUserProfile[]) => {
    const entries = await Promise.all(
      userList.map(async (u) => {
        const ws = await fetchUserWorkspace(u.uid);
        return [u.uid, ws ? migrateState(ws) : null] as const;
      })
    );
    setWorkspaces((prev) => {
      const next = { ...prev };
      for (const [uid, ws] of entries) {
        next[uid] = ws;
      }
      return next;
    });
  }, []);

  // Subscribe live to /users and /admins (STRICTLY only when isSuperAdmin is true)
  useEffect(() => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setLoadError(null);

    const unsubUsers = subscribeUserDirectory(
      (list) => {
        setUsers(list);
        setLoading(false);
        loadWorkspacesForUsers(list).catch(() => {});
      },
      (err) => {
        setLoadError(err.message.includes('permission') ? 'Owner account permission required.' : 'Could not load user directory.');
        setLoading(false);
      }
    );

    const unsubAdmins = subscribeAdminsRegistry(
      (list) => setAdmins(list),
      () => {}
    );

    return () => {
      unsubUsers();
      unsubAdmins();
    };
  }, [isSuperAdmin, loadWorkspacesForUsers]);

  // Load latest workspace & pending grants whenever a user is selected
  useEffect(() => {
    if (!isSuperAdmin || !selectedUid) {
      setPendingGrants([]);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    Promise.all([fetchUserWorkspace(selectedUid), fetchUserPendingGrants(selectedUid)])
      .then(([ws, grants]) => {
        if (cancelled) return;
        setWorkspaces((prev) => ({ ...prev, [selectedUid]: ws ? migrateState(ws) : null }));
        setPendingGrants(grants);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin, selectedUid]);

  // Hard security guard — never render anything for non-super-admins
  if (!isSuperAdmin) return null;

  const isOwnerUser = (u: DirectoryUserProfile) =>
    u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  const handleRefreshAll = async () => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const list = await fetchAllDirectoryUsers();
      setUsers(list);
      await loadWorkspacesForUsers(list);
      if (selectedUid) {
        const grants = await fetchUserPendingGrants(selectedUid);
        setPendingGrants(grants);
      }
      onNotify('Directory synced from server.', 'success');
    } catch {
      setLoadError('Failed to refresh directory from server.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      onNotify('UID copied to clipboard.', 'info');
      window.setTimeout(() => setCopiedUid((c) => (c === uid ? null : c)), 1500);
    } catch {
      onNotify('Could not copy UID.', 'warning');
    }
  };

  const handleToggleAdminRole = async (target: DirectoryUserProfile) => {
    if (!currentUserUid) return;
    if (isOwnerUser(target)) {
      onNotify('Owner Super-Admin privileges cannot be revoked.', 'warning');
      return;
    }
    const currentlyAdmin = adminSet.has(target.uid);
    setBusyAction(`role_${target.uid}`);
    try {
      if (currentlyAdmin) {
        await revokeAdminRole(target.uid);
        onNotify(`Revoked Admin Powers from ${target.displayName || target.email}.`, 'info');
      } else {
        await grantAdminRole(target, currentUserUid);
        onNotify(
          `Granted personal Admin Powers to ${target.displayName || target.email}. (No dashboard access.)`,
          'success'
        );
      }
    } catch {
      onNotify('Failed to update admin role.', 'danger');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunUserAction = async (
    target: DirectoryUserProfile,
    type: AdminGrantType,
    amount: number,
    label: string
  ) => {
    if (!currentUserUid) return;
    setBusyAction(`${type}_${target.uid}`);
    try {
      const existingWs = workspaces[target.uid] ?? (await fetchUserWorkspace(target.uid));
      if (existingWs) {
        const hydrated = migrateState(existingWs);
        const { nextState, summary } = applyAdminActionToState(hydrated, type, amount, label);
        await updateUserWorkspaceAsSuperAdmin(target.uid, nextState);
        setWorkspaces((prev) => ({ ...prev, [target.uid]: nextState }));
        if (target.uid === currentUserUid && onOwnWorkspaceUpdated) {
          onOwnWorkspaceUpdated(nextState);
        }
        onNotify(`${target.displayName || target.email}: ${summary}`, 'success');
      } else {
        await queueAdminGrantForUser(target.uid, currentUserUid, type, amount, label);
        const updatedGrants = await fetchUserPendingGrants(target.uid);
        setPendingGrants(updatedGrants);
        onNotify(
          `Queued "${label}" for ${target.displayName || target.email} — applies automatically on their next sync.`,
          'info'
        );
      }
    } catch {
      onNotify('Could not apply action to user workspace.', 'danger');
    } finally {
      setBusyAction(null);
    }
  };

  // Aggregated KPIs
  const kpis = useMemo(() => {
    let totalHabits = 0;
    let totalGems = 0;
    let ascendedCount = 0;
    let syncedCount = 0;
    let promotedAdmins = 0;

    for (const u of users) {
      if (adminSet.has(u.uid) && !isOwnerUser(u)) promotedAdmins += 1;
      const ws = workspaces[u.uid];
      if (ws) {
        syncedCount += 1;
        totalHabits += ws.habits.length;
        totalGems += ws.rpg.gems;
        if (ws.rpg.secretQuest.completed) ascendedCount += 1;
      }
    }

    return {
      totalUsers: users.length,
      totalAdmins: promotedAdmins + 1,
      promotedAdmins,
      syncedCount,
      totalHabits,
      totalGems,
      ascendedCount,
    };
  }, [users, workspaces, adminSet]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = users.filter((u) => {
      const ws = workspaces[u.uid];
      const isAdm = isOwnerUser(u) || adminSet.has(u.uid);

      if (filter === 'admins' && !isAdm) return false;
      if (filter === 'users' && isAdm) return false;
      if (filter === 'synced' && !ws) return false;
      if (filter === 'ascended' && !ws?.rpg.secretQuest.completed && !ws?.rpg.secretQuest.unlocked) return false;

      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sort === 'name') {
        return (a.displayName || a.email).localeCompare(b.displayName || b.email);
      }
      if (sort === 'level') {
        const la = workspaces[a.uid] ? getLevelProgress(workspaces[a.uid]!).level : 0;
        const lb = workspaces[b.uid] ? getLevelProgress(workspaces[b.uid]!).level : 0;
        return lb - la;
      }
      if (sort === 'gems') {
        const ga = workspaces[a.uid]?.rpg.gems ?? 0;
        const gb = workspaces[b.uid]?.rpg.gems ?? 0;
        return gb - ga;
      }
      // Default: Owner first, then most recently active
      const ao = isOwnerUser(a) ? 1 : 0;
      const bo = isOwnerUser(b) ? 1 : 0;
      if (ao !== bo) return bo - ao;
      return (b.lastSeenAtMs || 0) - (a.lastSeenAtMs || 0);
    });

    return list;
  }, [users, workspaces, query, filter, sort, adminSet]);

  const selectedUser = useMemo(
    () => (selectedUid ? users.find((u) => u.uid === selectedUid) ?? null : null),
    [selectedUid, users]
  );
  const selectedWs = selectedUser ? workspaces[selectedUser.uid] ?? null : null;

  const selectedMetrics = useMemo(() => {
    if (!selectedWs) return null;
    const levelInfo = getLevelProgress(selectedWs);
    const mains = getMainHabits(selectedWs);
    const sides = getSideHabits(selectedWs);
    const yearStats = getYearConsistencyStats(selectedWs, selectedWs.currentYear, today);
    const recentDates = Object.keys(selectedWs.logs)
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 7);
    const totalMissions = Object.values(selectedWs.logs).reduce((acc, l) => acc + l.missions.length, 0);
    const completedMissions = Object.values(selectedWs.logs).reduce(
      (acc, l) => acc + l.missions.filter((m) => m.done).length,
      0
    );
    const elixirActive = isElixirActive(selectedWs);
    return { levelInfo, mains, sides, yearStats, recentDates, totalMissions, completedMissions, elixirActive };
  }, [selectedWs, today]);

  const parseAmount = (raw: string, fallback: number) => {
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n <= 0) return fallback;
    return Math.min(1_000_000, n);
  };

  return (
    <div className="space-y-5 robi-fade-up">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono-num uppercase tracking-wider text-amber-400 font-semibold">
            <Crown className="w-3.5 h-3.5" />
            Owner Command Dashboard
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Users, Habits &amp; Permissions
          </h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Exclusive to <span className="font-mono-num">{SUPER_ADMIN_EMAIL}</span>. Promoted admins receive personal Admin Powers only and can never access this dashboard.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl text-xs font-semibold press-scale cursor-pointer shrink-0 disabled:opacity-60"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
        >
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin accent-text" /> : <RefreshCw className="w-3.5 h-3.5 accent-text" />}
          Refresh Live Data
        </button>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="robi-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Total Users</span>
            <Users className="w-4 h-4 accent-text" />
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1.5">{kpis.totalUsers}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {kpis.syncedCount} synced cloud workspace{kpis.syncedCount === 1 ? '' : 's'}
          </div>
        </div>
        <div className="robi-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Admin Accounts</span>
            <ShieldCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1.5">{kpis.totalAdmins}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            1 owner · {kpis.promotedAdmins} delegated
          </div>
        </div>
        <div className="robi-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Habits Tracked</span>
            <Target className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1.5">{kpis.totalHabits}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Across all synced profiles
          </div>
        </div>
        <div className="robi-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Gems &amp; Ascended</span>
            <Gem className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-bold mt-1.5">{kpis.totalGems}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {kpis.ascendedCount} user{kpis.ascendedCount === 1 ? '' : 's'} broke Lv.100
          </div>
        </div>
      </section>

      {loadError && (
        <div className="rounded-2xl px-4 py-3 text-xs font-medium bg-rose-500/15 border border-rose-500/35 text-rose-400">
          {loadError}
        </div>
      )}

      {/* Search & Filters */}
      <section className="robi-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, email, or UID…"
              className="robi-input w-full h-10 pl-10 pr-3 text-xs"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="robi-input h-10 px-3 text-xs font-semibold cursor-pointer"
            aria-label="Sort users"
          >
            <option value="active">Sort: Last Active</option>
            <option value="level">Sort: Highest Level</option>
            <option value="gems">Sort: Most Gems</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `All (${users.length})` },
              { id: 'admins', label: `Admins (${kpis.totalAdmins})` },
              { id: 'users', label: `Standard Users` },
              { id: 'synced', label: `Synced (${kpis.syncedCount})` },
              { id: 'ascended', label: `Quest / Ascended` },
            ] as const
          ).map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`px-3 h-8 rounded-lg text-xs font-semibold press-scale cursor-pointer ${
                  active ? 'accent-tint-box' : ''
                }`}
                style={
                  active
                    ? { color: 'var(--accent-solid)' }
                    : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }
                }
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Layout: User List + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* User Directory */}
        <section className={`${selectedUser ? 'xl:col-span-5' : 'xl:col-span-12'} space-y-3`}>
          {loading ? (
            <div className="robi-card p-10 text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin accent-text mx-auto" />
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Loading user directory…
              </p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="robi-card p-10 text-center space-y-2">
              <Users className="w-8 h-8 mx-auto opacity-35" />
              <p className="text-sm font-semibold">No matching users found</p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                Users appear here automatically as soon as they sign in with Google on robi.
              </p>
            </div>
          ) : (
            <div className={selectedUser ? 'space-y-2.5' : 'grid grid-cols-1 md:grid-cols-2 gap-3'}>
              {filteredUsers.map((u) => {
                const ws = workspaces[u.uid] ?? null;
                const owner = isOwnerUser(u);
                const isPromotedAdmin = adminSet.has(u.uid);
                const isSelected = selectedUid === u.uid;
                const lvlInfo = ws ? getLevelProgress(ws) : null;
                const todayLog = ws ? getLog(ws, today) : null;
                const todayMissions = todayLog ? todayLog.missions.length : 0;

                return (
                  <article
                    key={u.uid}
                    onClick={() => setSelectedUid(u.uid)}
                    className={`robi-card p-4 space-y-3 cursor-pointer transition-all duration-150 ${
                      isSelected ? 'ring-2' : ''
                    }`}
                    style={
                      isSelected
                        ? { borderColor: 'var(--accent-solid)', boxShadow: '0 0 0 1px var(--accent-solid)' }
                        : undefined
                    }
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar user={u} size={42} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-display text-sm font-bold truncate">{u.displayName || 'Unnamed User'}</span>
                            {owner ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono-num uppercase font-bold bg-amber-500/20 text-amber-400 border border-amber-500/35">
                                <Crown className="w-2.5 h-2.5" /> Owner
                              </span>
                            ) : isPromotedAdmin ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono-num uppercase font-bold accent-tint-box" style={{ color: 'var(--accent-solid)' }}>
                                <Shield className="w-2.5 h-2.5" /> Admin
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-num uppercase font-semibold" style={{ backgroundColor: 'var(--bg-surface-alt)', color: 'var(--text-muted)' }}>
                                User
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono-num truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {u.email}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRelativeTime(u.lastSeenAtMs)}
                            </span>
                            <span>·</span>
                            <span className={ws ? 'text-emerald-400' : 'text-amber-400'}>
                              {ws ? 'Cloud synced' : 'Awaiting sync'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Quick Stats Strip */}
                    {ws && lvlInfo ? (
                      <div className="grid grid-cols-4 gap-2 text-[11px] font-mono-num">
                        <div className="robi-card-alt px-2.5 py-1.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Level</div>
                          <div className="font-bold accent-text">
                            Lv.{lvlInfo.level}
                            {lvlInfo.capBroken ? ' ✦' : ''}
                          </div>
                        </div>
                        <div className="robi-card-alt px-2.5 py-1.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Gems</div>
                          <div className="font-bold text-amber-500">{ws.rpg.gems}</div>
                        </div>
                        <div className="robi-card-alt px-2.5 py-1.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Habits</div>
                          <div className="font-bold">{ws.habits.length}</div>
                        </div>
                        <div className="robi-card-alt px-2.5 py-1.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Goals</div>
                          <div className="font-bold">{todayMissions}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="robi-card-alt px-3 py-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        No synced workspace snapshot yet. Grants queue automatically.
                      </div>
                    )}

                    {/* Quick Action Row */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyUid(u.uid);
                        }}
                        className="inline-flex items-center gap-1 text-[10px] font-mono-num cursor-pointer hover:underline truncate max-w-[140px]"
                        style={{ color: 'var(--text-muted)' }}
                        title={u.uid}
                      >
                        {copiedUid === u.uid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {u.uid.slice(0, 10)}…
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        {!owner && (
                          <button
                            type="button"
                            disabled={busyAction === `role_${u.uid}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleAdminRole(u);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-lg text-[11px] font-semibold press-scale cursor-pointer disabled:opacity-50 ${
                              isPromotedAdmin
                                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                : 'accent-tint-box'
                            }`}
                            style={isPromotedAdmin ? undefined : { color: 'var(--accent-solid)' }}
                          >
                            {isPromotedAdmin ? <ShieldOff className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                            {isPromotedAdmin ? 'Revoke Admin' : 'Make Admin'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUid(u.uid);
                          }}
                          className="px-2.5 h-7 rounded-lg text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* User Inspector & Command Panel */}
        {selectedUser && (
          <section className="xl:col-span-7 robi-card p-5 sm:p-6 space-y-5 robi-fade-up sticky top-28">
            {/* Inspector Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <UserAvatar user={selectedUser} size={52} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl font-bold truncate">
                      {selectedUser.displayName || 'Unnamed User'}
                    </h2>
                    {isOwnerUser(selectedUser) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono-num uppercase font-bold bg-amber-500/20 text-amber-400 border border-amber-500/35">
                        <Crown className="w-3 h-3" /> Owner · Dashboard
                      </span>
                    ) : adminSet.has(selectedUser.uid) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono-num uppercase font-bold accent-tint-box" style={{ color: 'var(--accent-solid)' }}>
                        <Shield className="w-3 h-3" /> Admin (No Dashboard)
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs font-mono-num truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {selectedUser.email}
                  </div>
                  <div className="text-[11px] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5" style={{ color: 'var(--text-muted)' }}>
                    <span>Joined {selectedUser.createdAtMs ? new Date(selectedUser.createdAtMs).toLocaleDateString() : '—'}</span>
                    <span>·</span>
                    <span>Last seen {formatRelativeTime(selectedUser.lastSeenAtMs)}</span>
                    {selectedWs && (
                      <>
                        <span>·</span>
                        <span className="capitalize">Theme: {selectedWs.theme}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUid(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--bg-surface-alt)' }}
                aria-label="Close user inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Grant / Revoke Admin Role */}
            <div className="robi-card-alt p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  Admin Powers Access
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {isOwnerUser(selectedUser)
                    ? 'Permanent Owner Super-Admin account. Exclusive access to this dashboard.'
                    : adminSet.has(selectedUser.uid)
                    ? 'Has personal Admin Powers in Settings only — blocked from this dashboard.'
                    : 'Standard user. Granting Admin Powers enables personal cheats/tools without dashboard access.'}
                </div>
              </div>
              {!isOwnerUser(selectedUser) && (
                <button
                  type="button"
                  disabled={busyAction === `role_${selectedUser.uid}`}
                  onClick={() => handleToggleAdminRole(selectedUser)}
                  className={`inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold press-scale cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    adminSet.has(selectedUser.uid)
                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/35'
                      : 'accent-btn'
                  }`}
                >
                  {adminSet.has(selectedUser.uid) ? (
                    <>
                      <ShieldOff className="w-3.5 h-3.5" /> Revoke Admin Powers
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" /> Give Admin Powers
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Pending Queued Grants Notice */}
            {pendingGrants.length > 0 && (
              <div className="rounded-xl p-3 text-xs accent-tint-box space-y-1">
                <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent-solid)' }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  {pendingGrants.length} Pending Grant{pendingGrants.length === 1 ? '' : 's'} Queued
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Applies automatically the next time this user opens robi while signed in:{' '}
                  {pendingGrants.map((g) => g.label).join(' · ')}
                </div>
              </div>
            )}

            {/* Live Action Controls: Gems, XP, Quests, Boosts, Penalties */}
            <div className="space-y-3 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-xs font-bold flex items-center justify-between">
                <span>Send Rewards, Quests &amp; Controls</span>
                {!selectedWs && (
                  <span className="text-[10px] font-mono-num text-amber-400">
                    Will queue for next sign-in
                  </span>
                )}
              </div>

              {/* Gems & XP Custom Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="robi-card-alt p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 text-amber-500">
                      <Gem className="w-3.5 h-3.5" /> Give Gems
                    </span>
                    <div className="flex gap-1">
                      {[50, 100, 250].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleRunUserAction(selectedUser, 'gems', amt, `Owner granted +${amt} Gems`)}
                          className="px-2 py-0.5 rounded text-[10px] font-mono-num font-bold cursor-pointer bg-amber-500/15 text-amber-400 border border-amber-500/30 disabled:opacity-50"
                        >
                          +{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      value={customGems}
                      onChange={(e) => setCustomGems(e.target.value)}
                      className="robi-input flex-1 h-9 px-2.5 text-xs font-mono-num"
                      aria-label="Custom gems amount"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => {
                        const amt = parseAmount(customGems, 100);
                        handleRunUserAction(selectedUser, 'gems', amt, `Owner granted +${amt} Gems`);
                      }}
                      className="accent-btn px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Send
                    </button>
                  </div>
                </div>

                <div className="robi-card-alt p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 accent-text">
                      <Zap className="w-3.5 h-3.5" /> Give XP
                    </span>
                    <div className="flex gap-1">
                      {[100, 500, 1000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleRunUserAction(selectedUser, 'xp', amt, `Owner granted +${amt} XP`)}
                          className="px-2 py-0.5 rounded text-[10px] font-mono-num font-bold cursor-pointer accent-tint-box disabled:opacity-50"
                          style={{ color: 'var(--accent-solid)' }}
                        >
                          +{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      value={customXp}
                      onChange={(e) => setCustomXp(e.target.value)}
                      className="robi-input flex-1 h-9 px-2.5 text-xs font-mono-num"
                      aria-label="Custom XP amount"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => {
                        const amt = parseAmount(customXp, 500);
                        handleRunUserAction(selectedUser, 'xp', amt, `Owner granted +${amt} XP`);
                      }}
                      className="accent-btn px-3 h-9 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Send
                    </button>
                  </div>
                </div>
              </div>

              {/* Quests, Inventory & Season Controls */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'grant_quest', 1, 'Owner granted Cap-Break Quest')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  Grant Cap-Break Quest
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'force_break_cap', 1, 'Owner broke Level 100 Cap')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50 text-amber-400 bg-amber-500/10 border border-amber-500/30"
                >
                  Force Break Lv.100
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'reset_quest', 0, 'Owner reset Secret Quest')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  Reset Quest
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'shield', 1, 'Owner granted +1 Freeze Shield')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  +1 Freeze Shield
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'rest_pass', 1, 'Owner granted +1 Rest Pass')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  +1 Rest Pass
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'elixir_24h', 1, 'Owner granted 24h 2x XP Elixir')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  +24h 2x XP Elixir
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'confetti', 1, 'Owner unlocked Confetti FX')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  Unlock Confetti FX
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'clear_pushups', 0, 'Owner cleared pushups owed')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50 text-emerald-400 bg-emerald-500/10 border border-emerald-500/30"
                >
                  Clear Pushups Owed
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'penalty', 1, 'Owner applied missed-day penalty')}
                  className="px-3 py-2 rounded-xl text-[11px] font-semibold text-left press-scale cursor-pointer disabled:opacity-50 text-rose-400 bg-rose-500/10 border border-rose-500/30"
                >
                  Apply Penalty
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunUserAction(selectedUser, 'archive_year', 1, 'Owner archived & reset season')}
                  className="col-span-2 sm:col-span-3 px-3 py-2 rounded-xl text-[11px] font-semibold text-center press-scale cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }}
                >
                  Archive &amp; Rollover Season Year
                </button>
              </div>
            </div>

            {/* Deep Data Inspector Tabs */}
            <div className="pt-2 border-t space-y-4" style={{ borderColor: 'var(--border-subtle)' }}>
              {loadingDetail ? (
                <div className="py-8 text-center">
                  <Loader2 className="w-5 h-5 animate-spin accent-text mx-auto" />
                </div>
              ) : !selectedWs || !selectedMetrics ? (
                <div className="robi-card-alt p-6 text-center space-y-1.5">
                  <p className="text-xs font-semibold">No cloud workspace synced yet</p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Once this user signs in and creates or updates any habit/goal, their full habits, goals, schedule, vitals, and inventory will appear here live.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'habits', label: `Habits (${selectedWs.habits.length})`, Icon: Target },
                        { id: 'goals', label: `Goals & Logs (${selectedMetrics.totalMissions})`, Icon: CheckCircle2 },
                        { id: 'schedule', label: `Schedule (${selectedWs.schedule.length})`, Icon: CalendarClock },
                        { id: 'rpg', label: 'RPG & Shop', Icon: Award },
                        { id: 'seasons', label: 'Seasons & Feed', Icon: Archive },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const active = inspectorTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setInspectorTab(id)}
                          className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            active ? 'accent-tint-box' : ''
                          }`}
                          style={
                            active
                              ? { color: 'var(--accent-solid)' }
                              : { backgroundColor: 'var(--bg-surface-alt)', color: 'var(--text-secondary)' }
                          }
                        >
                          <Icon className="w-3 h-3" />
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB: Habits */}
                  {inspectorTab === 'habits' && (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {selectedWs.habits.length === 0 ? (
                        <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                          No habits created yet.
                        </p>
                      ) : (
                        selectedWs.habits.map((h) => {
                          const streak = getHabitStreak(selectedWs, h.id, today);
                          return (
                            <div key={h.id} className="robi-card-alt p-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-semibold truncate">{h.title}</span>
                                  <span
                                    className={`text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded font-bold ${
                                      h.type === 'main' ? 'accent-tint-box' : ''
                                    }`}
                                    style={
                                      h.type === 'main'
                                        ? { color: 'var(--accent-solid)' }
                                        : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }
                                    }
                                  >
                                    {h.type}
                                  </span>
                                  {h.restEligible && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-400">
                                      <Moon className="w-2.5 h-2.5" /> rest
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                  Added {h.createdAt} · {streak}d streak
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                {rolling7.map((d) => {
                                  const st = selectedWs.logs[d]?.habits?.[h.id];
                                  return (
                                    <span
                                      key={d}
                                      title={`${d}: ${st ?? 'missed'}`}
                                      className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold"
                                      style={{
                                        backgroundColor:
                                          st === 'done'
                                            ? 'var(--accent-solid)'
                                            : st === 'rest'
                                            ? 'rgba(56,189,248,0.28)'
                                            : 'var(--bg-surface)',
                                        color: st === 'done' ? 'var(--accent-fg)' : 'var(--text-muted)',
                                        border: '1px solid var(--border-subtle)',
                                      }}
                                    >
                                      {st === 'done' ? '✓' : st === 'rest' ? '☾' : '·'}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* TAB: Goals & Daily Logs */}
                  {inspectorTab === 'goals' && (
                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                      {selectedMetrics.recentDates.length === 0 ? (
                        <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                          No daily logs or goals recorded yet.
                        </p>
                      ) : (
                        selectedMetrics.recentDates.map((dateStr) => {
                          const l = selectedWs.logs[dateStr];
                          return (
                            <div key={dateStr} className="robi-card-alt p-3 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-mono-num font-bold">{dateStr}</span>
                                <span className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                                  💧 {l.vitals.waterMl}ml · 📖 {l.vitals.readingPages}pg · 😴 {l.vitals.sleepHours ?? '—'}h · 🍽 {l.vitals.dietQuality ?? '—'}/5 · 😊 {l.checkIn.mood ?? '—'}/5 · ⚡ {l.checkIn.energy ?? '—'}/5 · ⏱ {l.focusMinutes}m
                                </span>
                              </div>
                              {l.missions.length > 0 && (
                                <div className="space-y-1">
                                  {l.missions.map((m) => (
                                    <div key={m.id} className="flex items-center gap-2 text-xs">
                                      {m.done ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      ) : (
                                        <Circle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                                      )}
                                      <span className={m.done ? 'line-through opacity-60' : ''}>{m.title}</span>
                                      <span className="text-[10px] font-mono-num px-1.5 rounded bg-black/15" style={{ color: 'var(--text-muted)' }}>
                                        {m.priority}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {l.checkIn.note && (
                                <div className="text-[11px] italic" style={{ color: 'var(--text-secondary)' }}>
                                  Check-in: &ldquo;{l.checkIn.note}&rdquo;
                                </div>
                              )}
                              {l.brainDump && (
                                <div className="text-[11px] whitespace-pre-wrap pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                                  {l.brainDump}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* TAB: Schedule */}
                  {inspectorTab === 'schedule' && (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {selectedWs.schedule.length === 0 ? (
                        <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                          No schedule blocks added yet.
                        </p>
                      ) : (
                        selectedWs.schedule
                          .slice()
                          .sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime))
                          .map((tb) => (
                            <div key={tb.id} className="robi-card-alt px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tb.color }} />
                                <span className="font-mono-num text-[10px] w-8 shrink-0" style={{ color: 'var(--text-muted)' }}>
                                  {WEEKDAYS_SHORT[tb.day] ?? 'Day'}
                                </span>
                                <span className="font-mono-num text-[11px] shrink-0" style={{ color: 'var(--text-secondary)' }}>
                                  {tb.startTime}–{tb.endTime}
                                </span>
                                <span className={`truncate font-semibold ${tb.done ? 'line-through opacity-60' : ''}`}>
                                  {tb.title}
                                </span>
                              </div>
                              {tb.done && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            </div>
                          ))
                      )}
                    </div>
                  )}

                  {/* TAB: RPG & Inventory */}
                  {inspectorTab === 'rpg' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num">
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Level</div>
                          <div className="font-bold accent-text text-sm mt-0.5">
                            Lv.{selectedMetrics.levelInfo.level}
                            {selectedMetrics.levelInfo.capBroken ? ' ✦' : ` / ${STANDARD_MAX_LEVEL}`}
                          </div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Total XP</div>
                          <div className="font-bold text-sm mt-0.5">{selectedWs.rpg.xp}</div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Spendable XP</div>
                          <div className="font-bold text-sm mt-0.5">{selectedWs.rpg.spendableXp}</div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Gems</div>
                          <div className="font-bold text-amber-500 text-sm mt-0.5">{selectedWs.rpg.gems}</div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Year Mult</div>
                          <div className="font-bold text-sm mt-0.5">{selectedWs.rpg.pastYearMultiplier.toFixed(2)}x</div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Pushups Owed</div>
                          <div className="font-bold text-rose-400 text-sm mt-0.5">{selectedWs.rpg.pushupsOwed}</div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Shields / Passes</div>
                          <div className="font-bold text-sm mt-0.5">
                            {selectedWs.rpg.inventory.shields} / {selectedWs.rpg.inventory.restPasses}
                          </div>
                        </div>
                        <div className="robi-card-alt p-2.5">
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Streak</div>
                          <div className="font-bold text-amber-400 text-sm mt-0.5 inline-flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5" />
                            {selectedMetrics.yearStats.currentStreak}d
                          </div>
                        </div>
                      </div>

                      <div className="robi-card-alt p-3 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">Secret Cap-Break Quest</span>
                          <span className="font-mono-num text-[11px] font-bold text-amber-400">
                            {selectedWs.rpg.secretQuest.completed
                              ? 'Ascended (Complete)'
                              : selectedWs.rpg.secretQuest.unlocked
                              ? `Trial Active (${selectedWs.rpg.secretQuest.progressDays}/${ASCENSION_DAYS_REQUIRED}d)`
                              : 'Locked'}
                          </span>
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          Title: {selectedWs.rpg.inventory.equippedTitle ? TITLE_MAP[selectedWs.rpg.inventory.equippedTitle] ?? selectedWs.rpg.inventory.equippedTitle : 'None'} · Aura: {selectedWs.rpg.inventory.equippedAura ? AURA_MAP[selectedWs.rpg.inventory.equippedAura] ?? selectedWs.rpg.inventory.equippedAura : 'Default'} · Elixir: {selectedMetrics.elixirActive ? 'Active' : 'Inactive'} · Confetti: {selectedWs.rpg.inventory.confettiUnlocked ? 'Unlocked' : 'Locked'}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Goals completed: {selectedMetrics.completedMissions}/{selectedMetrics.totalMissions} · Checked days ({selectedWs.currentYear}): {selectedMetrics.yearStats.checkedDays} · Sample data: {selectedWs.isSampleData ? 'Yes' : 'No'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: Seasons, Obsidian & Feed */}
                  {inspectorTab === 'seasons' && (
                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                      <div className="robi-card-alt p-3 text-xs space-y-1">
                        <div className="font-semibold flex items-center gap-1.5">
                          <NotebookPen className="w-3.5 h-3.5 accent-text" />
                          Obsidian Vault Config
                        </div>
                        <div className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          Vault: {selectedWs.obsidian.vaultName} · Folder: {selectedWs.obsidian.dailyFolder} · Tags: {selectedWs.obsidian.customTags}
                        </div>
                      </div>

                      {selectedWs.archives.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            Archived Seasons
                          </div>
                          {selectedWs.archives.map((arch) => (
                            <div key={arch.year} className="robi-card-alt px-3 py-2 flex items-center justify-between text-xs font-mono-num">
                              <span className="font-bold">{arch.year}</span>
                              <span>Lv.{arch.finalLevel}{arch.capBroken ? ' ✦' : ''} · {arch.checkedDays}/{arch.totalDays}d · {arch.earnedMultiplier.toFixed(2)}x</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Recent Activity Feed
                        </div>
                        {selectedWs.feed.length === 0 ? (
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>No activity logged yet.</p>
                        ) : (
                          selectedWs.feed.slice(0, 12).map((entry) => (
                            <div key={entry.id} className="robi-card-alt px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate">{entry.text}</span>
                              <span className="font-mono-num shrink-0" style={{ color: 'var(--text-muted)' }}>
                                {entry.delta ? `${entry.delta} · ` : ''}{formatFeedTime(entry.timestamp)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
