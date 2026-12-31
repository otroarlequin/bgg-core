import type { BggClient } from "../bgg/client.js";
import {
  fetchCollectionDateAdded,
  type CollectionDateAddedRow,
} from "../bgg/collection-dates.js";
import {
  formatModifiedSince,
  mapCollectionItemToEntry,
} from "../bgg/mappers.js";
import type { BggCollectionItem } from "bgg-api-ts";
import type { CollectionEntry } from "../domain/types.js";
import type { StorageService } from "../storage/index.js";
import {
  listAggregatedCollectionFlags,
  recordCollectionStatusEvents,
} from "../storage/repos/collection-status-events.js";

export interface SyncCollectionResult {
  count: number;
  incremental: boolean;
  dateAddedUpdated: number;
}

export type FetchCollectionDateAddedFn = (
  username: string,
) => Promise<CollectionDateAddedRow[]>;

async function fetchCollectionPart(
  client: BggClient,
  username: string,
  params: Record<string, string | boolean | number | undefined>,
): Promise<CollectionEntry[]> {
  const syncedAt = new Date().toISOString();
  const result = await client.getCollection({
    username,
    stats: true,
    ...params,
  });

  const items = result.items.item ?? [];
  return items.map((item: BggCollectionItem) =>
    mapCollectionItemToEntry(item as Parameters<typeof mapCollectionItemToEntry>[0], syncedAt),
  );
}

async function syncCollectionDateAdded(
  storage: StorageService,
  username: string,
  options: {
    incremental: boolean;
    fetchDates?: FetchCollectionDateAddedFn;
  },
): Promise<number> {
  const missing = storage.collection.countCollectionRowsMissingDateAdded(
    storage.db,
  );
  if (options.incremental && missing === 0) return 0;

  try {
    const fetchDates = options.fetchDates ?? fetchCollectionDateAdded;
    const rows = await fetchDates(username);
    return storage.collection.updateCollectionDateAdded(storage.db, rows);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      `No se pudieron leer las fechas Date Added de BGG (${message}). El shelf usará last modified como aproximación.`,
    );
    return 0;
  }
}

export async function syncCollection(
  storage: StorageService,
  client: BggClient,
  username: string,
  options: {
    incremental?: boolean;
    fetchDates?: FetchCollectionDateAddedFn;
  } = {},
): Promise<SyncCollectionResult> {
  const requestedIncremental = options.incremental ?? true;
  const previous = storage.syncState.getSyncState(storage.db, "collection");
  const healPlaceholderNames =
    storage.collection.hasPlaceholderCollectionNames(storage.db);
  const incremental = requestedIncremental && !healPlaceholderNames;

  const baseParams: Record<string, string | boolean> = {
    stats: true,
    excludesubtype: "boardgameexpansion",
  };
  const expansionParams: Record<string, string | boolean> = {
    stats: true,
    subtype: "boardgameexpansion",
  };

  if (incremental && previous?.lastSyncedAt) {
    const modifiedSince = formatModifiedSince(previous.lastSyncedAt);
    baseParams.modifiedsince = modifiedSince;
    expansionParams.modifiedsince = modifiedSince;
  }

  const baseGames = await fetchCollectionPart(client, username, baseParams);
  const expansions = await fetchCollectionPart(client, username, expansionParams);

  const entries = [...baseGames, ...expansions];
  const previousFlags = listAggregatedCollectionFlags(storage.db);
  const fullSnapshot = !(incremental && previous?.lastSyncedAt);
  if (fullSnapshot && entries.length === 0) {
    const localReal = storage.db
      .prepare(
        "SELECT COUNT(*) AS n FROM collection_entries WHERE coll_id > 0",
      )
      .get() as { n: number };
    if (localReal.n > 0) {
      throw new Error(
        "BGG devolvió una colección vacía; no se borró la ludoteca local.",
      );
    }
  }
  const count = storage.collection.upsertCollectionEntries(storage.db, entries);
  if (fullSnapshot) {
    storage.collection.deleteCollectionEntriesNotInSnapshot(
      storage.db,
      entries.map((entry) => entry.collId),
    );
  }
  storage.collection.deleteReplacedSyntheticCollectionEntries(storage.db);
  recordCollectionStatusEvents(storage.db, previousFlags);

  const dateAddedUpdated = await syncCollectionDateAdded(storage, username, {
    incremental: incremental && !!previous,
    fetchDates: options.fetchDates,
  });

  storage.syncState.setSyncState(
    storage.db,
    "collection",
    new Date().toISOString(),
    { entryCount: count, incremental: incremental && !!previous },
  );

  return {
    count,
    incremental: incremental && !!previous,
    dateAddedUpdated,
  };
}
