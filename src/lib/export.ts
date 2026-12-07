import { buildBackup } from "./backup";
import { setMeta } from "./db";
import { descendantIds } from "./repo";
import type { Bookmark, Collection, SmartCollection, Tag } from "./types";
import { isoDate } from "./time";

export interface ExportScope {
  /** Collection ids to include (descendants are added automatically). null = everything. */
  collectionIds: string[] | null;
  includeArchived: boolean;
}

export function scopeData(
  scope: ExportScope,
  data: { bookmarks: Bookmark[]; collections: Collection[]; tags: Tag[] },
) {
  let collections = data.collections;
  let bookmarks = data.bookmarks;
  if (scope.collectionIds) {
    const ids = new Set<string>();
    for (const id of scope.collectionIds) {
      ids.add(id);
      for (const d of descendantIds(id, data.collections)) ids.add(d);
    }
    collections = data.collections
      .filter((c) => ids.has(c.id))
      .map((c) => (c.parentId && !ids.has(c.parentId) ? { ...c, parentId: null } : c));
    bookmarks = bookmarks.filter((b) => b.collectionId && ids.has(b.collectionId));
  }
  if (!scope.includeArchived) bookmarks = bookmarks.filter((b) => !b.isArchived);
  const usedTags = new Set(bookmarks.flatMap((b) => b.tags));
  const tags = scope.collectionIds ? data.tags.filter((t) => usedTags.has(t.name)) : data.tags;
  return { bookmarks, collections, tags };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const secs = (ms: number) => Math.floor(ms / 1000);

/** Netscape Bookmark File: importable by Chrome, Edge, Firefox and Safari. */
export function toNetscapeHtml(data: { bookmarks: Bookmark[]; collections: Collection[] }): string {
  const byParent = new Map<string | null, Collection[]>();
  for (const c of data.collections) {
    const list = byParent.get(c.parentId) ?? [];
    list.push(c);
    byParent.set(c.parentId, list);
  }
  for (const list of byParent.values()) list.sort((a, b) => a.order - b.order);

  const byCollection = new Map<string | null, Bookmark[]>();
  for (const b of data.bookmarks) {
    const key = b.collectionId;
    const list = byCollection.get(key) ?? [];
    list.push(b);
    byCollection.set(key, list);
  }

  const lines: string[] = [];
  const pad = (depth: number) => "    ".repeat(depth);

  const link = (b: Bookmark, depth: number) => {
    const tags = b.tags.length ? ` TAGS="${escapeHtml(b.tags.join(","))}"` : "";
    lines.push(
      `${pad(depth)}<DT><A HREF="${escapeHtml(b.url)}" ADD_DATE="${secs(b.createdAt)}" LAST_MODIFIED="${secs(b.updatedAt)}"${tags}>${escapeHtml(b.title)}</A>`,
    );
    if (b.description) lines.push(`${pad(depth)}<DD>${escapeHtml(b.description)}`);
  };

  const folder = (c: Collection, depth: number) => {
    lines.push(
      `${pad(depth)}<DT><H3 ADD_DATE="${secs(c.createdAt)}" LAST_MODIFIED="${secs(c.updatedAt)}">${escapeHtml(c.name)}</H3>`,
    );
    lines.push(`${pad(depth)}<DL><p>`);
    for (const child of byParent.get(c.id) ?? []) folder(child, depth + 1);
    for (const b of byCollection.get(c.id) ?? []) link(b, depth + 1);
    lines.push(`${pad(depth)}</DL><p>`);
  };

  const ids = new Set(data.collections.map((c) => c.id));
  for (const c of byParent.get(null) ?? []) folder(c, 1);
  // Unsorted, plus anything whose collection is outside this export.
  for (const b of data.bookmarks) if (!b.collectionId || !ids.has(b.collectionId)) link(b, 1);

  return [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    "<!-- This is an automatically generated file.",
    "     It will be read and overwritten.",
    "     DO NOT EDIT! -->",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    "<TITLE>Bookmarks</TITLE>",
    "<H1>Bookmarks</H1>",
    "<DL><p>",
    ...lines,
    "</DL><p>",
    "",
  ].join("\n");
}

export function downloadFile(contents: string, fileName: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportJson(
  data: { bookmarks: Bookmark[]; collections: Collection[]; tags: Tag[]; smart?: SmartCollection[] },
  label = "backup",
) {
  const backup = buildBackup(data);
  downloadFile(JSON.stringify(backup, null, 2), `linkvault-${label}-${isoDate()}.json`, "application/json");
  if (label === "backup") await setMeta("lastBackupAt", Date.now());
}

export async function exportHtml(data: { bookmarks: Bookmark[]; collections: Collection[] }, label = "bookmarks") {
  downloadFile(toNetscapeHtml(data), `linkvault-${label}-${isoDate()}.html`, "text/html");
  if (label === "bookmarks") await setMeta("lastBackupAt", Date.now());
}
