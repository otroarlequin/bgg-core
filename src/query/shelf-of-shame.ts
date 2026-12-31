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

export type ShelfDateSource = "date_added" | "last_modified" | null;

export interface ShelfOfShameItem {
  bggId: number;
  name: string;
  subtype: GameSubtype;
  yearPublished: number | null;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  lastModified: string | null;
  dateAdded: string | null;
  shelfDate: string | null;
  dateSource: ShelfDateSource;
  daysOnShelf: number | null;
  numPlays: number;
  personalRating: number | null;
  weight: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  wantToPlay: boolean;
  forTrade: boolean;
}

export interface ShelfOfShameStats {
  size: number;
  ownedCount: number;
  ownedPercent: number | null;
  avgDays: number | null;
  totalDays: number;
  datedCount: number;
  approximateCount: number;
}

export interface ShelfRescuedItem {
  bggId: number;
  name: string;
  subtype: GameSubtype;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  firstPlayDate: string;
  dateAdded: string | null;
  shelfDate: string | null;
  dateSource: ShelfDateSource;
  daysWaited: number | null;
}

export interface ShelfOfShamePanel {
  stats: ShelfOfShameStats;
  items: ShelfOfShameItem[];
  gatheringDust: ShelfOfShameItem[];
  rescued: ShelfRescuedItem[];
  quickWins: ShelfOfShameItem[];
  wantToPlay: ShelfOfShameItem[];
  forTrade: ShelfOfShameItem[];
}

const QUICK_WIN_MAX_MINUTES = 45;
const QUICK_WIN_MAX_WEIGHT = 2.5;
const DUST_LIMIT = 10;
const RESCUED_LIMIT = 12;
const BUCKET_LIMIT = 12;
const RESCUED_LOOKBACK_DAYS = 180;

interface ShelfRow {
  bgg_id: number;
  name: string;
  subtype: string;
  year_published: number | null;
  thumbnail_url: string | null;
  image_url: string | null;
  last_modified: string | null;
  date_added: string | null;
  num_plays: number;
  personal_rating: number | null;
  weight: number | null;
  min_players: number | null;
  max_players: number | null;
  playing_time: number | null;
  want_to_play: number;
  for_trade: number;
}

function isoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const sliced = value.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(sliced) ? sliced : null;
}

