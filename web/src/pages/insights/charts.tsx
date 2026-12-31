import type { ReactNode } from "react";
import { bggGameUrl } from "../../components/BggLink";
import type {
  InsightsCountBucket,
  InsightsFacetRow,
  InsightsMatrix,
  InsightsTop100Item,
} from "../../api/types";

export function formatPct(value: number | null, digits = 0): string {
  if (value == null) return "—";
  return `${value.toFixed(digits)}%`;
}

export function formatRate(rate: number | null): string {
  if (rate == null) return "—";
  return `${Math.round(rate * 100)}%`;
}

export function formatInsightDate(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${Number(day)}/${month}/${year}`;
}

export function formatDays(days: number): string {
  return `${days} D`;
}

export function Section({
  title,
  hint,
  icon,
  children,
}: {
  title: string;
  hint?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-surface-raised/60 p-4">
      <div className="flex items-start gap-2.5">
        {icon ? (
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-ink">{title}</h3>
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-card px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{label}</p>
        {icon ? <span className="text-accent/80">{icon}</span> : null}
      </div>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{value}</p>
      {detail ? (
        <p className="mt-0.5 truncate text-[11px] text-muted-dim">{detail}</p>
      ) : null}
    </div>
  );
}

export function CountBars({ items }: { items: InsightsCountBucket[] }) {
  const visible = items.filter((item) => item.count > 0);
  const max = Math.max(1, ...visible.map((item) => item.count));
  if (visible.length === 0) {
    return <p className="text-sm text-muted">Sin datos.</p>;
  }
  return (
    <ul className="space-y-2">
      {visible.map((item) => (
        <li key={item.id} className="flex items-center gap-3 text-sm">
          <span className="w-36 shrink-0 truncate text-muted" title={item.label}>
            {item.label}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-card">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.round((item.count / max) * 100)}%` }}
            />
          </div>
          <span className="w-8 shrink-0 text-right tabular-nums text-ink-soft">
            {item.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PlayBars({
  items,
}: {
  items: Array<{ id: string; label: string; plays: number }>;
}) {
  const max = Math.max(1, ...items.map((item) => item.plays));
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 text-muted">{item.label}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-card">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.round((item.plays / max) * 100)}%` }}
            />
          </div>
          <span className="w-8 shrink-0 text-right tabular-nums text-ink-soft">
            {item.plays}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function FacetList({ items }: { items: InsightsFacetRow[] }) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">Sin datos.</p>;
  }
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.name} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink" title={item.name}>
              {item.name}
            </span>
            <span className="shrink-0 tabular-nums text-ink-soft">
              {item.count}
              {item.avgRating != null ? (
                <span className="text-muted"> · {item.avgRating.toFixed(1)}</span>
              ) : null}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-card">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.round((item.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NamedPlayList({
  items,
}: {
  items: Array<{ name: string; plays: number }>;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">Sin datos.</p>;
  }
  const max = Math.max(1, ...items.map((item) => item.plays));
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.name} className="flex items-center gap-3 text-sm">
          <span className="w-36 shrink-0 truncate text-ink" title={item.name}>
            {item.name}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-card">
            <div
              className="h-full rounded-full bg-accent-secondary"
              style={{ width: `${Math.round((item.plays / max) * 100)}%` }}
            />
          </div>
          <span className="w-8 shrink-0 text-right tabular-nums text-ink-soft">
            {item.plays}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function MatrixTable({ matrix }: { matrix: InsightsMatrix }) {
  const max = Math.max(1, ...matrix.cells.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] border-collapse text-xs">
        <thead>
          <tr>
            <th className="p-1 text-left font-medium text-muted" />
            {matrix.colLabels.map((label) => (
              <th
                key={label}
                className="p-1 text-center font-medium text-muted"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.rowLabels.map((row, r) => (
            <tr key={row}>
              <th className="p-1 text-left font-medium text-muted">{row}</th>
              {matrix.cells[r]?.map((value, c) => {
                const alpha = value === 0 ? 0 : 0.18 + (value / max) * 0.82;
                return (
                  <td
                    key={`${row}-${matrix.colLabels[c]}`}
                    className="p-1 text-center tabular-nums text-ink"
                    style={{
                      backgroundColor:
                        value === 0
                          ? "transparent"
                          : `color-mix(in srgb, var(--theme-accent) ${Math.round(alpha * 100)}%, transparent)`,
                    }}
                  >
                    {value || "·"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GameThumb({
  src,
  className = "h-10 w-10",
}: {
  src: string | null;
  className?: string;
}) {
  if (src) {
    return (
      <img
        loading="lazy"
        src={src}
        alt=""
        className={`${className} rounded-md object-cover`}
      />
    );
  }
  return <div className={`${className} rounded-md bg-surface-raised`} />;
}

export function Mosaic({ items }: { items: InsightsTop100Item[] }) {
  const byRank = new Map(items.map((item) => [item.rank, item]));
  const slots = Array.from({ length: 100 }, (_, i) => byRank.get(i + 1) ?? null);

  return (
    <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
      {slots.map((item, index) => {
        const rank = index + 1;
        if (!item) {
          return (
            <div
              key={rank}
              className="aspect-square rounded-md bg-surface-card"
              title={`#${rank}`}
            />
          );
        }
        return (
          <a
            key={item.bggId}
            href={bggGameUrl(item.bggId)}
            target="_blank"
            rel="noopener noreferrer"
            title={`#${item.rank} ${item.name}${item.owned ? " · owned" : ""}`}
            className={`aspect-square overflow-hidden rounded-md bg-surface-card ${
              item.owned ? "" : "opacity-25 grayscale"
            }`}
          >
            {item.thumbnailUrl ? (
              <img
                loading="lazy"
                src={item.thumbnailUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="flex h-full items-center justify-center text-[10px] text-muted">
                #{item.rank}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

export function YearHeatmap({
  days,
}: {
  days: Array<{ date: string; playCount: number }>;
}) {
  if (days.length === 0) {
    return <p className="text-sm text-muted">Aún no hay partidas sincronizadas.</p>;
  }
  const max = Math.max(1, ...days.map((day) => day.playCount));
  const byYear = new Map<number, Array<{ date: string; playCount: number }>>();
  for (const day of days) {
    const year = Number(day.date.slice(0, 4));
    const list = byYear.get(year) ?? [];
    list.push(day);
    byYear.set(year, list);
  }
  const years = [...byYear.keys()].sort((a, b) => a - b);

  return (
    <div className="space-y-2">
      {years.map((year) => {
        const list = byYear.get(year) ?? [];
        return (
          <div key={year} className="flex items-center gap-2">
            <span className="w-10 shrink-0 text-xs tabular-nums text-muted">
              {year}
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-px">
              {list.map((day) => {
                const t = day.playCount <= 0 ? 0 : day.playCount / max;
                const cls =
                  t === 0
                    ? "bg-surface-card"
                    : t < 0.25
                      ? "bg-accent/30"
                      : t < 0.5
                        ? "bg-accent/55"
                        : t < 0.75
                          ? "bg-accent/80"
                          : "bg-accent";
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.playCount} partida${day.playCount === 1 ? "" : "s"}`}
                    className={`h-2.5 w-2.5 rounded-[2px] ${cls}`}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
