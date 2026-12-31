import { createMiddleware } from "hono/factory";
import { isValidCronRequest } from "./cron-auth.js";
import {
  authFailureLimited,
  clearAuthFailures,
  clientIp,
  recordAuthFailure,
  safeEqual,
} from "./http-security.js";

/**
 * Shared-password Basic Auth.
 * - Skip when APP_PASSWORD is unset (local dev only).
 * - Production refuses to boot without APP_PASSWORD (see server.ts).
 * - Always allow GET /api/health (Fly checks).
 * - Wrong passwords lock the client IP after repeated failures.
 */
export function sharedPasswordAuth() {
  return createMiddleware(async (c, next) => {
    if (c.req.method === "GET" && c.req.path === "/api/health") {
      return next();
    }

    if (isValidCronRequest(c)) {
      return next();
    }

    const password = process.env.APP_PASSWORD?.trim();
    if (!password) {
      return next();
    }

    const limitKey = `basic:${clientIp(c)}`;
    const gate = authFailureLimited(limitKey);
    if (!gate.allowed) {
      return c.text("Too many attempts", 429, {
        "Retry-After": String(gate.retryAfterSec),
      });
    }

    const header = c.req.header("authorization");
    if (!header?.startsWith("Basic ")) {
      return c.text("Authentication required", 401, {
        "WWW-Authenticate": 'Basic realm="bgg-core"',
      });
    }

    let decoded: string;
    try {
      decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
    } catch {
      recordAuthFailure(limitKey);
      return c.text("Invalid authorization", 401, {
        "WWW-Authenticate": 'Basic realm="bgg-core"',
      });
    }

    const colon = decoded.indexOf(":");
    const provided =
      colon === -1 ? decoded : decoded.slice(colon + 1);

    if (!safeEqual(provided, password)) {
      recordAuthFailure(limitKey);
      return c.text("Invalid credentials", 401, {
        "WWW-Authenticate": 'Basic realm="bgg-core"',
      });
    }

    clearAuthFailures(limitKey);
    return next();
  });
}
