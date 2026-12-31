import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { sharedPasswordAuth } from "./auth.js";
import { allowedCorsOrigins, securityHeaders } from "./http-security.js";
import { summaryRoutes } from "./routes/summary.js";
import { collectionRoutes } from "./routes/collection.js";
import { playsRoutes } from "./routes/plays.js";
import { activitiesRoutes } from "./routes/activities.js";
import { insightsRoutes } from "./routes/insights.js";
import { bggRoutes } from "./routes/bgg.js";
import { mediaRoutes } from "./routes/media.js";
import { syncRoutes } from "./routes/sync.js";
import { settingsRoutes } from "./routes/settings.js";
import { profileStubRoutes } from "./routes/profile-stub.js";
import { marketWatchesRoutes } from "./routes/market-watches.js";
import { cronRoutes } from "./routes/cron.js";
import { loadConfig } from "../config/index.js";
import { getDb } from "./context.js";

if (process.env.NODE_ENV === "production" && !process.env.APP_PASSWORD?.trim()) {
  console.error(
    "APP_PASSWORD es obligatorio cuando NODE_ENV=production. Sin él la API personal quedaría abierta. El proceso no arranca.",
  );
  process.exit(1);
}

const config = loadConfig();
const webRoot = resolve(
  process.env.WEB_ROOT ?? join(config.projectRoot, "web", "dist"),
);
const serveWeb = existsSync(join(webRoot, "index.html"));

const app = new Hono();

app.use("*", securityHeaders());
app.use("*", compress());
app.use("*", sharedPasswordAuth());

app.onError((err, c) => {
  console.error(err);
  return c.json({ message: "Error interno" }, 500);
});

app.use(
  "/api/*",
  cors({
    origin: allowedCorsOrigins(),
  }),
);

app.get("/api/health", (c) => {
  const ts = new Date().toISOString();
  try {
    getDb();
    return c.json({
      ok: true,
      dbOk: true,
      ts,
    });
  } catch {
    return c.json(
      {
        ok: false,
        dbOk: false,
        ts,
      },
      503,
    );
  }
});

app.route("/api/summary", summaryRoutes);
app.route("/api/collection", collectionRoutes);
app.route("/api/plays", playsRoutes);
app.route("/api/activities", activitiesRoutes);
app.route("/api/insights", insightsRoutes);
app.route("/api/bgg", bggRoutes);
app.route("/api/media", mediaRoutes);
app.route("/api/sync", syncRoutes);
app.route("/api/settings", settingsRoutes);
app.route("/api/market-watches", marketWatchesRoutes);
app.route("/api/cron", cronRoutes);
app.route("/api/profile", profileStubRoutes);

// Profile UI belongs to the separate profile deploy (see profile-server).
// Vite still serves /profile in local web; personal production redirects away.
app.get("/profile", (c) => c.redirect("/", 302));
app.get("/profile/*", (c) => c.redirect("/", 302));

if (serveWeb) {
  // serveStatic root is relative to cwd; rewrite absolute WEB_ROOT → relative.
  const staticRoot = relative(process.cwd(), webRoot) || ".";
  app.use(
    "*",
    serveStatic({
      root: staticRoot,
    }),
  );
  // SPA fallback must not swallow unknown /api/* (would return HTML index).
  app.use("*", async (c, next) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json({ message: `Ruta no encontrada: ${c.req.path}` }, 404);
    }
    await next();
  });
  app.use(
    "*",
    serveStatic({
      root: staticRoot,
      path: "index.html",
    }),
  );
  console.log(`UI estática desde ${webRoot}`);
} else {
  console.log(
    `Sin UI estática (no hay ${join(webRoot, "index.html")}). Solo API.`,
  );
}

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "0.0.0.0";

console.log(`BGG API escuchando en http://${host}:${port}`);
console.log(`SQLite: ${config.dbPath}`);

serve({ fetch: app.fetch, port, hostname: host });
