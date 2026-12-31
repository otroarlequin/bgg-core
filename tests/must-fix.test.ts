import { copyFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CollectionEntry, Play, PlayPlayer } from "../src/domain/types.js";
import { createQueryService } from "../src/query/index.js";
import { createDatabase, createStorageService } from "../src/storage/index.js";
import { copySqliteDatabase } from "../src/storage/sqlite-snapshot.js";
import { setSyncState } from "../src/storage/repos/sync-state.js";
import { syncCollection } from "../src/sync/sync-collection.js";
import { syncPlays } from "../src/sync/sync-plays.js";

function createTestContext() {
  const dir = mkdtempSync(join(tmpdir(), "bgg-must-fix-"));
  const dbPath = join(dir, "test.db");
  const db = createDatabase(dbPath);
  const storage = createStorageService(db);
  const queries = createQueryService(db);
  return { db, storage, queries, dbPath, dir };
}

function collectionEntry(
  partial: Partial<CollectionEntry> &
    Pick<CollectionEntry, "collId" | "bggId" | "name">,
): CollectionEntry {
  return {
    subtype: "boardgame",
    yearPublished: 2020,
    imageUrl: null,
    thumbnailUrl: null,
    own: true,
    prevOwned: false,
    forTrade: false,
    want: false,
    wantToPlay: false,
    wantToBuy: false,
    wishlist: false,
    preordered: false,
    hasParts: false,
    wantParts: false,
    personalRating: null,
    comment: null,
    wishlistPriority: null,
    numPlays: 0,
    bggRating: 7,
    bggRank: null,
    lastModified: null,
    syncedAt: new Date().toISOString(),
    ...partial,
  };
}

function playItem(
  playId: number,
  bggId: number,
  date: string,
  quantity = 1,
): { play: Play; players: PlayPlayer[] } {
  return {
    play: {
      playId,
      bggId,
      gameName: `Game ${bggId}`,
      date,
      quantity,
      length: 30,
      location: "",
      incomplete: false,
      nowinstats: false,
      comments: null,
      syncedAt: new Date().toISOString(),
    },
    players: [],
  };
}

function bggCollectionItem(collId: number, bggId: number, name: string) {
  return {
    collid: collId,
    objectid: bggId,
    subtype: "boardgame",
    name: [{ sortindex: 1, "#text": name }],
    yearpublished: 2020,
    status: { own: 1 },
  };
}

describe("sqlite WAL snapshot", () => {
  it("copying only the .db of an open WAL database loses schema", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-wal-"));
    const dbPath = join(dir, "live.db");
    const db = createDatabase(dbPath);
    db.prepare(
      "INSERT INTO games (bgg_id, name, thing_synced_at) VALUES (1, 'Wal Game', ?)",
    ).run(new Date().toISOString());

    const naive = join(dir, "naive.db");
    copyFileSync(dbPath, naive);
    expect(() => {
      const copied = new DatabaseSync(naive);
      copied.prepare("SELECT name FROM games").get();
      copied.close();
    }).toThrow(/no such table/i);

    const safe = join(dir, "safe.db");
    copySqliteDatabase(dbPath, safe);
    const copied = new DatabaseSync(safe);
    const row = copied.prepare("SELECT name FROM games WHERE bgg_id = 1").get() as {
      name: string;
    };
    expect(row.name).toBe("Wal Game");
    copied.close();
    db.close();
  });
});

