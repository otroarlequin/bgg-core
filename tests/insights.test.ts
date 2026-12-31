import { readFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createActivityContext } from "../src/activities/context.js";
import { runInsightsPlays } from "../src/activities/insights/index.js";
import {
  fetchBrowseTop100,
  parseBrowseBoardgameHtml,
} from "../src/bgg/browse-ranks.js";
import type { CollectionEntry, Game, Play, PlayPlayer } from "../src/domain/types.js";
import { queryInsightsGames } from "../src/query/insights-games.js";
import { queryInsightsPlays } from "../src/query/insights-plays.js";
import { buildTop100Section } from "../src/query/insights.js";
import { createDatabase, createStorageService } from "../src/storage/index.js";
import { setStoredBggUsername } from "../src/storage/repos/app-settings.js";
import {
  countCollectionStatusEvents,
  listAggregatedCollectionFlags,
  listCollectionStatusEvents,
  recordCollectionStatusEvents,
} from "../src/storage/repos/collection-status-events.js";

const fixturesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "bgg",
);

function entry(
  partial: Partial<CollectionEntry> &
    Pick<CollectionEntry, "collId" | "bggId" | "name">,
): CollectionEntry {
  return {
    subtype: "boardgame",
    yearPublished: 2020,
    imageUrl: null,
    thumbnailUrl: null,
    own: false,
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
    bggRating: null,
    bggRank: null,
    lastModified: null,
    syncedAt: new Date().toISOString(),
    ...partial,
  };
}

function game(partial: Partial<Game> & Pick<Game, "bggId" | "name">): Game {
  return {
    yearPublished: 2020,
    minPlayers: 1,
    maxPlayers: 4,
    playingTime: 60,
    minPlayTime: 45,
    maxPlayTime: 90,
    weight: 2.5,
    imageUrl: null,
    thumbnailUrl: null,
    description: null,
    designers: [],
    artists: [],
    publishers: [],
    mechanics: ["Hand Management"],
    categories: ["Strategy"],
    languageDependence: null,
    bggRating: 8,
    bggRank: null,
    thingSyncedAt: new Date().toISOString(),
    ...partial,
  };
}

function play(
  partial: Partial<Play> & Pick<Play, "playId" | "bggId" | "date">,
): Play {
  return {
    gameName: "Game",
    quantity: 1,
    length: 60,
    location: "Casa",
    incomplete: false,
    nowinstats: false,
    comments: null,
    syncedAt: new Date().toISOString(),
    ...partial,
  };
}

function player(
  playId: number,
  name: string,
  username = "",
  win = false,
): PlayPlayer {
  return {
    playId,
    username,
    userid: null,
    name,
    score: "",
    win,
    color: "",
    rating: null,
  };
}

describe("parseBrowseBoardgameHtml", () => {
  it("extracts rank, id, name and thumbnail", () => {
    const html = readFileSync(join(fixturesDir, "browse-boardgame.html"), "utf8");
    const items = parseBrowseBoardgameHtml(html);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      rank: 1,
      bggId: 224517,
      name: "Brass: Birmingham",
      thumbnailUrl: "https://cf.geekdo-images.com/brass.jpg",
    });
    expect(items[2].bggId).toBe(174430);
  });

  it("merges two browse pages and caps at rank 100", async () => {
    const page1 = parseBrowseBoardgameHtml(
      readFileSync(join(fixturesDir, "browse-boardgame.html"), "utf8"),
    );
    const items = await fetchBrowseTop100(async (page) => {
      if (page === 1) {
        return readFileSync(join(fixturesDir, "browse-boardgame.html"), "utf8");
      }
      return `
        <td class="collection_rank"><a name="4"></a>
        <a href="/boardgame/123/foo" class="primary">Foo</a>
        <img src="https://cf.geekdo-images.com/foo.jpg" alt="Foo"></td>`;
    });
    expect(items.length).toBeGreaterThanOrEqual(page1.length);
    expect(items.some((item) => item.bggId === 123)).toBe(true);
    expect(items.every((item) => item.rank <= 100)).toBe(true);
  });
});

describe("collection status events", () => {
  it("writes baseline once and diffs later flag changes", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);

    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", wishlist: true }),
      entry({ collId: 2, bggId: 20, name: "Brass", own: true }),
    ]);
    const first = recordCollectionStatusEvents(
      db,
      new Map(),
      "2026-01-01T00:00:00.000Z",
    );
    expect(first.baseline).toBe(true);
    expect(first.inserted).toBe(2);
    expect(countCollectionStatusEvents(db)).toBe(2);
    expect(
      listCollectionStatusEvents(db).every((e) => e.source === "baseline"),
    ).toBe(true);

    const previous = listAggregatedCollectionFlags(db);
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", own: true }),
    ]);
    const second = recordCollectionStatusEvents(
      db,
      previous,
      "2026-03-01T00:00:00.000Z",
    );
    expect(second.baseline).toBe(false);
    expect(second.inserted).toBe(1);
    const syncs = listCollectionStatusEvents(db).filter((e) => e.source === "sync");
    expect(syncs).toHaveLength(1);
    expect(syncs[0]?.bggId).toBe(10);
    expect(syncs[0]?.own).toBe(true);
  });
});

