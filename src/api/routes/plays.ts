import { Hono } from "hono";
import type { QueryPlaysParams } from "../../query/plays.js";
import { getQueryService } from "../context.js";
import { isIsoDate, parsePositiveInt } from "../http-security.js";

export const playsRoutes = new Hono();

function parseOptionalNumber(
  raw: string | null,
  label: string,
): { value?: number; error?: string } {
  if (raw == null || raw === "") return {};
  const value = Number(raw);
  if (!Number.isFinite(value)) return { error: `${label} inválido` };
  return { value };
}

function parsePlaysParams(
  searchParams: URLSearchParams,
): { params: QueryPlaysParams; error?: string } {
  const params: QueryPlaysParams = {};
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (from) {
    if (!isIsoDate(from)) return { params, error: "from debe ser YYYY-MM-DD" };
    params.from = from;
  }
  if (to) {
    if (!isIsoDate(to)) return { params, error: "to debe ser YYYY-MM-DD" };
    params.to = to;
  }
  if (searchParams.has("bggId")) {
    const bggId = parsePositiveInt(searchParams.get("bggId") ?? "");
    if (bggId == null) return { params, error: "bggId inválido" };
    params.bggId = bggId;
  }
  if (searchParams.has("includeIncomplete")) {
    params.includeIncomplete = searchParams.get("includeIncomplete") === "true";
  }
  if (searchParams.has("own")) params.own = searchParams.get("own") === "true";
  if (searchParams.has("wishlist")) {
    params.wishlist = searchParams.get("wishlist") === "true";
  }
  if (searchParams.has("preordered")) {
    params.preordered = searchParams.get("preordered") === "true";
  }
  if (searchParams.has("includeExpansions")) {
    params.includeExpansions = searchParams.get("includeExpansions") === "true";
  }
  if (searchParams.has("excludeVirtual")) {
    params.excludeVirtual = searchParams.get("excludeVirtual") === "true";
  }
  if (searchParams.has("designer")) {
    params.designer = searchParams.get("designer") ?? undefined;
  }
  if (searchParams.has("artist")) {
    params.artist = searchParams.get("artist") ?? undefined;
  }
  if (searchParams.has("publisher")) {
    params.publisher = searchParams.get("publisher") ?? undefined;
  }
  if (searchParams.has("categories")) {
    params.categories = searchParams.getAll("categories").filter(Boolean);
  }
  if (searchParams.has("mechanics")) {
    params.mechanics = searchParams.getAll("mechanics").filter(Boolean);
  }
  if (searchParams.has("languageDependence")) {
    params.languageDependence = searchParams.get("languageDependence") ?? undefined;
  }
  if (searchParams.has("winner")) {
    params.winner = searchParams.get("winner") ?? undefined;
  }
  if (searchParams.has("location")) {
    params.location = searchParams.get("location") ?? undefined;
  }
  if (searchParams.has("minPlays")) {
    const parsed = parseOptionalNumber(searchParams.get("minPlays"), "minPlays");
    if (parsed.error) return { params, error: parsed.error };
    params.minPlays = parsed.value;
  }
  if (searchParams.has("players")) {
    const parsed = parseOptionalNumber(searchParams.get("players"), "players");
    if (parsed.error) return { params, error: parsed.error };
    params.players = parsed.value;
  }
  if (searchParams.has("maxWeight")) {
    const parsed = parseOptionalNumber(searchParams.get("maxWeight"), "maxWeight");
    if (parsed.error) return { params, error: parsed.error };
    params.maxWeight = parsed.value;
  }
  return { params };
}

playsRoutes.get("/facets", (c) => {
  const parsed = parsePlaysParams(new URL(c.req.url).searchParams);
  if (parsed.error) return c.json({ message: parsed.error }, 400);
  return c.json(getQueryService().queryPlayFacets(parsed.params));
});

playsRoutes.get("/", (c) => {
  const parsed = parsePlaysParams(new URL(c.req.url).searchParams);
  if (parsed.error) return c.json({ message: parsed.error }, 400);
  const results = getQueryService().queryPlays(parsed.params);
  return c.json({ total: results.length, items: results });
});

playsRoutes.get("/stats", (c) => {
  const parsed = parsePlaysParams(new URL(c.req.url).searchParams);
  if (parsed.error) return c.json({ message: parsed.error }, 400);
  const stats = getQueryService().queryPlayStats(parsed.params);
  return c.json({
    ...stats,
    totalHours: Math.round((stats.totalMinutes / 60) * 10) / 10,
  });
});
