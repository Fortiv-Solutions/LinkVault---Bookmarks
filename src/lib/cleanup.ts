import { DAY } from "./time";
import type { Bookmark, Collection } from "./types";

export const STALE_DAYS = 180;

export function staleBookmarks(active: Bookmark[], now: number) {
  return active.filter(
    (b) => !b.isFavorite && !b.isPinned && now - (b.lastVisitedAt ?? b.createdAt) > STALE_DAYS * DAY,
  );
}

const normTitle = (t: string) =>
  t
    .toLowerCase()
    .replace(/\s+[|·–—-]\s+.*$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const pathKey = (b: Bookmark) => b.urlKey.split("?")[0];

/**
 * Groups of bookmarks that are probably the same page: same address without
 * its query string, or same site with the same title.
 */
export function likelyDuplicates(active: Bookmark[]): Bookmark[][] {
  const groups = new Map<string, Bookmark[]>();
  const add = (k: string, b: Bookmark) => {
    const list = groups.get(k) ?? [];
    list.push(b);
    groups.set(k, list);
  };
  for (const b of active) {
    add(`p:${pathKey(b)}`, b);
    const t = normTitle(b.title);
    if (t.length >= 4) add(`t:${b.domain}:${t}`, b);
  }
  const seen = new Set<string>();
  const out: Bookmark[][] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const sig = list.map((b) => b.id).sort().join(",");
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(list.sort((a, b) => a.createdAt - b.createdAt));
  }
  return out;
}

export function emptyCollections(collections: Collection[], counts: Map<string, number>, childrenOf: Map<string | null, Collection[]>) {
  return collections.filter((c) => (counts.get(c.id) ?? 0) === 0 && !(childrenOf.get(c.id)?.length));
}
