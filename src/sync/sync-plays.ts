import type { BggClient } from "../bgg/client.js";
import { mapPlayItem, subtractDays } from "../bgg/mappers.js";
import type { StorageService } from "../storage/index.js";

export interface SyncPlaysResult {
  count: number;
  pages: number;
  incremental: boolean;
}

export async function syncPlays(
  storage: StorageService,
  client: BggClient,
  username: string,
  options: { incremental?: boolean; mindate?: string } = {},
): Promise<SyncPlaysResult> {
  const incremental = options.incremental ?? true;
  const previous = storage.syncState.getSyncState(storage.db, "plays");

  let mindate: string | undefined = options.mindate;
  if (!mindate && incremental && previous?.lastSyncedAt) {
    mindate = subtractDays(previous.lastSyncedAt.slice(0, 10), 1);
  }

  let page = 1;
  let total = 0;
  let count = 0;
  let snapshotComplete = true;
  const seenPlayIds = new Set<number>();
  const batch: ReturnType<typeof mapPlayItem>[] = [];

  do {
    const result = await client.getPlays({
      username,
      page,
      mindate,
    });

    total = result.plays.total ?? 0;
    const plays = result.plays.play ?? [];
    if (plays.length === 0) {
      if (total > 0 && (page - 1) * 100 < total) snapshotComplete = false;
      break;
    }

    for (const play of plays) {
      const mapped = mapPlayItem(play, new Date().toISOString());
      seenPlayIds.add(mapped.play.playId);
      batch.push(mapped);
    }

    if (batch.length >= 100) {
      count += storage.plays.upsertPlays(storage.db, batch.splice(0, batch.length));
    }

    page += 1;
  } while ((page - 1) * 100 < total);

  if (batch.length > 0) {
    count += storage.plays.upsertPlays(storage.db, batch);
  }

  const fullSnapshot = !(incremental && previous?.lastSyncedAt);
  if (fullSnapshot && snapshotComplete) {
    if (seenPlayIds.size === 0) {
      const local = mindate
        ? (storage.db
            .prepare("SELECT COUNT(*) AS n FROM plays WHERE date >= ?")
            .get(mindate) as { n: number })
        : (storage.db.prepare("SELECT COUNT(*) AS n FROM plays").get() as {
            n: number;
          });
      if (local.n > 0) {
        throw new Error(
          "BGG devolvió partidas vacías; no se borró el historial local.",
        );
      }
    }
    storage.plays.deletePlaysNotInSnapshot(storage.db, seenPlayIds, mindate);
  }

  storage.syncState.setSyncState(
    storage.db,
    "plays",
    new Date().toISOString(),
    { count, pages: page - 1, incremental: incremental && !!previous, mindate },
  );

  return { count, pages: page - 1, incremental: incremental && !!previous };
}
