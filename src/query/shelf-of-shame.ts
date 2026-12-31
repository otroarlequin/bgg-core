import type { GameSubtype } from "../domain/types.js";
import type { Db } from "../storage/database.js";
import {
  SQL_COLLECTION_CANONICAL_ROW,
  SQL_RESOLVED_GAME_NAME,
} from "../storage/sql-utils.js";
import { decodeHtmlEntities } from "../utils/html-entities.js";

export interface ShelfOfShameParams {
  includeExpansions?: boolean;
  limit?: number;
  players?: number;
  maxWeight?: number;
  categories?: string[];
  mechanics?: string[];
  languageDependence?: string;
}

export interface ShelfOfShameItem {
  bggId: number;
  name: string;
  subtype: GameSubtype;
  yearPublished: number | null;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  lastModified: string | null;
  numPlays: number;
  personalRating: number | null;
  weight: number | null;
}

/**
 * Owned games with zero plays (collection count and no local play rows).
 * Oldest first by last_modified, then year, then name.
 *
 * Note: last_modified is BGG collection status.lastmodified (any checkbox/rating
 * edit), not acquisition date.
 */
export function queryShelfOfShame(
  db: Db,
  params: ShelfOfShameParams = {},
): ShelfOfShameItem[] {
  const conditions = [
    "ce.own = 1",
    "ce.num_plays = 0",
    "NOT EXISTS (SELECT 1 FROM plays p WHERE p.bgg_id = ce.bgg_id)",
    SQL_COLLECTION_CANONICAL_ROW,
  ];
  const values: unknown[] = [];

  if (params.includeExpansions !== true) {
    conditions.push("ce.subtype != 'boardgameexpansion'");
  }

  if (params.players !== undefined) {
    conditions.push("(g.min_players IS NULL OR g.min_players <= ?)");
    conditions.push("(g.max_players IS NULL OR g.max_players >= ?)");
    values.push(params.players, params.players);
  }

  if (params.maxWeight !== undefined) {
    conditions.push("g.weight IS NOT NULL AND g.weight <= ?");
    values.push(params.maxWeight);
  }

  if (params.languageDependence?.trim()) {
    conditions.push("g.language_dependence = ?");
    values.push(params.languageDependence.trim());
  }

  if (params.categories?.length) {
    for (const cat of params.categories) {
      conditions.push(`EXISTS (
        SELECT 1 FROM json_each(COALESCE(g.categories, '[]')) je
        WHERE je.value = ? COLLATE NOCASE
      )`);
      values.push(cat.trim());
    }
  }

  if (params.mechanics?.length) {
    for (const mech of params.mechanics) {
      conditions.push(`EXISTS (
        SELECT 1 FROM json_each(COALESCE(g.mechanics, '[]')) je
        WHERE je.value = ? COLLATE NOCASE
      )`);
      values.push(mech.trim());
    }
  }

  const limit =
    params.limit != null && Number.isFinite(params.limit)
      ? Math.min(Math.floor(params.limit), 500)
      : 0;
  const limitClause = limit > 0 ? "LIMIT ?" : "";
  if (limit > 0) values.push(limit);

  const rows = db
    .prepare(
      `SELECT
         ce.bgg_id,
         ${SQL_RESOLVED_GAME_NAME} AS name,
         ce.subtype,
         ce.year_published,
         COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url,
         COALESCE(g.image_url, ce.image_url) AS image_url,
         ce.last_modified,
         ce.num_plays,
         ce.personal_rating,
         g.weight
       FROM collection_entries ce
       LEFT JOIN games g ON g.bgg_id = ce.bgg_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY
         CASE WHEN ce.last_modified IS NULL OR ce.last_modified = '' THEN 1 ELSE 0 END,
         ce.last_modified ASC,
         CASE WHEN ce.year_published IS NULL THEN 1 ELSE 0 END,
         ce.year_published ASC,
         ${SQL_RESOLVED_GAME_NAME} COLLATE NOCASE ASC
       ${limitClause}`,
    )
    .all(...(values as Array<string | number>)) as Array<{
    bgg_id: number;
    name: string;
    subtype: string;
    year_published: number | null;
    thumbnail_url: string | null;
    image_url: string | null;
    last_modified: string | null;
    num_plays: number;
    personal_rating: number | null;
    weight: number | null;
  }>;

  return rows.map((row) => ({
    bggId: row.bgg_id,
    name: decodeHtmlEntities(row.name),
    subtype: row.subtype as GameSubtype,
    yearPublished: row.year_published,
    thumbnailUrl: row.thumbnail_url,
    imageUrl: row.image_url,
    lastModified: row.last_modified,
    numPlays: row.num_plays,
    personalRating: row.personal_rating,
    weight: row.weight,
  }));
}
