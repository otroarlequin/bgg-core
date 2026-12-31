import type { Db } from "../storage/database.js";
import { loadConfig } from "../config/index.js";
import { getEffectiveBggUsername } from "../config/bgg-username.js";
import { decodeHtmlEntities } from "../utils/html-entities.js";
import { isVirtualLocation } from "../utils/play-location.js";
import {
  computeOwnedTransitions,
  emptyPlayerCounts,
  emptyWeightBuckets,
  inSelectedYear,
  playDateRange,
  playerCountId,
  topFacet,
  weightBucketId,
  type InsightsParams,
  type InsightsResult,
  type InsightsYearBucket,
} from "./insights.js";
import { queryPlayStats } from "./plays.js";
import { queryShelfOfShame } from "./shelf-of-shame.js";
import {
  listCollectionStatusEvents,
} from "../storage/repos/collection-status-events.js";
import {
  SQL_JOIN_COLLECTION_FOR_PLAY,
  SQL_RESOLVED_GAME_NAME,
} from "../storage/sql-utils.js";
import {
  addDays,
  daysBetween,
  parseJsonArray,
  pct,
  round1,
  todayIso,
  yearOf,
} from "./insights-shared.js";

export interface InsightsPlaysParams extends InsightsParams {
  /** Calendar today from the client (`YYYY-MM-DD`). Falls back to app timezone. */
  to?: string;
}

function resolveToday(to?: string): string {
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) return to;
  return todayIso();
}

export interface InsightsGamePlays {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  plays: number;
}

export interface InsightsHIndexGame extends InsightsGamePlays {
  firstPlay: string;
  lastPlay: string;
}

export interface InsightsWinGame extends InsightsGamePlays {
  wins: number;
  winRate: number;
}

export interface InsightsStreakSpan {
  from: string;
  to: string;
  length: number;
}

export interface InsightsDrought {
  from: string;
  to: string;
  days: number;
}

export interface InsightsDayRecord {
  date: string;
  plays: number;
}

export interface InsightsCompanionRich {
  key: string;
  displayName: string;
  username: string;
  playsTogether: number;
  uniqueGames: number;
  wins: number;
  winRate: number | null;
  avgWeight: number | null;
  lastPlayed: string | null;
}

export interface InsightsPlaysResult
  extends Omit<InsightsResult, "top100" | "isProfile" | "players"> {
  overview: {
    totalPlays: number;
    uniqueGames: number;
    notOwnedPct: number | null;
    playedOnce: number;
    played5Plus: number;
    played10Plus: number;
    played25Plus: number;
    avgPerWeek: number | null;
    avgPerMonth: number | null;
    avgPerYear: number | null;
    hours: number;
    hIndex: number;
  };
  heatmap: {
    from: string;
    to: string;
    days: Array<{ date: string; playCount: number }>;
  };
  weekdays: Array<{ id: string; label: string; plays: number }>;
  mostPlayed: InsightsGamePlays[];
  playedOnce: Array<InsightsGamePlays & { lastPlay: string }>;
  durationBuckets: Array<{ id: string; label: string; plays: number }>;
  facets: {
    designers: Array<{ name: string; plays: number }>;
    publishers: Array<{ name: string; plays: number }>;
    mechanics: Array<{ name: string; plays: number }>;
    categories: Array<{ name: string; plays: number }>;
  };
  players: InsightsResult["players"] & {
    companions: InsightsCompanionRich[];
  };
  hIndexDetail: {
    value: number;
    games: InsightsHIndexGame[];
    candidates: InsightsHIndexGame[];
  };
  records: {
    currentStreak: number;
    bestStreak: number;
    longestDrought: InsightsDrought | null;
    mostPlaysInDay: InsightsDayRecord | null;
    mostDebutsInDay: InsightsDayRecord | null;
    winPct: number | null;
    wins: number;
    decidedPlays: number;
    winStreak: InsightsStreakSpan | null;
    lossStreak: InsightsStreakSpan | null;
    highWinGames: InsightsWinGame[];
    lowWinGames: InsightsWinGame[];
  };
  locations: Array<{ name: string; plays: number }>;
  venue: { physical: number; virtual: number };
  top100: InsightsResult["top100"];
  isProfile: boolean;
}

