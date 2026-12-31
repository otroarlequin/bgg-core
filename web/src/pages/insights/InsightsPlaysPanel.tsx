import { useEffect, useMemo, useState } from "react";
import { fetchInsightsPlays } from "../../api/client";
import { isoToday } from "../../dates";
import type {
  InsightsPlaysResult,
  InsightsWinGame,
  InsightsYearBucket,
} from "../../api/types";
import { bggGameUrl } from "../../components/BggLink";
import { CompanionRanking } from "./CompanionRanking";
import {
  GameThumb,
  Mosaic,
  NamedPlayList,
  PlayBars,
  Section,
  Stat,
  YearHeatmap,
  formatDays,
  formatInsightDate,
  formatPct,
  formatRate,
} from "./charts";
import {
  BoxIcon,
  BuildingIcon,
  CalendarIcon,
  ClockIcon,
  DiceIcon,
  FlameIcon,
  GearIcon,
  HashIcon,
  HomeIcon,
  PeopleIcon,
  PersonIcon,
  PinIcon,
  PlayIcon,
  RankIcon,
  RepeatIcon,
  ShelfIcon,
  SparkIcon,
  StarIcon,
  SwapIcon,
  TagIcon,
  TrophyIcon,
  WeightIcon,
} from "./icons";

function YearBars({ yearly }: { yearly: InsightsYearBucket[] }) {
  const max = Math.max(1, ...yearly.map((item) => item.plays));
  return (
    <div className="flex items-end gap-2 overflow-x-auto pb-1">
      {yearly.map((item) => {
        const height = Math.max(8, Math.round((item.plays / max) * 96));
        return (
          <div
            key={item.year}
            className="flex w-12 shrink-0 flex-col items-center gap-1"
          >
            <span className="text-[10px] tabular-nums text-muted">
              {item.plays}
            </span>
            <div
              className="w-7 rounded-t bg-accent"
              style={{ height }}
              title={`${item.year}: ${item.plays} partidas`}
            />
            <span className="text-xs tabular-nums text-ink-soft">{item.year}</span>
          </div>
        );
      })}
    </div>
  );
}

