"use client";

import {
  Archive,
  BookOpen,
  Clock,
  Download,
  FolderOpen,
  FolderPlus,
  Inbox,
  Layers,
  Library,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLibrary } from "@/hooks/use-library";
import { autoOrganizeUnsorted } from "@/lib/classify";
import { exportHtml, exportJson, scopeData } from "@/lib/export";
import { applyRules, describeRules } from "@/lib/smart";
import { useNow } from "@/hooks/use-now";
import { RECENT_WINDOW } from "@/lib/time";
import { UNSORTED_ID } from "@/lib/types";
import { pluralize } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { BookmarkLibrary } from "@/components/bookmarks/bookmark-library";
import { CollectionGlyph, CollectionIcon, collectionSwatch } from "@/components/collections/collection-icon";
import { PageHeader, PageIcon } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { EmptyState, Segmented } from "@/components/ui/misc";

function AddButton({ collectionId, label = "Add bookmark", variant = "primary" }: { collectionId?: string | null; label?: string; variant?: "primary" | "secondary" }) {
  const openAdd = useUI((s) => s.openAddBookmark);
  return (
    <Button variant={variant} onClick={() => openAdd({ collectionId })}>
      <Plus />
      {label}
    </Button>
  );
}

function LibraryEmptyActions() {
  return (
    <>
      <AddButton />
      <Button asChild>
        <Link href="/import">
          <Upload />
          Import bookmarks
        </Link>
      </Button>
    </>
  );
}

export function AllBookmarksView() {
  const { active } = useLibrary();
  return (
    <>
      <PageHeader
        icon={<PageIcon><Library /></PageIcon>}
        title="All bookmarks"
        description={`${pluralize(active.length, "link")} across your library.`}
      />
      <BookmarkLibrary
        base={active}
        empty={{
          art: "library",
          icon: <Library />,
          title: "Your library starts here.",
          description: "Save your favorite tools, resources, articles, and websites.",
          actions: <LibraryEmptyActions />,
        }}
      />
    </>
  );
}

export function FavoritesView() {
  const { active } = useLibrary();
  const base = useMemo(() => active.filter((b) => b.isFavorite), [active]);
  return (
    <>
      <PageHeader
        icon={<PageIcon><Star /></PageIcon>}
        title="Favorites"
        description="The links you reach for most."
      />
      <BookmarkLibrary
        base={base}
        baseRules={{ favoritesOnly: true }}
        showFavoritesFilter={false}
        empty={{
          art: "star",
          icon: <Star />,
          title: "No favorites yet.",
          description: "Star a bookmark and it will show up here.",
          actions: (
            <Button asChild>
              <Link href="/bookmarks">Browse all bookmarks</Link>
            </Button>
          ),
        }}
      />
    </>
  );
}

export function RecentView() {
  const { active } = useLibrary();
  const [now] = useState(() => Date.now());
  const base = useMemo(() => active.filter((b) => now - b.createdAt < RECENT_WINDOW), [active, now]);
  return (
    <>
      <PageHeader
        icon={<PageIcon><Clock /></PageIcon>}
        title="Recently added"
        description="Everything you saved in the last 30 days."
      />
      <BookmarkLibrary
        base={base}
        defaultSort="newest"
        empty={{
          art: "library",
          icon: <Clock />,
          title: "Nothing added in the last 30 days.",
          description: "New bookmarks and imports appear here first.",
          actions: <LibraryEmptyActions />,
        }}
      />
    </>
  );
}

type ReadingTab = "unread" | "read" | "all";

export function ReadingView() {
  const { active } = useLibrary();
  const [tab, setTab] = useState<ReadingTab>("unread");
  const list = useMemo(() => active.filter((b) => b.inReadingList), [active]);
  const unread = list.filter((b) => !b.isRead).length;
  const base = useMemo(
    () => list.filter((b) => (tab === "all" ? true : tab === "read" ? b.isRead : !b.isRead)),
    [list, tab],
  );
  return (
    <>
      <PageHeader
        icon={<PageIcon><BookOpen /></PageIcon>}
        title="Reading list"
        description="Articles, reports and long reads to come back to."
        actions={
          <Segmented
            label="Reading list filter"
            value={tab}
            onChange={setTab}
            options={[
              { value: "unread", label: `Unread ${unread}` },
              { value: "read", label: "Read" },
              { value: "all", label: "All" },
            ]}
          />
        }
      />
      <BookmarkLibrary
        key={tab}
        base={base}
        baseRules={tab === "unread" ? { unreadOnly: true } : undefined}
        empty={
          tab === "read"
            ? {
                icon: <BookOpen />,
                art: "reading",
                title: "Nothing marked as read yet.",
                description: "Use “Mark as read” from a bookmark's menu when you finish it.",
              }
            : {
                icon: <BookOpen />,
                art: "reading",
                title: tab === "unread" && list.length ? "You're all caught up." : "Your reading list is empty.",
                description: "Add articles, reports and long reads from a bookmark's menu, or when you save a link.",
              }
        }
      />
    </>
  );
}