describe("queryInsightsPlays legacy coverage", () => {
  it("builds yearly series, debuts, companions and weight", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-q-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);
    setStoredBggUsername(db, "santi");

    storage.games.upsertGame(
      db,
      game({
        bggId: 10,
        name: "Wingspan",
        weight: 2.4,
        mechanics: ["Hand Management"],
        categories: ["Animals"],
        thumbnailUrl: "http://example.com/w.jpg",
      }),
    );
    storage.games.upsertGame(
      db,
      game({
        bggId: 20,
        name: "Brass",
        weight: 3.9,
        mechanics: ["Network Building"],
        categories: ["Economic"],
      }),
    );
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({
        collId: 1,
        bggId: 10,
        name: "Wingspan",
        own: true,
        numPlays: 2,
        thumbnailUrl: "http://example.com/w.jpg",
      }),
      entry({
        collId: 2,
        bggId: 30,
        name: "Shame",
        own: true,
        numPlays: 0,
      }),
    ]);

    storage.plays.upsertPlays(storage.db, [
      {
        play: play({
          playId: 1,
          bggId: 10,
          gameName: "Wingspan",
          date: "2024-05-01",
          length: 60,
        }),
        players: [player(1, "Santi", "santi"), player(1, "Ana", "ana", true)],
      },
      {
        play: play({
          playId: 2,
          bggId: 10,
          gameName: "Wingspan",
          date: "2025-02-01",
          length: 90,
        }),
        players: [player(2, "Santi", "santi"), player(2, "Ana", "ana")],
      },
      {
        play: play({
          playId: 3,
          bggId: 20,
          gameName: "Brass",
          date: "2025-06-01",
          length: 120,
        }),
        players: [player(3, "Santi", "santi")],
      },
    ]);

    const all = queryInsightsPlays(db);
    expect(all.years).toEqual([2024, 2025]);
    expect(all.yearly[0]?.debuts).toBe(1);
    expect(all.yearly[1]?.debuts).toBe(1);
    expect(all.selected.plays).toBe(3);
    expect(all.selected.unplayedOwned.count).toBe(1);
    expect(all.players.companions[0]?.displayName).toBe("Ana");
    expect(all.players.companions[0]?.playsTogether).toBe(2);
    expect(all.players.companions.some((c) => c.username === "santi")).toBe(
      false,
    );
    expect(all.players.playerCounts.find((b) => b.id === "2")?.plays).toBe(2);
    expect(all.players.playerCounts.find((b) => b.id === "1")?.plays).toBe(1);
    expect(all.players.avgWeight).not.toBeNull();
    expect(all.curiosities.mostPlayed?.bggId).toBe(10);
    expect(all.curiosities.topMechanic?.name).toBe("Hand Management");

    const y2025 = queryInsightsPlays(db, { year: 2025 });
    expect(y2025.selectedYear).toBe(2025);
    expect(y2025.selected.plays).toBe(2);
    expect(y2025.selected.debuts).toHaveLength(1);
    expect(y2025.selected.debuts[0]?.bggId).toBe(20);
    expect(y2025.selected.debuts[0]?.playCount).toBe(1);

    const y2024 = queryInsightsPlays(db, { year: 2024 });
    expect(y2024.selected.debuts[0]?.bggId).toBe(10);
    expect(y2024.selected.debuts[0]?.playCount).toBe(1);
  });

  it("only computes wishlist-to-owned after a tracked sync transition", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-t-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);

    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", wishlist: true }),
    ]);
    recordCollectionStatusEvents(db, new Map(), "2026-01-01T00:00:00.000Z");

    const afterBaseline = queryInsightsPlays(db);
    expect(afterBaseline.selected.ownedThisPeriod).toHaveLength(0);
    expect(afterBaseline.selected.trackingSince).toBe("2026-01-01T00:00:00.000Z");

    const previous = listAggregatedCollectionFlags(db);
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", own: true }),
    ]);
    recordCollectionStatusEvents(db, previous, "2026-04-01T00:00:00.000Z");

    storage.plays.upsertPlays(storage.db, [
      {
        play: play({
          playId: 9,
          bggId: 10,
          gameName: "Wingspan",
          date: "2026-04-20",
        }),
        players: [player(9, "Santi", "santi")],
      },
    ]);

    const afterSync = queryInsightsPlays(db, { year: 2026 });
    expect(afterSync.selected.ownedThisPeriod).toHaveLength(1);
    const transition = afterSync.selected.ownedThisPeriod[0]!;
    expect(transition.daysWishlistToOwned).toBeNull();
    expect(transition.daysOwnedToFirstPlay).toBe(19);
  });

  it("measures wishlist-to-owned when both edges are sync events", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-w-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);

    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan" }),
    ]);
    recordCollectionStatusEvents(db, new Map(), "2026-01-01T00:00:00.000Z");

    let previous = listAggregatedCollectionFlags(db);
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", wishlist: true }),
    ]);
    recordCollectionStatusEvents(db, previous, "2026-02-01T00:00:00.000Z");

    previous = listAggregatedCollectionFlags(db);
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", own: true }),
    ]);
    recordCollectionStatusEvents(db, previous, "2026-03-03T00:00:00.000Z");

    const result = queryInsightsPlays(db);
    expect(result.selected.ownedThisPeriod[0]?.daysWishlistToOwned).toBe(30);
  });
});

