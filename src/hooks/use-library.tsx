"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { db } from "@/lib/db";
import { createSearch, type BookmarkSearch } from "@/lib/search";
import { buildSuggestionIndex, type SuggestionIndex } from "@/lib/suggest";
import type { Bookmark, Collection, SmartCollection } from "@/lib/types";

export interface TagCount {
  name: string;
  count: number;
}

export interface TreeItem {
  collection: Collection;
  depth: number;
}

export interface Library {
  ready: boolean;
  bookmarks: Bookmark[];
  active: Bookmark[];
  byId: Map<string, Bookmark>;
  collections: Collection[];
  collectionsById: Map<string, Collection>;
  childrenOf: Map<string | null, Collection[]>;
  tree: TreeItem[];
  /** Active bookmarks per collection, including sub-collections. */
  counts: Map<string, number>;
  unsortedCount: number;
  tags: TagCount[];
  search: BookmarkSearch;
  lastBackupAt: number | null;
  smart: SmartCollection[];
  suggestions: SuggestionIndex;
}

const LibraryContext = createContext<Library | null>(null);

const EMPTY: Bookmark[] = [];
const EMPTY_C: Collection[] = [];

export function LibraryProvider({ children }: { children: ReactNode }) {
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []);
  const collections = useLiveQuery(() => db.collections.orderBy("order").toArray(), []);
  const tagRows = useLiveQuery(() => db.tags.toArray(), []);
  const smartRows = useLiveQuery(() => db.smart.orderBy("order").toArray(), []);
  const lastBackupAt = useLiveQuery(async () => (await db.meta.get("lastBackupAt"))?.value as number | undefined, []);

  const value = useMemo<Library>(() => {
    const all = bookmarks ?? EMPTY;
    const cols = collections ?? EMPTY_C;
    const active = all.filter((b) => !b.isArchived);
    const byId = new Map(all.map((b) => [b.id, b]));
    const collectionsById = new Map(cols.map((c) => [c.id, c]));

    const childrenOf = new Map<string | null, Collection[]>();
    for (const c of cols) {
      const parent = c.parentId && collectionsById.has(c.parentId) ? c.parentId : null;
      const list = childrenOf.get(parent) ?? [];
      list.push(c);
      childrenOf.set(parent, list);
    }

    const tree: TreeItem[] = [];
    const walk = (parent: string | null, depth: number) => {
      for (const c of childrenOf.get(parent) ?? []) {
        tree.push({ collection: c, depth });
        walk(c.id, depth + 1);
      }
    };
    walk(null, 0);

    const direct = new Map<string, number>();
    let unsortedCount = 0;
    const tagCounts = new Map<string, number>();
    for (const b of active) {
      if (b.collectionId && collectionsById.has(b.collectionId)) {
        direct.set(b.collectionId, (direct.get(b.collectionId) ?? 0) + 1);
      } else unsortedCount++;
      for (const t of b.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
    const counts = new Map<string, number>();
    const total = (id: string): number => {
      if (counts.has(id)) return counts.get(id)!;
      let n = direct.get(id) ?? 0;
      for (const child of childrenOf.get(id) ?? []) n += total(child.id);
      counts.set(id, n);
      return n;
    };
    for (const c of cols) total(c.id);

    for (const t of tagRows ?? []) if (!tagCounts.has(t.name)) tagCounts.set(t.name, 0);
    const tags = [...tagCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return {
      ready: bookmarks !== undefined && collections !== undefined,
      bookmarks: all,
      active,
      byId,
      collections: cols,
      collectionsById,
      childrenOf,
      tree,
      counts,
      unsortedCount,
      tags,
      search: createSearch(all, collectionsById),
      lastBackupAt: lastBackupAt ?? null,
      smart: smartRows ?? [],
      suggestions: buildSuggestionIndex(all, cols),
    };
  }, [bookmarks, collections, tagRows, lastBackupAt, smartRows]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): Library {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside LibraryProvider");
  return ctx;
}
