import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { Check, GripHorizontal, RotateCcw } from 'lucide-react';
import { MOTION_SPRINGS } from '../../config/motionConfig';
import { useAppReducedMotion } from './MotionPrimitives';

export interface ChipItem {
  id: string;
  label: string;
}

interface DraggableChipGroupProps {
  items: ChipItem[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  mode?: 'multi-drop' | 'single-filter';
  dropZoneTitle: string;
  dropZoneHint: string;
  poolTitle?: string;
  resetLabel: string;
  emptyDropText: string;
  idPrefix?: string;
  showCheckboxes?: boolean;
  checkboxLegend?: string;
}

/**
 * Functional, accessible drag-and-snap chip group.
 * - Uniform grid slots accommodating long Telugu and Hindi text without clipping.
 * - Spring snap on release with lift & shadow during drag.
 * - Mobile-scroll safe: drag activates ONLY on the chip button (`touch-none` only when dragging).
 * - Full keyboard navigation: Tab, Arrow keys, Enter/Space to toggle into/out of the drop zone.
 */
export function DraggableChipGroup({
  items,
  selectedIds,
  onChange,
  mode = 'multi-drop',
  dropZoneTitle,
  dropZoneHint,
  poolTitle,
  resetLabel,
  emptyDropText,
  idPrefix = 'chip-group',
  showCheckboxes = false,
  checkboxLegend,
}: DraggableChipGroupProps) {
  const { shouldReduceMotion } = useAppReducedMotion();
  const dropZoneRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isOverDrop, setIsOverDrop] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = useMemo(
    () => items.filter((item) => selectedSet.has(item.id)),
    [items, selectedSet]
  );

  const toggleItem = (id: string) => {
    if (mode === 'single-filter') {
      if (selectedSet.has(id)) {
        onChange([]);
      } else {
        onChange([id]);
      }
      return;
    }

    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const handleReset = () => {
    onChange([]);
  };

  const isPointInsideDropZone = (clientX: number, clientY: number) => {
    const el = dropZoneRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const pad = 16;
    return (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    );
  };

  const handleChipKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number, id: string) => {
    const total = items.length;
    if (total === 0) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      const nextItem = items[(index + 1) % total];
      chipRefs.current[nextItem.id]?.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      const prevItem = items[(index - 1 + total) % total];
      chipRefs.current[prevItem.id]?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleItem(id);
    }
  };

  const spring = shouldReduceMotion ? { duration: 0 } : MOTION_SPRINGS.snap;

  return (
    <div className="space-y-3">
      {/* Header & Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {poolTitle ? (
          <p className="text-xs font-semibold text-[#0B2545]">{poolTitle}</p>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={handleReset}
          disabled={selectedIds.length === 0}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E] disabled:opacity-45 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{resetLabel}</span>
        </button>
      </div>

      {/* Drop Zone ("I need" or "Active Category Filter") */}
      <div
        ref={dropZoneRef}
        role="region"
        aria-label={dropZoneTitle}
        aria-live="polite"
        className={`rounded-lg border-2 border-dashed p-3.5 transition-colors ${
          isOverDrop
            ? 'border-[#13A89E] bg-[#ECFAF8]'
            : selectedItems.length > 0
            ? 'border-[#0B2545]/35 bg-[#F4F6F8]'
            : 'border-slate-300 bg-[#F4F6F8]/70'
        }`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-bold text-[#0B2545]">{dropZoneTitle}</span>
          <span className="text-[11px] text-slate-500">{dropZoneHint}</span>
        </div>

        <div className="mt-2.5 flex min-h-[46px] flex-wrap items-center gap-2">
          {selectedItems.length === 0 ? (
            <p className="text-xs text-slate-500">{emptyDropText}</p>
          ) : (
            selectedItems.map((item) => (
              <motion.button
                key={`selected-${item.id}`}
                type="button"
                layout={!shouldReduceMotion}
                transition={spring}
                onClick={() => toggleItem(item.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#0B2545] bg-[#0B2545] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#13315C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E] focus-visible:ring-offset-1"
              >
                <Check className="h-3.5 w-3.5 text-[#13A89E] shrink-0" aria-hidden="true" />
                <span className="leading-snug text-left">{item.label}</span>
              </motion.button>
            ))
          )}
        </div>
      </div>

      {/* Uniform Aligned Draggable Chip Grid */}
      <div
        role="group"
        aria-label={poolTitle || dropZoneTitle}
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4"
      >
        {items.map((item, idx) => {
          const isSelected = selectedSet.has(item.id);
          const isDragging = draggingId === item.id;

          return (
            <motion.button
              key={item.id}
              ref={(el) => {
                chipRefs.current[item.id] = el;
              }}
              id={`${idPrefix}-${item.id}`}
              type="button"
              layout={!shouldReduceMotion}
              drag={!shouldReduceMotion}
              dragSnapToOrigin
              dragElastic={0.18}
              dragMomentum={false}
              transition={spring}
              whileDrag={{
                scale: 1.05,
                y: -4,
                zIndex: 40,
                boxShadow: '0 12px 24px -6px rgba(11, 37, 69, 0.25)',
              }}
              onDragStart={() => setDraggingId(item.id)}
              onDrag={(_e, info) => {
                setIsOverDrop(isPointInsideDropZone(info.point.x, info.point.y));
              }}
              onDragEnd={(_e, info) => {
                const droppedIn = isPointInsideDropZone(info.point.x, info.point.y);
                setDraggingId(null);
                setIsOverDrop(false);
                if (droppedIn) {
                  if (mode === 'single-filter') {
                    onChange([item.id]);
                  } else if (!selectedSet.has(item.id)) {
                    onChange([...selectedIds, item.id]);
                  }
                }
              }}
              onClick={() => {
                if (!isDragging) toggleItem(item.id);
              }}
              onKeyDown={(e) => handleChipKeyDown(e, idx, item.id)}
              aria-pressed={isSelected}
              className={`relative flex min-h-[48px] w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs font-semibold leading-snug transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13A89E] focus-visible:ring-offset-1 ${
                isSelected
                  ? 'border-[#13A89E] bg-[#ECFAF8] text-[#0A625C]'
                  : 'border-slate-300 bg-white text-[#0B2545] hover:border-[#13A89E] hover:bg-slate-50'
              } ${isDragging ? 'cursor-grabbing touch-none' : 'cursor-grab touch-manipulation'}`}
            >
              <span className="flex-1 break-words">{item.label}</span>
              <span className="shrink-0 text-slate-400" aria-hidden="true">
                {isSelected ? (
                  <Check className="h-3.5 w-3.5 text-[#0E857D]" />
                ) : (
                  <GripHorizontal className="h-3.5 w-3.5" />
                )}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Equivalent Accessible Checkbox Alternative (Always available alongside chips) */}
      {showCheckboxes ? (
        <fieldset className="rounded-md border border-slate-200 bg-white p-3">
          {checkboxLegend ? (
            <legend className="px-1 text-[11px] font-semibold text-slate-600">
              {checkboxLegend}
            </legend>
          ) : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => {
              const checked = selectedSet.has(item.id);
              return (
                <label
                  key={`cb-${item.id}`}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-[#0B2545] hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(item.id)}
                    className="h-4 w-4 rounded border-slate-400 text-[#0E857D] focus:ring-[#13A89E]"
                  />
                  <span className="leading-snug">{item.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