describe("runInsightsPlays top 100", () => {
  it("marks owned games on the mosaic and uses injected browse", async () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-top-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({
        collId: 1,
        bggId: 224517,
        name: "Brass: Birmingham",
        own: true,
        thumbnailUrl: "http://local/brass.jpg",
      }),
    ]);

    const html = readFileSync(join(fixturesDir, "browse-boardgame.html"), "utf8");
    const ctx = createActivityContext({ db });
    const result = await runInsightsPlays(
      { fetchBrowsePage: async () => html },
      ctx,
    );
    expect(result.top100.items).toHaveLength(3);
    expect(result.top100.owned).toBe(1);
    const brass = result.top100.items.find((item) => item.bggId === 224517);
    expect(brass?.owned).toBe(true);
    expect(brass?.thumbnailUrl).toBe("http://local/brass.jpg");

    const merged = buildTop100Section(
      db,
      parseBrowseBoardgameHtml(html),
      "now",
    );
    expect(merged.owned).toBe(1);
  });
});

describe("queryInsightsGames", () => {
  it("summarizes owned bases, rankings, ratings and facets", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-games-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);

    storage.games.upsertGame(
      db,
      game({
        bggId: 10,
        name: "Wingspan",
        weight: 2.4,
        playingTime: 70,
        minPlayers: 1,
        maxPlayers: 5,
        yearPublished: 2019,
        designers: ["Elizabeth Hargrave"],
        publishers: ["Stonemaier Games"],
        mechanics: ["Hand Management"],
        categories: ["Animals"],
        languageDependence: "No necessary in-game text",
        bggRating: 8.1,
        bggRank: 40,
      }),
    );
    storage.games.upsertGame(
      db,
      game({
        bggId: 20,
        name: "Brass",
        weight: 3.9,
        playingTime: 120,
        minPlayers: 2,
        maxPlayers: 4,
        yearPublished: 2018,
        designers: ["Gavan Brown"],
        bggRating: 8.6,
        bggRank: 1,
      }),
    );
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({
        collId: 1,
        bggId: 10,
        name: "Wingspan",
        own: true,
        numPlays: 12,
        personalRating: 9,
        bggRating: 8.1,
        bggRank: 40,
      }),
      entry({
        collId: 2,
        bggId: 20,
        name: "Brass",
        own: true,
        numPlays: 0,
        personalRating: 8,
        bggRating: 8.6,
        bggRank: 1,
      }),
      entry({
        collId: 3,
        bggId: 30,
        name: "Wish",
        wishlist: true,
        numPlays: 0,
      }),
      entry({
        collId: 4,
        bggId: 40,
        name: "Exp",
        subtype: "boardgameexpansion",
        own: true,
      }),
    ]);

    const owned = queryInsightsGames(db);
    expect(owned.overview.ownedBase).toBe(2);
    expect(owned.overview.ownedExpansions).toBe(1);
    expect(owned.overview.with10PlusPlays).toBe(1);
    expect(owned.overview.playedPct).toBe(50);
    expect(owned.overview.ratedPct).toBe(100);
    expect(owned.rankings.inTop100).toBe(2);
    expect(owned.rankings.highest?.bggId).toBe(20);
    expect(owned.facets.designers[0]?.name).toBe("Elizabeth Hargrave");
    expect(owned.ratings.disparities[0]?.bggId).toBe(10);
    expect(owned.weightDuration.cells.flat().some((n) => n > 0)).toBe(true);

    const withWish = queryInsightsGames(db, { scope: "owned-wishlist" });
    expect(withWish.overview.ownedBase).toBe(3);
  });
});