describe("full sync removes rows BGG no longer returns", () => {
  it("drops collection entries missing from a full snapshot and keeps local wishlist", async () => {
    const { storage } = createTestContext();
    storage.collection.upsertCollectionEntries(storage.db, [
      collectionEntry({ collId: 1, bggId: 100, name: "Keep" }),
      collectionEntry({ collId: 2, bggId: 200, name: "Gone" }),
    ]);
    storage.collection.upsertLocalWishlist(storage.db, {
      bggId: 300,
      name: "Local wish",
      yearPublished: 2021,
      imageUrl: null,
      thumbnailUrl: null,
      bggRating: null,
      bggRank: null,
      wishlistPriority: 3,
    });

    const client = {
      getCollection: async (params: Record<string, unknown>) => {
        if (params.subtype === "boardgameexpansion") {
          return { items: { item: [] } };
        }
        return { items: { item: [bggCollectionItem(1, 100, "Keep")] } };
      },
    };

    await syncCollection(storage, client as never, "soleda", {
      incremental: false,
      fetchDates: async () => [],
    });

    expect(storage.collection.getCollectionEntryByBggId(storage.db, 100)?.name).toBe(
      "Keep",
    );
    expect(storage.collection.getCollectionEntryByBggId(storage.db, 200)).toBeNull();
    expect(
      storage.collection.getCollectionEntryByBggId(storage.db, 300)?.collId,
    ).toBe(-300);
  });

  it("does not drop missing collection rows on incremental sync", async () => {
    const { storage } = createTestContext();
    storage.collection.upsertCollectionEntries(storage.db, [
      collectionEntry({ collId: 1, bggId: 100, name: "Keep" }),
      collectionEntry({ collId: 2, bggId: 200, name: "Still local" }),
    ]);
    setSyncState(storage.db, "collection", "2026-11-12T08:00:00.000Z");

    const client = {
      getCollection: async () => ({ items: { item: [] } }),
    };

    await syncCollection(storage, client as never, "soleda", {
      incremental: true,
      fetchDates: async () => [],
    });

    expect(
      storage.collection.getCollectionEntryByBggId(storage.db, 200)?.name,
    ).toBe("Still local");
  });

  it("does not wipe the collection when a full snapshot comes back empty", async () => {
    const { storage } = createTestContext();
    storage.collection.upsertCollectionEntries(storage.db, [
      collectionEntry({ collId: 1, bggId: 100, name: "Keep" }),
    ]);
    setSyncState(storage.db, "collection", "2026-11-12T08:00:00.000Z");

    const client = {
      getCollection: async () => ({ items: { item: [] } }),
    };

    await expect(
      syncCollection(storage, client as never, "soleda", {
        incremental: false,
        fetchDates: async () => [],
      }),
    ).rejects.toThrow(/colección vacía/i);

    expect(
      storage.collection.getCollectionEntryByBggId(storage.db, 100)?.name,
    ).toBe("Keep");
  });

  it("drops plays missing from a full snapshot", async () => {
    const { storage } = createTestContext();
    storage.plays.upsertPlays(storage.db, [
      playItem(1, 100, "2026-01-01"),
      playItem(2, 100, "2026-01-02"),
    ]);

    const client = {
      getPlays: async () => ({
        plays: {
          total: 1,
          play: [
            {
              id: "1",
              date: "2026-01-01",
              quantity: "1",
              length: "30",
              incomplete: "0",
              nowinstats: "0",
              item: { objectid: "100", name: "Game 100" },
            },
          ],
        },
      }),
    };

    await syncPlays(storage, client as never, "soleda", { incremental: false });

    const remaining = storage.db
      .prepare("SELECT play_id FROM plays ORDER BY play_id")
      .all() as Array<{ play_id: number }>;
    expect(remaining.map((row) => row.play_id)).toEqual([1]);
  });

  it("respects mindate when pruning plays", async () => {
    const { storage } = createTestContext();
    storage.plays.upsertPlays(storage.db, [
      playItem(1, 100, "2024-01-01"),
      playItem(2, 100, "2026-06-01"),
      playItem(3, 100, "2026-06-02"),
    ]);

    const client = {
      getPlays: async () => ({
        plays: {
          total: 1,
          play: [
            {
              id: "2",
              date: "2026-06-01",
              quantity: "1",
              length: "30",
              incomplete: "0",
              nowinstats: "0",
              item: { objectid: "100", name: "Game 100" },
            },
          ],
        },
      }),
    };

    await syncPlays(storage, client as never, "soleda", {
      incremental: false,
      mindate: "2026-01-01",
    });

    const remaining = storage.db
      .prepare("SELECT play_id FROM plays ORDER BY play_id")
      .all() as Array<{ play_id: number }>;
    expect(remaining.map((row) => row.play_id)).toEqual([1, 2]);
  });

  it("does not wipe plays when a full snapshot comes back empty", async () => {
    const { storage } = createTestContext();
    storage.plays.upsertPlays(storage.db, [playItem(1, 100, "2026-01-01")]);
    setSyncState(storage.db, "plays", "2026-11-12T08:00:00.000Z");

    const client = {
      getPlays: async () => ({ plays: { total: 0, play: [] } }),
    };

    await expect(
      syncPlays(storage, client as never, "soleda", { incremental: false }),
    ).rejects.toThrow(/partidas vacías/i);

    const remaining = storage.db
      .prepare("SELECT play_id FROM plays ORDER BY play_id")
      .all() as Array<{ play_id: number }>;
    expect(remaining.map((row) => row.play_id)).toEqual([1]);
  });
});

