import type { CollectionEntry } from "../../domain/types.js";
import type { Db } from "../database.js";
import { runTransaction } from "../database.js";
import { sqlNull } from "../sql-utils.js";

export function upsertCollectionEntry(db: Db, entry: CollectionEntry): void {
  db.prepare(
    `INSERT INTO collection_entries (
      coll_id, bgg_id, subtype, name, year_published, image_url, thumbnail_url,
      own, prev_owned, for_trade, want, want_to_play, want_to_buy, wishlist,
      preordered, has_parts, want_parts, personal_rating, comment,
      wishlist_priority, num_plays, bgg_rating, bgg_rank, last_modified, date_added, synced_at
    ) VALUES (
      @collId, @bggId, @subtype, @itemName, @yearPublished, @imageUrl, @thumbnailUrl,
      @own, @prevOwned, @forTrade, @want, @wantToPlay, @wantToBuy, @wishlist,
      @preordered, @hasParts, @wantParts, @personalRating, @comment,
      @wishlistPriority, @numPlays, @bggRating, @bggRank, @lastModified, @dateAdded, @syncedAt
    )
    ON CONFLICT(coll_id) DO UPDATE SET
      bgg_id = excluded.bgg_id,
      subtype = excluded.subtype,
      name = excluded.name,
      year_published = excluded.year_published,
      image_url = excluded.image_url,
      thumbnail_url = excluded.thumbnail_url,
      own = excluded.own,
      prev_owned = excluded.prev_owned,
      for_trade = excluded.for_trade,
      want = excluded.want,
      want_to_play = excluded.want_to_play,
      want_to_buy = excluded.want_to_buy,
      wishlist = excluded.wishlist,
      preordered = excluded.preordered,
      has_parts = excluded.has_parts,
      want_parts = excluded.want_parts,
      personal_rating = excluded.personal_rating,
      comment = excluded.comment,
      wishlist_priority = excluded.wishlist_priority,
      num_plays = excluded.num_plays,
      bgg_rating = excluded.bgg_rating,
      bgg_rank = excluded.bgg_rank,
      last_modified = excluded.last_modified,
      date_added = COALESCE(excluded.date_added, collection_entries.date_added),
      synced_at = excluded.synced_at`,
  ).run({
    collId: entry.collId,
    bggId: entry.bggId,
    subtype: entry.subtype,
    itemName: entry.name,
    yearPublished: sqlNull(entry.yearPublished),
    imageUrl: sqlNull(entry.imageUrl),
    thumbnailUrl: sqlNull(entry.thumbnailUrl),
    own: entry.own ? 1 : 0,
    prevOwned: entry.prevOwned ? 1 : 0,
    forTrade: entry.forTrade ? 1 : 0,
    want: entry.want ? 1 : 0,
    wantToPlay: entry.wantToPlay ? 1 : 0,
    wantToBuy: entry.wantToBuy ? 1 : 0,
    wishlist: entry.wishlist ? 1 : 0,
    preordered: entry.preordered ? 1 : 0,
    hasParts: entry.hasParts ? 1 : 0,
    wantParts: entry.wantParts ? 1 : 0,
    personalRating: sqlNull(entry.personalRating),
    comment: sqlNull(entry.comment),
    wishlistPriority: sqlNull(entry.wishlistPriority),
    numPlays: entry.numPlays,
    bggRating: sqlNull(entry.bggRating),
    bggRank: sqlNull(entry.bggRank),
    lastModified: sqlNull(entry.lastModified),
    dateAdded: sqlNull(entry.dateAdded ?? null),
    syncedAt: entry.syncedAt,
  });
  if (entry.collId > 0) {
    db.prepare(
      "DELETE FROM collection_entries WHERE bgg_id = ? AND coll_id < 0",
    ).run(entry.bggId);
  }
}

