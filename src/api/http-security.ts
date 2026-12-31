import { createHash, timingSafeEqual } from "node:crypto";
import { createMiddleware } from "hono/factory";

const DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
];

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join("; ");

interface FailBucket {
  fails: number;
  windowStart: number;
  lockedUntil: number;
}

const AUTH_FAILURE_WINDOW_MS = 30 * 60 * 1000;
const authFailures = new Map<string, FailBucket>();

function pruneAuthFailures(
  now = Date.now(),
  windowMs = AUTH_FAILURE_WINDOW_MS,
): void {
  for (const [key, bucket] of authFailures) {
    if (bucket.lockedUntil > now) continue;
    if (now - bucket.windowStart > windowMs) {
      authFailures.delete(key);
    }
  }
}

/** Compare secrets without leaking length or prefix via timing. */
export function safeEqual(a: string, b: string): boolean {
  const aHash = createHash("sha256").update(a).digest();
  const bHash = createHash("sha256").update(b).digest();
  return timingSafeEqual(aHash, bHash);
}

export function clientIp(c: {
  req: { header: (name: string) => string | undefined };
}): string {
  const fly = c.req.header("fly-client-ip")?.trim();
  if (fly) return fly.slice(0, 80);
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded.slice(0, 80);
  }
  return "local";
}

export function authFailureLimited(
  key: string,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneAuthFailures(now);
  const bucket = authFailures.get(key);
  if (!bucket || bucket.lockedUntil <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  return {
    allowed: false,
    retryAfterSec: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
  };
}

export function recordAuthFailure(
  key: string,
  maxFails = 5,
  windowMs = AUTH_FAILURE_WINDOW_MS,
): void {
  const now = Date.now();
  pruneAuthFailures(now, windowMs);
  let bucket = authFailures.get(key);
  if (!bucket || (bucket.lockedUntil <= now && now - bucket.windowStart > windowMs)) {
    bucket = { fails: 0, windowStart: now, lockedUntil: 0 };
    authFailures.set(key, bucket);
  }
  bucket.fails += 1;
  if (bucket.fails >= maxFails) {
    bucket.lockedUntil = now + windowMs;
  }
}

export function clearAuthFailures(key: string): void {
  authFailures.delete(key);
}

export function allowedCorsOrigins(): string[] {
  const origins = [...DEV_ORIGINS];
  const extra = process.env.CORS_ORIGIN?.trim();
  if (!extra) return origins;
  if (extra === "*" || extra.includes("*")) {
    console.warn(
      "CORS_ORIGIN con comodín ignorado. Usa un origen concreto (https://…).",
    );
    return origins;
  }
  try {
    const url = new URL(extra);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      console.warn("CORS_ORIGIN debe ser http(s). Ignorado.");
      return origins;
    }
    if (!origins.includes(url.origin)) origins.push(url.origin);
  } catch {
    console.warn("CORS_ORIGIN no es una URL válida. Ignorado.");
  }
  return origins;
}

export function cookieSecure(c: {
  req: { header: (name: string) => string | undefined };
}): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    c.req.header("x-forwarded-proto") === "https"
  );
}

export function parsePositiveInt(raw: string, max = 1_000_000_000): number | null {
  if (!/^\d{1,10}$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0 || n > max) return null;
  return n;
}

export function isIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const [year, month, day] = raw.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function securityHeaders() {
  return createMiddleware(async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    c.header("Content-Security-Policy", CSP);
    if (process.env.NODE_ENV === "production") {
      c.header(
        "Strict-Transport-Security",
        "max-age=15552000; includeSubDomains",
      );
    }
  });
}
