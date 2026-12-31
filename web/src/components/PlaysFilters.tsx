import { useQuery } from "@tanstack/react-query";
import type { PlayFacets, PlaysQueryParams } from "../api/types";
import { fetchPlayFacets } from "../api/client";
import { BGG_LANGUAGE_DEPENDENCE_LEVELS } from "../constants/language-dependence";
import {
  FilterNumberInput,
  FilterSelect,
  MultiFilterSelect,
} from "./FilterField";
import {
  FilterGrid,
  FilterSection,
  FilterStack,
  FilterToggle,
  FilterToggleRow,
} from "./FilterLayout";

interface PlaysFiltersProps {
  value: PlaysQueryParams;
  facetScope: PlaysQueryParams;
  onChange: (next: PlaysQueryParams) => void;
}

export function playsFiltersSummary(filters: PlaysQueryParams): string {
  const bits: string[] = [];
  if (filters.own) bits.push("owned");
  if (filters.wishlist) bits.push("wishlist");
  if (filters.preordered) bits.push("preordered");
  if (filters.includeExpansions === false) bits.push("sin expansiones");
  if (filters.excludeVirtual) bits.push("sin virtuales");
  if (filters.includeIncomplete === false) bits.push("sin incompletas");
  if (filters.winner) bits.push(filters.winner);
  if (filters.location) bits.push(filters.location);
  if (filters.designer) bits.push(filters.designer);
  if (filters.players != null) bits.push(`${filters.players} jug.`);
  if (filters.categories?.length) bits.push(`${filters.categories.length} cat.`);
  if (filters.mechanics?.length) bits.push(`${filters.mechanics.length} mec.`);
  if (bits.length === 0) return "Sin filtros extra";
  return bits.join(" · ");
}

export function PlaysFilters({ value, facetScope, onChange }: PlaysFiltersProps) {
  const { data: facets } = useQuery({
    queryKey: ["plays-facets", facetScope],
    queryFn: () => fetchPlayFacets(facetScope),
  });

  const emptyFacets: PlayFacets = {
    designers: [],
    artists: [],
    publishers: [],
    categories: [],
    mechanics: [],
    languageDependence: [...BGG_LANGUAGE_DEPENDENCE_LEVELS],
    playersMin: 1,
    playersMax: 12,
    winners: [],
    locations: [],
  };
  const options = facets ?? emptyFacets;

  return (
    <FilterStack>
      <FilterSection title="Estado">
        <FilterToggleRow>
          <FilterToggle
            checked={value.own ?? false}
            onChange={(own) => onChange({ ...value, own: own || undefined })}
          >
            Solo owned
          </FilterToggle>
          <FilterToggle
            checked={value.wishlist ?? false}
            onChange={(wishlist) =>
              onChange({ ...value, wishlist: wishlist || undefined })
            }
          >
            Wishlist
          </FilterToggle>
          <FilterToggle
            checked={value.preordered ?? false}
            onChange={(preordered) =>
              onChange({ ...value, preordered: preordered || undefined })
            }
          >
            Preordered
          </FilterToggle>
          <FilterToggle
            checked={value.includeExpansions !== false}
            onChange={(includeExpansions) =>
              onChange({
                ...value,
                includeExpansions: includeExpansions ? undefined : false,
              })
            }
          >
            Incluir expansiones
          </FilterToggle>
        </FilterToggleRow>
      </FilterSection>

      <FilterSection title="Partida">
        <div className="space-y-2.5">
          <FilterGrid cols={2}>
            <FilterSelect
              label="Ganador"
              options={options.winners}
              value={value.winner}
              placeholder="Todos"
              onChange={(winner) => onChange({ ...value, winner })}
            />
            <FilterSelect
              label="Lugar"
              options={options.locations}
              value={value.location}
              placeholder="Todos"
              onChange={(location) => onChange({ ...value, location })}
            />
          </FilterGrid>
          <FilterToggleRow>
            <FilterToggle
              checked={value.excludeVirtual ?? false}
              onChange={(excludeVirtual) =>
                onChange({
                  ...value,
                  excludeVirtual: excludeVirtual || undefined,
                })
              }
            >
              Excluir virtuales (TTS/BGA)
            </FilterToggle>
            <FilterToggle
              checked={value.includeIncomplete === false}
              onChange={(hideIncomplete) =>
                onChange({
                  ...value,
                  includeIncomplete: hideIncomplete ? false : undefined,
                })
              }
            >
              Ocultar incompletas
            </FilterToggle>
          </FilterToggleRow>
        </div>
      </FilterSection>

      <FilterSection title="Juego">
        <FilterGrid>
          <FilterNumberInput
            label="Partidas mín."
            value={value.minPlays}
            onChange={(minPlays) => onChange({ ...value, minPlays })}
          />
          <FilterSelect
            label="Dependencia del idioma"
            options={options.languageDependence}
            value={value.languageDependence}
            placeholder="Todas"
            onChange={(languageDependence) =>
              onChange({ ...value, languageDependence })
            }
          />
          <FilterNumberInput
            label="Peso máx."
            value={value.maxWeight}
            onChange={(maxWeight) => onChange({ ...value, maxWeight })}
            min={0}
          />
          <FilterNumberInput
            label="Jugadores"
            value={value.players}
            min={options.playersMin}
            max={options.playersMax}
            onChange={(players) => onChange({ ...value, players })}
          />
        </FilterGrid>
      </FilterSection>

      <FilterSection title="Créditos">
        <FilterGrid cols={3}>
          <FilterSelect
            label="Diseñador(es)"
            options={options.designers}
            value={value.designer}
            onChange={(designer) => onChange({ ...value, designer })}
          />
          <FilterSelect
            label="Artista(s)"
            options={options.artists}
            value={value.artist}
            onChange={(artist) => onChange({ ...value, artist })}
          />
          <FilterSelect
            label="Publisher"
            options={options.publishers}
            value={value.publisher}
            onChange={(publisher) => onChange({ ...value, publisher })}
          />
        </FilterGrid>
      </FilterSection>

      <FilterSection title="Taxonomía">
        <FilterGrid cols={2}>
          <MultiFilterSelect
            label="Categorías"
            options={options.categories}
            values={value.categories ?? []}
            onChange={(categories) =>
              onChange({
                ...value,
                categories: categories.length > 0 ? categories : undefined,
              })
            }
          />
          <MultiFilterSelect
            label="Mecánicas"
            options={options.mechanics}
            values={value.mechanics ?? []}
            onChange={(mechanics) =>
              onChange({
                ...value,
                mechanics: mechanics.length > 0 ? mechanics : undefined,
              })
            }
          />
        </FilterGrid>
      </FilterSection>
    </FilterStack>
  );
}
