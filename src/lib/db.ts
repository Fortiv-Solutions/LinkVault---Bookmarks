import Dexie, { type EntityTable } from "dexie";
import type { Bookmark, Collection, ImportRecord, MetaEntry, SmartCollection, Tag } from "./types";

/**
 * LinkVault IndexedDB schema.
 *
 * Schema changes: add a new `this.version(n)` block below the latest one with
 * the new store definitions and an `.upgrade()` callback that rewrites old
 * records. Never edit a published version in place.
 */
export class LinkVaultDB extends Dexie {
  bookmarks!: EntityTable<Bookmark, "id">;
  collections!: EntityTable<Collection, "id">;
  tags!: EntityTable<Tag, "name">;
  imports!: EntityTable<ImportRecord, "id">;
  meta!: EntityTable<MetaEntry, "key">;
  smart!: EntityTable<SmartCollection, "id">;

  constructor() {
    super("linkvault");

    this.version(1).stores({
      bookmarks: "id, urlKey, collectionId, createdAt, updatedAt, *tags",
      collections: "id, parentId, order",
      tags: "name",
      imports: "id, createdAt",
      meta: "key",
    });

    // v2: visit tracking + reading-list flag. Backfills defaults on old rows.
    this.version(2)
      .stores({
        bookmarks: "id, urlKey, collectionId, createdAt, updatedAt, *tags",
      })
      .upgrade((tx) =>
        tx
          .table("bookmarks")
          .toCollection()
          .modify((b: Partial<Bookmark>) => {
            b.visitCount ??= 0;
            b.inReadingList ??= false;
            b.isRead ??= false;
          }),
      );

    // v3: smart collections (saved, self-updating filters).
    this.version(3).stores({
      smart: "id, order",
    });
  }
}

export const db = new LinkVaultDB();

export const SCHEMA_VERSION = 3;

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key);
  return row?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value });
}