function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number | null {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

function resolveShelfDate(
  dateAdded: string | null,
  lastModified: string | null,
): { shelfDate: string | null; dateSource: ShelfDateSource } {
  const added = isoDate(dateAdded);
  if (added) return { shelfDate: added, dateSource: "date_added" };
  const modified = isoDate(lastModified);
  if (modified) return { shelfDate: modified, dateSource: "last_modified" };
  return { shelfDate: null, dateSource: null };
}

function mapShelfRow(row: ShelfRow, today: string): ShelfOfShameItem {
  const { shelfDate, dateSource } = resolveShelfDate(
    row.date_added,
    row.last_modified,
  );
  return {
    bggId: row.bgg_id,
    name: decodeHtmlEntities(row.name),
    subtype: row.subtype as GameSubtype,
    yearPublished: row.year_published,
    thumbnailUrl: row.thumbnail_url,
    imageUrl: row.image_url,
    lastModified: row.last_modified,
    dateAdded: isoDate(row.date_added),
    shelfDate,
    dateSource,
    daysOnShelf: shelfDate ? daysBetween(shelfDate, today) : null,
    numPlays: row.num_plays,
    personalRating: row.personal_rating,
    weight: row.weight,
    minPlayers: row.min_players,
    maxPlayers: row.max_players,
    playingTime: row.playing_time,
    wantToPlay: row.want_to_play === 1,
    forTrade: row.for_trade === 1,
  };
}

function shelfFilterSql(
  params: ShelfOfShameParams,
  values: unknown[],
): string[] {
  const conditions = [
    "ce.own = 1",
    "ce.num_plays = 0",
    "NOT EXISTS (SELECT 1 FROM plays p WHERE p.bgg_id = ce.bgg_id)",
    SQL_COLLECTION_CANONICAL_ROW,
  ];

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

  return conditions;
}

const SHELF_SELECT = `SELECT
         ce.bgg_id,
         ${SQL_RESOLVED_GAME_NAME} AS name,
         ce.subtype,
         ce.year_published,
         COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url,
         COALESCE(g.image_url, ce.image_url) AS image_url,
         ce.last_modified,
         ce.date_added,
         ce.num_plays,
         ce.personal_rating,
         g.weight,
         g.min_players,
         g.max_players,
         g.playing_time,
         ce.want_to_play,
         ce.for_trade
       FROM collection_entries ce
       LEFT JOIN games g ON g.bgg_id = ce.bgg_id`;

const SHELF_ORDER = `ORDER BY
         CASE
           WHEN COALESCE(NULLIF(trim(ce.date_added), ''), NULLIF(substr(ce.last_modified, 1, 10), '')) IS NULL
           THEN 1 ELSE 0
         END,
         COALESCE(NULLIF(trim(ce.date_added), ''), NULLIF(substr(ce.last_modified, 1, 10), '')) ASC,
         CASE WHEN ce.year_published IS NULL THEN 1 ELSE 0 END,
         ce.year_published ASC,
         ${SQL_RESOLVED_GAME_NAME} COLLATE NOCASE ASC`;

function queryOwnedCount(db: Db, includeExpansions: boolean): number {
  const conditions = ["ce.own = 1", SQL_COLLECTION_CANONICAL_ROW];
  if (!includeExpansions) {
    conditions.push("ce.subtype != 'boardgameexpansion'");
  }
  const row = db
    .prepare(
      `SELECT COUNT(*) AS n
       FROM collection_entries ce
       WHERE ${conditions.join(" AND ")}`,
    )
    .get() as { n: number };
  return Number(row.n ?? 0);
}

function queryShelfRows(
  db: Db,
  params: ShelfOfShameParams,
): ShelfRow[] {
  const values: unknown[] = [];
  const conditions = shelfFilterSql(params, values);
  const limit =
    params.limit != null && Number.isFinite(params.limit)
      ? Math.min(Math.floor(params.limit), 500)
      : 0;
  const limitClause = limit > 0 ? "LIMIT ?" : "";
  if (limit > 0) values.push(limit);

  return db
    .prepare(
      `${SHELF_SELECT}
       WHERE ${conditions.join(" AND ")}
       ${SHELF_ORDER}
       ${limitClause}`,
    )
    .all(...(values as Array<string | number>)) as unknown as ShelfRow[];
}

function isQuickWin(item: ShelfOfShameItem): boolean {
  return (
    item.playingTime != null &&
    item.playingTime <= QUICK_WIN_MAX_MINUTES &&
    item.weight != null &&
    item.weight <= QUICK_WIN_MAX_WEIGHT
  );
}

function queryRescued(
  db: Db,
  includeExpansions: boolean,
  today: string,
): ShelfRescuedItem[] {
  const conditions = [
    "ce.own = 1",
    SQL_COLLECTION_CANONICAL_ROW,
    "first_play.first_play_date >= date(?, ?)",
  ];
  if (!includeExpansions) {
    conditions.push("ce.subtype != 'boardgameexpansion'");
  }

  const rows = db
    .prepare(
      `SELECT
         ce.bgg_id,
         ${SQL_RESOLVED_GAME_NAME} AS name,
         ce.subtype,
         COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url,
         COALESCE(g.image_url, ce.image_url) AS image_url,
         ce.last_modified,
         ce.date_added,
         first_play.first_play_date
       FROM collection_entries ce
       LEFT JOIN games g ON g.bgg_id = ce.bgg_id
       INNER JOIN (
         SELECT bgg_id, MIN(date) AS first_play_date
         FROM plays
         GROUP BY bgg_id
       ) first_play ON first_play.bgg_id = ce.bgg_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY first_play.first_play_date DESC, ${SQL_RESOLVED_GAME_NAME} COLLATE NOCASE ASC
       LIMIT ?`,
    )
    .all(
      today,
      `-${RESCUED_LOOKBACK_DAYS} days`,
      RESCUED_LIMIT,
    ) as unknown as Array<{
    bgg_id: number;
    name: string;
    subtype: string;
    thumbnail_url: string | null;
    image_url: string | null;
    last_modified: string | null;
    date_added: string | null;
    first_play_date: string;
  }>;

  return rows.map((row) => {
    const { shelfDate, dateSource } = resolveShelfDate(
      row.date_added,
      row.last_modified,
    );
    const firstPlayDate = isoDate(row.first_play_date) ?? row.first_play_date;
    return {
      bggId: row.bgg_id,
      name: decodeHtmlEntities(row.name),
      subtype: row.subtype as GameSubtype,
      thumbnailUrl: row.thumbnail_url,
      imageUrl: row.image_url,
      firstPlayDate,
      dateAdded: isoDate(row.date_added),
      shelfDate,
      dateSource,
      daysWaited:
        shelfDate && firstPlayDate
          ? daysBetween(shelfDate, firstPlayDate)
          : null,
    };
  });
}

/**
 * Owned games with zero plays (collection count and no local play rows).
 * Oldest first by BGG Date Added, then last_modified as approximation.
 */
export function queryShelfOfShame(
  db: Db,
  params: ShelfOfShameParams = {},
): ShelfOfShameItem[] {
  const today = todayIso();
  return queryShelfRows(db, params).map((row) => mapShelfRow(row, today));
}

export function queryShelfOfShamePanel(
  db: Db,
  params: ShelfOfShameParams = {},
): ShelfOfShamePanel {
  const today = todayIso();
  const items = queryShelfRows(db, { ...params, limit: undefined }).map((row) =>
    mapShelfRow(row, today),
  );
  const shelfForStats = queryShelfRows(db, {
    includeExpansions: params.includeExpansions,
  }).map((row) => mapShelfRow(row, today));
  const ownedCount = queryOwnedCount(db, params.includeExpansions === true);
  const dated = shelfForStats.filter((item) => item.daysOnShelf != null);
  const totalDays = dated.reduce((sum, item) => sum + (item.daysOnShelf ?? 0), 0);
  const stats: ShelfOfShameStats = {
    size: shelfForStats.length,
    ownedCount,
    ownedPercent:
      ownedCount > 0
        ? Math.round((shelfForStats.length / ownedCount) * 1000) / 10
        : null,
    avgDays:
      dated.length > 0 ? Math.round((totalDays / dated.length) * 10) / 10 : null,
    totalDays,
    datedCount: dated.length,
    approximateCount: shelfForStats.filter(
      (item) => item.dateSource === "last_modified",
    ).length,
  };

  return {
    stats,
    items,
    gatheringDust: items.slice(0, DUST_LIMIT),
    rescued: queryRescued(db, params.includeExpansions === true, today),
    quickWins: items.filter(isQuickWin).slice(0, BUCKET_LIMIT),
    wantToPlay: items.filter((item) => item.wantToPlay).slice(0, BUCKET_LIMIT),
    forTrade: items.filter((item) => item.forTrade).slice(0, BUCKET_LIMIT),
  };
}
