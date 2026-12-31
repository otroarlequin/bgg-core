import { Hono } from "hono";
import { runPairwiseDuel } from "../../activities/pairwise-duel/index.js";
import type { PairwiseDuelParams } from "../../activities/pairwise-duel/index.js";
import {
  runPurchaseValidator,
  type PurchaseValidatorParams,
} from "../../activities/purchase-validator/index.js";
import {
  runGameCompare,
  type GameCompareParams,
} from "../../activities/game-compare/index.js";
import {
  runHotnessScout,
  type HotnessScoutRunParams,
} from "../../activities/hotness-scout/index.js";
import {
  runSmartWishlist,
  type SmartWishlistRunParams,
} from "../../activities/smart-wishlist/index.js";
import {
  runWishlistStoreMatch,
  type WishlistStoreMatchRunParams,
} from "../../activities/wishlist-store-match/index.js";
import {
  runWishlistMarket,
  type WishlistMarketRunParams,
} from "../../activities/wishlist-market/index.js";
import { runInsightsPlays } from "../../activities/insights/index.js";
import type { SmartWishlistMode } from "../../query/smart-wishlist.js";
import { getActivityContext } from "../context.js";

export const activitiesRoutes = new Hono();

activitiesRoutes.post("/pairwise-duel", async (c) => {
  const body = (await c.req.json()) as PairwiseDuelParams;
  try {
    const result = await runPairwiseDuel(body, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.get("/pairwise-duel/status", async (c) => {
  const sessionId = c.req.query("sessionId");
  const result = await runPairwiseDuel(
    {
      action: "status",
      sessionId: sessionId ? Number(sessionId) : undefined,
    },
    getActivityContext(),
  );
  return c.json(result);
});

activitiesRoutes.post("/purchase-validator", async (c) => {
  const body = (await c.req.json()) as PurchaseValidatorParams;
  try {
    const result = await runPurchaseValidator(body, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.post("/game-compare", async (c) => {
  const body = (await c.req.json()) as GameCompareParams;
  try {
    const result = await runGameCompare(body, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.get("/shelf-of-shame", (c) => {
  const includeExpansions = c.req.query("includeExpansions") === "true";
  const limitRaw = c.req.query("limit");
  const limit = limitRaw ? Number(limitRaw) : undefined;
  const playersRaw = c.req.query("players");
  const players = playersRaw ? Number(playersRaw) : undefined;
  const maxWeightRaw = c.req.query("maxWeight");
  const maxWeight = maxWeightRaw ? Number(maxWeightRaw) : undefined;
  const languageDependence =
    c.req.query("languageDependence")?.trim() || undefined;
  const categories = (c.req.queries("categories") ?? []).filter(Boolean);
  const mechanics = (c.req.queries("mechanics") ?? []).filter(Boolean);
  const ctx = getActivityContext();
  const panel = ctx.queries.queryShelfOfShamePanel({
    includeExpansions,
    players: Number.isFinite(players) ? players : undefined,
    maxWeight: Number.isFinite(maxWeight) ? maxWeight : undefined,
    languageDependence,
    categories: categories.length ? categories : undefined,
    mechanics: mechanics.length ? mechanics : undefined,
  });
  const items =
    Number.isFinite(limit) && (limit as number) > 0
      ? panel.items.slice(0, Math.min(Math.floor(limit as number), 500))
      : panel.items;
  return c.json({
    total: panel.items.length,
    items,
    stats: panel.stats,
    gatheringDust: panel.gatheringDust,
    rescued: panel.rescued,
    quickWins: panel.quickWins,
    wantToPlay: panel.wantToPlay,
    forTrade: panel.forTrade,
  });
});

activitiesRoutes.post("/what-to-play", async (c) => {
  const body = (await c.req.json()) as {
    players?: number;
    maxTimeMinutes?: number;
    maxWeight?: number;
    ownedOnly?: boolean;
    includeExpansions?: boolean;
    categories?: string | string[];
    mechanics?: string | string[];
    languageDependence?: string;
    count?: number;
    seed?: number;
    unplayedOnly?: boolean;
  };
  const players = Number(body.players);
  const maxTimeMinutes = Number(body.maxTimeMinutes);
  if (!Number.isFinite(players) || players < 1 || players > 30) {
    return c.json({ message: "players debe ser un número entre 1 y 30" }, 400);
  }
  if (
    !Number.isFinite(maxTimeMinutes) ||
    maxTimeMinutes < 1 ||
    maxTimeMinutes > 100_000
  ) {
    return c.json(
      { message: "maxTimeMinutes debe ser un número entre 1 y 100000" },
      400,
    );
  }
  const ctx = getActivityContext();
  const result = ctx.queries.queryWhatToPlay({
    players,
    maxTimeMinutes,
    maxWeight:
      body.maxWeight !== undefined && Number.isFinite(Number(body.maxWeight))
        ? Number(body.maxWeight)
        : undefined,
    ownedOnly: body.ownedOnly,
    includeExpansions: body.includeExpansions,
    categories: body.categories as string[] | undefined,
    mechanics: body.mechanics as string[] | undefined,
    languageDependence: body.languageDependence?.trim() || undefined,
    count: body.count,
    seed: body.seed,
    unplayedOnly: body.unplayedOnly === true,
  });
  return c.json({
    total: result.suggestions.length,
    poolTotal: result.poolTotal,
    suggestions: result.suggestions,
  });
});

activitiesRoutes.get("/play-calendar", (c) => {
  const from = c.req.query("from") || undefined;
  const to = c.req.query("to") || undefined;
  const ctx = getActivityContext();
  return c.json(ctx.queries.queryPlayCalendar({ from, to }));
});

activitiesRoutes.get("/play-calendar/day", (c) => {
  const date = c.req.query("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return c.json({ message: "date requerido (YYYY-MM-DD)" }, 400);
  }
  const ctx = getActivityContext();
  const items = ctx.queries.queryPlaysOnDate(date);
  return c.json({ date, total: items.length, items });
});

activitiesRoutes.get("/smart-wishlist", async (c) => {
  const modeRaw = c.req.query("mode") ?? "balance";
  const mode = (
    modeRaw === "more" || modeRaw === "gaps" || modeRaw === "balance"
      ? modeRaw
      : "balance"
  ) as SmartWishlistMode;
  const params: SmartWishlistRunParams = {
    mode,
    includeWantToPlay: c.req.query("includeWantToPlay") !== "false",
    includeExpansions: c.req.query("includeExpansions") === "true",
  };
  try {
    const result = await runSmartWishlist(params, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.get("/hotness-scout", async (c) => {
  const modeRaw = c.req.query("mode") ?? "balance";
  const mode = (
    modeRaw === "more" || modeRaw === "gaps" || modeRaw === "balance"
      ? modeRaw
      : "balance"
  ) as SmartWishlistMode;
  const params: HotnessScoutRunParams = {
    mode,
    includeExpansions: c.req.query("includeExpansions") === "true",
  };
  try {
    const result = await runHotnessScout(params, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.post("/wishlist-store-match", async (c) => {
  const body = (await c.req.json()) as WishlistStoreMatchRunParams;
  try {
    const result = await runWishlistStoreMatch(body, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.get("/insights", async (c) => {
  const yearRaw = c.req.query("year");
  let year: number | undefined;
  if (yearRaw) {
    const parsed = Number(yearRaw);
    if (!Number.isFinite(parsed) || parsed < 1970 || parsed > 2100) {
      return c.json({ message: "year inválido" }, 400);
    }
    year = parsed;
  }
  try {
    const result = await runInsightsPlays(
      { year },
      getActivityContext(),
    );
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

activitiesRoutes.post("/wishlist-market", async (c) => {
  const body = (await c.req.json()) as WishlistMarketRunParams;
  try {
    const result = await runWishlistMarket(body, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});
