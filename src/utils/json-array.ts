import { decodeHtmlEntitiesList } from "./html-entities.js";

/** Parse a JSON array stored in SQLite into strings. */
export function parseJsonArray(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/** Same as parseJsonArray, then decode HTML entities from BGG names. */
export function parseDecodedJsonArray(value: string | null): string[] {
  return decodeHtmlEntitiesList(parseJsonArray(value));
}
