import { Hono } from "hono";
import {
  runInsightsGames,
  runInsightsPlays,
} from "../../activities/insights/index.js";
import type { InsightsGamesScope } from "../../query/insights-games.js";
import { getActivityContext } from "../context.js";
import { isIsoDate } from "../http-security.js";

export const insightsRoutes = new Hono();

function parseYear(raw: string | undefined): { year?: number; error?: string } {
  if (!raw) return {};
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1970 || parsed > 2100) {
    return { error: "year inválido" };
  }
  return { year: parsed };
}

insightsRoutes.get("/games", async (c) => {
  const scopeRaw = c.req.query("scope");
  let scope: InsightsGamesScope = "owned";
  if (scopeRaw) {
    if (scopeRaw !== "owned" && scopeRaw !== "owned-wishlist") {
      return c.json({ message: "scope inválido" }, 400);
    }
    scope = scopeRaw;
  }
  try {
    const result = await runInsightsGames({ scope }, getActivityContext());
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});

insightsRoutes.get("/plays", async (c) => {
  const parsed = parseYear(c.req.query("year"));
  if (parsed.error) return c.json({ message: parsed.error }, 400);
  const toRaw = c.req.query("to");
  if (toRaw && !isIsoDate(toRaw)) {
    return c.json({ message: "to inválido" }, 400);
  }
  try {
    const result = await runInsightsPlays(
      { year: parsed.year, to: toRaw },
      getActivityContext(),
    );
    return c.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});
