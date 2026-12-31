import { Hono } from "hono";
import { createBggClient } from "../../bgg/client.js";
import {
  fetchAndCacheThing,
  parseBggGameInput,
  searchGames,
} from "../../bgg/lookup.js";
import { loadConfig, requireBggToken } from "../../config/index.js";
import { getDb } from "../context.js";
import { getCollectionEntryByBggId } from "../../storage/repos/collection.js";
import { parsePositiveInt } from "../http-security.js";

export const bggRoutes = new Hono();

function getClient() {
  const config = loadConfig();
  return createBggClient(requireBggToken(config));
}

bggRoutes.get("/search", async (c) => {
  const q = c.req.query("q")?.trim() ?? "";
  if (!q) return c.json({ items: [] });

  const parsedId = parseBggGameInput(q);
  if (parsedId != null) {
    return c.json({
      items: [{ bggId: parsedId, name: `BGG #${parsedId}`, yearPublished: null, type: "boardgame" }],
    });
  }

  try {
    const items = await searchGames(getClient(), q);
    return c.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message, items: [] }, 400);
  }
});

bggRoutes.get("/thing/:id", async (c) => {
  const bggId = parsePositiveInt(c.req.param("id"));
  if (bggId == null) {
    return c.json({ message: "ID inválido" }, 400);
  }
  try {
    const game = await fetchAndCacheThing(getDb(), getClient(), bggId);
    const entry = getCollectionEntryByBggId(getDb(), bggId);
    return c.json({
      game,
      collectionStatus: entry
        ? {
            own: entry.own,
            wishlist: entry.wishlist,
            preordered: entry.preordered,
            wishlistPriority: entry.wishlistPriority,
          }
        : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ message }, 400);
  }
});
