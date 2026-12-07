"use client";

import {
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Flame,
  FolderMinus,
  Layers,
  Pin,
  FolderPlus,
  History,
  Library,
  Plus,
  Search,
  Sparkles,
  Star,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { startTransition, useDeferredValue, useMemo, useRef, useState, ViewTransition, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { deleteCollection, recordVisit } from "@/lib/repo";
import { emptyCollections, likelyDuplicates, staleBookmarks } from "@/lib/cleanup";
import { useNow } from "@/hooks/use-now";
import { loadSampleLibrary } from "@/lib/sample-data";
import { greeting, shortDate, WEEK } from "@/lib/time";
import type { Bookmark, Collection } from "@/lib/types";
import { cn, isMac, pluralize } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { BookmarkContextMenu, BookmarkMenuButton } from "@/components/bookmarks/bookmark-menu";
import { Favicon } from "@/components/bookmarks/favicon";
import { CollectionIcon } from "@/components/collections/collection-icon";
import { Button } from "@/components/ui/button";
import { Kbd, Segmented, Tooltip } from "@/components/ui/misc";

export function DashboardView() {
  const lib = useLibrary();
  const openAdd = useUI((s) => s.openAddBookmark);
  const [q, setQ] = useState("");
  const [now] = useState(() => Date.now());
  const query = useDeferredValue(q.trim());

  const stats = useMemo(
    () => ({
      total: lib.active.length,
      collections: lib.collections.length,
      favorites: lib.active.filter((b) => b.isFavorite).length,
      week: lib.active.filter((b) => now - b.createdAt < WEEK).length,
    }),
    [lib.active, lib.collections.length, now],
  );

  const isEmpty = lib.ready && lib.bookmarks.length === 0;

  return (
    <div className="flex flex-col">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-ink-3">{greeting()}</p>
          <h1 className="mt-1 text-[26px] font-semibold leading-9 tracking-[-0.025em] text-ink sm:text-[30px]">Your library</h1>
          <p className="mt-1 text-[14.5px] text-ink-2">All your saved resources, organized.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild>
            <Link href="/import">
              <Upload />
              Import
            </Link>
          </Button>
          <Button variant="primary" onClick={() => openAdd()}>
            <Plus />
            Add bookmark
          </Button>
        </div>
      </header>

      {!isEmpty && (
        <dl className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <Stat label="bookmarks" value={stats.total} href="/bookmarks" />
          <Stat label="collections" value={stats.collections} />
          <Stat label="favorites" value={stats.favorites} href="/favorites" />
          <Stat label="added this week" value={stats.week} href="/recent" />
        </dl>
      )}

      <HeroSearch q={q} setQ={setQ} />

      {query ? (
        <SearchResults query={query} onClear={() => setQ("")} />
      ) : isEmpty ? (
        <>
          <Onboarding />
          <CollectionsSection />
        </>
      ) : (
        <>
          <DockSection />
          <CleanupCard />
          <CollectionsSection />
          <div className="mt-10 grid gap-10 xl:grid-cols-[minmax(0,1fr)_320px]">
            <RecentSection />
            <div className="flex flex-col gap-10">
              <ReadingSection />
              <TagsSection />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <dd className="tabular font-semibold text-ink">{value.toLocaleString()}</dd>
      <dt className="text-ink-3">{label}</dt>
    </>
  );
  return href ? (
    <Link href={href} className="flex items-baseline gap-1.5 rounded-md transition-colors hover:[&_dt]:text-ink-2">
      {body}
    </Link>
  ) : (
    <div className="flex items-baseline gap-1.5">{body}</div>
  );
}

/* Search ------------------------------------------------------------------ */

function HeroSearch({ q, setQ }: { q: string; setQ: (q: string) => void }) {
  const { tags, collections } = useLibrary();
  const recentSearches = usePrefs((s) => s.recentSearches);
  const pushSearch = usePrefs((s) => s.pushSearch);
  const setPrefs = usePrefs((s) => s.set);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const topTags = tags.filter((t) => t.count > 0).slice(0, 8);
  const showSuggestions = focused && !q && (recentSearches.length > 0 || topTags.length > 0);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (q) {
        e.stopPropagation();
        setQ("");
      } else inputRef.current?.blur();
    }
    if (e.key === "ArrowDown") {
      const first = document.querySelector<HTMLElement>("#dashboard-results [data-bm-item]");
      if (first) {
        e.preventDefault();
        first.focus();
      }
    }
    if (e.key === "Enter" && q.trim()) {
      pushSearch(q);
      const first = document.querySelector<HTMLAnchorElement>("#dashboard-results [data-bm-item]");
      first?.click();
    }
  };

  return (
    <div className="relative mt-7">
      <div
        className={cn(
          "flex h-[52px] items-center gap-3 rounded-[14px] border bg-surface px-4 transition-[border-color,box-shadow] duration-150",
          focused
            ? "border-accent shadow-[0_0_0_4px_var(--ring),0_8px_24px_-12px_rgb(4_79_172/0.35)]"
            : "border-line-strong shadow-[0_1px_2px_rgb(14_27_51/0.04),0_8px_24px_-16px_rgb(14_27_51/0.18)] hover:border-[color-mix(in_srgb,var(--line-strong),var(--accent)_30%)]",
        )}
      >
        <Search className={cn("size-5 shrink-0 transition-colors", focused ? "text-brand dark:text-accent" : "text-ink-3")} aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            pushSearch(q);
          }}
          onKeyDown={onKeyDown}
          aria-label="Search your library"
          aria-controls="dashboard-results"
          placeholder="Search links, websites, collections, tags..."
          className="h-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden sm:text-[15px]"
        />
        {q ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"
          >
            <X className="size-4" />
          </button>
        ) : (
          <span className="hidden items-center gap-1 sm:flex" aria-hidden>
            <Kbd>{isMac() ? "⌘" : "Ctrl"}</Kbd>
            <Kbd>K</Kbd>
          </span>
        )}
      </div>

      {showSuggestions && (
        <div
          className="absolute inset-x-0 top-full z-20 mt-2 animate-pop rounded-xl border border-line bg-surface p-2 shadow-pop"
          onMouseDown={(e) => e.preventDefault()}
        >
          {recentSearches.length > 0 && (
            <div className="pb-1">
              <div className="flex items-center justify-between px-2 py-1.5">
                <p className="text-xs font-medium text-ink-3">Recent searches</p>
                <button type="button" onClick={() => setPrefs({ recentSearches: [] })} className="text-xs text-ink-3 hover:text-ink">
                  Clear
                </button>
              </div>
              {recentSearches.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQ(s)}
                  className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm text-ink hover:bg-hover"
                >
                  <History className="size-4 text-ink-3" />
                  {s}
                </button>
              ))}
            </div>
          )}
          {topTags.length > 0 && (
            <div className={cn("px-2 pb-1.5 pt-1.5", recentSearches.length > 0 && "border-t border-line")}>
              <p className="py-1 text-xs font-medium text-ink-3">Search by tag</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {topTags.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => setQ(t.name)}
                    className="h-7 rounded-md bg-surface-2 px-2 text-xs font-medium text-ink-2 hover:bg-pale hover:text-deep"
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {collections.length > 0 && (
            <p className="border-t border-line px-2 pt-2 text-xs text-ink-3">
              Searches titles, links, descriptions, notes, tags and collection names. Typos are fine.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SearchResults({ query, onClear }: { query: string; onClear: () => void }) {
  const { search, byId, active } = useLibrary();
  const ids = useMemo(() => search.search(query), [search, query]);
  const results = ids.map((id) => byId.get(id)).filter((b): b is Bookmark => !!b && !b.isArchived);
  const archivedHits = ids.length - results.length;
  const shown = results.slice(0, 20);

  return (
    <section id="dashboard-results" aria-live="polite" className="mt-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">
          {results.length ? `${pluralize(results.length, "result")} for “${query}”` : `No results for “${query}”`}
        </h2>
        {results.length > shown.length && (
          <Link href={`/bookmarks?q=${encodeURIComponent(query)}`} className="text-sm font-medium text-brand hover:underline dark:text-accent">
            See all {results.length}
          </Link>
        )}
      </div>
      {results.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
          <p className="font-medium text-ink">No matching bookmarks found.</p>
          <p className="mt-1 text-sm text-ink-2">
            Try a different search or remove some filters.
            {archivedHits > 0 && ` ${pluralize(archivedHits, "archived bookmark")} matched.`}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={onClear}>Clear search</Button>
            {archivedHits > 0 && (
              <Button asChild variant="ghost">
                <Link href="/archived">View archive</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-line bg-surface">
          {shown.map((b) => (
            <DashboardRow key={b.id} b={b} />
          ))}
        </ul>
      )}
      {active.length > 0 && results.length > 0 && (
        <p className="mt-3 text-xs text-ink-3">Use the arrow keys to move through results and Enter to open.</p>
      )}
    </section>
  );
}

/* Onboarding -------------------------------------------------------------- */

function Onboarding() {
  const openAdd = useUI((s) => s.openAddBookmark);
  const [loading, setLoading] = useState(false);
  return (
    <section className="mt-8 grid overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[1.15fr_1fr]">
      <div className="flex flex-col items-start p-7 sm:p-9">
        <span className="grid size-11 place-items-center rounded-xl bg-pale text-brand dark:text-accent">
          <Library className="size-5" />
        </span>
        <h2 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-ink">Your library starts here.</h2>
        <p className="mt-1.5 max-w-sm text-[14.5px] text-ink-2">Save your favorite tools, resources, articles, and websites.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => openAdd()}>
            <Plus />
            Add bookmark
          </Button>
          <Button asChild>
            <Link href="/import">
              <Upload />
              Import bookmarks
            </Link>
          </Button>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            const n = await loadSampleLibrary();
            setLoading(false);
            toast.success(`Loaded ${pluralize(n, "sample bookmark")}`, {
              description: "Remove them any time from Settings.",
            });
          }}
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink disabled:opacity-50"
        >
          <Sparkles className="size-4 text-accent" />
          {loading ? "Loading sample library…" : "Explore with a sample library"}
        </button>
      </div>
      <div className="border-t border-line bg-surface-2/60 p-7 sm:p-9 md:border-l md:border-t-0">
        <h3 className="text-sm font-semibold text-ink">Bring your Chrome bookmarks</h3>
        <ol className="mt-4 flex flex-col gap-4">
          {[
            <>
              Open <code className="rounded bg-surface px-1.5 py-0.5 text-[12.5px] text-ink ring-1 ring-line">chrome://bookmarks</code> in Chrome.
            </>,
            <>Open the menu at the top right and choose <span className="font-medium text-ink">Export bookmarks</span>.</>,
            <>Drop the saved .html file on the Import page. Your folders become collections.</>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3 text-sm text-ink-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-xs font-semibold text-ink">
                {i + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* Pinned ------------------------------------------------------------------ */

function SectionHeader({ title, count, href, linkLabel = "View all" }: { title: string; count?: number; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="flex items-baseline gap-2 text-[16px] font-semibold tracking-[-0.01em] text-ink">
        {title}
        {count !== undefined && <span className="tabular text-sm font-normal text-ink-3">{count}</span>}
      </h2>
      {href && (
        <Link href={href} className="text-sm font-medium text-ink-2 transition-colors hover:text-brand dark:hover:text-accent">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

function DockSection() {
  const { active } = useLibrary();
  const mode = usePrefs((s) => s.dockMode);
  const setPrefs = usePrefs((s) => s.set);
  const [showAll, setShowAll] = useState(false);
  const pinned = useMemo(
    () => active.filter((b) => b.isPinned).sort((a, b) => (a.pinnedAt ?? 0) - (b.pinnedAt ?? 0)),
    [active],
  );
  const used = useMemo(
    () =>
      active
        .filter((b) => b.visitCount > 0)
        .sort((a, b) => b.visitCount - a.visitCount || (b.lastVisitedAt ?? 0) - (a.lastVisitedAt ?? 0))
        .slice(0, 16),
    [active],
  );
  const list = mode === "pinned" ? pinned : used;
  const limit = 16;
  const shown = showAll ? list : list.slice(0, limit);

  return (
    <section className="mt-10" aria-labelledby="dock-heading">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="dock-heading" className="flex items-baseline gap-2 text-[16px] font-semibold tracking-[-0.01em] text-ink">
          {mode === "pinned" ? "Pinned" : "Most used"}
          {list.length > 0 && <span className="tabular text-sm font-normal text-ink-3">{list.length}</span>}
        </h2>
        <div className="flex items-center gap-3">
          {mode === "pinned" && pinned.length > limit && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="text-sm font-medium text-ink-2 hover:text-ink">
              {showAll ? "Show fewer" : `Show all ${pinned.length}`}
            </button>
          )}
          <Segmented
            label="Quick access"
            size="sm"
            value={mode}
            onChange={(dockMode) => startTransition(() => setPrefs({ dockMode }))}
            options={[
              { value: "pinned", label: "Pinned" },
              { value: "used", label: "Most used" },
            ]}
          />
        </div>
      </div>
      {list.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-4 text-sm text-ink-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-3">
            {mode === "pinned" ? <Pin className="size-4" /> : <Flame className="size-4" />}
          </span>
          {mode === "pinned"
            ? "Pin the links you open every day. Use the pin icon on any bookmark and it lands here, one click away."
            : "Open a few bookmarks and the ones you use most will gather here on their own."}
        </div>
      ) : (
        <ul className="scrollbar-none -mx-4 flex snap-x gap-1 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(104px,1fr))] sm:gap-1.5 sm:overflow-visible sm:rounded-[20px] sm:border sm:border-line sm:bg-surface sm:p-3 sm:shadow-card">
          {shown.map((b) => (
            <ViewTransition key={b.id}>
              <DockTile b={b} mode={mode} />
            </ViewTransition>
          ))}
        </ul>
      )}
    </section>
  );
}

function DockTile({ b, mode }: { b: Bookmark; mode: "pinned" | "used" }) {
  const actions = useBookmarkActions();
  const openInNewTab = usePrefs((s) => s.openInNewTab);
  return (
    <li className="w-[88px] shrink-0 snap-start sm:w-auto">
      <BookmarkContextMenu b={b}>
        <div className="group relative flex flex-col items-center rounded-2xl px-1.5 pb-2.5 pt-3 transition-colors duration-150 hover:bg-hover/70">
          <span className="grid size-[52px] place-items-center rounded-[15px] border border-line bg-surface shadow-[0_1px_2px_rgb(14_27_51/0.05),0_6px_14px_-8px_rgb(14_27_51/0.25)] transition-transform duration-200 group-hover:-translate-y-0.5 dark:bg-surface-2">
            <Favicon domain={b.domain} size="lg" className="border-0 bg-transparent dark:bg-transparent" />
          </span>
          <a
            href={b.url}
            target={openInNewTab ? "_blank" : undefined}
            rel="noopener noreferrer"
            title={`${b.title} (${b.domain})`}
            onClick={() => void recordVisit(b.id)}
            className="mt-2 w-full truncate text-center text-xs font-medium text-ink-2 outline-none after:absolute after:inset-0 after:rounded-2xl group-hover:text-ink focus-visible:after:outline-2 focus-visible:after:outline-accent"
          >
            {b.title}
          </a>
          {mode === "pinned" && (
            <button
              type="button"
              aria-label={`Unpin ${b.title}`}
              onClick={() => void actions.pin([b.id], false)}
              className="absolute right-1 top-1 z-10 grid size-6 place-items-center rounded-full border border-line bg-surface text-ink-3 opacity-0 shadow-sm transition-opacity hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:hidden"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
      </BookmarkContextMenu>
    </li>
  );
}

/* Clean-up suggestions ---------------------------------------------------- */

function CleanupCard() {
  const lib = useLibrary();
  const actions = useBookmarkActions();
  const confirm = useUI((s) => s.confirm);
  const setDuplicatesOpen = useUI((s) => s.setDuplicatesOpen);
  const dismissedAt = usePrefs((s) => s.cleanupDismissedAt);
  const setPrefs = usePrefs((s) => s.set);
  const now = useNow();

  const stale = useMemo(() => staleBookmarks(lib.active, now), [lib.active, now]);
  const dupes = useMemo(() => likelyDuplicates(lib.active), [lib.active]);
  const empty = useMemo(() => emptyCollections(lib.collections, lib.counts, lib.childrenOf), [lib.collections, lib.counts, lib.childrenOf]);

  const rows: { key: string; icon: ReactNode; text: string; action: ReactNode }[] = [];
  if (lib.unsortedCount > 0)
    rows.push({
      key: "unsorted",
      icon: <Layers className="size-4" />,
      text: `${pluralize(lib.unsortedCount, "link")} ${lib.unsortedCount === 1 ? "isn't" : "aren't"} in a collection yet`,
      action: (
        <Button asChild size="sm" variant="subtle">
          <Link href="/sort">Sort now</Link>
        </Button>
      ),
    });
  if (dupes.length > 0)
    rows.push({
      key: "dupes",
      icon: <Copy className="size-4" />,
      text: `${pluralize(dupes.length, "group")} of links look like duplicates`,
      action: (
        <Button size="sm" onClick={() => setDuplicatesOpen(true)}>
          Review
        </Button>
      ),
    });
  if (stale.length > 0)
    rows.push({
      key: "stale",
      icon: <Clock className="size-4" />,
      text: `${pluralize(stale.length, "link")} not opened in 6 months`,
      action: (
        <Button
          size="sm"
          onClick={async () => {
            const ok = await confirm({
              title: `Archive ${pluralize(stale.length, "link")}?`,
              description: "They'll move to Archived. Nothing is deleted, and you can restore them any time. Favorites and pinned links are never included.",
              confirmLabel: "Archive them",
            });
            if (ok) void actions.archive(stale.map((b) => b.id), true);
          }}
        >
          Archive
        </Button>
      ),
    });
  if (empty.length > 0)
    rows.push({
      key: "empty",
      icon: <FolderMinus className="size-4" />,
      text: `${pluralize(empty.length, "collection")} ${empty.length === 1 ? "is" : "are"} empty`,
      action: (
        <Button
          size="sm"
          onClick={async () => {
            const ok = await confirm({
              title: `Delete ${pluralize(empty.length, "empty collection")}?`,
              description: empty.map((c) => c.name).join(", "),
              confirmLabel: "Delete",
              tone: "danger",
            });
            if (!ok) return;
            for (const c of empty) await deleteCollection(c.id, { deleteBookmarks: false });
            toast.success(`Deleted ${pluralize(empty.length, "empty collection")}`);
          }}
        >
          Delete
        </Button>
      ),
    });

  if (!rows.length || now - dismissedAt < WEEK) return null;

  return (
    <section aria-label="Tidy up" className="mt-10 overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Sparkles className="size-4 text-accent" />
          Tidy up
        </h2>
        <button type="button" onClick={() => setPrefs({ cleanupDismissedAt: Date.now() })} className="text-xs font-medium text-ink-3 hover:text-ink">
          Hide for a week
        </button>
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0 sm:px-5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-2">{r.icon}</span>
            <p className="min-w-0 flex-1 text-sm text-ink">{r.text}</p>
            {r.action}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Collections ------------------------------------------------------------- */

function CollectionsSection() {
  const { childrenOf, counts, active } = useLibrary();
  const openCollectionDialog = useUI((s) => s.openCollectionDialog);
  const top = childrenOf.get(null) ?? [];

  // A few recent sites per collection give each card a preview of what's inside.
  const previews = useMemo(() => {
    const map = new Map<string, string[]>();
    const sorted = [...active].sort((a, b) => b.createdAt - a.createdAt);
    for (const b of sorted) {
      if (!b.collectionId) continue;
      const list = map.get(b.collectionId) ?? [];
      if (list.length < 3 && !list.includes(b.domain)) list.push(b.domain);
      map.set(b.collectionId, list);
    }
    return map;
  }, [active]);

  const previewFor = (c: Collection) => {
    const out = [...(previews.get(c.id) ?? [])];
    const stack = [...(childrenOf.get(c.id) ?? [])];
    while (out.length < 3 && stack.length) {
      const child = stack.shift()!;
      for (const d of previews.get(child.id) ?? []) if (out.length < 3 && !out.includes(d)) out.push(d);
      stack.push(...(childrenOf.get(child.id) ?? []));
    }
    return out;
  };

  return (
    <section className="mt-10" aria-labelledby="collections-heading">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="collections-heading" className="flex items-baseline gap-2 text-[16px] font-semibold tracking-[-0.01em] text-ink">
          Collections
          <span className="tabular text-sm font-normal text-ink-3">{top.length}</span>
        </h2>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
        {top.map((c) => {
          const count = counts.get(c.id) ?? 0;
          const sites = previewFor(c);
          return (
            <li key={c.id}>
              <Link
                href={`/collection?id=${c.id}`}
                className="group flex h-full flex-col rounded-xl border border-line bg-surface p-3 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-line-strong hover:shadow-card sm:p-4"
              >
                <div className="flex items-start gap-3">
                  <CollectionIcon icon={c.icon} color={c.color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium leading-5 text-ink sm:text-[14.5px]">{c.name}</p>
                    <p className="tabular text-xs text-ink-3">{pluralize(count, "bookmark")}</p>
                  </div>
                </div>
                {(c.description || sites.length > 0) && (
                  <div className="mt-2.5 hidden items-center gap-3 sm:flex">
                    <p className="min-w-0 flex-1 truncate text-sm text-ink-2">{c.description}</p>
                    {sites.length > 0 && (
                      <span className="flex shrink-0 -space-x-1.5" aria-hidden>
                        {sites.map((d) => (
                          <Favicon key={d} domain={d} size="sm" className="ring-2 ring-surface" />
                        ))}
                      </span>
                    )}
                  </div>
                )}
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => openCollectionDialog()}
            className="flex h-full min-h-[64px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-medium text-ink-2 transition-colors hover:border-accent hover:bg-pale/50 hover:text-deep"
          >
            <FolderPlus className="size-4" />
            New collection
          </button>
        </li>
      </ul>
    </section>
  );
}

/* Recently added ---------------------------------------------------------- */

function DashboardRow({ b }: { b: Bookmark }) {
  const { collectionsById } = useLibrary();
  const actions = useBookmarkActions();
  const openInNewTab = usePrefs((s) => s.openInNewTab);
  const c = b.collectionId ? collectionsById.get(b.collectionId) : undefined;
  return (
    <BookmarkContextMenu b={b}>
      <li className="group relative flex h-14 items-center gap-3 border-b border-line px-3 transition-colors last:border-b-0 hover:bg-hover/60 sm:px-4">
        <Favicon domain={b.domain} size="md" />
        <div className="min-w-0 flex-1">
          <a
            href={b.url}
            target={openInNewTab ? "_blank" : undefined}
            rel="noopener noreferrer"
            data-bm-item={b.id}
            onClick={() => void recordVisit(b.id)}
            onKeyDown={(e) => {
              const li = e.currentTarget.closest("li");
              if (e.key === "ArrowDown") {
                e.preventDefault();
                li?.nextElementSibling?.querySelector<HTMLElement>("[data-bm-item]")?.focus();
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                const prev = li?.previousElementSibling?.querySelector<HTMLElement>("[data-bm-item]");
                if (prev) prev.focus();
                else document.querySelector<HTMLInputElement>('input[aria-controls="dashboard-results"]')?.focus();
              }
            }}
            className="block truncate text-sm font-medium text-ink outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
          >
            {b.title}
          </a>
          <p className="truncate text-xs text-ink-3">{b.domain}</p>
        </div>
        <span className="hidden w-[170px] shrink-0 items-center gap-1.5 text-xs text-ink-2 md:flex">
          {c ? (
            <>
              <CollectionIcon icon={c.icon} color={c.color} size="xs" />
              <span className="truncate">{c.name}</span>
            </>
          ) : (
            <span className="text-ink-3">Unsorted</span>
          )}
        </span>
        <time className="tabular hidden w-[76px] shrink-0 text-right text-xs text-ink-3 sm:block" dateTime={new Date(b.createdAt).toISOString()}>
          {shortDate(b.createdAt)}
        </time>
        <div className="relative z-10 flex shrink-0 items-center gap-0.5">
          <Tooltip label={b.isFavorite ? "Remove from favorites" : "Add to favorites"}>
            <button
              type="button"
              aria-pressed={b.isFavorite}
              aria-label={b.isFavorite ? `Remove ${b.title} from favorites` : `Add ${b.title} to favorites`}
              onClick={() => void actions.favorite([b.id], !b.isFavorite)}
              className={cn(
                "grid size-7 place-items-center rounded-md transition-[opacity,color] hover:bg-hover",
                b.isFavorite ? "text-brand" : "text-ink-3 hover:text-ink group-hover:opacity-100 [@media(hover:hover)]:opacity-0",
              )}
            >
              <Star className={cn("size-[15px]", b.isFavorite && "fill-current")} />
            </button>
          </Tooltip>
          <Tooltip label="Open link">
            <button
              type="button"
              aria-label={`Open ${b.title}`}
              onClick={() => actions.open(b, "new")}
              className="hidden size-7 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink sm:grid"
            >
              <ArrowUpRight className="size-4" />
            </button>
          </Tooltip>
          <BookmarkMenuButton b={b} />
        </div>
      </li>
    </BookmarkContextMenu>
  );
}

function RecentSection() {
  const { active } = useLibrary();
  const recent = useMemo(() => [...active].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8), [active]);
  return (
    <section aria-labelledby="recent-heading" className="min-w-0">
      <div id="recent-heading">
        <SectionHeader title="Recently added" href="/recent" />
      </div>
      <ul className="overflow-hidden rounded-xl border border-line bg-surface">
        {recent.map((b) => (
          <DashboardRow key={b.id} b={b} />
        ))}
      </ul>
    </section>
  );
}

/* Sidebar column ---------------------------------------------------------- */

function ReadingSection() {
  const { active } = useLibrary();
  const actions = useBookmarkActions();
  const openInNewTab = usePrefs((s) => s.openInNewTab);
  const unread = useMemo(
    () => active.filter((b) => b.inReadingList && !b.isRead).sort((a, b) => b.createdAt - a.createdAt),
    [active],
  );
  return (
    <section aria-label="Reading list">
      <SectionHeader title="Reading list" count={unread.length || undefined} href="/reading" />
      {unread.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-sm text-ink-2">
          Nothing waiting. Add articles and reports to your reading list from any bookmark&rsquo;s menu.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {unread.slice(0, 5).map((b) => (
            <li key={b.id} className="group relative flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface">
              <Favicon domain={b.domain} size="sm" />
              <div className="min-w-0 flex-1">
                <a
                  href={b.url}
                  target={openInNewTab ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  onClick={() => void recordVisit(b.id)}
                  className="line-clamp-1 text-sm font-medium text-ink outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-accent"
                >
                  {b.title}
                </a>
                <p className="truncate text-xs text-ink-3">{b.domain}</p>
              </div>
              <Tooltip label="Mark as read">
                <button
                  type="button"
                  aria-label={`Mark ${b.title} as read`}
                  onClick={() => void actions.markRead([b.id], true)}
                  className="relative z-10 grid size-7 shrink-0 place-items-center rounded-md border border-line text-ink-3 transition-[opacity,background-color,border-color,color] hover:border-accent hover:bg-pale hover:text-deep focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
                >
                  <Check className="size-3.5" />
                </button>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TagsSection() {
  const { tags } = useLibrary();
  const used = tags.filter((t) => t.count > 0).slice(0, 16);
  if (!used.length) return null;
  return (
    <section aria-label="Tags">
      <SectionHeader title="Tags" href="/settings#tags" linkLabel="Manage" />
      <div className="flex flex-wrap gap-1.5">
        {used.map((t) => (
          <Link
            key={t.name}
            href={`/bookmarks?tag=${encodeURIComponent(t.name)}`}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-soft hover:bg-pale hover:text-deep"
          >
            {t.name}
            <span className="tabular font-normal text-ink-3">{t.count}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
