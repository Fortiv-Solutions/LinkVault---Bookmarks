import { classifyNew } from "./classify";
import { db, getMeta, setMeta } from "./db";
import type { Bookmark, BookmarkSource, Collection, CollectionColor } from "./types";
import { faviconUrl, normalizeUrl, titleFromUrl } from "./url";
import { uid, uniqueTags } from "./utils";

/* ------------------------------------------------------------------ */
/* Bookmarks                                                           */
/* ------------------------------------------------------------------ */

export interface BookmarkInput {
  url: string;
  title?: string;
  description?: string;
  notes?: string;
  collectionId?: string | null;
  tags?: string[];
  isFavorite?: boolean;
  isPinned?: boolean;
  inReadingList?: boolean;
  source?: BookmarkSource;
  createdAt?: number;
  folderPath?: string;
  /** File it into a collection and add tags automatically when none are given. */
  autoClassify?: boolean;
}

export type SaveResult =
  | { ok: true; bookmark: Bookmark }
  | { ok: false; reason: "invalid"; message: string }
  | { ok: false; reason: "duplicate"; existing: Bookmark };

export async function findByUrlKey(key: string, excludeId?: string) {
  const matches = await db.bookmarks.where("urlKey").equals(key).toArray();
  return matches.find((b) => b.id !== excludeId);
}

/** Builds a full record without writing it. Used by create and by importers. */
export function buildBookmark(input: BookmarkInput, now = Date.now()): Bookmark | null {
  const check = normalizeUrl(input.url);
  if (!check.ok) return null;
  const createdAt = input.createdAt ?? now;
  return {
    id: uid(),
    url: check.url,
    urlKey: check.key,
    domain: check.domain,
    favicon: faviconUrl(check.domain),
    title: input.title?.trim() || titleFromUrl(check.url),
    description: input.description?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    collectionId: input.collectionId ?? null,
    tags: uniqueTags(input.tags ?? []),
    createdAt,
    updatedAt: createdAt,
    isFavorite: !!input.isFavorite,
    isPinned: !!input.isPinned,
    pinnedAt: input.isPinned ? now : undefined,
    isArchived: false,
    inReadingList: !!input.inReadingList,
    isRead: false,
    source: input.source ?? "manual",
    folderPath: input.folderPath,
    visitCount: 0,
  };
}

export async function createBookmark(input: BookmarkInput): Promise<SaveResult> {
  const check = normalizeUrl(input.url);
  if (!check.ok) return { ok: false, reason: "invalid", message: check.reason };
  const existing = await findByUrlKey(check.key);
  if (existing) return { ok: false, reason: "duplicate", existing };
  let filled = input;
  if (input.autoClassify) {
    const auto = await classifyNew({ url: check.url, title: input.title, description: input.description }, input.tags ?? []);
    filled = {
      ...input,
      collectionId: input.collectionId || auto.collectionId,
      tags: input.tags?.length ? input.tags : auto.tags,
    };
  }
  const bookmark = buildBookmark(filled)!;
  await db.transaction("rw", db.bookmarks, db.tags, async () => {
    await db.bookmarks.add(bookmark);
    await registerTags(bookmark.tags);
  });
  return { ok: true, bookmark };
}

export type BookmarkPatch = Partial<
  Pick<
    Bookmark,
    | "title"
    | "url"
    | "description"
    | "notes"
    | "collectionId"
    | "tags"
    | "isFavorite"
    | "isPinned"
    | "isArchived"
    | "inReadingList"
    | "isRead"
  >
>;