describe("queryInsightsPlays", () => {
  it("builds overview, heatmap, h-index candidates and records", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-plays-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);
    setStoredBggUsername(db, "santi");

    storage.games.upsertGame(
      db,
      game({
        bggId: 10,
        name: "Wingspan",
        weight: 2.4,
        designers: ["Elizabeth Hargrave"],
        mechanics: ["Hand Management"],
        categories: ["Animals"],
      }),
    );
    storage.games.upsertGame(
      db,
      game({
        bggId: 20,
        name: "Brass",
        weight: 3.9,
        designers: ["Gavan Brown"],
      }),
    );
    storage.collection.upsertCollectionEntries(storage.db, [
      entry({ collId: 1, bggId: 10, name: "Wingspan", own: true, numPlays: 2 }),
    ]);

    storage.plays.upsertPlays(storage.db, [
      {
        play: play({
          playId: 1,
          bggId: 10,
          gameName: "Wingspan",
          date: "2025-01-01",
          length: 60,
          location: "Casa",
        }),
        players: [player(1, "Santi", "santi", true), player(1, "Ana", "ana")],
      },
      {
        play: play({
          playId: 2,
          bggId: 10,
          gameName: "Wingspan",
          date: "2025-01-02",
          length: 90,
          location: "Casa",
        }),
        players: [player(2, "Santi", "santi"), player(2, "Ana", "ana", true)],
      },
      {
        play: play({
          playId: 3,
          bggId: 20,
          gameName: "Brass",
          date: "2025-01-10",
          length: 120,
          location: "Board Game Arena",
        }),
        players: [player(3, "Santi", "santi", true)],
      },
    ]);

    const result = queryInsightsPlays(db, { to: "2025-01-10" });
    expect(result.overview.totalPlays).toBe(3);
    expect(result.heatmap.to).toBe("2025-01-10");
    expect(result.overview.uniqueGames).toBe(2);
    expect(result.overview.playedOnce).toBe(1);
    expect(result.overview.notOwnedPct).toBeGreaterThan(0);
    expect(result.heatmap.days.some((day) => day.playCount > 0)).toBe(true);
    expect(result.weekdays.reduce((sum, day) => sum + day.plays, 0)).toBe(3);
    expect(result.mostPlayed[0]?.bggId).toBe(10);
    expect(result.players.companions[0]?.lastPlayed).toBe("2025-01-02");
    expect(result.hIndexDetail.value).toBeGreaterThanOrEqual(1);
    expect(result.records.bestStreak).toBe(2);
    expect(result.records.longestDrought?.days).toBe(7);
    expect(result.venue.virtual).toBe(1);
    expect(result.venue.physical).toBe(2);
    expect(result.facets.designers[0]?.name).toBe("Elizabeth Hargrave");
  });

  it("counts debut playCount only inside the selected year", () => {
    const dir = mkdtempSync(join(tmpdir(), "bgg-insights-debuts-"));
    const db = createDatabase(join(dir, "test.db"));
    const storage = createStorageService(db);
    storage.plays.upsertPlays(storage.db, [
      {
        play: play({
          playId: 1,
          bggId: 10,
          gameName: "Wingspan",
          date: "2024-05-01",
        }),
        players: [],
      },
      {
        play: play({
          playId: 2,
          bggId: 10,
          gameName: "Wingspan",
          date: "2025-02-01",
        }),
        players: [],
      },
    ]);

    const y2024 = queryInsightsPlays(db, { year: 2024, to: "2024-12-31" });
    expect(y2024.selected.debuts).toHaveLength(1);
    expect(y2024.selected.debuts[0]?.playCount).toBe(1);
  });
});

describe("GET /api/insights/plays to", () => {
  it("rejects a calendar day that does not exist", async () => {
    const { insightsRoutes } = await import("../src/api/routes/insights.js");
    const res = await insightsRoutes.request("/plays?to=2026-13-40");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "to inválido" });
  });
});

describe("todayIso app timezone", () => {
  it("uses America/Bogota instead of UTC near midnight", async () => {
    const { todayIso } = await import("../src/query/insights-shared.js");
    expect(todayIso(new Date("2026-01-01T02:00:00.000Z"))).toBe("2025-12-31");
  });

  it("defaults play calendar to the app timezone day", async () => {
    const { todayIso } = await import("../src/query/insights-shared.js");
    const { queryPlayCalendar } = await import("../src/query/play-calendar.js");
    const dir = mkdtempSync(join(tmpdir(), "bgg-calendar-tz-"));
    const db = createDatabase(join(dir, "test.db"));
    const cal = queryPlayCalendar(db);
    expect(cal.to).toBe(todayIso());
    db.close();
  });
});
