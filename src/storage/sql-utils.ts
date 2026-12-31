export function sqlNull<T>(value: T | null | undefined): T | null {
  return value ?? null;
}

/**
 * Display title for collection rows joined to `games`.
 * A mapped "Unknown" from /thing must not hide a real collection XML name.
 */
export const SQL_RESOLVED_GAME_NAME = `COALESCE(NULLIF(g.name, 'Unknown'), NULLIF(ce.name, 'Unknown'), g.name, ce.name)`;

/**
 * Hide a local synthetic wishlist row when BGG already has a real coll_id
 * for the same game. Two real BGG coll_ids stay visible until a full sync.
 */
export const SQL_COLLECTION_CANONICAL_ROW = `NOT (
  ce.coll_id < 0
  AND EXISTS (
    SELECT 1 FROM collection_entries c_real
    WHERE c_real.bgg_id = ce.bgg_id AND c_real.coll_id > 0
  )
)`;

/** One collection_entries row per play, even if a synthetic wishlist duplicate exists. */
export const SQL_JOIN_COLLECTION_FOR_PLAY = `LEFT JOIN collection_entries ce ON ce.coll_id = (
  SELECT c_pick.coll_id
  FROM collection_entries c_pick
  WHERE c_pick.bgg_id = p.bgg_id
  ORDER BY
    (c_pick.coll_id < 0) ASC,
    (c_pick.name = 'Unknown') ASC,
    c_pick.own DESC,
    c_pick.coll_id DESC
  LIMIT 1
)`;
