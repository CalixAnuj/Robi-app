import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { SCHEDULE_COLOR_TAGS, WEEKDAYS_SHORT } from '../../lib/constants';
import type { AppState, TimeBlock } from '../../lib/types';

interface ScheduleViewProps {
  state: AppState;
  onAddBlock: (block: Omit<TimeBlock, 'id' | 'done'>) => void;
  onToggleBlock: (id: string) => void;
  onDeleteBlock: (id: string) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  state,
  onAddBlock,
  onToggleBlock,
  onDeleteBlock,
}) => {
  const [day, setDay] = useState(0);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [title, setTitle] = useState('');
  const [color, setColor] = useState(SCHEDULE_COLOR_TAGS[0].hex);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a block title.');
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }
    setError('');
    onAddBlock({ day, startTime, endTime, title: trimmed, color });
    setTitle('');
  };

  return (
    <div className="space-y-5 robi-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Weekly Schedule</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Plan focused time blocks across Monday to Sunday. Click a block to mark it done.
          </p>
        </div>
        <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
          {state.schedule.filter((b) => b.done).length}/{state.schedule.length} completed
        </span>
      </div>

      {/* Add Time Block Form */}
      <form onSubmit={handleSubmit} className="robi-card p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
          <div className="col-span-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Day</label>
            <select
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              className="robi-input w-full h-10 px-2.5 text-xs"
            >
              {WEEKDAYS_SHORT.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
          </div>
          <div className="col-span-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Start</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="robi-input w-full h-10 px-2.5 text-xs font-mono-num"
            />
          </div>
          <div className="col-span-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>End</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="robi-input w-full h-10 px-2.5 text-xs font-mono-num"
            />
          </div>
          <div className="col-span-2 sm:col-span-4">
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Deep Work, Zone 2 Run"
              className="robi-input w-full h-10 px-3 text-xs"
            />
          </div>
          <div className="col-span-2 sm:col-span-2">
            <button
              type="submit"
              className="accent-btn w-full h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Block
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>Color Tag:</span>
            {SCHEDULE_COLOR_TAGS.map((tag) => (
              <button
                key={tag.hex}
                type="button"
                onClick={() => setColor(tag.hex)}
                className="w-6 h-6 rounded-full cursor-pointer press-scale"
                style={{
                  backgroundColor: tag.hex,
                  outline: color === tag.hex ? `2px solid var(--text-primary)` : 'none',
                  outlineOffset: 2,
                }}
                aria-label={`Select color ${tag.name}`}
              />
            ))}
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
        </div>
      </form>

      {/* 7-Column Planner Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
        {WEEKDAYS_SHORT.map((label, dayIdx) => {
          const blocks = state.schedule
            .filter((b) => b.day === dayIdx)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));

          return (
            <section key={label} className="robi-card p-3 flex flex-col gap-2.5 min-h-[200px]">
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h2 className="font-display text-sm font-bold">{label}</h2>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {blocks.length}
                </span>
              </div>
              {blocks.length === 0 ? (
                <p className="text-[11px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  Open
                </p>
              ) : (
                <div className="space-y-2">
                  {blocks.map((block) => (
                    <div
                      key={block.id}
                      className="rounded-xl p-2.5 space-y-1.5 transition-opacity"
                      style={{
                        backgroundColor: `${block.color}1a`,
                        border: `1px solid ${block.color}55`,
                        opacity: block.done ? 0.65 : 1,
                      }}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleBlock(block.id)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="font-mono-num text-[10px] font-semibold" style={{ color: block.color }}>
                            {block.startTime}–{block.endTime}
                          </div>
                          <div className={`text-xs font-semibold leading-snug mt-0.5 ${block.done ? 'line-through' : ''}`}>
                            {block.title}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBlock(block.id)}
                          className="w-6 h-6 rounded-md flex items-center justify-center opacity-50 hover:opacity-100 hover:text-rose-400 cursor-pointer shrink-0"
                          aria-label={`Delete ${block.title}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      {block.done && (
                        <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                          <Check className="w-3 h-3" /> Completed
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
