import React, { useState } from 'react';
import type { LifeWheelCategoryId, LifeWheelCategoryScore } from '../lib/types';

interface RadarChartProps {
  categories: LifeWheelCategoryScore[];
  size?: number;
  compact?: boolean;
  onSelectCategory?: (id: LifeWheelCategoryId) => void;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  categories,
  size = 300,
  compact = false,
  onSelectCategory,
}) => {
  const [hovered, setHovered] = useState<LifeWheelCategoryId | null>(null);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = compact ? size * 0.33 : size * 0.34;
  const count = categories.length;

  const pointFor = (idx: number, value: number, extraR = 0) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * maxR + extraR;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r, angle };
  };

  const polygonPath = (values: number[]) =>
    values
      .map((v, i) => {
        const pt = pointFor(i, v);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const rings = [25, 50, 75, 100];
  const currentPoints = polygonPath(categories.map((c) => c.score));
  const prevPoints = polygonPath(categories.map((c) => c.prevScore));

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-full h-auto max-w-full select-none"
      role="img"
      aria-label="Dynamic Life Wheel radar chart"
    >
      {/* Grid rings */}
      {rings.map((ring) => (
        <polygon
          key={ring}
          points={polygonPath(categories.map(() => ring))}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={ring === 100 ? 1.2 : 1}
        />
      ))}

      {/* Axis spokes */}
      {categories.map((c, i) => {
        const outer = pointFor(i, 100);
        return (
          <line
            key={c.id}
            x1={cx}
            y1={cy}
            x2={outer.x}
            y2={outer.y}
            stroke="var(--border-subtle)"
            strokeWidth={1}
          />
        );
      })}

      {/* Clickable sector slices */}
      {categories.map((c, i) => {
        const p1 = pointFor(i, 100);
        const angleStep = (Math.PI * 2) / count;
        const aStart = (Math.PI * 2 * i) / count - Math.PI / 2 - angleStep / 2;
        const aEnd = aStart + angleStep;
        const x1 = cx + Math.cos(aStart) * maxR;
        const y1 = cy + Math.sin(aStart) * maxR;
        const x2 = cx + Math.cos(aEnd) * maxR;
        const y2 = cy + Math.sin(aEnd) * maxR;
        const isHot = hovered === c.id;
        return (
          <path
            key={`slice_${c.id}`}
            d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${maxR} ${maxR} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
            fill={isHot ? 'var(--accent-tint)' : 'transparent'}
            className="cursor-pointer transition-colors duration-150"
            onMouseEnter={() => setHovered(c.id)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => onSelectCategory?.(c.id)}
            aria-label={`Inspect ${c.label}: ${c.score}%`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectCategory?.(c.id);
              }
            }}
            data-anchor-x={p1.x}
          />
        );
      })}

      {/* Previous window dashed polygon */}
      <polygon
        points={prevPoints}
        fill="none"
        stroke="var(--text-muted)"
        strokeWidth={1.25}
        strokeDasharray="4 4"
        opacity={0.55}
        className="pointer-events-none"
      />

      {/* Current active polygon */}
      <polygon
        points={currentPoints}
        fill="var(--accent-tint)"
        stroke="var(--accent-solid)"
        strokeWidth={2.2}
        strokeLinejoin="round"
        className="pointer-events-none"
        style={{ transition: 'all 360ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      />

      {/* Vertices */}
      {categories.map((c, i) => {
        const pt = pointFor(i, c.score);
        const isHot = hovered === c.id;
        return (
          <circle
            key={`dot_${c.id}`}
            cx={pt.x}
            cy={pt.y}
            r={isHot ? 5.5 : compact ? 3.5 : 4.2}
            fill="var(--accent-solid)"
            stroke="var(--bg-surface)"
            strokeWidth={2}
            className="pointer-events-none transition-all duration-150"
          />
        );
      })}

      {/* Labels */}
      {categories.map((c, i) => {
        const labelR = compact ? 22 : 28;
        const pt = pointFor(i, 100, labelR);
        const textAnchor =
          Math.abs(Math.cos(pt.angle)) < 0.25 ? 'middle' : Math.cos(pt.angle) > 0 ? 'start' : 'end';
        const isHot = hovered === c.id;
        return (
          <g
            key={`lbl_${c.id}`}
            className="cursor-pointer"
            onMouseEnter={() => setHovered(c.id)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => onSelectCategory?.(c.id)}
          >
            <text
              x={pt.x}
              y={pt.y - (compact ? 2 : 3)}
              textAnchor={textAnchor}
              dominantBaseline="middle"
              fill={isHot ? 'var(--accent-solid)' : 'var(--text-secondary)'}
              fontSize={compact ? 10 : 11.5}
              fontWeight={600}
              className="transition-colors duration-150"
            >
              {compact ? c.shortLabel : c.shortLabel}
            </text>
            <text
              x={pt.x}
              y={pt.y + (compact ? 10 : 12)}
              textAnchor={textAnchor}
              dominantBaseline="middle"
              fill="var(--text-primary)"
              fontSize={compact ? 10 : 11.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight={600}
            >
              {c.score}%
            </text>
          </g>
        );
      })}
    </svg>
  );
};
