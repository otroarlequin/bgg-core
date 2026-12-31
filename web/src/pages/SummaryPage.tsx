import { useQuery } from "@tanstack/react-query";
import { fetchSummary } from "../api/client";
import type { CollectionPreset } from "../collectionPresets";
import { PageHeader, SectionTitle } from "../components/PageHeader";
import { StatCard } from "../components/StatCard";
import { TopGamesList } from "../components/TopGamesList";
import {
  BoxIcon,
  ClockIcon,
  HashIcon,
  HeartIcon,
  HomeIcon,
  LayersIcon,
  PlayIcon,
  RankIcon,
  RepeatIcon,
  StarIcon,
} from "../components/icons";

interface SummaryPageProps {
  onNavigateToCollection: (preset: CollectionPreset) => void;
}

export function SummaryPage({ onNavigateToCollection }: SummaryPageProps) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["summary"],
    queryFn: fetchSummary,
  });

  if (isLoading) {
    return <p className="text-muted">Cargando resumen...</p>;
  }

  if (error || !data) {
    return (
      <p className="rounded-xl border border-red-900 bg-red-950/40 p-4 text-red-200">
        No se pudo cargar el resumen. ¿Está corriendo la API (`npm run dev:api`)?
      </p>
    );
  }

  const { collection, plays } = data;
  const rating =
    collection.avgPersonalRating != null
      ? collection.avgPersonalRating.toFixed(1)
      : "—";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Resumen"
        hint="Colección y partidas de un vistazo."
        icon={<HomeIcon />}
      />

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface-raised/60 p-4">
          <SectionTitle title="Colección" icon={<BoxIcon />} />
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <StatCard
              label="Total"
              value={collection.total}
              icon={<BoxIcon />}
              onClick={() => onNavigateToCollection("all")}
            />
            <StatCard
              label="Owned"
              value={collection.owned}
              icon={<HomeIcon />}
              onClick={() => onNavigateToCollection("owned")}
            />
            <StatCard
              label="Wishlist"
              value={collection.wishlist}
              icon={<HeartIcon />}
              onClick={() => onNavigateToCollection("wishlist")}
            />
            <StatCard
              label="Preordered"
              value={collection.preordered}
              icon={<RepeatIcon />}
              onClick={() => onNavigateToCollection("preordered")}
            />
            <StatCard
              label="Want to play"
              value={collection.wantToPlay}
              icon={<PlayIcon />}
            />
            <StatCard
              label="Rating medio"
              value={rating}
              hint="Tus notas"
              icon={<StarIcon />}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-raised/60 p-4">
          <SectionTitle title="Partidas" icon={<PlayIcon />} />
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <StatCard
              label="Totales"
              value={plays.totalPlays}
              icon={<PlayIcon />}
            />
            <StatCard
              label="Juegos"
              value={plays.uniqueBaseGames}
              hint="Sin expansiones"
              icon={<BoxIcon />}
            />
            <StatCard
              label="Expansiones"
              value={plays.uniqueExpansions}
              icon={<LayersIcon />}
            />
            <StatCard
              label="Horas"
              value={plays.totalHours.toFixed(0)}
              hint="Tiempo logueado"
              icon={<ClockIcon />}
            />
            <StatCard
              label="H-index"
              value={plays.hIndex}
              hint="≥h bases con ≥h plays"
              icon={<HashIcon />}
            />
            <StatCard
              label="Únicos"
              value={plays.uniqueGames}
              hint="Con expansiones"
              icon={<RankIcon />}
            />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <TopGamesList
          title="Más jugados (presencial)"
          items={plays.topPlayedPhysical}
          valueLabel="partidas"
          icon={<HomeIcon />}
        />
        <TopGamesList
          title="Más jugados (virtual)"
          items={plays.topPlayedVirtual}
          valueLabel="partidas"
          icon={<PlayIcon />}
        />
      </section>
    </div>
  );
}
