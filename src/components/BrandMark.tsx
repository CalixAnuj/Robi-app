import React from 'react';

interface BrandMarkProps {
  auraId: string | null;
  ascended: boolean;
  size?: number;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ auraId, ascended, size = 38 }) => {
  const effectiveAura = ascended ? 'aura_ascended' : auraId;

  const ringGradient =
    effectiveAura === 'aura_ascended'
      ? 'conic-gradient(from 0deg, #fbbf24, #a855f7, #38bdf8, #fbbf24)'
      : effectiveAura === 'aura_solar_gold'
      ? 'conic-gradient(from 0deg, #f59e0b, #fde047, #ea580c, #f59e0b)'
      : effectiveAura === 'aura_void_prism'
      ? 'conic-gradient(from 0deg, #a855f7, #06b6d4, #ec4899, #a855f7)'
      : effectiveAura === 'aura_neon_pulse'
      ? 'conic-gradient(from 0deg, var(--accent-solid), #38bdf8, var(--accent-solid), #818cf8, var(--accent-solid))'
      : 'conic-gradient(from 0deg, var(--accent-solid), transparent 35%, var(--accent-glow) 65%, var(--accent-solid))';

  const glowColor =
    effectiveAura === 'aura_ascended'
      ? 'rgba(251, 191, 36, 0.55)'
      : effectiveAura === 'aura_solar_gold'
      ? 'rgba(245, 158, 11, 0.5)'
      : effectiveAura === 'aura_void_prism'
      ? 'rgba(168, 85, 247, 0.52)'
      : 'var(--accent-glow)';

  const pad = effectiveAura ? 3 : 2;
  const innerSize = size - pad * 2;

  return (
    <span
      className="relative inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 ${effectiveAura ? 18 : 11}px ${glowColor}`,
      }}
      aria-hidden="true"
    >
      {/* Animated conic orbital halo */}
      <span
        className="absolute inset-0 rounded-full robi-orb-spin"
        style={{
          background: ringGradient,
          animationDuration: effectiveAura === 'aura_ascended' ? '4.5s' : effectiveAura ? '6s' : '10s',
        }}
      />
      {/* Crisp inner rounded emblem */}
      <span
        className="relative rounded-full flex items-center justify-center overflow-hidden"
        style={{
          width: innerSize,
          height: innerSize,
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <svg viewBox="0 0 28 28" className="w-[70%] h-[70%]" fill="none">
          <circle cx="14" cy="14" r="9" stroke="var(--accent-solid)" strokeWidth="2.2" strokeOpacity="0.35" />
          <path
            d="M14 5a9 9 0 0 1 9 9"
            stroke="var(--accent-solid)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="14" cy="14" r="3.4" fill="var(--accent-solid)" />
        </svg>
      </span>
    </span>
  );
};
