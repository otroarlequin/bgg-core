import { useEffect, useState } from "react";
import { fetchInsightsGames } from "../../api/client";
import type { InsightsGamesResult } from "../../api/types";
import { bggGameUrl } from "../../components/BggLink";
import {
  CountBars,
  FacetList,
  MatrixTable,
  Mosaic,
  Section,
  Stat,
  formatPct,
} from "./charts";
import {
  BoxIcon,
  BuildingIcon,
  CalendarIcon,
  ClockIcon,
  FlagIcon,
  GearIcon,
  GridIcon,
  LanguageIcon,
  LayersIcon,
  PersonIcon,
  PlayIcon,
  RankIcon,
  RepeatIcon,
  StarIcon,
  TagIcon,
  WeightIcon,
} from "./icons";

export function InsightsGamesPanel() {
  const [data, setData] = useState<InsightsGamesResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchInsightsGames({ scope: "owned" });
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error al cargar juegos");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      {error ? (
        <p className="rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {loading && !data ? (
        <p className="text-sm text-muted">Cargando juegos…</p>
      ) : null}

      {data ? (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <Stat label="Juegos" value={String(data.overview.ownedBase)} icon={<BoxIcon />} />
            <Stat
              label="Expansiones"
              value={String(data.overview.ownedExpansions)}
              icon={<LayersIcon />}
            />
            <Stat
              label="% jugado"
              value={formatPct(data.overview.playedPct)}
              icon={<PlayIcon />}
            />
            <Stat
              label="Media partidas"
              value={data.overview.avgPlays?.toFixed(1) ?? "—"}
              icon={<RepeatIcon />}
            />
            <Stat
              label="10+ partidas"
              value={String(data.overview.with10PlusPlays)}
              icon={<RepeatIcon />}
            />
            <Stat
              label="% valorado"
              value={formatPct(data.overview.ratedPct)}
              icon={<StarIcon />}
            />
            <Stat
              label="Nota media"
              value={data.overview.avgRating?.toFixed(1) ?? "—"}
              icon={<StarIcon />}
            />
          </section>

          <Section title="Estado" icon={<FlagIcon />}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Stat label="Own" value={String(data.status.own)} />
              <Stat label="Prev. owned" value={String(data.status.prevOwned)} />
              <Stat label="For trade" value={String(data.status.forTrade)} />
              <Stat label="Want" value={String(data.status.want)} />
              <Stat label="Want play" value={String(data.status.wantToPlay)} />
              <Stat label="Want buy" value={String(data.status.wantToBuy)} />
              <Stat label="Wishlist" value={String(data.status.wishlist)} />
              <Stat label="Pre-ordered" value={String(data.status.preordered)} />
              <Stat label="Has parts" value={String(data.status.hasParts)} />
              <Stat label="Want parts" value={String(data.status.wantParts)} />
            </div>
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Peso" icon={<WeightIcon />}>
              <CountBars items={data.weights} />
            </Section>
            <Section title="Duración" icon={<ClockIcon />}>
              <CountBars items={data.durations} />
            </Section>
            <Section title="Año de publicación" icon={<CalendarIcon />}>
              <CountBars items={data.years} />
            </Section>
            <Section title="Idioma" icon={<LanguageIcon />}>
              <CountBars items={data.languages} />
            </Section>
          </div>

          <Section
            title="Rankings"
            hint="El mosaico marca en color los owned del top 100 BGG."
            icon={<RankIcon />}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat
                label="% con rank"
                value={formatPct(data.rankings.rankedPct)}
                icon={<RankIcon />}
              />
              <Stat label="Top 100" value={String(data.rankings.inTop100)} icon={<RankIcon />} />
              <Stat
                label="Top 1.000"
                value={String(data.rankings.inTop1000)}
                icon={<RankIcon />}
              />
              <Stat
                label="Mejor rank"
                value={data.rankings.highest ? `#${data.rankings.highest.rank}` : "—"}
                icon={<RankIcon />}
              />
            </div>
            {data.rankings.highest || data.rankings.lowest ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.rankings.highest ? (
                  <a
                    href={bggGameUrl(data.rankings.highest.bggId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-accent/50 bg-accent/10 px-3 py-3 hover:border-accent"
                  >
                    <p className="text-xs uppercase tracking-wide text-accent">
                      Mejor rank
                    </p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                      #{data.rankings.highest.rank}
                    </p>
                    <p className="mt-1 truncate text-sm text-ink-soft">
                      {data.rankings.highest.name}
                    </p>
                  </a>
                ) : null}
                {data.rankings.lowest ? (
                  <a
                    href={bggGameUrl(data.rankings.lowest.bggId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-border bg-surface-card px-3 py-3 hover:border-accent"
                  >
                    <p className="text-xs uppercase tracking-wide text-muted">
                      Peor rank
                    </p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                      #{data.rankings.lowest.rank}
                    </p>
                    <p className="mt-1 truncate text-sm text-ink-soft">
                      {data.rankings.lowest.name}
                    </p>
                  </a>
                ) : null}
              </div>
            ) : null}
            <CountBars items={data.rankings.buckets} />
            {data.top100.error ? (
              <p className="text-sm text-muted">
                No se pudo leer el browse de BGG: {data.top100.error}
              </p>
            ) : null}
            {data.top100.items.length > 0 ? (
              <>
                <p className="text-sm text-muted">
                  {data.top100.owned} / {data.top100.items.length} owned en el top 100
                </p>
                <Mosaic items={data.top100.items} />
              </>
            ) : null}
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section
              title="Diseñadores"
              hint="Conteo y nota media personal."
              icon={<PersonIcon />}
            >
              <FacetList items={data.facets.designers} />
            </Section>
            <Section title="Editoriales" icon={<BuildingIcon />}>
              <FacetList items={data.facets.publishers} />
            </Section>
            <Section title="Categorías" icon={<TagIcon />}>
              <FacetList items={data.facets.categories} />
            </Section>
            <Section title="Mecánicas" icon={<GearIcon />}>
              <FacetList items={data.facets.mechanics} />
            </Section>
          </div>

          <Section title="Peso vs duración" icon={<GridIcon />}>
            <MatrixTable matrix={data.weightDuration} />
          </Section>
          <Section
            title="Jugadores vs duración"
            hint="Cuenta juegos cuyo mínimo y máximo oficiales cubren ese número."
            icon={<GridIcon />}
          >
            <MatrixTable matrix={data.playersDuration} />
          </Section>

          <Section title="Notas" icon={<StarIcon />}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat
                label="Valorados"
                value={String(data.ratings.ratedCount)}
                icon={<StarIcon />}
              />
              <Stat
                label="Tu media"
                value={data.ratings.avgPersonal?.toFixed(1) ?? "—"}
                icon={<StarIcon />}
              />
              <Stat
                label="Media BGG"
                value={data.ratings.avgBgg?.toFixed(1) ?? "—"}
                icon={<StarIcon />}
              />
            </div>
            <CountBars items={data.ratings.histogram} />
            {data.ratings.disparities.length > 0 ? (
              <ul className="space-y-2">
                {data.ratings.disparities.map((item) => (
                  <li
                    key={item.bggId}
                    className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2"
                  >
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
                        Tú {item.personalRating.toFixed(1)} · BGG{" "}
                        {item.bggRating.toFixed(1)}
                      </p>
                    </div>
                    <span className="shrink-0 text-base font-semibold tabular-nums text-accent">
                      {item.disparity > 0 ? "+" : ""}
                      {item.disparity.toFixed(1)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">
                Aún no hay juegos con nota personal y nota BGG.
              </p>
            )}
          </Section>
        </>
      ) : null}
    </div>
  );
}
