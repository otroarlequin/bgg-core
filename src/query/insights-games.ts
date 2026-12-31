import type { Db } from "../storage/database.js";
import {
  SQL_COLLECTION_CANONICAL_ROW,
  SQL_RESOLVED_GAME_NAME,
} from "../storage/sql-utils.js";
import { decodeHtmlEntities } from "../utils/html-entities.js";
import { BGG_LANGUAGE_DEPENDENCE_LEVELS } from "../domain/language-dependence.js";
import { parseJsonArray, pct, round1, round2 } from "./insights-shared.js";

export interface InsightsTop100Item {
  rank: number;
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  owned: boolean;
}

export interface InsightsTop100 {
  owned: number;
  items: InsightsTop100Item[];
  fetchedAt: string | null;
  error: string | null;
}

export type InsightsGamesScope = "owned" | "owned-wishlist";

export interface InsightsGamesParams {
  scope?: InsightsGamesScope;
}

export interface InsightsCountBucket {
  id: string;
  label: string;
  count: number;
}

export interface InsightsFacetRow {
  name: string;
  count: number;
  avgRating: number | null;
}

export interface InsightsGameRef {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
}

export interface InsightsRankedGame extends InsightsGameRef {
  rank: number;
}

export interface InsightsDisparityGame extends InsightsGameRef {
  personalRating: number;
  bggRating: number;
  disparity: number;
}

export interface InsightsMatrix {
  rowLabels: string[];
  colLabels: string[];
  cells: number[][];
}

export interface InsightsGamesResult {
  scope: InsightsGamesScope;
  overview: {
    ownedBase: number;
    ownedExpansions: number;
    playedPct: number | null;
    avgPlays: number | null;
    with10PlusPlays: number;
    ratedPct: number | null;
    avgRating: number | null;
  };
  status: {
    own: number;
    prevOwned: number;
    forTrade: number;
    want: number;
    wantToPlay: number;
    wantToBuy: number;
    wishlist: number;
    preordered: number;
    hasParts: number;
    wantParts: number;
  };
  weights: InsightsCountBucket[];
  durations: InsightsCountBucket[];
  years: InsightsCountBucket[];
  languages: InsightsCountBucket[];
  rankings: {
    rankedPct: number | null;
    inTop100: number;
    inTop1000: number;
    highest: InsightsRankedGame | null;
    lowest: InsightsRankedGame | null;
    buckets: InsightsCountBucket[];
  };
  facets: {
    designers: InsightsFacetRow[];
    publishers: InsightsFacetRow[];
    categories: InsightsFacetRow[];
    mechanics: InsightsFacetRow[];
  };
  weightDuration: InsightsMatrix;
  playersDuration: InsightsMatrix;
  ratings: {
    ratedCount: number;
    avgPersonal: number | null;
    avgBgg: number | null;
    histogram: InsightsCountBucket[];
    disparities: InsightsDisparityGame[];
  };
  top100: InsightsTop100;
  isProfile: boolean;
}

interface GameRow {
  bgg_id: number;
  name: string;
  subtype: string;
  thumbnail_url: string | null;
  own: number;
  wishlist: number;
  personal_rating: number | null;
  num_plays: number;
  bgg_rating: number | null;
  bgg_rank: number | null;
  year_published: number | null;
  min_players: number | null;
  max_players: number | null;
  playing_time: number | null;
  weight: number | null;
  designers: string | null;
  publishers: string | null;
  mechanics: string | null;
  categories: string | null;
  language_dependence: string | null;
  game_bgg_rating: number | null;
  game_bgg_rank: number | null;
}

const WEIGHT_BUCKETS: Array<{ id: string; label: string; test: (w: number) => boolean }> = [
  { id: "light", label: "Ligero (1–2)", test: (w) => w < 2 },
  { id: "light-medium", label: "Ligero-medio (2–3)", test: (w) => w >= 2 && w < 3 },
  { id: "medium", label: "Medio (3–4)", test: (w) => w >= 3 && w < 4 },
  { id: "heavy", label: "Pesado (4–5)", test: (w) => w >= 4 },
];

const DURATION_BUCKETS: Array<{ id: string; label: string; test: (m: number) => boolean }> = [
  { id: "0-60", label: "0–1 h", test: (m) => m <= 60 },
  { id: "61-120", label: "1–2 h", test: (m) => m > 60 && m <= 120 },
  { id: "121-180", label: "2–3 h", test: (m) => m > 120 && m <= 180 },
  { id: "181-240", label: "3–4 h", test: (m) => m > 180 && m <= 240 },
  { id: "241+", label: "4 h+", test: (m) => m > 240 },
];

