import { db, SCHEMA_VERSION, setMeta } from "./db";
import { ensureDefaults, registerTags } from "./repo";
import type { Bookmark, Collection, CollectionColor, ImportRecord, SmartCollection, Tag } from "./types";
import { domainOf, faviconUrl, normalizeUrl, urlKey } from "./url";
import { uid, uniqueTags } from "./utils";

export const BACKUP_FORMAT = 1;

export interface BackupFile {
  app: "LinkVault";
  format: number;
  schemaVersion: number;
  exportedAt: string;
  collections: Collection[];
  bookmarks: Bookmark[];
  tags: Tag[];
  smart: SmartCollection[];
}

export function buildBackup(data: {
  collections: Collection[];
  bookmarks: Bookmark[];
  tags: Tag[];
  smart?: SmartCollection[];
}): BackupFile {
  return {
    app: "LinkVault",
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
    smart: data.smart ?? [],
  };
}

export class BackupError extends Error {}

const COLORS: CollectionColor[] = ["blue", "sky", "navy", "teal", "green", "amber", "slate"];
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Validates a backup and upgrades records written by older versions. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError("This file isn't valid JSON.");
  }
  const obj = raw as Partial<BackupFile> | null;
  if (!obj || obj.app !== "LinkVault" || !Array.isArray(obj.bookmarks)) {
    throw new BackupError("This isn't a LinkVault backup file.");
  }
  if (num(obj.format, 1) > BACKUP_FORMAT) {
    throw new BackupError("This backup was made by a newer version of LinkVault.");
  }

  const now = Date.now();
  const collections: Collection[] = (Array.isArray(obj.collections) ? obj.collections : [])
    .filter((c) => c && typeof c === "object" && str(c.id) && str(c.name))
    .map((c, i) => ({
      id: c.id,
      name: str(c.name),
      description: str(c.description),
      icon: str(c.icon, "folder"),
      color: COLORS.includes(c.color) ? c.color : "blue",
      parentId: typeof c.parentId === "string" ? c.parentId : null,
      order: num(c.order, i + 1),
      createdAt: num(c.createdAt, now),
      updatedAt: num(c.updatedAt, now),
    }));
  const collectionIds = new Set(collections.map((c) => c.id));
  for (const c of collections) if (c.parentId && !collectionIds.has(c.parentId)) c.parentId = null;

  const bookmarks: Bookmark[] = [];
  for (const b of obj.bookmarks as Partial<Bookmark>[]) {
    if (!b || typeof b !== "object") continue;
    const check = normalizeUrl(str(b.url));
    if (!check.ok) continue;
    const createdAt = num(b.createdAt, now);
    bookmarks.push({
      id: str(b.id) || uid(),
      title: str(b.title) || check.domain,
      url: check.url,
      urlKey: urlKey(check.url),
      domain: domainOf(check.url),
      favicon: faviconUrl(check.domain),
      description: str(b.description),
      notes: str(b.notes),
      collectionId: typeof b.collectionId === "string" && collectionIds.has(b.collectionId) ? b.collectionId : null,
      tags: uniqueTags(Array.isArray(b.tags) ? b.tags.filter((t): t is string => typeof t === "string") : []),
      createdAt,
      updatedAt: num(b.updatedAt, createdAt),
      isFavorite: !!b.isFavorite,
      isPinned: !!b.isPinned,
      pinnedAt: b.isPinned ? num(b.pinnedAt, now) : undefined,
      isArchived: !!b.isArchived,
      inReadingList: !!b.inReadingList,
      isRead: !!b.isRead,
      source: b.source ?? "json-import",
      folderPath: typeof b.folderPath === "string" ? b.folderPath : undefined,
      visitCount: num(b.visitCount, 0),
      lastVisitedAt: typeof b.lastVisitedAt === "number" ? b.lastVisitedAt : undefined,
    });
  }

  const tags: Tag[] = (Array.isArray(obj.tags) ? obj.tags : [])
    .filter((t) => t && typeof t.name === "string")
    .map((t) => ({ name: t.name, createdAt: num(t.createdAt, now) }));

  const smart: SmartCollection[] = (Array.isArray(obj.smart) ? obj.smart : [])
    .filter((s) => s && typeof s.id === "string" && typeof s.name === "string" && s.rules && typeof s.rules === "object")
    .map((s, i) => ({
      id: s.id,
      name: s.name,
      icon: str(s.icon, "zap"),
      rules: s.rules,
      order: num(s.order, i + 1),
      createdAt: num(s.createdAt, now),
      updatedAt: num(s.updatedAt, now),
    }));

  return {
    app: "LinkVault",
    format: BACKUP_FORMAT,
    smart,
    schemaVersion: num(obj.schemaVersion, 1),
    exportedAt: str(obj.exportedAt, new Date(now).toISOString()),
    collections,
    bookmarks,
    tags,
  };
}

