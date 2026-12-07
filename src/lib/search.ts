import Fuse, { type IFuseOptions } from "fuse.js";
import type { Bookmark, Collection } from "./types";

interface SearchDoc {
  id: string;
  title: string;
  domain: string;
  url: string;
  tags: string[];
  description: string;
  notes: string;
  collection: string;
}

const OPTIONS: IFuseOptions<SearchDoc> = {
  keys: [
    { name: "title", weight: 0.42 },
    { name: "domain", weight: 0.16 },
    { name: "tags", weight: 0.16 },
    { name: "url", weight: 0.08 },
    { name: "description", weight: 0.1 },
    { name: "collection", weight: 0.05 },
    { name: "notes", weight: 0.03 },
  ],
  threshold: 0.34,
  ignoreLocation: true,
  minMatchCharLength: 2,
  includeScore: true,
};

export interface BookmarkSearch {
  search: (query: string, limit?: number) => string[];
}

export function createSearch(bookmarks: Bookmark[], collections: Map<string, Collection>): BookmarkSearch {
  const docs: SearchDoc[] = bookmarks.map((b) => ({
    id: b.id,
    title: b.title,
    domain: b.domain,
    url: b.url.replace(/^https?:\/\/(www\.)?/, ""),
    tags: b.tags,
    description: b.description,
    notes: b.notes,
    collection: b.collectionId ? collections.get(b.collectionId)?.name ?? "" : "",
  }));
  let fuse: Fuse<SearchDoc> | null = null;

  return {
    search(query, limit) {
      const q = query.trim();
      if (!q) return [];
      fuse ??= new Fuse(docs, OPTIONS);
      // Multi-word queries: every word should match somewhere (extended AND).
      const words = q.split(/\s+/).filter((w) => w.length > 0);
      const results =
        words.length > 1
          ? fuse.search({ $and: words.map((w) => ({ $or: OPTIONS.keys!.map((k) => ({ [(k as { name: string }).name]: w })) })) }, limit ? { limit } : undefined)
          : fuse.search(q, limit ? { limit } : undefined);
      return results.map((r) => r.item.id);
    },
  };
}