const LANGUAGE_LABELS: Record<string, string> = {
  "No necessary in-game text": "Sin texto",
  "Some necessary text - easily memorized or small crib sheet": "Poco texto",
  "Moderate in-game text - needs crib sheet or paste ups": "Texto moderado",
  "Extensive use of text - massive conversion needed to be playable": "Mucho texto",
  "Unplayable in another language": "Depende del idioma",
};

const RANK_BUCKETS: Array<{ id: string; label: string; min: number; max: number }> = [
  { id: "1-100", label: "1–100", min: 1, max: 100 },
  { id: "101-500", label: "101–500", min: 101, max: 500 },
  { id: "501-1000", label: "501–1.000", min: 501, max: 1000 },
  { id: "1001-2000", label: "1.001–2.000", min: 1001, max: 2000 },
  { id: "2001-5000", label: "2.001–5.000", min: 2001, max: 5000 },
  { id: "5001+", label: "5.001+", min: 5001, max: Number.POSITIVE_INFINITY },
];

function emptyBuckets(
  defs: Array<{ id: string; label: string }>,
): InsightsCountBucket[] {
  return defs.map((item) => ({ id: item.id, label: item.label, count: 0 }));
}

function bump(buckets: InsightsCountBucket[], id: string): void {
  const bucket = buckets.find((item) => item.id === id);
  if (bucket) bucket.count += 1;
}

function durationId(minutes: number): string {
  return DURATION_BUCKETS.find((item) => item.test(minutes))?.id ?? "241+";
}

function weightId(weight: number): string {
  return WEIGHT_BUCKETS.find((item) => item.test(weight))?.id ?? "heavy";
}

function resolvedRank(row: GameRow): number | null {
  const rank = row.game_bgg_rank ?? row.bgg_rank;
  if (rank == null || rank <= 0) return null;
  return rank;
}

function resolvedBggRating(row: GameRow): number | null {
  return row.game_bgg_rating ?? row.bgg_rating;
}

function addFacet(
  map: Map<string, { count: number; ratingSum: number; ratingCount: number }>,
  names: string[],
  rating: number | null,
): void {
  for (const name of names) {
    const key = name.trim();
    if (!key) continue;
    const current = map.get(key) ?? { count: 0, ratingSum: 0, ratingCount: 0 };
    current.count += 1;
    if (rating != null) {
      current.ratingSum += rating;
      current.ratingCount += 1;
    }
    map.set(key, current);
  }
}