const WEEKDAYS = [
  { id: "1", label: "Lun" },
  { id: "2", label: "Mar" },
  { id: "3", label: "Mié" },
  { id: "4", label: "Jue" },
  { id: "5", label: "Vie" },
  { id: "6", label: "Sáb" },
  { id: "0", label: "Dom" },
];

const DURATION_BUCKETS = [
  { id: "0-30", label: "≤ 30 min", test: (m: number) => m > 0 && m <= 30 },
  { id: "31-60", label: "31–60 min", test: (m: number) => m > 30 && m <= 60 },
  { id: "61-90", label: "61–90 min", test: (m: number) => m > 60 && m <= 90 },
  { id: "91-120", label: "91–120 min", test: (m: number) => m > 90 && m <= 120 },
  { id: "121+", label: "Más de 2 h", test: (m: number) => m > 120 },
];

function isOwnerPlayer(
  ownerUsername: string | null | undefined,
  username: string,
  name: string,
): boolean {
  const owner = ownerUsername?.trim().toLowerCase();
  if (!owner) return false;
  return (
    username.trim().toLowerCase() === owner || name.trim().toLowerCase() === owner
  );
}

function companionKey(username: string, name: string): string {
  const user = username.trim().toLowerCase();
  if (user) return `u:${user}`;
  return `n:${name.trim().toLowerCase()}`;
}

function companionLabel(username: string, name: string): string {
  const trimmedName = name.trim();
  if (trimmedName) return trimmedName;
  return username.trim() || "Jugador";
}

function weekdayId(iso: string): string {
  return String(new Date(`${iso.slice(0, 10)}T12:00:00Z`).getUTCDay());
}

function topNamed(
  counts: Map<string, number>,
  limit = 8,
): Array<{ name: string; plays: number }> {
  return [...counts.entries()]
    .map(([name, plays]) => ({ name: decodeHtmlEntities(name), plays }))
    .sort((a, b) => {
      if (b.plays !== a.plays) return b.plays - a.plays;
      return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
    })
    .slice(0, limit);
}

function bestStreakSpan(
  flags: Array<{ date: string; hit: boolean }>,
): InsightsStreakSpan | null {
  let best: InsightsStreakSpan | null = null;
  let runStart: string | null = null;
  let runLen = 0;
  let prevDate: string | null = null;

  const close = (end: string) => {
    if (runStart && runLen > 0 && (!best || runLen > best.length)) {
      best = { from: runStart, to: end, length: runLen };
    }
    runStart = null;
    runLen = 0;
  };

  for (const item of flags) {
    if (!item.hit) {
      if (prevDate) close(prevDate);
      prevDate = item.date;
      continue;
    }
    if (!runStart) runStart = item.date;
    runLen += 1;
    prevDate = item.date;
  }
  if (prevDate) close(prevDate);
  return best;
}

