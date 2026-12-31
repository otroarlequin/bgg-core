import type { BrowseRankItem } from "../bgg/browse-ranks.js";
import type { Db } from "../storage/database.js";
import { type CollectionStatusEvent } from "../storage/repos/collection-status-events.js";
import { daysBetween, yearOf } from "./insights-shared.js";

export interface InsightsParams {
  year?: number;
  ownerUsername?: string | null;
}

export interface InsightsYearBucket {
  year: number;
  plays: number;
  uniqueGames: number;
  hours: number;
  debuts: number;
}

export interface InsightsGameRef {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
}

export interface InsightsDebut extends InsightsGameRef {
  firstPlay: string;
  playCount: number;
}

export interface InsightsCollectionTransition extends InsightsGameRef {
  ownedAt: string;
  wishlistAt: string | null;
  daysWishlistToOwned: number | null;
  firstPlay: string | null;
  daysOwnedToFirstPlay: number | null;
}

export interface InsightsCompanion {
  key: string;
  displayName: string;
  username: string;
  playsTogether: number;
  uniqueGames: number;
  wins: number;
  winRate: number | null;
  avgWeight: number | null;
}

export interface InsightsPlayerCountBucket {
  id: "1" | "2" | "3" | "4" | "5" | "6+";
  plays: number;
}

export interface InsightsWeightBucket {
  id: "light" | "medium" | "heavy";
  label: string;
  plays: number;
}

export interface InsightsCuriosity {
  mostPlayed: (InsightsGameRef & { plays: number }) | null;
  soloPlays: number;
  multiPlays: number;
  topMechanic: { name: string; plays: number } | null;
  topCategory: { name: string; plays: number } | null;
  currentStreak: number;
}

export interface InsightsTop100Item extends BrowseRankItem {
  owned: boolean;
}

export interface InsightsTop100 {
  owned: number;
  items: InsightsTop100Item[];
  fetchedAt: string | null;
  error: string | null;
}

export interface InsightsResult {
  years: number[];
  selectedYear: number | null;
  yearly: InsightsYearBucket[];
  selected: {
    plays: number;
    uniqueGames: number;
    hours: number;
    hIndex: number;
    debuts: InsightsDebut[];
    unplayedOwned: { count: number; sample: InsightsGameRef[] };
    ownedThisPeriod: InsightsCollectionTransition[];
    trackingSince: string | null;
  };
  players: {
    companions: InsightsCompanion[];
    playerCounts: InsightsPlayerCountBucket[];
    avgWeight: number | null;
    weightBuckets: InsightsWeightBucket[];
  };
  curiosities: InsightsCuriosity;
  top100: InsightsTop100;
  isProfile: boolean;
}

export function inSelectedYear(iso: string, year: number | null): boolean {
  if (year == null) return true;
  return yearOf(iso) === year;
}