export function upsertCollectionEntries(
  db: Db,
  entries: CollectionEntry[],
): number {
  runTransaction(db, () => {
    for (const item of entries) {
      try {
        upsertCollectionEntry(db, item);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(
          `Error guardando colección collId=${item.collId} bggId=${item.bggId} (${item.name}): ${message}`,
        );
      }
    }
  });
  deleteReplacedSyntheticCollectionEntries(db);
  return entries.length;
}

/** Drop local wishlist rows (`coll_id < 0`) once BGG has a real coll_id for the same game. */
export function deleteReplacedSyntheticCollectionEntries(db: Db): number {
  const result = db
    .prepare(
      `DELETE FROM collection_entries
       WHERE coll_id < 0
         AND bgg_id IN (
           SELECT bgg_id FROM collection_entries WHERE coll_id > 0
         )`,
    )
    .run();
  return Number(result.changes ?? 0);
}

/**
 * After a full BGG collection snapshot, drop real coll_ids that BGG no longer
 * returns. Local wishlist rows (`coll_id < 0`) stay until BGG assigns a real id.
 */
export function deleteCollectionEntriesNotInSnapshot(
  db: Db,
  keepCollIds: Iterable<number>,
): number {
  let deleted = 0;
  runTransaction(db, () => {
    db.exec(
      "CREATE TEMP TABLE IF NOT EXISTS keep_coll_ids (coll_id INTEGER PRIMARY KEY)",
    );
    db.exec("DELETE FROM keep_coll_ids");
    const insert = db.prepare(
      "INSERT OR IGNORE INTO keep_coll_ids (coll_id) VALUES (?)",
    );
    for (const collId of keepCollIds) {
      insert.run(collId);
    }
    const result = db
      .prepare(
        `DELETE FROM collection_entries
         WHERE coll_id > 0
           AND coll_id NOT IN (SELECT coll_id FROM keep_coll_ids)`,
      )
      .run();
    deleted = Number(result.changes ?? 0);
    db.exec("DROP TABLE keep_coll_ids");
  });
  return deleted;
}

export function getDistinctCollectionBggIds(db: Db): number[] {
  const rows = db
    .prepare("SELECT DISTINCT bgg_id FROM collection_entries")
    .all() as Array<{ bgg_id: number }>;
  return rows.map((r) => r.bgg_id);
}

/** True when collection XML names were stored as the mapper placeholder. */
export function hasPlaceholderCollectionNames(db: Db): boolean {
  const row = db
    .prepare(
      `SELECT 1 AS ok
       FROM collection_entries
       WHERE name = 'Unknown' OR trim(name) = ''
       LIMIT 1`,
    )
    .get() as { ok: number } | undefined;
  return Boolean(row);
}

/** IDs needed for a useful profile session (owned + shortlist flags). */
export function getProfilePriorityBggIds(db: Db): number[] {
  const rows = db
    .prepare(
      `SELECT DISTINCT bgg_id FROM collection_entries
       WHERE own = 1 OR wishlist = 1 OR want_to_play = 1 OR preordered = 1`,
    )
    .all() as Array<{ bgg_id: number }>;
  return rows.map((r) => r.bgg_id);
}

export function getCollectionEntryByBggId(
  db: Db,
  bggId: number,
): CollectionEntry | null {
  const row = db
    .prepare(
      `SELECT * FROM collection_entries
       WHERE bgg_id = ?
       ORDER BY (coll_id < 0) ASC, coll_id DESC
       LIMIT 1`,
    )
    .get(bggId) as CollectionEntryRow | undefined;
  return row ? mapCollectionRow(row) : null;
}

