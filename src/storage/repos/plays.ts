import type { Play, PlayPlayer } from "../../domain/types.js";
import type { Db } from "../database.js";
import { runTransaction } from "../database.js";
import { sqlNull } from "../sql-utils.js";

function upsertPlayData(db: Db, play: Play, players: PlayPlayer[]): void {
  db.prepare(
    `INSERT INTO plays (
      play_id, bgg_id, game_name, date, quantity, length,
      location, incomplete, nowinstats, comments, synced_at
    ) VALUES (
      @playId, @bggId, @gameName, @date, @quantity, @length,
      @location, @incomplete, @nowinstats, @comments, @syncedAt
    )
    ON CONFLICT(play_id) DO UPDATE SET
      bgg_id = excluded.bgg_id,
      game_name = excluded.game_name,
      date = excluded.date,
      quantity = excluded.quantity,
      length = excluded.length,
      location = excluded.location,
      incomplete = excluded.incomplete,
      nowinstats = excluded.nowinstats,
      comments = excluded.comments,
      synced_at = excluded.synced_at`,
  ).run({
    playId: play.playId,
    bggId: play.bggId,
    gameName: play.gameName,
    date: play.date,
    quantity: play.quantity,
    length: play.length,
    location: play.location,
    incomplete: play.incomplete ? 1 : 0,
    nowinstats: play.nowinstats ? 1 : 0,
    comments: sqlNull(play.comments),
    syncedAt: play.syncedAt,
  });

  db.prepare("DELETE FROM play_players WHERE play_id = ?").run(play.playId);

  const insertPlayer = db.prepare(
    `INSERT INTO play_players (
      play_id, username, userid, name, score, win, color, rating
    ) VALUES (
      @playId, @username, @userid, @playerName, @score, @win, @color, @rating
    )`,
  );

  const seen = new Set<string>();
  for (const player of players) {
    const key = `${player.username}|${player.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    insertPlayer.run({
      playId: player.playId,
      username: player.username,
      userid: sqlNull(player.userid),
      playerName: player.name,
      score: player.score,
      win: player.win ? 1 : 0,
      color: player.color,
      rating: sqlNull(player.rating),
    });
  }
}

export function upsertPlay(db: Db, play: Play, players: PlayPlayer[]): void {
  runTransaction(db, () => upsertPlayData(db, play, players));
}

export function upsertPlays(
  db: Db,
  items: Array<{ play: Play; players: PlayPlayer[] }>,
): number {
  runTransaction(db, () => {
    for (const item of items) {
      upsertPlayData(db, item.play, item.players);
    }
  });
  return items.length;
}

/**
 * After a full plays snapshot, drop local plays BGG no longer returns.
 * When `mindate` is set (Profile), only plays on/after that date are in scope.
 */
export function deletePlaysNotInSnapshot(
  db: Db,
  keepPlayIds: Iterable<number>,
  mindate?: string,
): number {
  let deleted = 0;
  runTransaction(db, () => {
    db.exec(
      "CREATE TEMP TABLE IF NOT EXISTS keep_play_ids (play_id INTEGER PRIMARY KEY)",
    );
    db.exec("DELETE FROM keep_play_ids");
    const insert = db.prepare(
      "INSERT OR IGNORE INTO keep_play_ids (play_id) VALUES (?)",
    );
    for (const playId of keepPlayIds) {
      insert.run(playId);
    }
    const result = mindate
      ? db
          .prepare(
            `DELETE FROM plays
             WHERE date >= ?
               AND play_id NOT IN (SELECT play_id FROM keep_play_ids)`,
          )
          .run(mindate)
      : db
          .prepare(
            `DELETE FROM plays
             WHERE play_id NOT IN (SELECT play_id FROM keep_play_ids)`,
          )
          .run();
    deleted = Number(result.changes ?? 0);
    db.exec("DROP TABLE keep_play_ids");
  });
  return deleted;
}

export function getLatestPlayDate(db: Db): string | null {
  const row = db
    .prepare("SELECT MAX(date) AS max_date FROM plays")
    .get() as { max_date: string | null } | undefined;
  return row?.max_date ?? null;
}
