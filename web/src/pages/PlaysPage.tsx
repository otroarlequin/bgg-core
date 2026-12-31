import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPlays, fetchPlayStats } from "../api/client";
import type { PlaysQueryParams } from "../api/types";
import { CollapsiblePanel } from "../components/CollapsiblePanel";
import { DateField, DateRangePresets } from "../components/DateField";
import { PageHeader } from "../components/PageHeader";
import { PlaysFilters, playsFiltersSummary } from "../components/PlaysFilters";
import { PlaysTable } from "../components/PlaysTable";
import { StatCard } from "../components/StatCard";
import { PlaysTableSkeleton, StatCardsSkeleton } from "../components/Skeleton";
import {
  BoxIcon,
  CalendarIcon,
  FilterIcon,
  HashIcon,
  LayersIcon,
  PlayIcon,
  RankIcon,
} from "../components/icons";

export function PlaysPage() {
  const [filters, setFilters] = useState<PlaysQueryParams>({});
  const [applied, setApplied] = useState(filters);

  const { data, isLoading, error, isFetching } = useQuery({
    queryKey: ["plays", applied],
    queryFn: () => fetchPlays(applied),
  });

  const statsQuery = useQuery({
    queryKey: ["plays-stats", applied],
    queryFn: () => fetchPlayStats(applied),
  });

  const statsSummary = statsQuery.data
    ? `${statsQuery.data.totalPlays} partidas · H-Index ${statsQuery.data.hIndex}`
    : undefined;

  function applyFilters(next: PlaysQueryParams) {
    setFilters(next);
    setApplied(next);
  }

  function updatePlayFilters(next: PlaysQueryParams) {
    setFilters(next);
    setApplied({
      ...next,
      from: applied.from,
      to: applied.to,
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Partidas"
        hint="Filtra por periodo y revisa el listado de plays."
        icon={<PlayIcon />}
      />
      <div className="rounded-xl border border-border bg-surface-raised/60 p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
            <CalendarIcon />
          </span>
          <p className="text-sm font-semibold text-ink">Periodo</p>
        </div>
        <div className="mb-3">
          <DateRangePresets
            from={filters.from}
            to={filters.to}
            onSelect={(range) =>
              applyFilters({
                ...filters,
                from: range.from,
                to: range.to,
              })
            }
          />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <DateField
            label="Desde"
            value={filters.from ?? ""}
            allowClear
            max={filters.to}
            onChange={(from) =>
              setFilters({ ...filters, from: from || undefined })
            }
          />
          <DateField
            label="Hasta"
            value={filters.to ?? ""}
            allowClear
            min={filters.from}
            onChange={(to) => setFilters({ ...filters, to: to || undefined })}
          />
        </div>
        <button
          type="button"
          onClick={() => setApplied(filters)}
          className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-surface hover:bg-accent-hover"
        >
          Filtrar
        </button>
      </div>

      <CollapsiblePanel
        title="Filtros"
        defaultOpen={false}
        summary={playsFiltersSummary(applied)}
        icon={<FilterIcon />}
      >
        <PlaysFilters
          value={filters}
          facetScope={{ from: applied.from, to: applied.to }}
          onChange={updatePlayFilters}
        />
      </CollapsiblePanel>

      <div className="min-h-5">
        {isFetching && !isLoading ? (
          <p className="text-xs text-muted-dim">Actualizando...</p>
        ) : null}
        {data && !isLoading ? (
          <p className="text-sm text-muted">{data.total} resultados</p>
        ) : null}
      </div>

      {statsQuery.isLoading ? <StatCardsSkeleton /> : null}
      {statsQuery.data ? (
        <CollapsiblePanel
          title="Resumen"
          defaultOpen={false}
          summary={statsSummary}
          icon={<RankIcon />}
        >
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <StatCard
              label="Partidas"
              value={statsQuery.data.totalPlays}
              icon={<PlayIcon />}
            />
            <StatCard
              label="Juegos únicos"
              value={statsQuery.data.uniqueBaseGames}
              hint="Sin expansiones"
              icon={<BoxIcon />}
            />
            <StatCard
              label="Expansiones"
              value={statsQuery.data.uniqueExpansions}
              icon={<LayersIcon />}
            />
            <StatCard
              label="H-Index"
              value={statsQuery.data.hIndex}
              hint="≥h juegos base con ≥h partidas"
              icon={<HashIcon />}
            />
          </div>
        </CollapsiblePanel>
      ) : null}

      {isLoading ? <PlaysTableSkeleton /> : null}
      {error || statsQuery.isError ? (
        <p className="rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-200">
          Error al cargar partidas.
        </p>
      ) : null}
      {data && !isLoading ? <PlaysTable items={data.items} /> : null}
    </div>
  );
}