function WinRateList({
  title,
  items,
}: {
  title: string;
  items: InsightsWinGame[];
}) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-medium text-ink">{title}</h4>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Sin partidas con resultado.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.bggId}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
            >
              <GameThumb src={item.thumbnailUrl} className="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <a
                  href={bggGameUrl(item.bggId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-sm font-medium text-ink hover:text-accent"
                >
                  {item.name}
                </a>
                <p className="text-xs text-muted">{item.plays} partidas</p>
              </div>
              <span className="shrink-0 text-base font-semibold tabular-nums text-ink">
                {formatRate(item.winRate)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function InsightsPlaysPanel() {
  const [year, setYear] = useState<number | null>(null);
  const [data, setData] = useState<InsightsPlaysResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchInsightsPlays({
          ...(year != null ? { year } : {}),
          to: isoToday(),
        });
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error al cargar partidas");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [year]);

  const yearOptions = useMemo(() => data?.years ?? [], [data]);

  return (
    <div className="space-y-6">
      {data?.isProfile ? (
        <p className="rounded-xl border border-border bg-surface-card px-4 py-3 text-sm text-muted">
          En Profile el historial de partidas suele ser de ~1 año. Las series
          largas están en Personal.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setYear(null)}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            year == null
              ? "bg-accent text-surface"
              : "bg-surface-card text-ink-soft hover:bg-border"
          }`}
        >
          Todos
        </button>
        {yearOptions.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setYear(option)}
            className={`rounded-lg px-3 py-1.5 text-sm tabular-nums ${
              year === option
                ? "bg-accent text-surface"
                : "bg-surface-card text-ink-soft hover:bg-border"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      {error ? (
        <p className="rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {loading && !data ? (
        <p className="text-sm text-muted">Cargando partidas…</p>
      ) : null}

      {data ? (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <Stat
              label="Partidas"
              value={String(data.overview.totalPlays)}
              icon={<DiceIcon />}
            />
            <Stat
              label="Juegos"
              value={String(data.overview.uniqueGames)}
              icon={<BoxIcon />}
            />
            <Stat
              label="% no owned"
              value={formatPct(data.overview.notOwnedPct)}
              icon={<ShelfIcon />}
            />
            <Stat
              label="Una vez"
              value={String(data.overview.playedOnce)}
              icon={<PlayIcon />}
            />
            <Stat label="5+" value={String(data.overview.played5Plus)} icon={<RepeatIcon />} />
            <Stat
              label="10+"
              value={String(data.overview.played10Plus)}
              icon={<RepeatIcon />}
            />
            <Stat
              label="25+"
              value={String(data.overview.played25Plus)}
              icon={<RepeatIcon />}
            />
            <Stat
              label="Por semana"
              value={data.overview.avgPerWeek?.toFixed(1) ?? "—"}
              icon={<CalendarIcon />}
            />
            <Stat
              label="Por mes"
              value={data.overview.avgPerMonth?.toFixed(1) ?? "—"}
              icon={<CalendarIcon />}
            />
            <Stat
              label="Por año"
              value={data.overview.avgPerYear?.toFixed(1) ?? "—"}
              icon={<CalendarIcon />}
            />
            <Stat
              label="Horas"
              value={`${data.overview.hours.toFixed(1)} h`}
              icon={<ClockIcon />}
            />
            <Stat
              label="H-index"
              value={String(data.overview.hIndex)}
              icon={<HashIcon />}
            />
          </section>

          <Section title="Calendario" icon={<CalendarIcon />}>
            <YearHeatmap days={data.heatmap.days} />
            {data.yearly.length > 0 ? <YearBars yearly={data.yearly} /> : null}
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Día de la semana" icon={<CalendarIcon />}>
              <PlayBars items={data.weekdays} />
            </Section>
            <Section title="Duración real" icon={<ClockIcon />}>
              <PlayBars items={data.durationBuckets} />
            </Section>
            <Section title="Número de jugadores" icon={<PeopleIcon />}>
              <PlayBars
                items={data.players.playerCounts.map((item) => ({
                  id: item.id,
                  label: item.id === "6+" ? "6+" : `${item.id} jug.`,
                  plays: item.plays,
                }))}
              />
            </Section>
            <Section
              title="Peso de lo jugado"
              hint={
                data.players.avgWeight != null
                  ? `Media ${data.players.avgWeight.toFixed(2)}`
                  : undefined
              }
              icon={<WeightIcon />}
            >
              <PlayBars
                items={data.players.weightBuckets.map((item) => ({
                  id: item.id,
                  label: item.label,
                  plays: item.plays,
                }))}
              />
            </Section>
          </div>

          <Section title="Más jugados" icon={<TrophyIcon />}>
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.mostPlayed.length === 0 ? (
                <li className="text-sm text-muted">Sin partidas en este recorte.</li>
              ) : (
                data.mostPlayed.map((item) => (
                  <li
                    key={item.bggId}
                    className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
                  >
                    {item.thumbnailUrl ? (
                      <img
                        loading="lazy"
                        src={item.thumbnailUrl}
                        alt=""
                        className="h-10 w-10 rounded-md object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-md bg-surface-raised" />
                    )}
                    <div className="min-w-0">
                      <a
                        href={bggGameUrl(item.bggId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate text-sm font-medium text-ink hover:text-accent"
                      >
                        {item.name}
                      </a>
                      <p className="text-xs text-muted">{item.plays} partidas</p>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Diseñadores jugados" icon={<PersonIcon />}>
              <NamedPlayList items={data.facets.designers} />
            </Section>
            <Section title="Editoriales jugadas" icon={<BuildingIcon />}>
              <NamedPlayList items={data.facets.publishers} />
            </Section>
            <Section title="Mecánicas" icon={<GearIcon />}>
              <NamedPlayList items={data.facets.mechanics} />
            </Section>
            <Section title="Categorías" icon={<TagIcon />}>
              <NamedPlayList items={data.facets.categories} />
            </Section>
          </div>

          <Section
            title="Ranking de compañeros"
            hint="Ordenados por partidas juntos. El podio marca el top 3."
            icon={<PeopleIcon />}
          >
            <CompanionRanking companions={data.players.companions} />
          </Section>

          <Section
            title="H-index"
            hint="Juegos base con al menos h partidas. Los candidatos están a una partida de subir."
            icon={<HashIcon />}
          >
            <div className="flex items-end gap-3">
              <p className="text-4xl font-bold tabular-nums text-accent">
                {data.hIndexDetail.value}
              </p>
              <p className="pb-1 text-sm text-muted">
                {data.hIndexDetail.games.length} juegos sostienen el índice
              </p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {data.hIndexDetail.games.map((item, index) => (
                <li
                  key={item.bggId}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
                >
                  <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-muted">
                    {index + 1}
                  </span>
                  <GameThumb src={item.thumbnailUrl} />
                  <div className="min-w-0 flex-1">
                    <a
                      href={bggGameUrl(item.bggId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-sm font-medium text-ink hover:text-accent"
                    >
                      {item.name}
                    </a>
                    <p className="text-xs text-muted">
                      {formatInsightDate(item.firstPlay)} →{" "}
                      {formatInsightDate(item.lastPlay)}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="block text-lg font-semibold tabular-nums text-ink">
                      {item.plays}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-muted">
                      partidas
                    </span>
                  </p>
                </li>
              ))}
            </ul>
            {data.hIndexDetail.candidates.length > 0 ? (
              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-muted">
                  A una partida de subir
                </p>
                <ul className="flex flex-wrap gap-2">
                  {data.hIndexDetail.candidates.map((item) => (
                    <li
                      key={item.bggId}
                      className="rounded-full border border-border bg-surface-card px-3 py-1 text-sm text-ink"
                    >
                      {item.name}
                      <span className="ml-1.5 tabular-nums text-muted">
                        {item.plays}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Section>

          <Section title="Rachas y récords" icon={<FlameIcon />}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat
                label="Racha actual"
                value={formatDays(data.records.currentStreak)}
                icon={<FlameIcon />}
              />
              <Stat
                label="Mejor racha"
                value={formatDays(data.records.bestStreak)}
                icon={<FlameIcon />}
              />
              <Stat
                label="Sequía"
                icon={<ClockIcon />}
                value={
                  data.records.longestDrought
                    ? formatDays(data.records.longestDrought.days)
                    : "—"
                }
                detail={
                  data.records.longestDrought
                    ? `${formatInsightDate(data.records.longestDrought.from)} → ${formatInsightDate(data.records.longestDrought.to)}`
                    : undefined
                }
              />
              <Stat
                label="Más en un día"
                icon={<DiceIcon />}
                value={
                  data.records.mostPlaysInDay
                    ? String(data.records.mostPlaysInDay.plays)
                    : "—"
                }
                detail={
                  data.records.mostPlaysInDay
                    ? formatInsightDate(data.records.mostPlaysInDay.date)
                    : undefined
                }
              />
              <Stat
                label="Victorias"
                icon={<StarIcon />}
                value={formatPct(data.records.winPct)}
                detail={
                  data.records.decidedPlays > 0
                    ? `${data.records.wins} de ${data.records.decidedPlays}`
                    : undefined
                }
              />
              <Stat
                label="Racha de wins"
                icon={<TrophyIcon />}
                value={
                  data.records.winStreak
                    ? String(data.records.winStreak.length)
                    : "—"
                }
                detail={
                  data.records.winStreak
                    ? `${formatInsightDate(data.records.winStreak.from)} → ${formatInsightDate(data.records.winStreak.to)}`
                    : undefined
                }
              />
              <Stat
                label="Racha de losses"
                icon={<RepeatIcon />}
                value={
                  data.records.lossStreak
                    ? String(data.records.lossStreak.length)
                    : "—"
                }
                detail={
                  data.records.lossStreak
                    ? `${formatInsightDate(data.records.lossStreak.from)} → ${formatInsightDate(data.records.lossStreak.to)}`
                    : undefined
                }
              />
              <Stat
                label="Debuts en un día"
                icon={<SparkIcon />}
                value={
                  data.records.mostDebutsInDay
                    ? String(data.records.mostDebutsInDay.plays)
                    : "—"
                }
                detail={
                  data.records.mostDebutsInDay
                    ? formatInsightDate(data.records.mostDebutsInDay.date)
                    : undefined
                }
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <WinRateList
                title="Mayor % de victorias"
                items={data.records.highWinGames}
              />
              <WinRateList
                title="Menor % de victorias"
                items={data.records.lowWinGames}
              />
            </div>
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Ubicaciones" icon={<PinIcon />}>
              <NamedPlayList items={data.locations} />
            </Section>
            <Section title="Presencial vs virtual" icon={<HomeIcon />}>
              <PlayBars
                items={[
                  { id: "physical", label: "Presencial", plays: data.venue.physical },
                  { id: "virtual", label: "Virtual", plays: data.venue.virtual },
                ]}
              />
            </Section>
          </div>

          <Section title="Debuts en mesa" icon={<SparkIcon />}>
            {data.selected.debuts.length === 0 ? (
              <p className="text-sm text-muted">
                Ningún juego tuvo su primera partida en este recorte.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {data.selected.debuts.map((item) => (
                  <li
                    key={item.bggId}
                    className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
                  >
                    {item.thumbnailUrl ? (
                      <img
                        loading="lazy"
                        src={item.thumbnailUrl}
                        alt=""
                        className="h-10 w-10 rounded-md object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-md bg-surface-raised" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted">
                        {item.firstPlay} · {item.playCount} partida
                        {item.playCount === 1 ? "" : "s"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Owned sin partidas" icon={<ShelfIcon />}>
            {data.selected.unplayedOwned.count === 0 ? (
              <p className="text-sm text-muted">Nada pendiente en la estantería.</p>
            ) : (
              <>
                <Stat
                  label="Pendientes"
                  icon={<ShelfIcon />}
                  value={String(data.selected.unplayedOwned.count)}
                  detail={
                    data.selected.unplayedOwned.count >
                    data.selected.unplayedOwned.sample.length
                      ? `Muestra de ${data.selected.unplayedOwned.sample.length}`
                      : undefined
                  }
                />
                <ul className="grid gap-2 sm:grid-cols-2">
                  {data.selected.unplayedOwned.sample.map((item) => (
                    <li
                      key={item.bggId}
                      className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
                    >
                      <GameThumb src={item.thumbnailUrl} />
                      <a
                        href={bggGameUrl(item.bggId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 truncate text-sm font-medium text-ink hover:text-accent"
                      >
                        {item.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>

          <Section title="Cambios de colección" icon={<SwapIcon />}>
            <p className="rounded-lg border border-border bg-surface-card px-3 py-2 text-sm text-muted">
              {data.selected.trackingSince
                ? `Registramos flags desde ${formatInsightDate(data.selected.trackingSince)}. El historial anterior a esa fecha no existe.`
                : "Aún no hay baseline: el próximo sync de colección empezará a guardar wishlist ↔ owned."}
            </p>
            {data.selected.ownedThisPeriod.length === 0 ? (
              <p className="text-sm text-muted">
                Ningún paso a owned rastreado en este recorte.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {data.selected.ownedThisPeriod.map((item) => (
                  <li
                    key={`${item.bggId}-${item.ownedAt}`}
                    className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
                  >
                    <GameThumb src={item.thumbnailUrl} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted">
                        Owned {formatInsightDate(item.ownedAt)}
                        {item.daysWishlistToOwned != null
                          ? ` · ${formatDays(item.daysWishlistToOwned)} en wishlist`
                          : ""}
                        {item.daysOwnedToFirstPlay != null
                          ? ` · ${formatDays(item.daysOwnedToFirstPlay)} hasta jugar`
                          : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Top 100 BGG" icon={<RankIcon />}>
            {data.top100.error ? (
              <p className="text-sm text-muted">
                No se pudo leer el browse de BGG: {data.top100.error}
              </p>
            ) : null}
            {data.top100.items.length > 0 ? (
              <>
                <p className="text-sm text-muted">
                  {data.top100.owned} / {data.top100.items.length} owned
                </p>
                <Mosaic items={data.top100.items} />
              </>
            ) : !data.top100.error ? (
              <p className="text-sm text-muted">Sin lista.</p>
            ) : null}
          </Section>

          <Section title="Curiosidades" icon={<SparkIcon />}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat
                label="Más repetido"
                icon={<TrophyIcon />}
                value={data.curiosities.mostPlayed?.name ?? "—"}
                detail={
                  data.curiosities.mostPlayed
                    ? `${data.curiosities.mostPlayed.plays} partidas`
                    : undefined
                }
              />
              <Stat
                label="Solo / multi"
                icon={<PeopleIcon />}
                value={`${data.curiosities.soloPlays} / ${data.curiosities.multiPlays}`}
              />
              <Stat
                label="Mecánica más jugada"
                icon={<GearIcon />}
                value={data.curiosities.topMechanic?.name ?? "—"}
                detail={
                  data.curiosities.topMechanic
                    ? `${data.curiosities.topMechanic.plays} partidas`
                    : undefined
                }
              />
              <Stat
                label="Categoría más jugada"
                icon={<TagIcon />}
                value={data.curiosities.topCategory?.name ?? "—"}
                detail={
                  data.curiosities.topCategory
                    ? `${data.curiosities.topCategory.plays} partidas`
                    : undefined
                }
              />
            </div>
          </Section>
        </>
      ) : null}

      {loading && data ? (
        <p className="text-xs text-muted">Actualizando recorte…</p>
      ) : null}
    </div>
  );
}
