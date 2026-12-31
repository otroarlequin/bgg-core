import type { InsightsCompanionRich } from "../../api/types";
import { formatInsightDate, formatRate } from "./charts";

function TrophyIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5.5A2.5 2.5 0 0 0 8 9.5" />
      <path d="M16 6h2.5A2.5 2.5 0 0 1 16 9.5" />
      <path d="M12 13v3" />
      <path d="M9 20h6" />
      <path d="M10 16h4v4h-4z" />
    </svg>
  );
}

function MedalIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M8 3 10.2 8" />
      <path d="M16 3 13.8 8" />
      <circle cx="12" cy="14" r="5.2" />
      <path d="M12 11.6v4.8" />
      <path d="M10.2 14h3.6" />
    </svg>
  );
}

function podiumTone(rank: number): {
  ring: string;
  icon: string;
  label: string;
  title: string;
} {
  if (rank === 1) {
    return {
      ring: "border-accent bg-accent/10",
      icon: "text-accent",
      label: "text-accent",
      title: "Campeón",
    };
  }
  if (rank === 2) {
    return {
      ring: "border-ink-soft/40 bg-surface-card",
      icon: "text-ink-soft",
      label: "text-ink-soft",
      title: "Subcampeón",
    };
  }
  return {
    ring: "border-accent-secondary/70 bg-accent-secondary/10",
    icon: "text-accent-secondary",
    label: "text-accent-secondary",
    title: "Tercero",
  };
}

function CompanionStats({
  person,
  compact = false,
}: {
  person: InsightsCompanionRich;
  compact?: boolean;
}) {
  const items = [
    { label: "Juegos", value: String(person.uniqueGames) },
    { label: "Victorias", value: formatRate(person.winRate) },
    {
      label: "Peso",
      value: person.avgWeight != null ? person.avgWeight.toFixed(1) : "—",
    },
    {
      label: "Última",
      value: person.lastPlayed ? formatInsightDate(person.lastPlayed) : "—",
    },
  ];

  return (
    <dl
      className={`grid grid-cols-2 gap-2 ${compact ? "sm:grid-cols-4" : "grid-cols-2"}`}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[10px] uppercase tracking-wide text-muted">
            {item.label}
          </dt>
          <dd className="truncate text-sm font-semibold tabular-nums text-ink">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PodiumCard({
  person,
  rank,
}: {
  person: InsightsCompanionRich;
  rank: number;
}) {
  const tone = podiumTone(rank);
  const Icon = rank === 1 ? TrophyIcon : MedalIcon;

  return (
    <article className={`rounded-xl border px-4 py-4 ${tone.ring}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full bg-surface text-lg font-bold tabular-nums ${tone.icon}`}
          >
            {rank}
          </span>
          <div>
            <p className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${tone.label}`}>
              <Icon className="h-3.5 w-3.5" />
              {tone.title}
            </p>
          </div>
        </div>
        <p className="text-right">
          <span className="block text-2xl font-bold tabular-nums text-ink">
            {person.playsTogether}
          </span>
          <span className="text-xs text-muted">partidas</span>
        </p>
      </div>
      <h4 className="mt-3 truncate text-lg font-semibold text-ink" title={person.displayName}>
        {person.displayName}
      </h4>
      <div className="mt-3">
        <CompanionStats person={person} />
      </div>
    </article>
  );
}

function RankRow({
  person,
  rank,
  maxPlays,
}: {
  person: InsightsCompanionRich;
  rank: number;
  maxPlays: number;
}) {
  const width = Math.max(6, Math.round((person.playsTogether / maxPlays) * 100));
  return (
    <li className="rounded-lg border border-border bg-surface-card px-3 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-semibold tabular-nums text-ink-soft">
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate font-medium text-ink" title={person.displayName}>
              {person.displayName}
            </p>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">
              {person.playsTogether}{" "}
              <span className="font-normal text-muted">partidas</span>
            </p>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${width}%` }}
            />
          </div>
        </div>
      </div>
      <div className="mt-3 pl-11">
        <CompanionStats person={person} compact />
      </div>
    </li>
  );
}

export function CompanionRanking({
  companions,
}: {
  companions: InsightsCompanionRich[];
}) {
  if (companions.length === 0) {
    return (
      <p className="text-sm text-muted">
        No hay compañeros en las partidas de este recorte.
      </p>
    );
  }

  const podium = companions.slice(0, 3);
  const rest = companions.slice(3);
  const maxPlays = Math.max(1, companions[0]?.playsTogether ?? 1);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {podium.map((person, index) => (
          <PodiumCard key={person.key} person={person} rank={index + 1} />
        ))}
      </div>
      {rest.length > 0 ? (
        <ol className="space-y-2">
          {rest.map((person, index) => (
            <RankRow
              key={person.key}
              person={person}
              rank={index + 4}
              maxPlays={maxPlays}
            />
          ))}
        </ol>
      ) : null}
    </div>
  );
}
