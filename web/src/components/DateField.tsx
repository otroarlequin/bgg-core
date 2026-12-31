import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  DATE_RANGE_PRESETS,
  MONTH_NAMES,
  WEEKDAY_LABELS,
  clampIso,
  formatDisplayDate,
  isoToday,
  matchRangePreset,
  monthCells,
  parseIsoLocal,
  parseUserDate,
  rangeForPreset,
} from "../dates";

const POPOVER_WIDTH = 292;
const POPOVER_HEIGHT = 348;

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      {dir === "left" ? (
        <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function yearOptions(centerYear: number, min?: string, max?: string): number[] {
  const minYear = min ? Number(min.slice(0, 4)) : Math.min(1990, centerYear);
  const maxYear = max ? Number(max.slice(0, 4)) : Math.max(centerYear + 1, new Date().getFullYear() + 1);
  const start = Math.min(minYear, centerYear);
  const end = Math.max(maxYear, centerYear);
  const years: number[] = [];
  for (let year = start; year <= end; year++) years.push(year);
  return years;
}

function DateCalendarPopover({
  value,
  min,
  max,
  style,
  popoverRef,
  onSelect,
  onClose,
}: {
  value: string;
  min?: string;
  max?: string;
  style: CSSProperties;
  popoverRef: RefObject<HTMLDivElement | null>;
  onSelect: (iso: string) => void;
  onClose: () => void;
}) {
  const today = isoToday();
  const initial = parseIsoLocal(value) ?? parseIsoLocal(today) ?? new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const cells = monthCells(viewYear, viewMonth);
  const years = yearOptions(viewYear, min, max);

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function dayDisabled(iso: string): boolean {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  }

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Selector de fecha"
      style={style}
      className="rounded-xl border border-border bg-surface-raised p-3 shadow-lg"
    >
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-ink-soft hover:bg-surface-card hover:text-ink"
          aria-label="Mes anterior"
        >
          <ChevronIcon dir="left" />
        </button>
        <select
          aria-label="Mes"
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink"
          value={viewMonth}
          onChange={(e) => setViewMonth(Number(e.target.value))}
        >
          {MONTH_NAMES.map((name, index) => (
            <option key={name} value={index}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Año"
          className="w-[5.5rem] rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-ink"
          value={viewYear}
          onChange={(e) => setViewYear(Number(e.target.value))}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-ink-soft hover:bg-surface-card hover:text-ink"
          aria-label="Mes siguiente"
        >
          <ChevronIcon dir="right" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-0.5 text-center text-[11px] font-medium uppercase tracking-wide text-muted-dim">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="py-1">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((iso, index) => {
          if (!iso) {
            return <span key={`empty-${index}`} className="h-9" />;
          }
          const selected = iso === value;
          const isToday = iso === today;
          const disabled = dayDisabled(iso);
          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(iso)}
              className={`h-9 rounded-lg text-sm transition ${
                selected
                  ? "bg-accent font-medium text-surface"
                  : isToday
                    ? "border border-accent/60 text-accent hover:bg-accent/15"
                    : "text-ink-soft hover:bg-surface-card hover:text-ink"
              } disabled:opacity-30`}
            >
              {Number(iso.slice(8, 10))}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={dayDisabled(today)}
          onClick={() => onSelect(clampIso(today, min, max))}
          className="rounded-lg px-2 py-1.5 text-sm text-accent hover:bg-accent/15 disabled:opacity-40"
        >
          Hoy
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-surface-card hover:text-ink"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}

export function DateField({
  label,
  value,
  onChange,
  min,
  max,
  disabled = false,
  allowClear = false,
  placeholder = "dd/mm/aaaa",
  className = "",
}: {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const inputId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => formatDisplayDate(value));
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});

  useEffect(() => {
    setDraft(formatDisplayDate(value));
  }, [value]);

  useLayoutEffect(() => {
    if (!open || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    let left = rect.left;
    if (left + POPOVER_WIDTH > window.innerWidth - 8) {
      left = window.innerWidth - POPOVER_WIDTH - 8;
    }
    if (left < 8) left = 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < POPOVER_HEIGHT && rect.top > POPOVER_HEIGHT
        ? rect.top - POPOVER_HEIGHT - 4
        : rect.bottom + 4;
    setPopoverStyle({
      position: "fixed",
      top,
      left,
      width: POPOVER_WIDTH,
      zIndex: 60,
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onReposition() {
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  function commitDraft() {
    const parsed = parseUserDate(draft);
    if (parsed == null) {
      setDraft(formatDisplayDate(value));
      return;
    }
    if (!parsed) {
      if (allowClear) {
        onChange("");
        setDraft("");
      } else {
        setDraft(formatDisplayDate(value));
      }
      return;
    }
    const next = clampIso(parsed, min, max);
    onChange(next);
    setDraft(formatDisplayDate(next));
  }

  function selectDate(iso: string) {
    onChange(iso);
    setDraft(formatDisplayDate(iso));
    setOpen(false);
  }

  const field = (
    <div ref={rootRef} className={`relative ${className}`}>
      <div className="flex">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={placeholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitDraft();
              setOpen(false);
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          className="min-h-11 w-full rounded-l-lg border border-border bg-surface px-3 py-2 text-ink md:min-h-0"
        />
        {allowClear && value ? (
          <button
            type="button"
            disabled={disabled}
            aria-label="Quitar fecha"
            onClick={() => {
              onChange("");
              setDraft("");
            }}
            className="border-y border-border bg-surface px-2 text-muted-dim hover:text-ink disabled:opacity-50"
          >
            ×
          </button>
        ) : null}
        <button
          type="button"
          disabled={disabled}
          aria-label="Abrir calendario"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex min-h-11 items-center justify-center rounded-r-lg border border-l-0 border-border bg-surface-card px-2.5 text-accent hover:bg-border hover:text-accent-hover disabled:opacity-50 md:min-h-0"
        >
          <CalendarIcon />
        </button>
      </div>
      {open
        ? createPortal(
            <DateCalendarPopover
              value={value}
              min={min}
              max={max}
              style={popoverStyle}
              popoverRef={popoverRef}
              onSelect={selectDate}
              onClose={() => setOpen(false)}
            />,
            document.body,
          )
        : null}
    </div>
  );

  if (!label) return field;

  return (
    <div className="text-sm">
      <label htmlFor={inputId} className="mb-1 block text-muted">
        {label}
      </label>
      {field}
    </div>
  );
}

export function DateRangePresets({
  from,
  to,
  onSelect,
  disabled = false,
}: {
  from?: string;
  to?: string;
  onSelect: (range: { from?: string; to?: string }) => void;
  disabled?: boolean;
}) {
  const activeId = matchRangePreset(from, to);

  return (
    <div className="flex flex-wrap gap-2">
      {DATE_RANGE_PRESETS.map((preset) => {
        const active = activeId === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(rangeForPreset(preset.id))}
            className={`min-h-10 rounded-lg border px-3 py-2 text-sm transition md:min-h-0 ${
              active
                ? "border-accent bg-accent/15 font-medium text-accent"
                : "border-border bg-surface/60 text-ink-soft hover:border-accent/50 hover:text-ink"
            } disabled:opacity-50`}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