function topFacets(
  map: Map<string, { count: number; ratingSum: number; ratingCount: number }>,
  limit = 8,
): InsightsFacetRow[] {
  return [...map.entries()]
    .map(([name, value]) => ({
      name: decodeHtmlEntities(name),
      count: value.count,
      avgRating:
        value.ratingCount > 0 ? round1(value.ratingSum / value.ratingCount) : null,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
    })
    .slice(0, limit);
}

function emptyMatrix(rows: string[], cols: string[]): InsightsMatrix {
  return {
    rowLabels: rows,
    colLabels: cols,
    cells: rows.map(() => cols.map(() => 0)),
  };
}

export function queryInsightsGames(
  db: Db,
  params: InsightsGamesParams = {},
): Omit<InsightsGamesResult, "top100" | "isProfile"> {
  const scope: InsightsGamesScope =
    params.scope === "owned-wishlist" ? "owned-wishlist" : "owned";

  const statusRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(own), 0) AS own,
         COALESCE(SUM(prev_owned), 0) AS prev_owned,
         COALESCE(SUM(for_trade), 0) AS for_trade,
         COALESCE(SUM(want), 0) AS want,
         COALESCE(SUM(want_to_play), 0) AS want_to_play,
         COALESCE(SUM(want_to_buy), 0) AS want_to_buy,
         COALESCE(SUM(wishlist), 0) AS wishlist,
         COALESCE(SUM(preordered), 0) AS preordered,
         COALESCE(SUM(has_parts), 0) AS has_parts,
         COALESCE(SUM(want_parts), 0) AS want_parts
       FROM collection_entries ce
       WHERE ${SQL_COLLECTION_CANONICAL_ROW}`,
    )
    .get() as Record<string, number>;

  const scopeSql =
    scope === "owned-wishlist" ? "(ce.own = 1 OR ce.wishlist = 1)" : "ce.own = 1";

  const rows = db
    .prepare(
      `SELECT
         ce.bgg_id,
         ${SQL_RESOLVED_GAME_NAME} AS name,
         ce.subtype,
         COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url,
         ce.own,
         ce.wishlist,
         ce.personal_rating,
         ce.num_plays,
         ce.bgg_rating,
         ce.bgg_rank,
         COALESCE(g.year_published, ce.year_published) AS year_published,
         g.min_players,
         g.max_players,
         g.playing_time,
         g.weight,
         g.designers,
         g.publishers,
         g.mechanics,
         g.categories,
         g.language_dependence,
         g.bgg_rating AS game_bgg_rating,
         g.bgg_rank AS game_bgg_rank
       FROM collection_entries ce
       LEFT JOIN games g ON g.bgg_id = ce.bgg_id
       WHERE ${scopeSql}
         AND ${SQL_COLLECTION_CANONICAL_ROW}`,
    )
    .all() as unknown as GameRow[];

  const playedIds = new Set(
    (
      db.prepare("SELECT DISTINCT bgg_id FROM plays").all() as Array<{
        bgg_id: number;
      }>
    ).map((row) => row.bgg_id),
  );

  const bases = rows.filter((row) => row.subtype !== "boardgameexpansion");
  const expansions = rows.filter((row) => row.subtype === "boardgameexpansion");

  let playSum = 0;
  let playedCount = 0;
  let with10PlusPlays = 0;
  let ratedCount = 0;
  let ratingSum = 0;
  let bggRatingSum = 0;
  let bggRatingCount = 0;

  const weights = emptyBuckets(WEIGHT_BUCKETS);
  const durations = emptyBuckets(DURATION_BUCKETS);
  const yearMap = new Map<number, number>();
  const languages = emptyBuckets([
    ...BGG_LANGUAGE_DEPENDENCE_LEVELS.map((level) => ({
      id: level,
      label: LANGUAGE_LABELS[level] ?? level,
    })),
    { id: "unknown", label: "Sin dato" },
  ]);

  const rankBuckets = emptyBuckets([
    ...RANK_BUCKETS,
    { id: "unranked", label: "Sin rank" },
  ]);
  let rankedCount = 0;
  let inTop100 = 0;
  let inTop1000 = 0;
  let highest: InsightsRankedGame | null = null;
  let lowest: InsightsRankedGame | null = null;

  const designers = new Map<string, { count: number; ratingSum: number; ratingCount: number }>();
  const publishers = new Map<string, { count: number; ratingSum: number; ratingCount: number }>();
  const categories = new Map<string, { count: number; ratingSum: number; ratingCount: number }>();
  const mechanics = new Map<string, { count: number; ratingSum: number; ratingCount: number }>();

  const weightDuration = emptyMatrix(
    WEIGHT_BUCKETS.map((item) => item.label),
    DURATION_BUCKETS.map((item) => item.label),
  );
  const playerLabels = ["1", "2", "3", "4", "5", "6+"];
  const playersDuration = emptyMatrix(
    playerLabels,
    DURATION_BUCKETS.map((item) => item.label),
  );

  const histogram = emptyBuckets(
    Array.from({ length: 10 }, (_, i) => ({
      id: String(i + 1),
      label: String(i + 1),
    })),
  );
  const disparities: InsightsDisparityGame[] = [];

  for (const row of bases) {
    const plays = row.num_plays;
    playSum += plays;
    const played = plays > 0 || playedIds.has(row.bgg_id);
    if (played) playedCount += 1;
    if (plays >= 10) with10PlusPlays += 1;

    if (row.personal_rating != null) {
      ratedCount += 1;
      ratingSum += row.personal_rating;
      const bucket = Math.min(10, Math.max(1, Math.round(row.personal_rating)));
      bump(histogram, String(bucket));
    }

    const bggRating = resolvedBggRating(row);
    if (bggRating != null) {
      bggRatingSum += bggRating;
      bggRatingCount += 1;
    }
    if (row.personal_rating != null && bggRating != null) {
      disparities.push({
        bggId: row.bgg_id,
        name: decodeHtmlEntities(row.name),
        thumbnailUrl: row.thumbnail_url,
        personalRating: row.personal_rating,
        bggRating,
        disparity: round2(row.personal_rating - bggRating),
      });
    }

    if (row.weight != null && row.weight > 0) {
      bump(weights, weightId(row.weight));
    }
    if (row.playing_time != null && row.playing_time > 0) {
      bump(durations, durationId(row.playing_time));
    }
    if (row.year_published != null && row.year_published > 0) {
      yearMap.set(
        row.year_published,
        (yearMap.get(row.year_published) ?? 0) + 1,
      );
    }
    const language = row.language_dependence?.trim();
    if (language && languages.some((item) => item.id === language)) {
      bump(languages, language);
    } else {
      bump(languages, "unknown");
    }

    const rank = resolvedRank(row);
    if (rank == null) {
      bump(rankBuckets, "unranked");
    } else {
      rankedCount += 1;
      if (rank <= 100) inTop100 += 1;
      if (rank <= 1000) inTop1000 += 1;
      const bucket = RANK_BUCKETS.find((item) => rank >= item.min && rank <= item.max);
      if (bucket) bump(rankBuckets, bucket.id);
      const rankedGame: InsightsRankedGame = {
        bggId: row.bgg_id,
        name: decodeHtmlEntities(row.name),
        thumbnailUrl: row.thumbnail_url,
        rank,
      };
      if (!highest || rank < highest.rank) highest = rankedGame;
      if (!lowest || rank > lowest.rank) lowest = rankedGame;
    }

    addFacet(designers, parseJsonArray(row.designers), row.personal_rating);
    addFacet(publishers, parseJsonArray(row.publishers), row.personal_rating);
    addFacet(categories, parseJsonArray(row.categories), row.personal_rating);
    addFacet(mechanics, parseJsonArray(row.mechanics), row.personal_rating);

    if (
      row.weight != null &&
      row.weight > 0 &&
      row.playing_time != null &&
      row.playing_time > 0
    ) {
      const r = WEIGHT_BUCKETS.findIndex((item) => item.id === weightId(row.weight!));
      const c = DURATION_BUCKETS.findIndex(
        (item) => item.id === durationId(row.playing_time!),
      );
      if (r >= 0 && c >= 0) weightDuration.cells[r]![c]! += 1;
    }

    if (
      row.min_players != null &&
      row.max_players != null &&
      row.playing_time != null &&
      row.playing_time > 0
    ) {
      const c = DURATION_BUCKETS.findIndex(
        (item) => item.id === durationId(row.playing_time!),
      );
      if (c >= 0) {
        for (let n = 1; n <= 6; n++) {
          const fits =
            n < 6
              ? row.min_players <= n && row.max_players >= n
              : row.max_players >= 6;
          if (fits) playersDuration.cells[n - 1]![c]! += 1;
        }
      }
    }
  }

  const years: InsightsCountBucket[] = [...yearMap.entries()]
    .sort((a, b) => b[0] - a[0])
    .slice(0, 16)
    .map(([year, count]) => ({
      id: String(year),
      label: String(year),
      count,
    }));

  disparities.sort((a, b) => Math.abs(b.disparity) - Math.abs(a.disparity));

  return {
    scope,
    overview: {
      ownedBase: bases.length,
      ownedExpansions: expansions.length,
      playedPct: pct(playedCount, bases.length),
      avgPlays: bases.length > 0 ? round1(playSum / bases.length) : null,
      with10PlusPlays,
      ratedPct: pct(ratedCount, bases.length),
      avgRating: ratedCount > 0 ? round1(ratingSum / ratedCount) : null,
    },
    status: {
      own: Number(statusRow.own ?? 0),
      prevOwned: Number(statusRow.prev_owned ?? 0),
      forTrade: Number(statusRow.for_trade ?? 0),
      want: Number(statusRow.want ?? 0),
      wantToPlay: Number(statusRow.want_to_play ?? 0),
      wantToBuy: Number(statusRow.want_to_buy ?? 0),
      wishlist: Number(statusRow.wishlist ?? 0),
      preordered: Number(statusRow.preordered ?? 0),
      hasParts: Number(statusRow.has_parts ?? 0),
      wantParts: Number(statusRow.want_parts ?? 0),
    },
    weights,
    durations,
    years,
    languages: languages.filter((item) => item.count > 0 || item.id !== "unknown"),
    rankings: {
      rankedPct: pct(rankedCount, bases.length),
      inTop100,
      inTop1000,
      highest,
      lowest,
      buckets: rankBuckets,
    },
    facets: {
      designers: topFacets(designers),
      publishers: topFacets(publishers),
      categories: topFacets(categories),
      mechanics: topFacets(mechanics),
    },
    weightDuration,
    playersDuration,
    ratings: {
      ratedCount,
      avgPersonal: ratedCount > 0 ? round1(ratingSum / ratedCount) : null,
      avgBgg: bggRatingCount > 0 ? round1(bggRatingSum / bggRatingCount) : null,
      histogram,
      disparities: disparities.slice(0, 8),
    },
  };
}