export function queryInsightsPlays(
  db: Db,
  params: InsightsPlaysParams = {},
): Omit<InsightsPlaysResult, "top100" | "isProfile"> {
  const selectedYear =
    params.year != null && Number.isFinite(params.year) ? params.year : null;
  const today = resolveToday(params.to);
  const ownerUsername =
    params.ownerUsername !== undefined
      ? params.ownerUsername
      : getEffectiveBggUsername(db, loadConfig()).username;

  const playRows = db
    .prepare(
      `SELECT
         p.play_id,
         p.bgg_id,
         p.date,
         p.quantity,
         p.length,
         p.location,
         p.nowinstats,
         COALESCE(g.name, p.game_name) AS name,
         COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url,
         g.weight,
         g.designers,
         g.publishers,
         g.mechanics,
         g.categories,
         ce.own,
         ce.subtype
       FROM plays p
       LEFT JOIN games g ON g.bgg_id = p.bgg_id
       ${SQL_JOIN_COLLECTION_FOR_PLAY}
       ORDER BY p.date ASC, p.play_id ASC`,
    )
    .all() as Array<{
    play_id: number;
    bgg_id: number;
    date: string;
    quantity: number;
    length: number;
    location: string;
    nowinstats: number;
    name: string;
    thumbnail_url: string | null;
    weight: number | null;
    designers: string | null;
    publishers: string | null;
    mechanics: string | null;
    categories: string | null;
    own: number | null;
    subtype: string | null;
  }>;

  const playerRows = db
    .prepare(`SELECT play_id, username, name, win FROM play_players`)
    .all() as Array<{
    play_id: number;
    username: string;
    name: string;
    win: number;
  }>;

  const playersByPlay = new Map<number, typeof playerRows>();
  for (const row of playerRows) {
    const list = playersByPlay.get(row.play_id) ?? [];
    list.push(row);
    playersByPlay.set(row.play_id, list);
  }

  const ownedIds = new Set(
    (
      db
        .prepare("SELECT DISTINCT bgg_id FROM collection_entries WHERE own = 1")
        .all() as Array<{ bgg_id: number }>
    ).map((row) => row.bgg_id),
  );

  const selected = playRows.filter((row) => inSelectedYear(row.date, selectedYear));
  const range = playDateRange(selectedYear);
  const stats = queryPlayStats(db, range);

  const yearMap = new Map<number, InsightsYearBucket>();
  const uniqueByYear = new Map<number, Set<number>>();
  for (const row of playRows) {
    const year = yearOf(row.date);
    if (year == null) continue;
    const bucket = yearMap.get(year) ?? {
      year,
      plays: 0,
      uniqueGames: 0,
      hours: 0,
      debuts: 0,
    };
    bucket.plays += row.quantity;
    bucket.hours += (row.length * row.quantity) / 60;
    yearMap.set(year, bucket);
    const set = uniqueByYear.get(year) ?? new Set<number>();
    set.add(row.bgg_id);
    uniqueByYear.set(year, set);
  }
  for (const [year, set] of uniqueByYear) {
    const bucket = yearMap.get(year);
    if (bucket) bucket.uniqueGames = set.size;
  }

  const playCountById = new Map<number, number>();
  const basePlayCountById = new Map<number, number>();
  const firstPlayById = new Map<number, string>();
  const lastPlayById = new Map<number, string>();
  const metaById = new Map<
    number,
    { name: string; thumbnailUrl: string | null }
  >();
  const winsById = new Map<number, number>();
  const decidedById = new Map<number, number>();
  const dayCounts = new Map<string, number>();
  const debutsByDay = new Map<string, number>();
  const weekdayCounts = new Map<string, number>(
    WEEKDAYS.map((item) => [item.id, 0]),
  );
  const durationBuckets = DURATION_BUCKETS.map((item) => ({
    id: item.id,
    label: item.label,
    plays: 0,
  }));
  const designerCounts = new Map<string, number>();
  const publisherCounts = new Map<string, number>();
  const mechanicCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const locationCounts = new Map<string, number>();
  let notOwnedPlays = 0;
  let physical = 0;
  let virtual = 0;
  let minutes = 0;

  const companions = new Map<
    string,
    {
      displayName: string;
      username: string;
      playsTogether: number;
      games: Set<number>;
      wins: number;
      weightSum: number;
      weightPlays: number;
      lastPlayed: string | null;
    }
  >();

  const ownerOutcomes: Array<{ date: string; hit: boolean; win: boolean }> = [];

  for (const row of playRows) {
    if (!firstPlayById.has(row.bgg_id)) firstPlayById.set(row.bgg_id, row.date);
  }
  for (const firstPlay of firstPlayById.values()) {
    const year = yearOf(firstPlay);
    if (year == null) continue;
    const bucket = yearMap.get(year);
    if (bucket) bucket.debuts += 1;
  }
  const yearly = [...yearMap.values()].sort((a, b) => a.year - b.year);
  const years = yearly.map((item) => item.year);

  const playerCounts = emptyPlayerCounts();
  const weightBuckets = emptyWeightBuckets();
  let weightSum = 0;
  let weightPlays = 0;
  let soloPlays = 0;
  let multiPlays = 0;

  for (const row of selected) {
    playCountById.set(
      row.bgg_id,
      (playCountById.get(row.bgg_id) ?? 0) + row.quantity,
    );
    if (row.subtype !== "boardgameexpansion") {
      basePlayCountById.set(
        row.bgg_id,
        (basePlayCountById.get(row.bgg_id) ?? 0) + row.quantity,
      );
    }
    lastPlayById.set(row.bgg_id, row.date);
    if (!metaById.has(row.bgg_id)) {
      metaById.set(row.bgg_id, {
        name: decodeHtmlEntities(row.name),
        thumbnailUrl: row.thumbnail_url,
      });
    }
    if (!ownedIds.has(row.bgg_id) && row.own !== 1) {
      notOwnedPlays += row.quantity;
    }
    minutes += row.length * row.quantity;
    dayCounts.set(row.date, (dayCounts.get(row.date) ?? 0) + row.quantity);
    const wd = weekdayId(row.date);
    weekdayCounts.set(wd, (weekdayCounts.get(wd) ?? 0) + row.quantity);

    if (firstPlayById.get(row.bgg_id) === row.date) {
      debutsByDay.set(row.date, (debutsByDay.get(row.date) ?? 0) + 1);
    }

    if (row.length > 0) {
      const bucket = DURATION_BUCKETS.find((item) => item.test(row.length));
      const target = durationBuckets.find((item) => item.id === bucket?.id);
      if (target) target.plays += row.quantity;
    }

    for (const name of parseJsonArray(row.designers)) {
      designerCounts.set(name, (designerCounts.get(name) ?? 0) + row.quantity);
    }
    for (const name of parseJsonArray(row.publishers)) {
      publisherCounts.set(name, (publisherCounts.get(name) ?? 0) + row.quantity);
    }
    for (const name of parseJsonArray(row.mechanics)) {
      mechanicCounts.set(name, (mechanicCounts.get(name) ?? 0) + row.quantity);
    }
    for (const name of parseJsonArray(row.categories)) {
      categoryCounts.set(name, (categoryCounts.get(name) ?? 0) + row.quantity);
    }

    const location = row.location.trim() || "Sin ubicación";
    locationCounts.set(
      location,
      (locationCounts.get(location) ?? 0) + row.quantity,
    );
    if (isVirtualLocation(row.location)) virtual += row.quantity;
    else physical += row.quantity;

    const players = playersByPlay.get(row.play_id) ?? [];
    const countId = playerCountId(players.length || 1);
    const playerBucket = playerCounts.find((item) => item.id === countId);
    if (playerBucket) playerBucket.plays += row.quantity;
    if (players.length <= 1) soloPlays += row.quantity;
    else multiPlays += row.quantity;
    if (row.weight != null) {
      weightSum += row.weight * row.quantity;
      weightPlays += row.quantity;
      const wb = weightBuckets.find(
        (item) => item.id === weightBucketId(row.weight!),
      );
      if (wb) wb.plays += row.quantity;
    }
    const owner = players.find((player) =>
      isOwnerPlayer(ownerUsername, player.username, player.name),
    );
    if (owner && row.nowinstats !== 1) {
      const win = owner.win === 1;
      ownerOutcomes.push({ date: row.date, hit: true, win });
      if (win) {
        winsById.set(row.bgg_id, (winsById.get(row.bgg_id) ?? 0) + row.quantity);
      }
      decidedById.set(
        row.bgg_id,
        (decidedById.get(row.bgg_id) ?? 0) + row.quantity,
      );
    }

    for (const player of players) {
      if (isOwnerPlayer(ownerUsername, player.username, player.name)) continue;
      if (!player.username.trim() && !player.name.trim()) continue;
      const key = companionKey(player.username, player.name);
      const current = companions.get(key) ?? {
        displayName: companionLabel(player.username, player.name),
        username: player.username.trim(),
        playsTogether: 0,
        games: new Set<number>(),
        wins: 0,
        weightSum: 0,
        weightPlays: 0,
        lastPlayed: null,
      };
      current.playsTogether += row.quantity;
      current.games.add(row.bgg_id);
      if (player.win === 1) current.wins += row.quantity;
      if (row.weight != null) {
        current.weightSum += row.weight * row.quantity;
        current.weightPlays += row.quantity;
      }
      if (!current.lastPlayed || row.date > current.lastPlayed) {
        current.lastPlayed = row.date;
      }
      companions.set(key, current);
    }
  }

  const uniqueGames = playCountById.size;
  let playedOnce = 0;
  let played5Plus = 0;
  let played10Plus = 0;
  let played25Plus = 0;
  const mostPlayed: InsightsGamePlays[] = [];
  const playedOnceList: Array<InsightsGamePlays & { lastPlay: string }> = [];
  const hGames: InsightsHIndexGame[] = [];

  for (const [bggId, plays] of playCountById) {
    const meta = metaById.get(bggId);
    const item: InsightsGamePlays = {
      bggId,
      name: meta?.name ?? `Juego #${bggId}`,
      thumbnailUrl: meta?.thumbnailUrl ?? null,
      plays,
    };
    mostPlayed.push(item);
    if (plays === 1) {
      playedOnce += 1;
      playedOnceList.push({
        ...item,
        lastPlay: lastPlayById.get(bggId) ?? "",
      });
    }
    if (plays >= 5) played5Plus += 1;
    if (plays >= 10) played10Plus += 1;
    if (plays >= 25) played25Plus += 1;
  }

  for (const [bggId, plays] of basePlayCountById) {
    const meta = metaById.get(bggId);
    hGames.push({
      bggId,
      name: meta?.name ?? `Juego #${bggId}`,
      thumbnailUrl: meta?.thumbnailUrl ?? null,
      plays,
      firstPlay: firstPlayById.get(bggId) ?? "",
      lastPlay: lastPlayById.get(bggId) ?? "",
    });
  }

  mostPlayed.sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name, "es"));
  playedOnceList.sort((a, b) => b.lastPlay.localeCompare(a.lastPlay));
  hGames.sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name, "es"));

  const hIndex = stats.hIndex;
  const hCore = hGames.filter((item) => item.plays >= hIndex).slice(0, hIndex);
  const candidates = hGames
    .filter((item) => item.plays === hIndex)
    .slice(0, 8);

  const dates = [...dayCounts.keys()].sort();
  const firstDate = dates[0] ?? today;
  const lastDate = dates[dates.length - 1] ?? today;
  const heatmapFrom =
    selectedYear != null ? `${selectedYear}-01-01` : firstDate;
  const heatmapTo =
    selectedYear != null
      ? selectedYear === yearOf(today)
        ? today
        : `${selectedYear}-12-31`
      : today;

  const heatmapDays: Array<{ date: string; playCount: number }> = [];
  if (dates.length > 0) {
    for (let d = heatmapFrom; d <= heatmapTo; d = addDays(d, 1)) {
      heatmapDays.push({ date: d, playCount: dayCounts.get(d) ?? 0 });
    }
  }

  let longestDrought: InsightsDrought | null = null;
  for (let i = 1; i < dates.length; i++) {
    const prev = dates[i - 1]!;
    const next = dates[i]!;
    const gap = daysBetween(prev, next);
    if (gap > 1 && (!longestDrought || gap - 1 > longestDrought.days)) {
      longestDrought = { from: prev, to: next, days: gap - 1 };
    }
  }

  let mostPlaysInDay: InsightsDayRecord | null = null;
  for (const [date, plays] of dayCounts) {
    if (!mostPlaysInDay || plays > mostPlaysInDay.plays) {
      mostPlaysInDay = { date, plays };
    }
  }
  let mostDebutsInDay: InsightsDayRecord | null = null;
  for (const [date, plays] of debutsByDay) {
    if (!mostDebutsInDay || plays > mostDebutsInDay.plays) {
      mostDebutsInDay = { date, plays };
    }
  }

  const wins = ownerOutcomes.filter((item) => item.win).length;
  const decidedPlays = ownerOutcomes.length;
  const winStreak = bestStreakSpan(
    ownerOutcomes.map((item) => ({ date: item.date, hit: item.win })),
  );
  const lossStreak = bestStreakSpan(
    ownerOutcomes.map((item) => ({ date: item.date, hit: !item.win })),
  );

  const winGames: InsightsWinGame[] = [];
  for (const [bggId, decided] of decidedById) {
    if (decided < 5) continue;
    const gameWins = winsById.get(bggId) ?? 0;
    const meta = metaById.get(bggId);
    winGames.push({
      bggId,
      name: meta?.name ?? `Juego #${bggId}`,
      thumbnailUrl: meta?.thumbnailUrl ?? null,
      plays: decided,
      wins: gameWins,
      winRate: gameWins / decided,
    });
  }
  const highWinGames = [...winGames]
    .sort((a, b) => b.winRate - a.winRate || b.plays - a.plays)
    .slice(0, 5);
  const lowWinGames = [...winGames]
    .sort((a, b) => a.winRate - b.winRate || b.plays - a.plays)
    .slice(0, 5);

  const spanDays = Math.max(1, daysBetween(firstDate, lastDate) + 1);
  const totalPlays = stats.totalPlays;
  const avgPerWeek = totalPlays > 0 ? round1((totalPlays / spanDays) * 7) : null;
  const avgPerMonth = totalPlays > 0 ? round1((totalPlays / spanDays) * 30.44) : null;
  const avgPerYear = totalPlays > 0 ? round1((totalPlays / spanDays) * 365.25) : null;

  const companionList: InsightsCompanionRich[] = [...companions.entries()]
    .map(([key, value]) => ({
      key,
      displayName: value.displayName,
      username: value.username,
      playsTogether: value.playsTogether,
      uniqueGames: value.games.size,
      wins: value.wins,
      winRate:
        value.playsTogether > 0 ? value.wins / value.playsTogether : null,
      avgWeight:
        value.weightPlays > 0 ? value.weightSum / value.weightPlays : null,
      lastPlayed: value.lastPlayed,
    }))
    .sort((a, b) => {
      if (b.playsTogether !== a.playsTogether) {
        return b.playsTogether - a.playsTogether;
      }
      return a.displayName.localeCompare(b.displayName, "es", {
        sensitivity: "base",
      });
    })
    .slice(0, 15);

  const calendarFrom = heatmapFrom;
  const calendarTo = heatmapTo;
  const daySet = new Set(dates);
  let bestStreak = 0;
  let run = 0;
  if (dates.length > 0) {
    for (let d = calendarFrom; d <= calendarTo; d = addDays(d, 1)) {
      if (daySet.has(d)) {
        run += 1;
        bestStreak = Math.max(bestStreak, run);
      } else {
        run = 0;
      }
    }
  }
  let currentStreak = 0;
  let cursor = calendarTo;
  if (!daySet.has(cursor)) cursor = addDays(cursor, -1);
  while (daySet.has(cursor) && cursor >= calendarFrom) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  const debuts = [];
  for (const [bggId, firstPlay] of firstPlayById) {
    if (!inSelectedYear(firstPlay, selectedYear)) continue;
    const meta = metaById.get(bggId);
    const row = playRows.find((item) => item.bgg_id === bggId);
    debuts.push({
      bggId,
      name: meta?.name ?? decodeHtmlEntities(row?.name ?? `Juego #${bggId}`),
      thumbnailUrl: meta?.thumbnailUrl ?? row?.thumbnail_url ?? null,
      firstPlay,
      playCount: playCountById.get(bggId) ?? 0,
    });
  }
  debuts.sort((a, b) => b.firstPlay.localeCompare(a.firstPlay));

  const shame = queryShelfOfShame(db, { includeExpansions: false });
  const unplayedOwned = {
    count: shame.length,
    sample: shame.slice(0, 8).map((item) => ({
      bggId: item.bggId,
      name: item.name,
      thumbnailUrl: item.thumbnailUrl,
    })),
  };

  const nameRows = db
    .prepare(
      `SELECT
         ce.bgg_id,
         ${SQL_RESOLVED_GAME_NAME} AS name,
         COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url
       FROM collection_entries ce
       LEFT JOIN games g ON g.bgg_id = ce.bgg_id`,
    )
    .all() as Array<{
    bgg_id: number;
    name: string;
    thumbnail_url: string | null;
  }>;
  const namesById = new Map(
    nameRows.map((row) => [
      row.bgg_id,
      { name: decodeHtmlEntities(row.name), thumbnailUrl: row.thumbnail_url },
    ]),
  );
  for (const row of playRows) {
    if (!namesById.has(row.bgg_id)) {
      namesById.set(row.bgg_id, {
        name: decodeHtmlEntities(row.name),
        thumbnailUrl: row.thumbnail_url,
      });
    }
  }
  const events = listCollectionStatusEvents(db);
  const trackingSince = events[0]?.observedAt ?? null;
  const ownedThisPeriod = computeOwnedTransitions(
    events,
    firstPlayById,
    namesById,
    selectedYear,
  );

  let curiositiesMostPlayed: InsightsResult["curiosities"]["mostPlayed"] = null;
  for (const [bggId, plays] of playCountById) {
    if (!curiositiesMostPlayed || plays > curiositiesMostPlayed.plays) {
      const meta = metaById.get(bggId);
      curiositiesMostPlayed = {
        bggId,
        name: meta?.name ?? `Juego #${bggId}`,
        thumbnailUrl: meta?.thumbnailUrl ?? null,
        plays,
      };
    }
  }

  return {
    years,
    selectedYear,
    yearly,
    selected: {
      plays: stats.totalPlays,
      uniqueGames: stats.uniqueGames,
      hours: Math.round((stats.totalMinutes / 60) * 10) / 10,
      hIndex,
      debuts: debuts.slice(0, 20),
      unplayedOwned,
      ownedThisPeriod,
      trackingSince,
    },
    curiosities: {
      mostPlayed: curiositiesMostPlayed,
      soloPlays,
      multiPlays,
      topMechanic: topFacet(mechanicCounts),
      topCategory: topFacet(categoryCounts),
      currentStreak,
    },
    overview: {
      totalPlays,
      uniqueGames,
      notOwnedPct: pct(notOwnedPlays, totalPlays),
      playedOnce,
      played5Plus,
      played10Plus,
      played25Plus,
      avgPerWeek,
      avgPerMonth,
      avgPerYear,
      hours: Math.round((minutes / 60) * 10) / 10,
      hIndex,
    },
    heatmap: {
      from: heatmapFrom,
      to: heatmapTo,
      days: heatmapDays,
    },
    weekdays: WEEKDAYS.map((item) => ({
      ...item,
      plays: weekdayCounts.get(item.id) ?? 0,
    })),
    mostPlayed: mostPlayed.slice(0, 10),
    playedOnce: playedOnceList.slice(0, 8),
    durationBuckets,
    facets: {
      designers: topNamed(designerCounts),
      publishers: topNamed(publisherCounts),
      mechanics: topNamed(mechanicCounts),
      categories: topNamed(categoryCounts),
    },
    players: {
      companions: companionList,
      playerCounts,
      avgWeight:
        weightPlays > 0 ? Math.round((weightSum / weightPlays) * 100) / 100 : null,
      weightBuckets,
    },
    hIndexDetail: {
      value: hIndex,
      games: hCore,
      candidates,
    },
    records: {
      currentStreak,
      bestStreak,
      longestDrought,
      mostPlaysInDay,
      mostDebutsInDay,
      winPct: pct(wins, decidedPlays),
      wins,
      decidedPlays,
      winStreak,
      lossStreak,
      highWinGames,
      lowWinGames,
    },
    locations: topNamed(locationCounts, 8).map((item) => ({
      name: item.name,
      plays: item.plays,
    })),
    venue: { physical, virtual },
  };
}
