import React from 'react';
import { Check, Gem, Gift, Moon, Shield, Sparkles, Zap } from 'lucide-react';
import { AURA_MAP, SHOP_CATALOG, TITLE_MAP } from '../../lib/constants';
import { isElixirActive } from '../../lib/engine';
import type { AppState, ShopCatalogItem } from '../../lib/types';

interface ShopViewProps {
  state: AppState;
  lastChestResult: string | null;
  onPurchase: (itemId: string) => void;
  onEquipTitle: (id: string | null) => void;
  onEquipAura: (id: string | null) => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  state,
  lastChestResult,
  onPurchase,
  onEquipTitle,
  onEquipAura,
}) => {
  const { inventory } = state.rpg;
  const elixirActive = isElixirActive(state);
  const elixirHoursLeft =
    elixirActive && inventory.elixirExpiresAt
      ? Math.max(1, Math.ceil((inventory.elixirExpiresAt - Date.now()) / 3600000))
      : 0;

  const isOwned = (item: ShopCatalogItem) => {
    if (item.category === 'fx') return inventory.confettiUnlocked;
    if (item.category === 'title') return inventory.ownedTitles.includes(item.id);
    if (item.category === 'aura') return inventory.ownedAuras.includes(item.id);
    return false;
  };

  const canAfford = (item: ShopCatalogItem) =>
    item.currency === 'gems' ? state.rpg.gems >= item.cost : state.rpg.spendableXp >= item.cost;

  const iconFor = (item: ShopCatalogItem) => {
    if (item.id === 'streak_freeze_shield') return Shield;
    if (item.id === 'xp_elixir_24h') return Zap;
    if (item.id === 'mystery_lucky_chest') return Gift;
    if (item.id === 'rest_pass') return Moon;
    return Sparkles;
  };

  return (
    <div className="space-y-5 robi-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Rewards Shop</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Spend earned Gems and XP on shields, boosts, lucky chests, titles, and orbital auras.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="robi-card px-3.5 py-2 flex items-center gap-1.5 text-sm font-mono-num font-bold text-amber-500">
            <Gem className="w-4 h-4" />
            {state.rpg.gems} Gems
          </div>
          <div className="robi-card px-3.5 py-2 flex items-center gap-1.5 text-sm font-mono-num font-bold accent-text">
            <Zap className="w-4 h-4" />
            {state.rpg.spendableXp} XP
          </div>
        </div>
      </div>

      {lastChestResult && (
        <div className="rounded-2xl p-4 accent-tint-box text-sm font-medium flex items-center gap-2.5">
          <Gift className="w-5 h-5 accent-text shrink-0" />
          <span>{lastChestResult}</span>
        </div>
      )}

      {/* Inventory & Active Loadout */}
      <section className="robi-card p-5 space-y-4">
        <h2 className="font-display text-base font-bold">Inventory & Active Loadout</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="robi-card-alt p-3">
            <div style={{ color: 'var(--text-muted)' }}>Freeze Shields</div>
            <div className="font-mono-num text-xl font-bold mt-1">{inventory.shields}</div>
          </div>
          <div className="robi-card-alt p-3">
            <div style={{ color: 'var(--text-muted)' }}>Rest Passes</div>
            <div className="font-mono-num text-xl font-bold mt-1">{inventory.restPasses}</div>
          </div>
          <div className="robi-card-alt p-3">
            <div style={{ color: 'var(--text-muted)' }}>2x XP Elixir</div>
            <div className="font-mono-num text-base font-bold mt-1.5 text-emerald-400">
              {elixirActive ? `${elixirHoursLeft}h left` : 'Inactive'}
            </div>
          </div>
          <div className="robi-card-alt p-3">
            <div style={{ color: 'var(--text-muted)' }}>Confetti FX</div>
            <div className="font-mono-num text-base font-bold mt-1.5">
              {inventory.confettiUnlocked ? 'Unlocked' : 'Locked'}
            </div>
          </div>
        </div>

        {(inventory.ownedTitles.length > 0 || inventory.ownedAuras.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="space-y-2">
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Equipped Title</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onEquipTitle(null)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    !inventory.equippedTitle ? 'accent-tint-box' : ''
                  }`}
                  style={
                    inventory.equippedTitle
                      ? { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                      : { color: 'var(--accent-solid)' }
                  }
                >
                  None
                </button>
                {inventory.ownedTitles.map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onEquipTitle(inventory.equippedTitle === tid ? null : tid)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      inventory.equippedTitle === tid ? 'accent-tint-box' : ''
                    }`}
                    style={
                      inventory.equippedTitle === tid
                        ? { color: 'var(--accent-solid)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                    }
                  >
                    {TITLE_MAP[tid] ?? tid}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Equipped Aura</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onEquipAura(null)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    !inventory.equippedAura ? 'accent-tint-box' : ''
                  }`}
                  style={
                    inventory.equippedAura
                      ? { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                      : { color: 'var(--accent-solid)' }
                  }
                >
                  Default Ring
                </button>
                {inventory.ownedAuras.map((aid) => (
                  <button
                    key={aid}
                    type="button"
                    onClick={() => onEquipAura(inventory.equippedAura === aid ? null : aid)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      inventory.equippedAura === aid ? 'accent-tint-box' : ''
                    }`}
                    style={
                      inventory.equippedAura === aid
                        ? { color: 'var(--accent-solid)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                    }
                  >
                    {AURA_MAP[aid] ?? aid}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SHOP_CATALOG.map((item) => {
          const Icon = iconFor(item);
          const owned = isOwned(item);
          const affordable = canAfford(item);
          const equipped =
            (item.category === 'title' && inventory.equippedTitle === item.id) ||
            (item.category === 'aura' && inventory.equippedAura === item.id);

          return (
            <article key={item.id} className="robi-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl accent-tint-box flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 accent-text" />
                  </div>
                  <span className="text-[11px] font-mono-num uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                    {item.category}
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-base font-bold">{item.name}</h3>
                  <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className={`font-mono-num text-sm font-bold ${item.currency === 'gems' ? 'text-amber-500' : 'accent-text'}`}>
                  {item.cost} {item.currency === 'gems' ? 'Gems' : 'XP'}
                </span>

                {owned && (item.category === 'title' || item.category === 'aura') ? (
                  <button
                    type="button"
                    onClick={() =>
                      item.category === 'title'
                        ? onEquipTitle(equipped ? null : item.id)
                        : onEquipAura(equipped ? null : item.id)
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold press-scale cursor-pointer ${
                      equipped ? 'accent-tint-box' : ''
                    }`}
                    style={
                      equipped
                        ? { color: 'var(--accent-solid)' }
                        : { backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)' }
                    }
                  >
                    {equipped ? 'Unequip' : 'Equip'}
                  </button>
                ) : owned ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                    <Check className="w-4 h-4" /> Owned
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onPurchase(item.id)}
                    className="accent-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {item.id === 'mystery_lucky_chest' ? 'Open Chest' : 'Buy'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