/** Mark game as wishlist locally. Uses synthetic coll_id = -bggId when creating. */
export function upsertLocalWishlist(
  db: Db,
  input: {
    bggId: number;
    name: string;
    yearPublished: number | null;
    imageUrl: string | null;
    thumbnailUrl: string | null;
    subtype?: string;
    bggRating: number | null;
    bggRank: number | null;
    wishlistPriority: number;
    comment?: string | null;
  },
): void {
  const existing = getCollectionEntryByBggId(db, input.bggId);
  const now = new Date().toISOString();
  if (existing) {
    db.prepare(
      `UPDATE collection_entries
       SET wishlist = 1,
           wishlist_priority = ?,
           comment = COALESCE(?, comment),
           synced_at = ?
       WHERE bgg_id = ?`,
    ).run(
      input.wishlistPriority,
      input.comment?.trim() || null,
      now,
      input.bggId,
    );
    return;
  }

  const entry: CollectionEntry = {
    collId: -input.bggId,
    bggId: input.bggId,
    subtype: (input.subtype as CollectionEntry["subtype"]) ?? "boardgame",
    name: input.name,
    yearPublished: input.yearPublished,
    imageUrl: input.imageUrl,
    thumbnailUrl: input.thumbnailUrl,
    own: false,
    prevOwned: false,
    forTrade: false,
    want: false,
    wantToPlay: false,
    wantToBuy: false,
    wishlist: true,
    preordered: false,
    hasParts: false,
    wantParts: false,
    personalRating: null,
    comment: input.comment?.trim() || null,
    wishlistPriority: input.wishlistPriority,
    numPlays: 0,
    bggRating: input.bggRating,
    bggRank: input.bggRank,
    lastModified: null,
    dateAdded: null,
    syncedAt: now,
  };
  upsertCollectionEntry(db, entry);
}

interface CollectionEntryRow {
  coll_id: number;
  bgg_id: number;
  subtype: string;
  name: string;
  year_published: number | null;
  image_url: string | null;
  thumbnail_url: string | null;
  own: number;
  prev_owned: number;
  for_trade: number;
  want: number;
  want_to_play: number;
  want_to_buy: number;
  wishlist: number;
  preordered: number;
  has_parts: number;
  want_parts: number;
  personal_rating: number | null;
  comment: string | null;
  wishlist_priority: number | null;
  num_plays: number;
  bgg_rating: number | null;
  bgg_rank: number | null;
  last_modified: string | null;
  date_added: string | null;
  synced_at: string;
}

function mapCollectionRow(row: CollectionEntryRow): CollectionEntry {
  return {
    collId: row.coll_id,
    bggId: row.bgg_id,
    subtype: row.subtype as CollectionEntry["subtype"],
    name: row.name,
    yearPublished: row.year_published,
    imageUrl: row.image_url,
    thumbnailUrl: row.thumbnail_url,
    own: row.own === 1,
    prevOwned: row.prev_owned === 1,
    forTrade: row.for_trade === 1,
    want: row.want === 1,
    wantToPlay: row.want_to_play === 1,
    wantToBuy: row.want_to_buy === 1,
    wishlist: row.wishlist === 1,
    preordered: row.preordered === 1,
    hasParts: row.has_parts === 1,
    wantParts: row.want_parts === 1,
    personalRating: row.personal_rating,
    comment: row.comment,
    wishlistPriority: row.wishlist_priority,
    numPlays: row.num_plays,
    bggRating: row.bgg_rating,
    bggRank: row.bgg_rank,
    lastModified: row.last_modified,
    dateAdded: row.date_added ?? null,
    syncedAt: row.synced_at,
  };
}

export function countCollectionRowsMissingDateAdded(db: Db): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS n
       FROM collection_entries
       WHERE coll_id > 0
         AND (date_added IS NULL OR trim(date_added) = '')`,
    )
    .get() as { n: number };
  return Number(row.n ?? 0);
}

export function updateCollectionDateAdded(
  db: Db,
  rows: Array<{ collId: number; dateAdded: string }>,
): number {
  if (rows.length === 0) return 0;
  const stmt = db.prepare(
    `UPDATE collection_entries
     SET date_added = ?
     WHERE coll_id = ?`,
  );
  let updated = 0;
  runTransaction(db, () => {
    for (const row of rows) {
      const result = stmt.run(row.dateAdded, row.collId);
      updated += Number(result.changes ?? 0);
    }
  });
  return updated;
}
