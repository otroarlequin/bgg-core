import { useQuery } from "@tanstack/react-query";
import type { CollectionFacets, CollectionQueryParams } from "../api/types";
import { fetchCollectionFacets } from "../api/client";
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

interface CollectionFiltersProps {
  value: CollectionQueryParams;
  onChange: (next: CollectionQueryParams) => void;
}

function getFacetScope(filters: CollectionQueryParams): CollectionQueryParams {
  return {
    own: filters.own,
    wishlist: filters.wishlist,
    preordered: filters.preordered,
    minPlays: filters.minPlays,
    includeExpansions: filters.includeExpansions,
  };
}

export function CollectionFilters({ value, onChange }: CollectionFiltersProps) {
  const facetScope = getFacetScope(value);
  const { data: facets } = useQuery({
    queryKey: ["collection-facets", facetScope],
    queryFn: () => fetchCollectionFacets(facetScope),
  });

  const emptyFacets: CollectionFacets = {
    designers: [],
    artists: [],
    publishers: [],
    categories: [],
    mechanics: [],
    languageDependence: [...BGG_LANGUAGE_DEPENDENCE_LEVELS],
    playersMin: 1,
    playersMax: 12,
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
            checked={value.includeExpansions ?? true}
            onChange={(includeExpansions) =>
              onChange({ ...value, includeExpansions })
            }
          >
            Incluir expansiones
          </FilterToggle>
        </FilterToggleRow>
      </FilterSection>

      <FilterSection title="Juego">
        <FilterGrid cols={3}>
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
