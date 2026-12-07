import { db } from "./db";
import { descendantIds } from "./repo";
import type { BookmarkSearch } from "./search";
import { DAY } from "./time";
import type { Bookmark, Collection, SmartCollection, SmartRules } from "./types";
import { UNSORTED_ID } from "./types";
import { uid } from "./utils";

export function applyRules(
  rules: SmartRules,
  bookmarks: Bookmark[],
  ctx: { search: BookmarkSearch; collections: Collection[]; now: number },
): Bookmark[] {
  let list = bookmarks.filter((b) => !b.isArchived);
  if (rules.collectionId === UNSORTED_ID) {
    const ids = new Set(ctx.collections.map((c) => c.id));
    list = list.filter((b) => !b.collectionId || !ids.has(b.collectionId));
  } else if (rules.collectionId) {
    const ids = new Set([rules.collectionId, ...descendantIds(rules.collectionId, ctx.collections)]);
    list = list.filter((b) => b.collectionId && ids.has(b.collectionId));
  }
  if (rules.tags?.length) list = list.filter((b) => rules.tags!.every((t) => b.tags.includes(t)));
  if (rules.favoritesOnly) list = list.filter((b) => b.isFavorite);
  if (rules.unreadOnly) list = list.filter((b) => b.inReadingList && !b.isRead);
  if (rules.neverOpened) list = list.filter((b) => !b.visitCount);
  if (rules.addedWithinDays) list = list.filter((b) => ctx.now - b.createdAt < rules.addedWithinDays! * DAY);
  if (rules.openedWithinDays)
    list = list.filter((b) => b.lastVisitedAt && ctx.now - b.lastVisitedAt < rules.openedWithinDays! * DAY);
  if (rules.q?.trim()) {
    const hits = new Set(ctx.search.search(rules.q));
    list = list.filter((b) => hits.has(b.id));
  }
  return list;
}

export function hasRules(r: SmartRules) {
  return !!(
    r.q?.trim() ||
    r.tags?.length ||
    r.collectionId ||
    r.favoritesOnly ||
    r.unreadOnly ||
    r.neverOpened ||
    r.addedWithinDays ||
    r.openedWithinDays
  );
}

/** Plain-language summary, e.g. "Tagged AI, unread, added in the last 30 days". */
export function describeRules(r: SmartRules, collectionName?: string): string {
  const parts: string[] = [];
  if (r.q?.trim()) parts.push(`matching “${r.q.trim()}”`);
  if (collectionName) parts.push(`in ${collectionName}`);
  if (r.tags?.length) parts.push(`tagged ${r.tags.join(", ")}`);
  if (r.favoritesOnly) parts.push("favorites");
  if (r.unreadOnly) parts.push("unread");
  if (r.neverOpened) parts.push("never opened");
  if (r.addedWithinDays) parts.push(`added in the last ${r.addedWithinDays} days`);
  if (r.openedWithinDays) parts.push(`opened in the last ${r.openedWithinDays} days`);
  const s = parts.join(", ");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "Everything";
}

export const SMART_PRESETS: { name: string; icon: string; rules: SmartRules }[] = [
  { name: "Unread articles", icon: "book-open", rules: { unreadOnly: true } },
  { name: "Opened this week", icon: "zap", rules: { openedWithinDays: 7 } },
  { name: "Never opened", icon: "compass", rules: { neverOpened: true } },
  { name: "Added this month", icon: "star", rules: { addedWithinDays: 30 } },
];

export async function saveSmartCollection(input: { id?: string; name: string; icon: string; rules: SmartRules }) {
  const now = Date.now();
  if (input.id) {
    await db.smart.update(input.id, { name: input.name.trim(), icon: input.icon, rules: input.rules, updatedAt: now });
    return input.id;
  }
  const last = await db.smart.orderBy("order").last();
  const row: SmartCollection = {
    id: uid(),
    name: input.name.trim() || "Smart collection",
    icon: input.icon,
    rules: input.rules,
    order: (last?.order ?? 0) + 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.smart.add(row);
  return row.id;
}

export async function deleteSmartCollection(id: string) {
  await db.smart.delete(id);
}