describe("UI and cron sync drop BGG deletions", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("prunes a collection row BGG no longer returns", async () => {
    vi.stubEnv("BGG_TOKEN", "token");
    vi.stubEnv("BGG_USERNAME", "soleda");
    vi.resetModules();

    vi.doMock("../src/bgg/collection-dates.js", () => ({
      fetchCollectionDateAdded: async () => [],
    }));

    vi.doMock("../src/bgg/client.js", () => ({
      createBggClient: () => ({
        getCollection: async (params: Record<string, unknown>) => {
          if (params.subtype === "boardgameexpansion") {
            return { items: { item: [] } };
          }
          return { items: { item: [bggCollectionItem(1, 100, "Keep")] } };
        },
        getPlays: async () => ({
          plays: {
            total: 1,
            play: [
              {
                id: "1",
                date: "2026-01-01",
                quantity: "1",
                length: "30",
                incomplete: "0",
                nowinstats: "0",
                item: { objectid: "100", name: "Game 100" },
              },
            ],
          },
        }),
      }),
    }));

    const { createDatabase, createStorageService } = await import(
      "../src/storage/index.js"
    );
    const { setSyncState: setState } = await import(
      "../src/storage/repos/sync-state.js"
    );
    const { loadConfig } = await import("../src/config/index.js");
    const { runBggSync } = await import("../src/sync/incremental.js");

    const dir = mkdtempSync(join(tmpdir(), "bgg-ui-sync-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);
    storage.collection.upsertCollectionEntries(db, [
      collectionEntry({ collId: 1, bggId: 100, name: "Keep" }),
      collectionEntry({ collId: 2, bggId: 200, name: "Gone" }),
    ]);
    storage.plays.upsertPlays(db, [
      playItem(1, 100, "2026-01-01"),
      playItem(2, 100, "2026-01-02"),
    ]);
    setState(db, "collection", "2026-11-12T08:00:00.000Z");
    setState(db, "plays", "2026-11-12T08:00:00.000Z");

    const result = await runBggSync(db, loadConfig());
    expect(result.collection?.incremental).toBe(false);
    expect(result.plays?.incremental).toBe(false);
    expect(storage.collection.getCollectionEntryByBggId(db, 200)).toBeNull();
    const remainingPlays = db
      .prepare("SELECT play_id FROM plays ORDER BY play_id")
      .all() as Array<{ play_id: number }>;
    expect(remainingPlays.map((row) => row.play_id)).toEqual([1]);
    db.close();
  });
});

describe("local wishlist does not duplicate plays", () => {
  it("replaces synthetic coll_id on sync upsert and counts each play once", () => {
    const { storage, queries } = createTestContext();
    storage.collection.upsertLocalWishlist(storage.db, {
      bggId: 100,
      name: "Wish Game",
      yearPublished: 2020,
      imageUrl: null,
      thumbnailUrl: null,
      bggRating: 7,
      bggRank: null,
      wishlistPriority: 3,
    });
    storage.plays.upsertPlays(storage.db, [playItem(9, 100, "2026-02-01", 2)]);

    storage.collection.upsertCollectionEntries(storage.db, [
      collectionEntry({
        collId: 555,
        bggId: 100,
        name: "Wish Game",
        own: false,
        wishlist: true,
      }),
    ]);

    const rows = storage.db
      .prepare("SELECT coll_id FROM collection_entries WHERE bgg_id = 100")
      .all() as Array<{ coll_id: number }>;
    expect(rows).toEqual([{ coll_id: 555 }]);

    const stats = queries.queryPlayStats();
    expect(stats.totalPlays).toBe(2);
    expect(queries.queryCollection({ wishlist: true })).toHaveLength(1);
    expect(queries.queryPlays()).toHaveLength(1);
  });

  it("counts plays once even if a synthetic duplicate is still stored", () => {
    const { storage, queries } = createTestContext();
    storage.collection.upsertCollectionEntries(storage.db, [
      collectionEntry({
        collId: 555,
        bggId: 100,
        name: "Wish Game",
        own: false,
        wishlist: true,
      }),
    ]);
    storage.db
      .prepare(
        `INSERT INTO collection_entries (
          coll_id, bgg_id, subtype, name, own, wishlist, num_plays, synced_at
        ) VALUES (-100, 100, 'boardgame', 'Wish Game', 0, 1, 0, ?)`,
      )
      .run(new Date().toISOString());
    storage.plays.upsertPlays(storage.db, [playItem(9, 100, "2026-02-01", 2)]);

    expect(queries.queryPlayStats().totalPlays).toBe(2);
    expect(queries.queryCollection({ wishlist: true })).toHaveLength(1);
    expect(queries.queryDashboardSummary().collection.wishlist).toBe(1);
  });

  it("does not suggest the same game twice in what-to-play or smart wishlist", () => {
    const { storage, queries } = createTestContext();
    storage.collection.upsertCollectionEntries(storage.db, [
      collectionEntry({
        collId: 555,
        bggId: 100,
        name: "Dup Owned",
        own: true,
      }),
      collectionEntry({
        collId: 777,
        bggId: 200,
        name: "Dup Wish",
        own: false,
        wishlist: true,
      }),
    ]);
    storage.db
      .prepare(
        `INSERT INTO collection_entries (
          coll_id, bgg_id, subtype, name, own, wishlist, num_plays, synced_at
        ) VALUES
          (-100, 100, 'boardgame', 'Dup Owned', 1, 0, 0, ?),
          (-200, 200, 'boardgame', 'Dup Wish', 0, 1, 0, ?)`,
      )
      .run(new Date().toISOString(), new Date().toISOString());

    const play = queries.queryWhatToPlay({
      players: 2,
      maxTimeMinutes: 120,
      seed: 1,
    });
    expect(play.suggestions.filter((item) => item.bggId === 100)).toHaveLength(1);

    const wish = queries.querySmartWishlist({ mode: "balance" });
    expect(
      wish.localSuggestions.filter((item) => item.bggId === 200),
    ).toHaveLength(1);
    expect(wish.profile.ownedCount).toBe(1);
  });
});

describe("profile session replace", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function loadProfileApp() {
    const dir = mkdtempSync(join(tmpdir(), "bgg-profile-replace-"));
    vi.stubEnv("PROFILE_SESSIONS_DIR", dir);
    vi.stubEnv("PROFILE_MAX_SESSIONS", "2");
    vi.resetModules();

    vi.doMock("../src/profile/bootstrap-sync.js", () => ({
      bootstrapProfileSync: vi.fn(async () => ({
        username: "x",
        collection: { count: 0, incremental: false },
        plays: { count: 0, incremental: false, pages: 0 },
        things: { requested: 0, synced: 0, skipped: 0 },
        durationMs: 1,
        playsMindate: null,
        thingsScope: "priority",
      })),
    }));

    const store = await import("../src/profile/session-store.js");
    const { Hono } = await import("hono");
    const { profileRoutes } = await import("../src/api/routes/profile.js");
    const app = new Hono();
    app.route("/api/profile", profileRoutes);
    return { dir, store, app };
  }

  it("keeps the previous session when creating the new one fails", async () => {
    const { store, app } = await loadProfileApp();
    const existing = store.createProfileSession("alice");
    vi.spyOn(store, "createProfileSession").mockImplementation(() => {
      throw new Error("disk full");
    });

    const res = await app.request("/api/profile/session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${store.PROFILE_SESSION_COOKIE}=${existing.id}`,
      },
      body: JSON.stringify({ username: "bob" }),
    });

    expect(res.status).toBe(503);
    expect(store.getProfileSession(existing.id)?.username).toBe("alice");
    expect(existsSync(existing.dbPath)).toBe(true);
  });

  it("keeps the previous session when sync slots are full", async () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-profile-busy-"));
    vi.stubEnv("PROFILE_SESSIONS_DIR", dir);
    vi.resetModules();

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started = 0;
    vi.doMock("../src/profile/bootstrap-sync.js", () => ({
      bootstrapProfileSync: vi.fn(async () => {
        started += 1;
        await gate;
        return {
          username: "x",
          collection: { count: 0, incremental: false },
          plays: { count: 0, incremental: false, pages: 0 },
          things: { requested: 0, synced: 0, skipped: 0 },
          durationMs: 1,
          playsMindate: null,
          thingsScope: "priority",
        };
      }),
    }));

    const store = await import("../src/profile/session-store.js");
    const { Hono } = await import("hono");
    const { profileRoutes } = await import("../src/api/routes/profile.js");
    const app = new Hono();
    app.route("/api/profile", profileRoutes);

    const existing = store.createProfileSession("alice");
    const hang = (username: string) =>
      app.request("/api/profile/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username }),
      });

    const first = hang("u1");
    const second = hang("u2");
    const waitStarted = Date.now();
    while (started < 2 && Date.now() - waitStarted < 2000) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(started).toBe(2);

    const busy = await app.request("/api/profile/session", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${store.PROFILE_SESSION_COOKIE}=${existing.id}`,
      },
      body: JSON.stringify({ username: "carol" }),
    });

    expect(busy.status).toBe(429);
    expect(store.getProfileSession(existing.id)?.username).toBe("alice");
    expect(existsSync(existing.dbPath)).toBe(true);

    release();
    await Promise.all([first, second]);
  });
});
