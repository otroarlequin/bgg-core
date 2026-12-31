import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchCollectionFacets,
  fetchShelfOfShame,
  postWhatToPlay,
} from "../../api/client";
import type {
  ShelfOfShameItem,
  ShelfOfShameResult,
  ShelfRescuedItem,
  WhatToPlaySuggestion,
} from "../../api/types";
import { BGG_LANGUAGE_DEPENDENCE_LEVELS } from "../../constants/language-dependence";
import { bggGameUrl } from "../../components/BggLink";
import { CollapsiblePanel } from "../../components/CollapsiblePanel";
import { PageHeader } from "../../components/PageHeader";
import {
  ClockIcon,
  DiceIcon,
  FilterIcon,
  FlameIcon,
  HeartIcon,
  PlayIcon,
  ShelfIcon,
  SparkIcon,
  SwapIcon,
} from "../../components/icons";
import {
  FilterNumberInput,
  FilterSelect,
  MultiFilterSelect,
} from "../../components/FilterField";
import {
  FilterGrid,
  FilterSection,
  FilterStack,
  FilterToggle,
  FilterToggleRow,
} from "../../components/FilterLayout";
import {
  Section,
  Stat,
  formatInsightDate,
} from "../insights/charts";

function filtersSummary(opts: {
  includeExpansions: boolean;
  players?: number;
  maxWeight?: number;
  categories: string[];
  mechanics: string[];
  languageDependence?: string;
}): string {
  const bits: string[] = [];
  if (opts.includeExpansions) bits.push("expansiones");
  if (opts.players != null) bits.push(`${opts.players} jug.`);
  if (opts.maxWeight != null) bits.push(`peso ≤${opts.maxWeight}`);
  if (opts.languageDependence) bits.push("idioma");
  if (opts.categories.length) bits.push(`${opts.categories.length} cat.`);
  if (opts.mechanics.length) bits.push(`${opts.mechanics.length} mec.`);
  return bits.length > 0 ? bits.join(" · ") : "Sin filtros extra";
}

function formatDays(days: number | null): string {
  if (days == null) return "—";
  return `${days.toLocaleString("es")} d`;
}

function formatPlayers(item: {
  minPlayers: number | null;
  maxPlayers: number | null;
}): string {
  if (item.minPlayers == null && item.maxPlayers == null) return "—";
  if (item.minPlayers != null && item.maxPlayers != null) {
    return item.minPlayers === item.maxPlayers
      ? `${item.minPlayers}`
      : `${item.minPlayers}–${item.maxPlayers}`;
  }
  return String(item.minPlayers ?? item.maxPlayers);
}

function dateLabel(item: {
  shelfDate: string | null;
  dateSource: ShelfOfShameItem["dateSource"];
}): string {
  if (!item.shelfDate) return "Sin fecha";
  const formatted = formatInsightDate(item.shelfDate);
  return item.dateSource === "last_modified"
    ? `${formatted} · aprox.`
    : formatted;
}

function Thumb({
  src,
  name,
}: {
  src: string | null;
  name: string;
}) {
  return (
    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-surface-raised">
      {src ? (
        <img loading="lazy" src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center px-1 text-center text-[9px] text-muted">
          {name}
        </div>
      )}
    </div>
  );
}

function ShameRow({ item }: { item: ShelfOfShameItem }) {
  const meta = [
    dateLabel(item),
    formatDays(item.daysOnShelf),
    item.weight != null ? `peso ${item.weight.toFixed(1)}` : null,
    formatPlayers(item) !== "—" ? `${formatPlayers(item)} jug.` : null,
    item.playingTime != null ? `${item.playingTime} min` : null,
  ].filter(Boolean);

  return (
    <a
      href={bggGameUrl(item.bggId)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2 transition hover:border-accent/50"
    >
      <Thumb src={item.imageUrl ?? item.thumbnailUrl} name={item.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{item.name}</p>
        <p className="truncate text-xs text-muted">{meta.join(" · ")}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {item.wantToPlay ? (
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">
            Want to play
          </span>
        ) : null}
        {item.forTrade ? (
          <span className="rounded-full bg-accent-secondary/15 px-2 py-0.5 text-[10px] text-accent-secondary">
            For trade
          </span>
        ) : null}
      </div>
    </a>
  );
}

function CompactList({
  items,
  empty,
}: {
  items: ShelfOfShameItem[];
  empty: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">{empty}</p>;
  }
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <ShameRow key={item.bggId} item={item} />
      ))}
    </div>
  );
}

