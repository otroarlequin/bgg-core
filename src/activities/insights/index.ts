import {
  defaultFetchBrowsePage,
  fetchBrowseTop100,
  type BrowsePageFetchFn,
} from "../../bgg/browse-ranks.js";
import {
  queryInsightsGames,
  type InsightsGamesParams,
  type InsightsGamesResult,
} from "../../query/insights-games.js";
import {
  queryInsightsPlays,
  type InsightsPlaysParams,
  type InsightsPlaysResult,
} from "../../query/insights-plays.js";
import {
  buildTop100Section,
  type InsightsTop100,
} from "../../query/insights.js";
import {
  getBggTop100Cache,
  setBggTop100Cache,
} from "../../storage/repos/bgg-top-ranks-cache.js";
import type { Db } from "../../storage/database.js";
import type { Activity, ActivityContext } from "../types.js";

export interface InsightsRunParams {
  year?: number;
  fetchBrowsePage?: BrowsePageFetchFn;
}

export async function loadTop100Section(
  db: Db,
  fetchBrowsePage?: BrowsePageFetchFn,
): Promise<InsightsTop100> {
  let top100 = buildTop100Section(db, [], null, null);
  try {
    const cached = getBggTop100Cache(db);
    if (cached) {
      top100 = buildTop100Section(db, cached.items, cached.fetchedAt);
    } else {
      const items = await fetchBrowseTop100(
        fetchBrowsePage ?? defaultFetchBrowsePage,
      );
      const fetchedAt = setBggTop100Cache(db, items);
      top100 = buildTop100Section(db, items, fetchedAt);
    }
  } catch (error) {
    top100 = buildTop100Section(
      db,
      [],
      null,
      error instanceof Error ? error.message : String(error),
    );
  }
  return top100;
}

export async function runInsightsGames(
  params: InsightsGamesParams & { fetchBrowsePage?: BrowsePageFetchFn },
  ctx: ActivityContext,
): Promise<InsightsGamesResult> {
  const local = queryInsightsGames(ctx.storage.db, { scope: params.scope });
  const top100 = await loadTop100Section(
    ctx.storage.db,
    params.fetchBrowsePage,
  );
  return {
    ...local,
    top100,
    isProfile: process.env.APP_MODE === "profile",
  };
}

export async function runInsightsPlays(
  params: InsightsPlaysParams & { fetchBrowsePage?: BrowsePageFetchFn },
  ctx: ActivityContext,
): Promise<InsightsPlaysResult> {
  const local = queryInsightsPlays(ctx.storage.db, {
    year: params.year,
    to: params.to,
  });
  const top100 = await loadTop100Section(
    ctx.storage.db,
    params.fetchBrowsePage,
  );
  return {
    ...local,
    top100,
    isProfile: process.env.APP_MODE === "profile",
  };
}

export const insightsActivity: Activity<InsightsRunParams, InsightsPlaysResult> =
  {
    id: "insights",
    name: "Insights",
    kind: "analytical",
    description:
      "Partidas por año, mosaico del top 100 BGG y con quién (y a qué peso) sueles jugar.",
    async run(params, ctx) {
      const raw = params ?? {};
      const yearNum = raw.year != null ? Number(raw.year) : undefined;
      return runInsightsPlays(
        {
          year:
            yearNum != null && Number.isFinite(yearNum) ? yearNum : undefined,
          fetchBrowsePage: raw.fetchBrowsePage,
        },
        ctx,
      );
    },
  };