export async function updateBookmark(id: string, patch: BookmarkPatch): Promise<SaveResult> {
  const current = await db.bookmarks.get(id);
  if (!current) return { ok: false, reason: "invalid", message: "This bookmark no longer exists." };
  const next: Bookmark = { ...current, ...patch, updatedAt: Date.now() };

  if (patch.url !== undefined && patch.url !== current.url) {
    const check = normalizeUrl(patch.url);
    if (!check.ok) return { ok: false, reason: "invalid", message: check.reason };
    const dup = await findByUrlKey(check.key, id);
    if (dup) return { ok: false, reason: "duplicate", existing: dup };
    Object.assign(next, {
      url: check.url,
      urlKey: check.key,
      domain: check.domain,
      favicon: faviconUrl(check.domain),
    });
  }
  if (patch.title !== undefined) next.title = patch.title.trim() || titleFromUrl(next.url);
  if (patch.tags) next.tags = uniqueTags(patch.tags);
  if (patch.isPinned && !current.isPinned) next.pinnedAt = Date.now();

  await db.transaction("rw", db.bookmarks, db.tags, async () => {
    await db.bookmarks.put(next);
    if (patch.tags) await registerTags(next.tags);
  });
  return { ok: true, bookmark: next };
}

async function modifyMany(ids: string[], fn: (b: Bookmark) => void) {
  const now = Date.now();
  await db.bookmarks
    .where("id")
    .anyOf(ids)
    .modify((b) => {
      fn(b);
      b.updatedAt = now;
    });
}

export const setFavorite = (ids: string[], value: boolean) =>
  modifyMany(ids, (b) => void (b.isFavorite = value));

export const setPinned = (ids: string[], value: boolean) =>
  modifyMany(ids, (b) => {
    b.isPinned = value;
    b.pinnedAt = value ? Date.now() : undefined;
  });

export const setArchived = (ids: string[], value: boolean) =>
  modifyMany(ids, (b) => {
    b.isArchived = value;
    if (value) b.isPinned = false;
  });

export const setReadingList = (ids: string[], value: boolean) =>
  modifyMany(ids, (b) => {
    b.inReadingList = value;
    if (!value) b.isRead = false;
  });

export const setRead = (ids: string[], value: boolean) =>
  modifyMany(ids, (b) => {
    b.isRead = value;
    if (value) b.inReadingList = true;
  });

export const moveBookmarks = (ids: string[], collectionId: string | null) =>
  modifyMany(ids, (b) => void (b.collectionId = collectionId));

export async function addTagsTo(ids: string[], tags: string[]) {
  const clean = uniqueTags(tags);
  if (!clean.length) return;
  await db.transaction("rw", db.bookmarks, db.tags, async () => {
    await modifyMany(ids, (b) => void (b.tags = uniqueTags([...b.tags, ...clean])));
    await registerTags(clean);
  });
}

export async function deleteBookmarks(ids: string[]) {
  await db.bookmarks.bulkDelete(ids);
}

export async function restoreBookmarks(items: Bookmark[]) {
  await db.bookmarks.bulkPut(items);
}

export async function recordVisit(id: string) {
  await db.bookmarks.update(id, {
    visitCount: ((await db.bookmarks.get(id))?.visitCount ?? 0) + 1,
    lastVisitedAt: Date.now(),
  });
}

/* ------------------------------------------------------------------ */
/* Tags                                                                */
/* ------------------------------------------------------------------ */

export async function registerTags(tags: string[]) {
  if (!tags.length) return;
  const existing = new Set((await db.tags.toArray()).map((t) => t.name.toLowerCase()));
  const now = Date.now();
  const fresh = uniqueTags(tags).filter((t) => !existing.has(t.toLowerCase()));
  if (fresh.length) await db.tags.bulkPut(fresh.map((name) => ({ name, createdAt: now })));
}

export async function renameTag(from: string, to: string) {
  const target = uniqueTags([to])[0];
  if (!target || target === from) return;
  await db.transaction("rw", db.bookmarks, db.tags, async () => {
    await db.bookmarks
      .where("tags")
      .equals(from)
      .modify((b) => {
        b.tags = uniqueTags(b.tags.map((t) => (t === from ? target : t)));
        b.updatedAt = Date.now();
      });
    await db.tags.delete(from);
    await registerTags([target]);
  });
}

export async function deleteTag(name: string) {
  await db.transaction("rw", db.bookmarks, db.tags, async () => {
    await db.bookmarks
      .where("tags")
      .equals(name)
      .modify((b) => {
        b.tags = b.tags.filter((t) => t !== name);
        b.updatedAt = Date.now();
      });
    await db.tags.delete(name);
  });
}