export interface RestoreSummary {
  added: number;
  duplicates: number;
  collectionsAdded: number;
}

/** Previews what a merge restore would add, without writing. */
export async function previewMerge(backup: BackupFile): Promise<RestoreSummary> {
  const existingKeys = new Set((await db.bookmarks.toArray()).map((b) => b.urlKey));
  const existingCollections = new Set((await db.collections.toArray()).map((c) => c.id));
  let added = 0;
  let duplicates = 0;
  for (const b of backup.bookmarks) {
    if (existingKeys.has(b.urlKey)) duplicates++;
    else {
      added++;
      existingKeys.add(b.urlKey);
    }
  }
  return {
    added,
    duplicates,
    collectionsAdded: backup.collections.filter((c) => !existingCollections.has(c.id)).length,
  };
}

export async function restoreBackup(
  backup: BackupFile,
  mode: "merge" | "replace",
  fileName: string,
): Promise<RestoreSummary> {
  let summary: RestoreSummary = { added: 0, duplicates: 0, collectionsAdded: 0 };

  await db.transaction("rw", [db.bookmarks, db.collections, db.tags, db.imports, db.meta, db.smart], async () => {
    if (mode === "replace") {
      await Promise.all([db.bookmarks.clear(), db.collections.clear(), db.tags.clear(), db.smart.clear()]);
      await db.smart.bulkAdd(backup.smart);
      await db.collections.bulkAdd(backup.collections);
      const seen = new Set<string>();
      const unique = backup.bookmarks.filter((b) => !seen.has(b.urlKey) && seen.add(b.urlKey));
      await db.bookmarks.bulkAdd(unique);
      await db.tags.bulkPut(backup.tags);
      summary = {
        added: unique.length,
        duplicates: backup.bookmarks.length - unique.length,
        collectionsAdded: backup.collections.length,
      };
    } else {
      const existingIds = new Set((await db.collections.toArray()).map((c) => c.id));
      const newCollections = backup.collections.filter((c) => !existingIds.has(c.id));
      const smartIds = new Set((await db.smart.toArray()).map((s) => s.id));
      const newSmart = backup.smart.filter((s) => !smartIds.has(s.id));
      if (newSmart.length) await db.smart.bulkAdd(newSmart);
      if (newCollections.length) await db.collections.bulkAdd(newCollections);

      const existing = await db.bookmarks.toArray();
      const keys = new Set(existing.map((b) => b.urlKey));
      const ids = new Set(existing.map((b) => b.id));
      const toAdd: Bookmark[] = [];
      let duplicates = 0;
      for (const b of backup.bookmarks) {
        if (keys.has(b.urlKey)) {
          duplicates++;
          continue;
        }
        keys.add(b.urlKey);
        toAdd.push(ids.has(b.id) ? { ...b, id: uid() } : b);
      }
      if (toAdd.length) await db.bookmarks.bulkAdd(toAdd);
      await registerTags([...backup.tags.map((t) => t.name), ...toAdd.flatMap((b) => b.tags)]);
      summary = { added: toAdd.length, duplicates, collectionsAdded: newCollections.length };
    }

    const record: ImportRecord = {
      id: uid(),
      source: "json",
      fileName,
      createdAt: Date.now(),
      added: summary.added,
      duplicates: summary.duplicates,
      skipped: 0,
      collectionsCreated: summary.collectionsAdded,
    };
    await db.imports.add(record);
    await setMeta("initialized", true);
  });

  await ensureDefaults();
  return summary;
}
