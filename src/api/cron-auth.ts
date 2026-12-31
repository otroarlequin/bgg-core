import type { Context } from "hono";
import { safeEqual } from "./http-security.js";

export function verifyCronSecret(c: Context): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const header = c.req.header("authorization");
  if (!header?.startsWith("Bearer ")) return false;

  const provided = header.slice("Bearer ".length).trim();
  return safeEqual(provided, secret);
}

export function isValidCronRequest(c: Context): boolean {
  return c.req.path.startsWith("/api/cron/") && verifyCronSecret(c);
}