export function ArchivedView() {
  const { bookmarks } = useLibrary();
  const base = useMemo(() => bookmarks.filter((b) => b.isArchived), [bookmarks]);
  return (
    <>
      <PageHeader
        icon={<PageIcon><Archive /></PageIcon>}
        title="Archived"
        description="Hidden from your library but not deleted. Restore anything at any time."
      />
      <BookmarkLibrary
        base={base}
        archivedMode
        empty={{
          art: "archive",
          icon: <Archive />,
          title: "Nothing archived.",
          description: "Archive bookmarks to hide them from your library without deleting them.",
        }}
      />
    </>
  );
}

export function CollectionView() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const { active, collections, collectionsById, childrenOf, counts } = useLibrary();
  const setPrefs = usePrefs((s) => s.set);
  const toggleExpanded = usePrefs((s) => s.toggleExpanded);
  const ui = useUI();
  const isUnsorted = id === UNSORTED_ID;
  const c = collectionsById.get(id);
  const router = useRouter();

  useEffect(() => {
    if (!c) return;
    setPrefs({ lastCollectionId: c.id });
    document.title = `${c.name} · LinkVault`;
    // Reveal this collection in the sidebar tree.
    let parent = c.parentId;
    while (parent) {
      toggleExpanded(parent, true);
      parent = collectionsById.get(parent)?.parentId ?? null;
    }
  }, [c, setPrefs, toggleExpanded, collectionsById]);

  const base = useMemo(() => {
    if (isUnsorted) return active.filter((b) => !b.collectionId || !collectionsById.has(b.collectionId));
    if (!c) return [];
    const ids = new Set<string>([c.id]);
    const stack = [c.id];
    while (stack.length) {
      for (const child of childrenOf.get(stack.pop()!) ?? []) {
        ids.add(child.id);
        stack.push(child.id);
      }
    }
    return active.filter((b) => b.collectionId && ids.has(b.collectionId));
  }, [active, c, isUnsorted, childrenOf, collectionsById]);

  if (isUnsorted) {
    return (
      <>
        <PageHeader
          icon={<PageIcon><Inbox /></PageIcon>}
          title="Unsorted"
          description="Bookmarks that aren't in a collection yet. Sort them one by one, or drag them onto a collection in the sidebar."
          actions={
            base.length > 0 ? (
              <>
                <Button
                  onClick={async () => {
                    const r = await autoOrganizeUnsorted();
                    if (r.filed) toast.success(`Filed ${pluralize(r.filed, "link")} automatically`);
                    else toast("Nothing matched confidently", { description: "Try sorting them one by one." });
                  }}
                >
                  <Sparkles />
                  Organize automatically
                </Button>
                <Button asChild variant="primary">
                  <Link href="/sort">
                    <Layers />
                    Sort these
                  </Link>
                </Button>
              </>
            ) : undefined
          }
        />
        <BookmarkLibrary
          base={base}
          showCollectionFilter={false}
          showCollection={false}
          empty={{ icon: <Inbox />, art: "inbox", title: "Everything is filed.", description: "Bookmarks without a collection will show up here." }}
        />
      </>
    );
  }

  if (!c) {
    return (
      <EmptyState
        icon={<FolderOpen />}
        title="This collection doesn't exist."
        description="It may have been deleted. Pick another collection from the sidebar."
        actions={
          <Button asChild>
            <Link href="/">Go to dashboard</Link>
          </Button>
        }
      />
    );
  }

  const subs = childrenOf.get(c.id) ?? [];
  const parent = c.parentId ? collectionsById.get(c.parentId) : undefined;
  const scoped = () =>
    scopeData({ collectionIds: [c.id], includeArchived: false }, { bookmarks: active, collections, tags: [] });
  const slug = c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return (
    <>
      <span aria-hidden className={`mb-4 block h-[3px] w-10 rounded-full ${collectionSwatch(c.color)}`} />
      <PageHeader
        icon={<CollectionIcon icon={c.icon} color={c.color} size="lg" className="mt-0.5" />}
        title={c.name}
        description={
          <>
            {parent && (
              <>
                In <Link href={`/collection?id=${parent.id}`} className="font-medium text-ink hover:underline">{parent.name}</Link>.{" "}
              </>
            )}
            {c.description || pluralize(counts.get(c.id) ?? 0, "bookmark")}
          </>
        }
        actions={
          <>
            <Button onClick={() => ui.openCollectionDialog({ editId: c.id })}>
              <Pencil />
              Edit
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" aria-label="More collection actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <MenuItem kind="dropdown" icon={<FolderPlus />} onSelect={() => ui.openCollectionDialog({ parentId: c.id })}>
                  New sub-collection
                </MenuItem>
                <MenuItem kind="dropdown" icon={<Layers />} onSelect={() => router.push(`/sort?from=${c.id}`)}>
                  Sort into other collections
                </MenuItem>
                <MenuItem kind="dropdown" icon={<Download />} onSelect={() => void exportHtml(scoped(), slug)}>
                  Export as HTML
                </MenuItem>
                <MenuItem kind="dropdown" icon={<Download />} onSelect={() => void exportJson(scoped(), slug)}>
                  Export as JSON
                </MenuItem>
                <MenuSeparator kind="dropdown" />
                <MenuItem kind="dropdown" icon={<Trash2 />} tone="danger" onSelect={() => ui.setDeleteCollection(c.id)}>
                  Delete collection
                </MenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <AddButton collectionId={c.id} label="Add to collection" variant="secondary" />
          </>
        }
      />

      {subs.length > 0 && (
        <div className="-mt-2 mb-5 flex flex-wrap gap-2" aria-label="Sub-collections">
          {subs.map((s) => (
            <Link
              key={s.id}
              href={`/collection?id=${s.id}`}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-line bg-surface pl-1.5 pr-2.5 text-sm text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
            >
              <CollectionIcon icon={s.icon} color={s.color} size="xs" />
              {s.name}
              <span className="tabular text-xs text-ink-3">{counts.get(s.id) ?? 0}</span>
            </Link>
          ))}
        </div>
      )}

      <BookmarkLibrary
        key={c.id}
        base={base}
        baseRules={{ collectionId: c.id }}
        showCollectionFilter={subs.length > 0}
        showCollection={subs.length > 0}
        empty={{
          art: "folder",
          icon: <FolderOpen />,
          title: "No bookmarks here yet.",
          description: "Add a link or move bookmarks into this collection.",
          actions: (
            <>
              <AddButton collectionId={c.id} />
              <Button asChild>
                <Link href="/bookmarks">Browse all bookmarks</Link>
              </Button>
            </>
          ),
        }}
      />
    </>
  );
}

