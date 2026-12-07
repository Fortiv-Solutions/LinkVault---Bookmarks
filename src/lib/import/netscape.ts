/**
 * Parser for the Netscape Bookmark File format, which Chrome, Edge, Brave,
 * Firefox and Safari all use for HTML bookmark exports.
 *
 * Browsers emit unclosed <DT>/<p> tags, so we let the HTML parser build a DOM
 * and then walk it by "which <DL> does this <DT> belong to" instead of relying
 * on exact nesting.
 */

export interface ParsedLink {
  id: string;
  title: string;
  url: string;
  addDate?: number;
  tags: string[];
  description: string;
  path: string[];
}

export interface ParsedFolder {
  id: string;
  name: string;
  path: string[];
  /** Browser container like "Bookmarks bar" or "Other bookmarks". */
  isBrowserRoot: boolean;
  folders: ParsedFolder[];
  links: ParsedLink[];
}

export interface ParsedBookmarkFile {
  root: ParsedFolder;
  linkCount: number;
  folderCount: number;
  unsupported: number;
  isChrome: boolean;
}

const BROWSER_ROOT_NAMES = new Set(
  [
    "bookmarks bar",
    "bookmarks toolbar",
    "other bookmarks",
    "mobile bookmarks",
    "bookmarks menu",
    "favorites bar",
    "other favorites",
    "favourites bar",
  ].map((s) => s.toLowerCase()),
);

export class BookmarkParseError extends Error {}

export function parseNetscapeHtml(html: string): ParsedBookmarkFile {
  if (!/<dl/i.test(html) || !/<dt/i.test(html)) {
    throw new BookmarkParseError(
      "This file doesn't contain browser bookmarks. Export them from your browser's bookmark manager as HTML.",
    );
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const topDl = [...doc.querySelectorAll("dl")].find((dl) => !dl.parentElement?.closest("dl"));
  if (!topDl) throw new BookmarkParseError("No bookmark list was found in this file.");

  let counter = 0;
  let linkCount = 0;
  let folderCount = 0;
  let unsupported = 0;
  const isChrome =
    /PERSONAL_TOOLBAR_FOLDER/i.test(html) && !/Bookmarks Toolbar|Bookmarks Menu/i.test(html);

  const root: ParsedFolder = {
    id: "root",
    name: "Root",
    path: [],
    isBrowserRoot: true,
    folders: [],
    links: [],
  };

  function subListOf(dt: Element): Element | null {
    const nested = [...dt.querySelectorAll("dl")].find((d) => d.parentElement?.closest("dt") === dt);
    if (nested) return nested;
    let sib = dt.nextElementSibling;
    while (sib && sib.tagName === "P") sib = sib.nextElementSibling;
    return sib && sib.tagName === "DL" ? sib : null;
  }

  function walk(dl: Element, folder: ParsedFolder, depth: number) {
    const entries = [...dl.querySelectorAll("dt")].filter((dt) => dt.closest("dl") === dl);
    for (const dt of entries) {
      const h3 = [...dt.children].find((c) => c.tagName === "H3");
      const a = [...dt.children].find((c) => c.tagName === "A") as HTMLAnchorElement | undefined;

      if (h3) {
        const name = h3.textContent?.trim() || "Untitled folder";
        const isBrowserRoot =
          depth === 0 &&
          (h3.hasAttribute("personal_toolbar_folder") ||
            h3.hasAttribute("unfiled_bookmarks_folder") ||
            BROWSER_ROOT_NAMES.has(name.toLowerCase()));
        const child: ParsedFolder = {
          id: `f${++counter}`,
          name,
          path: [...folder.path, name],
          isBrowserRoot,
          folders: [],
          links: [],
        };
        folderCount++;
        folder.folders.push(child);
        const sub = subListOf(dt);
        if (sub) walk(sub, child, depth + 1);
      } else if (a) {
        const href = a.getAttribute("href")?.trim() ?? "";
        if (!/^(https?|ftp):\/\//i.test(href)) {
          unsupported++;
          continue;
        }
        const addDate = Number(a.getAttribute("add_date"));
        const dd = dt.nextElementSibling?.tagName === "DD" ? dt.nextElementSibling : null;
        const tags = (a.getAttribute("tags") ?? "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        folder.links.push({
          id: `l${++counter}`,
          title: a.textContent?.trim() || href,
          url: href,
          // Browsers store seconds; some tools use milliseconds or microseconds.
          addDate: Number.isFinite(addDate) && addDate > 0 ? toMillis(addDate) : undefined,
          tags,
          description: dd?.textContent?.trim() ?? "",
          path: folder.path,
        });
        linkCount++;
      }
    }
  }

  walk(topDl, root, 0);
  if (linkCount === 0 && unsupported === 0) {
    throw new BookmarkParseError("No bookmarks were found in this file.");
  }
  return { root, linkCount, folderCount, unsupported, isChrome };
}

function toMillis(n: number) {
  if (n > 1e15) return Math.round(n / 1000); // microseconds
  if (n > 1e12) return n; // already ms
  return n * 1000; // seconds
}

export function allLinks(folder: ParsedFolder): ParsedLink[] {
  return [...folder.links, ...folder.folders.flatMap(allLinks)];
}

export function allFolders(folder: ParsedFolder): ParsedFolder[] {
  return folder.folders.flatMap((f) => [f, ...allFolders(f)]);
}
