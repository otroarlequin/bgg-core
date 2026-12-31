import { fetchWithTimeout } from "./http.js";

export interface CollectionDateAddedRow {
  collId: number;
  dateAdded: string;
}

export type CollectionPageFetchFn = (
  username: string,
  page: number,
) => Promise<string>;

const COLLECTION_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const PAGE_SIZE = 300;
const PAGE_GAP_MS = 1000;

function collectionPageUrl(username: string, page: number): string {
  const params = new URLSearchParams({
    columns: "title|postdate",
    pageID: String(Math.max(1, page)),
  });
  return `https://boardgamegeek.com/collection/user/${encodeURIComponent(username)}?${params}`;
}

export async function defaultFetchCollectionDatePage(
  username: string,
  page: number,
): Promise<string> {
  const res = await fetchWithTimeout(collectionPageUrl(username, page), {
    headers: {
      "User-Agent": COLLECTION_UA,
      Accept: "text/html",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) {
    throw new Error(`BGG collection HTML HTTP ${res.status}`);
  }
  return res.text();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse BGG collection HTML rows (`tr#row_{collid}` + `td.collection_postdate`).
 * Date Added is public on the website and is not in the XML API.
 */
export function parseCollectionDateAddedHtml(
  html: string,
): CollectionDateAddedRow[] {
  const blocks = html.split(/<tr[^>]*\sid="row_/i).slice(1);
  const items: CollectionDateAddedRow[] = [];
  const seen = new Set<number>();

  for (const block of blocks) {
    const collId = Number(block.match(/^(\d+)/)?.[1]);
    const dateAdded = block
      .match(/class="collection_postdate"[^>]*>\s*(\d{4}-\d{2}-\d{2})/i)?.[1]
      ?.trim();
    if (!Number.isFinite(collId) || collId < 1 || !dateAdded) continue;
    if (seen.has(collId)) continue;
    seen.add(collId);
    items.push({ collId, dateAdded });
  }

  return items;
}

export function parseCollectionPager(html: string): {
  start: number;
  end: number;
  total: number;
} | null {
  const match = html.match(/(\d+)\s+to\s+(\d+)\s+of\s+(\d+)/i);
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(total) ||
    start < 1 ||
    end < start ||
    total < 0
  ) {
    return null;
  }
  return { start, end, total };
}

export function parseCollectionPagerTotal(html: string): number | null {
  return parseCollectionPager(html)?.total ?? null;
}

export async function fetchCollectionDateAdded(
  username: string,
  fetchPage: CollectionPageFetchFn = defaultFetchCollectionDatePage,
): Promise<CollectionDateAddedRow[]> {
  const firstHtml = await fetchPage(username, 1);
  const merged = parseCollectionDateAddedHtml(firstHtml);
  const seen = new Set(merged.map((row) => row.collId));
  const pager = parseCollectionPager(firstHtml);
  const pageSize =
    pager != null
      ? Math.max(1, pager.end - pager.start + 1)
      : merged.length > 0
        ? merged.length
        : PAGE_SIZE;
  const pageCount =
    pager != null
      ? Math.max(1, Math.ceil(pager.total / pageSize))
      : merged.length >= PAGE_SIZE
        ? 2
        : 1;

  for (let page = 2; page <= pageCount; page++) {
    await sleep(PAGE_GAP_MS);
    const html = await fetchPage(username, page);
    const pageRows = parseCollectionDateAddedHtml(html);
    for (const row of pageRows) {
      if (seen.has(row.collId)) continue;
      seen.add(row.collId);
      merged.push(row);
    }
    if (pager == null && pageRows.length < PAGE_SIZE) {
      break;
    }
  }

  return merged;
}