/* ------------------------------------------------------------------ */
/* Collections                                                         */
/* ------------------------------------------------------------------ */

export interface CollectionInput {
  name: string;
  description?: string;
  icon?: string;
  color?: CollectionColor;
  parentId?: string | null;
}

export function buildCollection(input: CollectionInput, order: number, now = Date.now()): Collection {
  return {
    id: uid(),
    name: input.name.trim() || "Untitled collection",
    description: input.description?.trim() ?? "",
    icon: input.icon ?? "folder",
    color: input.color ?? "blue",
    parentId: input.parentId ?? null,
    order,
    createdAt: now,
    updatedAt: now,
  };
}

async function nextOrder() {
  const last = await db.collections.orderBy("order").last();
  return (last?.order ?? 0) + 1;
}

export async function createCollection(input: CollectionInput) {
  const c = buildCollection(input, await nextOrder());
  await db.collections.add(c);
  return c;
}

export async function updateCollection(id: string, patch: Partial<CollectionInput>) {
  const clean: Partial<Collection> = { ...patch, updatedAt: Date.now() };
  if (patch.name !== undefined) clean.name = patch.name.trim() || "Untitled collection";
  if (patch.description !== undefined) clean.description = patch.description.trim();
  await db.collections.update(id, clean);
}

/** Descendant ids of a collection (not including itself). */
export function descendantIds(id: string, all: Collection[]): string[] {
  const out: string[] = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const c of all) {
      if (c.parentId === cur) {
        out.push(c.id);
        stack.push(c.id);
      }
    }
  }
  return out;
}

/**
 * Deletes a collection. Child collections move up to its parent.
 * Bookmarks are either moved to the parent (or Unsorted) or deleted.
 */
export async function deleteCollection(id: string, opts: { deleteBookmarks: boolean }) {
  await db.transaction("rw", db.collections, db.bookmarks, async () => {
    const target = await db.collections.get(id);
    if (!target) return;
    await db.collections.where("parentId").equals(id).modify({ parentId: target.parentId });
    const inside = db.bookmarks.where("collectionId").equals(id);
    if (opts.deleteBookmarks) await inside.delete();
    else await inside.modify({ collectionId: target.parentId, updatedAt: Date.now() });
    await db.collections.delete(id);
  });
}

export const DEFAULT_COLLECTIONS: CollectionInput[] = [
  { name: "Business & Startup", icon: "briefcase", color: "blue", description: "Fundraising, strategy and company building" },
  { name: "AI & Technology", icon: "sparkles", color: "sky", description: "Models, tools and research in AI" },
  { name: "Marketing & Growth", icon: "trending-up", color: "teal", description: "Acquisition, content and positioning" },
  { name: "Products & Projects", icon: "box", color: "navy", description: "Products you're building or tracking" },
  { name: "Design & Inspiration", icon: "palette", color: "amber", description: "Interfaces, type and visual references" },
  { name: "Development", icon: "code", color: "slate", description: "Docs, libraries and engineering references" },
  { name: "Industry Research", icon: "chart-line", color: "green", description: "Reports, market maps and analysis" },
  { name: "Learning & Resources", icon: "graduation-cap", color: "blue", description: "Courses, guides and long reads" },
];

/** First run: create the starter collections exactly once. */
export async function ensureDefaults() {
  const initialized = await getMeta<boolean>("initialized");
  if (initialized) return;
  await db.transaction("rw", db.collections, db.meta, async () => {
    if ((await db.collections.count()) === 0) {
      const now = Date.now();
      await db.collections.bulkAdd(DEFAULT_COLLECTIONS.map((c, i) => buildCollection(c, i + 1, now)));
    }
    await setMeta("initialized", true);
  });
}

export async function clearAllData() {
  await db.transaction("rw", [db.bookmarks, db.collections, db.tags, db.imports, db.meta, db.smart], async () => {
    await Promise.all([
      db.smart.clear(),
      db.bookmarks.clear(),
      db.collections.clear(),
      db.tags.clear(),
      db.imports.clear(),
      db.meta.clear(),
    ]);
  });
  await ensureDefaults();
}