export function playDateRange(year: number | null): { from?: string; to?: string } {
  if (year == null) return {};
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function playerCountId(n: number): InsightsPlayerCountBucket["id"] {
  if (n <= 1) return "1";
  if (n === 2) return "2";
  if (n === 3) return "3";
  if (n === 4) return "4";
  if (n === 5) return "5";
  return "6+";
}

export function weightBucketId(weight: number): InsightsWeightBucket["id"] {
  if (weight < 2) return "light";
  if (weight <= 3.2) return "medium";
  return "heavy";
}

export function emptyPlayerCounts(): InsightsPlayerCountBucket[] {
  return (
    ["1", "2", "3", "4", "5", "6+"] as InsightsPlayerCountBucket["id"][]
  ).map((id) => ({ id, plays: 0 }));
}

export function emptyWeightBuckets(): InsightsWeightBucket[] {
  return [
    { id: "light", label: "Ligero (< 2.0)", plays: 0 },
    { id: "medium", label: "Medio (2.0–3.2)", plays: 0 },
    { id: "heavy", label: "Pesado (> 3.2)", plays: 0 },
  ];
}

export function topFacet(
  counts: Map<string, number>,
): { name: string; plays: number } | null {
  let best: { name: string; plays: number } | null = null;
  for (const [name, plays] of counts) {
    if (!best || plays > best.plays) best = { name, plays };
  }
  return best;
}

export function computeOwnedTransitions(
  events: CollectionStatusEvent[],
  firstPlayById: Map<number, string>,
  namesById: Map<number, { name: string; thumbnailUrl: string | null }>,
  year: number | null,
): InsightsCollectionTransition[] {
  const byGame = new Map<number, CollectionStatusEvent[]>();
  for (const event of events) {
    const list = byGame.get(event.bggId) ?? [];
    list.push(event);
    byGame.set(event.bggId, list);
  }

  const out: InsightsCollectionTransition[] = [];
  for (const [bggId, list] of byGame) {
    let prev: CollectionStatusEvent | null = null;
    let trackedWishlistAt: string | null = null;

    for (const event of list) {
      if (event.source === "sync" && !prev) {
        if (event.wishlist) trackedWishlistAt = event.observedAt;
        if (event.own && inSelectedYear(event.observedAt, year)) {
          const firstPlay = firstPlayById.get(bggId) ?? null;
          const daysOwnedToFirstPlay =
            firstPlay && firstPlay >= event.observedAt.slice(0, 10)
              ? daysBetween(event.observedAt, firstPlay)
              : null;
          const meta = namesById.get(bggId);
          out.push({
            bggId,
            name: meta?.name ?? `Juego #${bggId}`,
            thumbnailUrl: meta?.thumbnailUrl ?? null,
            ownedAt: event.observedAt,
            wishlistAt: event.wishlist ? event.observedAt : null,
            daysWishlistToOwned: null,
            firstPlay,
            daysOwnedToFirstPlay,
          });
        }
      } else if (event.source === "sync" && prev) {
        if (!prev.wishlist && event.wishlist) {
          trackedWishlistAt = event.observedAt;
        }
        if (!prev.own && event.own) {
          if (prev.wishlist && prev.source === "sync" && !trackedWishlistAt) {
            trackedWishlistAt = prev.observedAt;
          }
          if (inSelectedYear(event.observedAt, year)) {
            const firstPlay = firstPlayById.get(bggId) ?? null;
            const daysOwnedToFirstPlay =
              firstPlay && firstPlay >= event.observedAt.slice(0, 10)
                ? daysBetween(event.observedAt, firstPlay)
                : null;
            const daysWishlistToOwned =
              trackedWishlistAt != null
                ? daysBetween(trackedWishlistAt, event.observedAt)
                : null;
            const meta = namesById.get(bggId);
            out.push({
              bggId,
              name: meta?.name ?? `Juego #${bggId}`,
              thumbnailUrl: meta?.thumbnailUrl ?? null,
              ownedAt: event.observedAt,
              wishlistAt: trackedWishlistAt,
              daysWishlistToOwned,
              firstPlay,
              daysOwnedToFirstPlay,
            });
          }
        }
      }
      prev = event;
    }
  }

  return out.sort((a, b) => b.ownedAt.localeCompare(a.ownedAt));
}

export function buildTop100Section(
  db: Db,
  ranks: BrowseRankItem[],
  fetchedAt: string | null,
  error: string | null = null,
): InsightsTop100 {
  const ownedIds = new Set(
    (
      db
        .prepare("SELECT DISTINCT bgg_id FROM collection_entries WHERE own = 1")
        .all() as Array<{ bgg_id: number }>
    ).map((row) => row.bgg_id),
  );

  const thumbs = db
    .prepare(
      `SELECT ce.bgg_id, COALESCE(g.thumbnail_url, ce.thumbnail_url) AS thumbnail_url
       FROM collection_entries ce
       LEFT JOIN games g ON g.bgg_id = ce.bgg_id`,
    )
    .all() as Array<{ bgg_id: number; thumbnail_url: string | null }>;
  const thumbById = new Map(
    thumbs.map((row) => [row.bgg_id, row.thumbnail_url]),
  );

  const items: InsightsTop100Item[] = ranks
    .filter((item) => item.rank >= 1 && item.rank <= 100)
    .sort((a, b) => a.rank - b.rank)
    .map((item) => ({
      ...item,
      owned: ownedIds.has(item.bggId),
      thumbnailUrl: thumbById.get(item.bggId) ?? item.thumbnailUrl,
    }));

  return {
    owned: items.filter((item) => item.owned).length,
    items,
    fetchedAt,
    error,
  };
}
