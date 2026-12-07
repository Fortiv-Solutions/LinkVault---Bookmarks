"use client";

import { Command } from "cmdk";
import { Dialog as D } from "radix-ui";
import {
  Archive,
  BookOpen,
  Clock,
  DatabaseBackup,
  Hash,
  History,
  LayoutDashboard,
  Library,
  Moon,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Upload,
  FolderPlus,
  Layers,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { useLibrary } from "@/hooks/use-library";
import { isEditableTarget } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { Favicon } from "@/components/bookmarks/favicon";
import { CollectionIcon } from "@/components/collections/collection-icon";
import { Kbd } from "@/components/ui/misc";
import { useResolvedTheme } from "@/components/shell/theme";

const ITEM =
  "group flex min-h-10 cursor-default select-none items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm text-ink outline-none data-[selected=true]:bg-hover";
const GROUP =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-ink-3";

export function CommandPalette() {
  const open = useUI((s) => s.commandOpen);
  const setOpen = useUI((s) => s.setCommandOpen);

  // Ctrl/Cmd+K anywhere opens the palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useUI.getState().commandOpen);
      } else if (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditableTarget(e.target) && !document.querySelector("[role=dialog]")) {
        e.preventDefault();
        useUI.getState().openAddBookmark();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] data-[state=open]:animate-fade" />
        <D.Content
          aria-describedby={undefined}
          className="fixed inset-x-3 top-3 z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop outline-none data-[state=open]:animate-pop sm:inset-x-auto sm:left-1/2 sm:top-[14vh] sm:w-[620px] sm:-translate-x-1/2"
        >
          <D.Title className="sr-only">Search LinkVault</D.Title>
          {open && <Palette onClose={() => setOpen(false)} />}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { search, byId, collections, tags, active } = useLibrary();
  const actions = useBookmarkActions();
  const ui = useUI();
  const { recentSearches, pushSearch, set: setPrefs } = usePrefs();
  const resolvedTheme = useResolvedTheme();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const results = useMemo(
    () => (query ? search.search(query, 8).map((id) => byId.get(id)!).filter(Boolean) : []),
    [query, search, byId],
  );
  const pinned = useMemo(
    () => active.filter((b) => b.isPinned).sort((a, b) => (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0)).slice(0, 5),
    [active],
  );
  const matchedCollections = query ? collections.filter((c) => c.name.toLowerCase().includes(query)).slice(0, 5) : [];
  const matchedTags = query ? tags.filter((t) => t.count > 0 && t.name.toLowerCase().includes(query)).slice(0, 5) : [];

  const commands: { label: string; icon: ReactNode; run: () => void; keywords?: string; shortcut?: string }[] = [
    { label: "Add bookmark", icon: <Plus />, run: () => ui.openAddBookmark(), keywords: "new save link url", shortcut: "N" },
    { label: "New collection", icon: <FolderPlus />, run: () => (onClose(), ui.openCollectionDialog()), keywords: "create folder" },
    { label: "Sort unsorted links", icon: <Layers />, run: () => go("/sort"), keywords: "triage file organize inbox" },
    { label: "New smart collection", icon: <Sparkles />, run: () => (onClose(), ui.setSmartDialog({ open: true })), keywords: "saved filter rule" },
    { label: "Import bookmarks", icon: <Upload />, run: () => go("/import"), keywords: "chrome html upload" },
    { label: "Backup & export", icon: <DatabaseBackup />, run: () => go("/backup"), keywords: "download json restore" },
    {
      label: resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode",
      icon: resolvedTheme === "dark" ? <Sun /> : <Moon />,
      run: () => (setPrefs({ theme: resolvedTheme === "dark" ? "light" : "dark" }), onClose()),
      keywords: "theme appearance dark light",
    },
  ];
  const pages = [
    { label: "Dashboard", icon: <LayoutDashboard />, href: "/" },
    { label: "All bookmarks", icon: <Library />, href: "/bookmarks" },
    { label: "Favorites", icon: <Star />, href: "/favorites" },
    { label: "Recently added", icon: <Clock />, href: "/recent" },
    { label: "Reading list", icon: <BookOpen />, href: "/reading" },
    { label: "Archived", icon: <Archive />, href: "/archived" },
    { label: "Settings", icon: <Settings />, href: "/settings" },
  ];
  const match = (s: string) => !query || s.toLowerCase().includes(query);

  return (
    <Command shouldFilter={false} loop className="flex max-h-[min(560px,80dvh)] flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="size-[18px] shrink-0 text-ink-3" aria-hidden />
        <Command.Input
          autoFocus
          value={q}
          onValueChange={setQ}
          placeholder="Search links, websites, collections, tags..."
          className="h-14 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
        />
        <Kbd className="hidden sm:inline-flex">Esc</Kbd>
      </div>

      <Command.List className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
        <Command.Empty className="px-4 py-10 text-center">
          <p className="text-sm font-medium text-ink">No matching bookmarks found.</p>
          <p className="mt-1 text-sm text-ink-3">Try a different search, or save this as a new bookmark.</p>
        </Command.Empty>

        {!query && recentSearches.length > 0 && (
          <Command.Group heading="Recent searches" className={GROUP}>
            {recentSearches.map((s) => (
              <Command.Item key={s} value={`recent-${s}`} onSelect={() => setQ(s)} className={ITEM}>
                <History className="size-4 text-ink-3" />
                {s}
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {!query && pinned.length > 0 && (
          <Command.Group heading="Pinned" className={GROUP}>
            {pinned.map((b) => (
              <Command.Item key={b.id} value={`pin-${b.id}`} onSelect={() => (actions.open(b, "new"), onClose())} className={ITEM}>
                <Favicon domain={b.domain} size="sm" />
                <span className="flex-1 truncate">{b.title}</span>
                <span className="truncate text-xs text-ink-3">{b.domain}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {results.length > 0 && (
          <Command.Group heading="Bookmarks" className={GROUP}>
            {results.map((b) => (
              <Command.Item
                key={b.id}
                value={`bm-${b.id}`}
                onSelect={() => {
                  pushSearch(q);
                  actions.open(b, "new");
                  onClose();
                }}
                className={ITEM}
              >
                <Favicon domain={b.domain} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate">{b.title}</p>
                  <p className="truncate text-xs text-ink-3">
                    {b.domain}
                    {b.isArchived && <span className="ml-2 text-warning">Archived</span>}
                  </p>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.stopPropagation();
                    ui.openEditBookmark(b.id);
                  }}
                  className="hidden rounded-md px-2 py-1 text-xs font-medium text-ink-3 hover:bg-surface hover:text-ink group-data-[selected=true]:inline-block"
                >
                  Edit
                </button>
              </Command.Item>
            ))}
            <Command.Item
              value="see-all"
              onSelect={() => {
                pushSearch(q);
                go(`/bookmarks?q=${encodeURIComponent(q.trim())}`);
              }}
              className={ITEM}
            >
              <Search className="size-4 text-ink-3" />
              <span className="text-ink-2">
                See all results for <span className="font-medium text-ink">&ldquo;{q.trim()}&rdquo;</span>
              </span>
            </Command.Item>
          </Command.Group>
        )}

        {matchedCollections.length > 0 && (
          <Command.Group heading="Collections" className={GROUP}>
            {matchedCollections.map((c) => (
              <Command.Item key={c.id} value={`col-${c.id}`} onSelect={() => go(`/collection?id=${c.id}`)} className={ITEM}>
                <CollectionIcon icon={c.icon} color={c.color} size="xs" />
                {c.name}
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {matchedTags.length > 0 && (
          <Command.Group heading="Tags" className={GROUP}>
            {matchedTags.map((t) => (
              <Command.Item key={t.name} value={`tag-${t.name}`} onSelect={() => go(`/bookmarks?tag=${encodeURIComponent(t.name)}`)} className={ITEM}>
                <Hash className="size-4 text-ink-3" />
                <span className="flex-1">{t.name}</span>
                <span className="tabular text-xs text-ink-3">{t.count}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {commands.some((c) => match(`${c.label} ${c.keywords ?? ""}`)) && (
          <Command.Group heading="Actions" className={GROUP}>
            {commands
              .filter((c) => match(`${c.label} ${c.keywords ?? ""}`))
              .map((c) => (
                <Command.Item key={c.label} value={`cmd-${c.label}`} onSelect={c.run} className={`${ITEM} [&_svg]:size-4 [&_svg]:text-ink-3`}>
                  {c.icon}
                  <span className="flex-1">{c.label}</span>
                  {c.shortcut && <Kbd>{c.shortcut}</Kbd>}
                </Command.Item>
              ))}
          </Command.Group>
        )}

        {pages.some((p) => match(p.label)) && (
          <Command.Group heading="Go to" className={GROUP}>
            {pages
              .filter((p) => match(p.label))
              .map((p) => (
                <Command.Item key={p.href} value={`go-${p.href}`} onSelect={() => go(p.href)} className={`${ITEM} [&_svg]:size-4 [&_svg]:text-ink-3`}>
                  {p.icon}
                  {p.label}
                </Command.Item>
              ))}
          </Command.Group>
        )}
      </Command.List>

      <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-xs text-ink-3 sm:flex">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> Navigate
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>↵</Kbd> Open
        </span>
        <span className="ml-auto">{active.length.toLocaleString()} bookmarks searchable</span>
      </div>
    </Command>
  );
}
