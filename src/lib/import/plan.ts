import { classifyInPlace } from "../classify";
import { db } from "../db";
import { buildBookmark, buildCollection, registerTags } from "../repo";
import { buildSuggestionIndex } from "../suggest";
import type { Bookmark, BookmarkSource, Collection, ImportRecord } from "../types";
import { urlKey } from "../url";
import { uid } from "../utils";
import { allLinks, type ParsedBookmarkFile, type ParsedFolder, type ParsedLink } from "./netscape";

export interface ImportOptions {
  folderMode: "recreate" | "single";
  /** Destination for "single" mode, and for loose top-level links. */
  targetCollectionId: string | null;
  flattenBrowserRoots: boolean;
}

export type DuplicateKind = "existing" | "file";

/** Marks links already in the library, or repeated earlier in the same file. */
export function findDuplicates(parsed: ParsedBookmarkFile, existingKeys: Set<string>) {
  const result = new Map<string, DuplicateKind>();
  const seen = new Set<string>();
  for (const link of allLinks(parsed.root)) {
    const key = urlKey(link.url);
    if (existingKeys.has(key)) result.set(link.id, "existing");
    else if (seen.has(key)) result.set(link.id, "file");
    seen.add(key);
  }
  return result;
}

export interface ImportPlan {
  collections: Collection[];
  bookmarks: Bookmark[];
  duplicates: number;
  invalid: number;
}

export function planImport(
  parsed: ParsedBookmarkFile,
  selected: Set<string>,
  options: ImportOptions,
  existingCollections: Collection[],
  duplicates: Map<string, DuplicateKind>,
  source: BookmarkSource,
): ImportPlan {
  const now = Date.now();
  const newCollections: Collection[] = [];
  const bookmarks: Bookmark[] = [];
  let order = existingCollections.reduce((m, c) => Math.max(m, c.order), 0);
  let dupCount = 0;
  let invalid = 0;

  const known = [...existingCollections];
  const findOrCreate = (name: string, parentId: string | null) => {
    const match = known.find(
      (c) => c.parentId === parentId && c.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );
    if (match) return match.id;
    const created = buildCollection({ name, parentId, icon: "folder", color: "blue" }, ++order, now);
    known.push(created);
    newCollections.push(created);
    return created.id;
  };

  const hasSelected = (f: ParsedFolder) => allLinks(f).some((l) => selected.has(l.id));

  const addLink = (link: ParsedLink, collectionId: string | null) => {
    if (!selected.has(link.id)) return;
    if (duplicates.has(link.id)) {
      dupCount++;
      return;
    }
    const b = buildBookmark(
      {
        url: link.url,
        title: link.title,
        description: link.description,
        tags: link.tags,
        collectionId,
        createdAt: link.addDate,
        folderPath: link.path.join(" / ") || undefined,
        source,
      },
      now,
    );
    if (b) bookmarks.push(b);
    else invalid++;
  };

  const visit = (folder: ParsedFolder, collectionId: string | null, isRoot: boolean) => {
    for (const link of folder.links) addLink(link, collectionId);
    for (const child of folder.folders) {
      if (!hasSelected(child)) continue;
      if (options.folderMode === "single") {
        visit(child, collectionId, false);
      } else if (isRoot && options.flattenBrowserRoots && child.isBrowserRoot) {
        visit(child, collectionId, false);
      } else {
        const parent = isRoot ? null : collectionId;
        visit(child, findOrCreate(child.name, parent), false);
      }
    }
  };

  visit(parsed.root, options.targetCollectionId, true);

  return { collections: newCollections, bookmarks, duplicates: dupCount, invalid };
}

export async function commitImport(
  plan: ImportPlan,
  meta: { fileName: string; source: ImportRecord["source"]; skipped: number; autoClassify?: boolean },
): Promise<ImportRecord & { autoFiled: number }> {
  const record: ImportRecord = {
    id: uid(),
    source: meta.source,
    fileName: meta.fileName,
    createdAt: Date.now(),
    added: plan.bookmarks.length,
    duplicates: plan.duplicates,
    skipped: meta.skipped + plan.invalid,
    collectionsCreated: plan.collections.length,
  };
  let autoFiled = 0;
  await db.transaction("rw", [db.bookmarks, db.collections, db.tags, db.imports], async () => {
    if (meta.autoClassify && plan.bookmarks.length) {
      // Links that came without a folder get filed like new bookmarks would.
      const collections = [...(await db.collections.toArray()), ...plan.collections];
      const index = buildSuggestionIndex([...(await db.bookmarks.toArray()), ...plan.bookmarks], collections);
      const loose = plan.bookmarks.filter((b) => !b.collectionId);
      autoFiled = classifyInPlace(loose, index, new Set(collections.map((c) => c.id))).filed;
    }
    if (plan.collections.length) await db.collections.bulkAdd(plan.collections);
    if (plan.bookmarks.length) await db.bookmarks.bulkAdd(plan.bookmarks);
    await registerTags(plan.bookmarks.flatMap((b) => b.tags));
    await db.imports.add(record);
  });
  return { ...record, autoFiled };
}
