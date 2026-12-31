import { Hono } from "hono";
import { fetchWithTimeout } from "../../bgg/http.js";

export const mediaRoutes = new Hono();

const ALLOWED_HOST_SUFFIXES = [
  "geekdo-images.com",
  "boardgamegeek.com",
  "cf.geekdo-images.com",
];

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function isAllowedImageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    if (u.port && u.port !== "443") return false;
    const host = u.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

function sniffImage(
  buf: Uint8Array,
): "image/jpeg" | "image/png" | "image/gif" | "image/webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (buf.length >= 6 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) {
    return "image/gif";
  }
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Same-origin image proxy so canvas export can draw BGG covers without CORS taint.
 * Only allows known BGG CDN hosts.
 */
mediaRoutes.get("/proxy", async (c) => {
  const site = c.req.header("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site" && site !== "none") {
    return c.json({ message: "Origen no permitido" }, 403);
  }

  const raw = c.req.query("url")?.trim() ?? "";
  if (!raw || !isAllowedImageUrl(raw)) {
    return c.json({ message: "URL de imagen no permitida" }, 400);
  }

  try {
    const upstream = await fetchWithTimeout(raw, {
      redirect: "manual",
      headers: {
        Accept: "image/jpeg,image/png,image/gif,image/webp",
        "User-Agent": "bgg-core-export/0.1",
      },
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      return c.json({ message: "Redirección no permitida" }, 502);
    }
    if (!upstream.ok) {
      return c.json({ message: "No se pudo obtener la imagen" }, 502);
    }
    const declared = Number(upstream.headers.get("content-length") ?? "");
    if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
      return c.json({ message: "Imagen demasiado grande" }, 413);
    }
    const bytes = new Uint8Array(await upstream.arrayBuffer());
    if (bytes.byteLength > MAX_IMAGE_BYTES) {
      return c.json({ message: "Imagen demasiado grande" }, 413);
    }
    const contentType = sniffImage(bytes);
    if (!contentType) {
      return c.json({ message: "La respuesta no es una imagen permitida" }, 502);
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=86400",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  } catch (error) {
    console.error(error);
    return c.json({ message: "No se pudo obtener la imagen" }, 502);
  }
});