export function SmartView() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const { smart, bookmarks, search, collections, collectionsById } = useLibrary();
  const setSmartDialog = useUI((s) => s.setSmartDialog);
  const now = useNow();
  const s = smart.find((x) => x.id === id);

  const base = useMemo(
    () => (s ? applyRules(s.rules, bookmarks, { search, collections, now }) : []),
    [s, bookmarks, search, collections, now],
  );

  useEffect(() => {
    if (s) document.title = `${s.name} · LinkVault`;
  }, [s]);

  if (!s) {
    return (
      <EmptyState
        icon={<FolderOpen />}
        title="This smart collection doesn't exist."
        description="It may have been deleted."
        actions={
          <Button asChild>
            <Link href="/">Go to dashboard</Link>
          </Button>
        }
      />
    );
  }

  const colName =
    s.rules.collectionId === UNSORTED_ID
      ? "Unsorted"
      : s.rules.collectionId
        ? collectionsById.get(s.rules.collectionId)?.name
        : undefined;

  return (
    <>
      <PageHeader
        icon={
          <PageIcon>
            <CollectionGlyph icon={s.icon} />
          </PageIcon>
        }
        title={s.name}
        description={`${describeRules(s.rules, colName)}. Updates automatically.`}
        actions={
          <Button onClick={() => setSmartDialog({ open: true, editId: s.id })}>
            <Pencil />
            Edit rules
          </Button>
        }
      />
      <BookmarkLibrary
        key={s.id}
        base={base}
        empty={{
          art: "search",
          icon: <FolderOpen />,
          title: "Nothing matches yet.",
          description: "Bookmarks that match these rules will appear here on their own.",
        }}
      />
    </>
  );
}