function RescuedRow({ item }: { item: ShelfRescuedItem }) {
  return (
    <a
      href={bggGameUrl(item.bggId)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2 transition hover:border-accent/50"
    >
      <Thumb src={item.imageUrl ?? item.thumbnailUrl} name={item.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{item.name}</p>
        <p className="truncate text-xs text-muted">
          Primera partida {formatInsightDate(item.firstPlayDate)}
          {item.daysWaited != null ? ` · esperó ${formatDays(item.daysWaited)}` : ""}
          {item.dateSource === "last_modified" ? " · fecha aprox." : ""}
        </p>
      </div>
    </a>
  );
}

export function ShelfOfShameActivity() {
  const [panel, setPanel] = useState<ShelfOfShameResult | null>(null);
  const [includeExpansions, setIncludeExpansions] = useState(false);
  const [players, setPlayers] = useState<number | undefined>();
  const [maxWeight, setMaxWeight] = useState<number | undefined>();
  const [categories, setCategories] = useState<string[]>([]);
  const [mechanics, setMechanics] = useState<string[]>([]);
  const [languageDependence, setLanguageDependence] = useState<
    string | undefined
  >();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<WhatToPlaySuggestion[]>([]);

  const { data: facets } = useQuery({
    queryKey: ["shelf-facets", includeExpansions],
    queryFn: () =>
      fetchCollectionFacets({
        own: true,
        includeExpansions,
      }),
  });

  const options = useMemo(
    () =>
      facets ?? {
        designers: [],
        artists: [],
        publishers: [],
        categories: [],
        mechanics: [],
        languageDependence: [...BGG_LANGUAGE_DEPENDENCE_LEVELS],
        playersMin: 1,
        playersMax: 12,
      },
    [facets],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchShelfOfShame({
          includeExpansions,
          players,
          maxWeight,
          categories: categories.length ? categories : undefined,
          mechanics: mechanics.length ? mechanics : undefined,
          languageDependence,
        });
        if (!cancelled) setPanel(result);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error al cargar");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [
    includeExpansions,
    players,
    maxWeight,
    categories,
    mechanics,
    languageDependence,
  ]);

  async function suggestFromShame() {
    setSuggesting(true);
    setSuggestError(null);
    try {
      const result = await postWhatToPlay({
        players: players ?? 2,
        maxTimeMinutes: 180,
        maxWeight,
        ownedOnly: true,
        includeExpansions,
        categories: categories.length ? categories : undefined,
        mechanics: mechanics.length ? mechanics : undefined,
        languageDependence,
        count: 5,
        seed: Date.now(),
        unplayedOnly: true,
      });
      setSuggestions(result.suggestions);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : "Error al sugerir");
    } finally {
      setSuggesting(false);
    }
  }

  const stats = panel?.stats;
  const items = panel?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shelf of shame"
        hint="Owned sin partidas. Date Added de BGG marca cuánto llevan juntando polvo."
        icon={<ShelfIcon />}
      />

      <CollapsiblePanel
        title="Filtros"
        defaultOpen={false}
        summary={filtersSummary({
          includeExpansions,
          players,
          maxWeight,
          categories,
          mechanics,
          languageDependence,
        })}
        className="rounded-xl border border-border bg-surface-raised/60"
        icon={<FilterIcon />}
      >
        <FilterStack>
          <FilterSection title="Estado">
            <FilterToggleRow>
              <FilterToggle
                checked={includeExpansions}
                onChange={setIncludeExpansions}
              >
                Incluir expansiones
              </FilterToggle>
            </FilterToggleRow>
          </FilterSection>
          <FilterSection title="Juego">
            <FilterGrid cols={3}>
              <FilterNumberInput
                label="Jugadores (caja)"
                value={players}
                min={options.playersMin || 1}
                max={Math.max(options.playersMax, 12)}
                onChange={setPlayers}
              />
              <FilterNumberInput
                label="Peso máx."
                value={maxWeight}
                min={1}
                onChange={setMaxWeight}
              />
              <FilterSelect
                label="Dependencia del idioma"
                options={options.languageDependence}
                value={languageDependence}
                placeholder="Todas"
                onChange={setLanguageDependence}
              />
            </FilterGrid>
          </FilterSection>
          <FilterSection title="Taxonomía">
            <FilterGrid cols={2}>
              <MultiFilterSelect
                label="Categorías"
                options={options.categories}
                values={categories}
                onChange={setCategories}
              />
              <MultiFilterSelect
                label="Mecánicas"
                options={options.mechanics}
                values={mechanics}
                onChange={setMechanics}
              />
            </FilterGrid>
          </FilterSection>
        </FilterStack>
      </CollapsiblePanel>

      {error ? (
        <p className="rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-200">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : (
        <>
          {stats ? (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <Stat
                label="Tamaño"
                value={String(stats.size)}
                detail={`${stats.ownedCount} owned`}
                icon={<ShelfIcon />}
              />
              <Stat
                label="% de owned"
                value={
                  stats.ownedPercent == null ? "—" : `${stats.ownedPercent}%`
                }
                detail="sin estrenar"
              />
              <Stat
                label="Días medios"
                value={
                  stats.avgDays == null
                    ? "—"
                    : Math.round(stats.avgDays).toLocaleString("es")
                }
                detail={
                  stats.approximateCount > 0
                    ? `${stats.approximateCount} con fecha aprox.`
                    : "desde Date Added"
                }
                icon={<ClockIcon />}
              />
              <Stat
                label="Días acumulados"
                value={stats.totalDays.toLocaleString("es")}
                detail={`${stats.datedCount} con fecha`}
              />
            </div>
          ) : null}

          <Section
            title="Gathering Dust"
            hint="Los que más tiempo llevan sin estrenar, según Date Added de BGG."
            icon={<FlameIcon />}
          >
            <CompactList
              items={panel?.gatheringDust ?? []}
              empty="No hay juegos en el shelf con estos filtros."
            />
          </Section>

          <Section
            title="Recién rescatados"
            hint="Primeras partidas de los últimos 6 meses y cuánto esperaron en el shelf."
            icon={<PlayIcon />}
          >
            {(panel?.rescued.length ?? 0) === 0 ? (
              <p className="text-sm text-muted">
                Aún no hay rescates recientes. La próxima primera partida aparece aquí.
              </p>
            ) : (
              <div className="space-y-2">
                {panel?.rescued.map((item) => (
                  <RescuedRow key={item.bggId} item={item} />
                ))}
              </div>
            )}
          </Section>

          <Section
            title="Herramientas para bajarlo"
            hint="Victorias rápidas, marcados, candidatos a salir y una sugerencia de esta pila."
            icon={<SparkIcon />}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <ClockIcon />
                  Victorias rápidas
                </h4>
                <p className="text-xs text-muted">
                  Sin partidas, ≤45 min y peso ≤2.5.
                </p>
                <CompactList
                  items={panel?.quickWins ?? []}
                  empty="No hay victorias rápidas con estos filtros."
                />
              </div>
              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <HeartIcon />
                  Want to play
                </h4>
                <p className="text-xs text-muted">
                  Marcados en BGG y todavía sin estrenar.
                </p>
                <CompactList
                  items={panel?.wantToPlay ?? []}
                  empty="No hay want to play sin partidas."
                />
              </div>
              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <SwapIcon />
                  For trade
                </h4>
                <p className="text-xs text-muted">
                  Candidatos a salir de la ludoteca en vez de jugarse.
                </p>
                <CompactList
                  items={panel?.forTrade ?? []}
                  empty="No hay for trade sin partidas."
                />
              </div>
              <div className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <DiceIcon />
                  Sugerir de la shame
                </h4>
                <p className="text-xs text-muted">
                  3–5 juegos de esta pila, al estilo de Qué jugar esta noche.
                </p>
                <button
                  type="button"
                  onClick={() => void suggestFromShame()}
                  disabled={suggesting || items.length === 0}
                  className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-surface hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggesting ? "Eligiendo…" : "Sugerir de la shame"}
                </button>
                {suggestError ? (
                  <p className="text-sm text-red-300">{suggestError}</p>
                ) : null}
                {suggestions.length > 0 ? (
                  <div className="space-y-2">
                    {suggestions.map((item) => (
                      <a
                        key={item.bggId}
                        href={bggGameUrl(item.bggId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-border bg-surface-card px-3 py-2 transition hover:border-accent/50"
                      >
                        <Thumb
                          src={item.imageUrl ?? item.thumbnailUrl}
                          name={item.name}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-ink">
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {item.reasons.slice(0, 2).join(" · ") ||
                              "Sin partidas aún"}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </Section>

          {items.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-raised/40 p-4 text-sm text-muted">
              No hay juegos owned sin partidas con estos filtros. ¡Bien!
            </p>
          ) : (
            <Section
              title="Lista del shelf"
              hint={`${items.length} juego${items.length === 1 ? "" : "s"}, del más antiguo al más reciente.`}
              icon={<ShelfIcon />}
            >
              <div className="space-y-2">
                {items.map((item) => (
                  <ShameRow key={item.bggId} item={item} />
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </div>
  );
}
