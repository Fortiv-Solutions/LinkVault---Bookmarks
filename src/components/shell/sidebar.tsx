"use client";

import {
  Archive,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  DatabaseBackup,
  FolderPlus,
  Hash,
  Sparkles,
  Inbox,
  LayoutDashboard,
  Library,
  LogOut,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Settings,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type DragEvent, type ReactNode } from "react";
import { useBookmarkActions } from "@/hooks/use-bookmark-actions";
import { logout } from "@/lib/auth/actions";
import { useLibrary } from "@/hooks/use-library";
import { useNow } from "@/hooks/use-now";
import { DAY } from "@/lib/time";
import type { Collection } from "@/lib/types";
import { UNSORTED_ID } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { DRAG_MIME } from "@/components/bookmarks/bookmark-item";
import { CollectionGlyph, CollectionIcon, collectionTint } from "@/components/collections/collection-icon";
import { applyRules } from "@/lib/smart";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/misc";
import { Logo } from "./logo";

const ROW =
  "group/row relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";
const ROW_IDLE = "text-ink-2 hover:bg-hover hover:text-ink";
const ROW_ACTIVE = "bg-pale font-medium text-deep";

function useActive() {
  const pathname = usePathname();
  const params = useSearchParams();
  return (href: string) => {
    const [path, query] = href.split("?");
    if (path !== pathname) return false;
    if (path === "/collection" || path === "/smart") return new URLSearchParams(query).get("id") === params.get("id");
    if (path === "/bookmarks") return (new URLSearchParams(query ?? "").get("tag") ?? "") === (params.get("tag") ?? "");
    return true;
  };
}

function useDropTarget(collectionId: string | null) {
  const [over, setOver] = useState(false);
  const actions = useBookmarkActions();
  return {
    over,
    handlers: {
      onDragOver: (e: DragEvent) => {
        if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        setOver(false);
        const raw = e.dataTransfer.getData(DRAG_MIME);
        if (!raw) return;
        e.preventDefault();
        try {
          const ids = JSON.parse(raw) as string[];
          if (ids.length) void actions.move(ids, collectionId);
        } catch {
          /* ignore malformed drops */
        }
      },
    },
  };
}

function NavRow({
  href,
  icon,
  label,
  count,
  collapsed,
  onNavigate,
  badge,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count?: number;
  collapsed: boolean;
  onNavigate?: () => void;
  badge?: boolean;
}) {
  const isActive = useActive()(href);
  const link = (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(ROW, isActive ? ROW_ACTIVE : ROW_IDLE, collapsed && "w-9 justify-center px-0")}
    >
      <span className={cn("relative grid size-4 place-items-center [&_svg]:size-4", isActive ? "text-brand dark:text-accent" : "text-ink-3 group-hover/row:text-ink-2")}>
        {icon}
        {badge && <span className="absolute -right-1 -top-1 size-1.5 rounded-full bg-accent" aria-hidden />}
      </span>
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{label}</span>
          {count !== undefined && count > 0 && <span className="tabular text-xs font-normal text-ink-3">{count.toLocaleString()}</span>}
        </>
      )}
    </Link>
  );
  return collapsed ? (
    <Tooltip label={label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

function CollectionRow({
  c,
  depth,
  collapsed,
  onNavigate,
}: {
  c: Collection;
  depth: number;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { childrenOf, counts } = useLibrary();
  const expanded = usePrefs((s) => s.expandedCollections.includes(c.id));
  const toggleExpanded = usePrefs((s) => s.toggleExpanded);
  const openCollectionDialog = useUI((s) => s.openCollectionDialog);
  const setDeleteCollection = useUI((s) => s.setDeleteCollection);
  const href = `/collection?id=${c.id}`;
  const isActive = useActive()(href);
  const { over, handlers } = useDropTarget(c.id);
  const children = childrenOf.get(c.id) ?? [];
  const count = counts.get(c.id) ?? 0;

  if (collapsed) {
    return (
      <Tooltip label={`${c.name} (${count})`} side="right">
        <Link
          href={href}
          onClick={onNavigate}
          aria-label={c.name}
          aria-current={isActive ? "page" : undefined}
          {...handlers}
          className={cn(ROW, "w-9 justify-center px-0", isActive ? ROW_ACTIVE : ROW_IDLE, over && "bg-soft ring-2 ring-accent")}
        >
          <CollectionIcon icon={c.icon} color={c.color} size="xs" />
        </Link>
      </Tooltip>
    );
  }

  return (
    <li>
      <div
        {...handlers}
        className={cn(ROW, "pr-1", isActive ? cn(collectionTint(c.color), "font-medium") : ROW_IDLE, over && "bg-soft text-deep ring-2 ring-accent")}
        style={{ paddingLeft: 10 + depth * 14 }}
      >
        {children.length > 0 ? (
          <button
            type="button"
            aria-label={expanded ? `Collapse ${c.name}` : `Expand ${c.name}`}
            aria-expanded={expanded}
            onClick={() => toggleExpanded(c.id)}
            className="relative z-10 grid size-5 shrink-0 place-items-center rounded-[5px]"
          >
            <CollectionIcon icon={c.icon} color={c.color} size="xs" className="group-hover/row:opacity-0" />
            <span className="absolute inset-0 grid place-items-center rounded-[5px] text-ink-2 opacity-0 hover:bg-line group-hover/row:opacity-100">
              {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            </span>
          </button>
        ) : (
          <CollectionIcon icon={c.icon} color={c.color} size="xs" />
        )}
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={isActive ? "page" : undefined}
          className="flex-1 truncate outline-none after:absolute after:inset-0 after:rounded-lg"
        >
          {c.name}
        </Link>
        <span className="relative grid h-6 min-w-6 place-items-center">
          {count > 0 && (
            <span className="tabular text-xs font-normal text-ink-3 group-focus-within/row:opacity-0 group-hover/row:opacity-0">{count}</span>
          )}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              aria-label={`Options for ${c.name}`}
              className="absolute inset-0 z-10 grid place-items-center rounded-md text-ink-3 opacity-0 transition-opacity hover:bg-line hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="right">
              <MenuItem kind="dropdown" icon={<Pencil />} onSelect={() => openCollectionDialog({ editId: c.id })}>
                Rename or change icon
              </MenuItem>
              <MenuItem kind="dropdown" icon={<FolderPlus />} onSelect={() => openCollectionDialog({ parentId: c.id })}>
                New sub-collection
              </MenuItem>
              <MenuSeparator kind="dropdown" />
              <MenuItem kind="dropdown" icon={<Trash2 />} tone="danger" onSelect={() => setDeleteCollection(c.id)}>
                Delete collection
              </MenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </div>
      {children.length > 0 && expanded && (
        <ul className="mt-px flex flex-col gap-px">
          {children.map((child) => (
            <CollectionRow key={child.id} c={child} depth={depth + 1} collapsed={false} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
    </li>
  );
}

function UnsortedRow({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { unsortedCount } = useLibrary();
  const href = `/collection?id=${UNSORTED_ID}`;
  const isActive = useActive()(href);
  const { over, handlers } = useDropTarget(null);
  if (!unsortedCount && !isActive) return null;
  const row = (
    <Link
      href={href}
      onClick={onNavigate}
      {...handlers}
      aria-label={collapsed ? "Unsorted" : undefined}
      aria-current={isActive ? "page" : undefined}
      className={cn(ROW, isActive ? ROW_ACTIVE : ROW_IDLE, collapsed && "w-9 justify-center px-0", over && "bg-soft ring-2 ring-accent")}
    >
      <span className="grid size-5 place-items-center text-ink-3">
        <Inbox className="size-4" />
      </span>
      {!collapsed && (
        <>
          <span className="flex-1 truncate">Unsorted</span>
          <span className="tabular pr-1.5 text-xs text-ink-3">{unsortedCount}</span>
        </>
      )}
    </Link>
  );
  return collapsed ? <Tooltip label="Unsorted" side="right">{row}</Tooltip> : <li>{row}</li>;
}

function SmartSection({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { smart, bookmarks, search, collections } = useLibrary();
  const setSmartDialog = useUI((s) => s.setSmartDialog);
  const open = usePrefs((s) => s.smartOpen);
  const setPrefs = usePrefs((s) => s.set);
  const now = useNow();
  const counts = new Map(smart.map((s) => [s.id, applyRules(s.rules, bookmarks, { search, collections, now }).length]));

  if (collapsed) {
    if (!smart.length) return null;
    return (
      <div className="mt-4 flex flex-col items-center gap-px border-t border-line pt-4">
        {smart.map((s) => (
          <NavRow key={s.id} href={`/smart?id=${s.id}`} icon={<CollectionGlyph icon={s.icon} />} label={s.name} collapsed onNavigate={onNavigate} />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="mb-1 flex h-7 items-center justify-between pr-1">
        <button
          type="button"
          onClick={() => setPrefs({ smartOpen: !open })}
          aria-expanded={open}
          className="flex h-7 items-center gap-1 rounded-md pl-2.5 text-xs font-medium text-ink-3 hover:text-ink-2"
        >
          Smart collections
          <ChevronRight className={cn("size-3.5 transition-transform duration-150", open && "rotate-90")} />
        </button>
        <Tooltip label="New smart collection">
          <button
            type="button"
            onClick={() => setSmartDialog({ open: true })}
            aria-label="New smart collection"
            className="grid size-6 place-items-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
          >
            <Plus className="size-4" />
          </button>
        </Tooltip>
      </div>
      {open && (
        <ul className="flex flex-col gap-px">
          {smart.map((s) => (
            <li key={s.id}>
              <NavRow
                href={`/smart?id=${s.id}`}
                icon={<CollectionGlyph icon={s.icon} />}
                label={s.name}
                count={counts.get(s.id)}
                collapsed={false}
                onNavigate={onNavigate}
              />
            </li>
          ))}
          {smart.length === 0 && (
            <li>
              <button type="button" onClick={() => setSmartDialog({ open: true })} className={cn(ROW, "w-full text-ink-3 hover:bg-hover hover:text-ink")}>
                <Sparkles className="size-4" />
                Create a saved filter
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function SignOutRow({ collapsed }: { collapsed: boolean }) {
  const button = (
    <button
      type="submit"
      aria-label={collapsed ? "Sign out" : undefined}
      className={cn(ROW, ROW_IDLE, "w-full", collapsed && "w-9 justify-center px-0")}
    >
      <span className="grid size-4 place-items-center text-ink-3 group-hover/row:text-ink-2 [&_svg]:size-4">
        <LogOut />
      </span>
      {!collapsed && <span className="flex-1 truncate text-left">Sign out</span>}
    </button>
  );
  return (
    <form action={logout}>
      {collapsed ? (
        <Tooltip label="Sign out" side="right">
          {button}
        </Tooltip>
      ) : (
        button
      )}
    </form>
  );
}

export function SidebarContent({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const { active, childrenOf, tags, lastBackupAt, bookmarks } = useLibrary();
  const openCollectionDialog = useUI((s) => s.openCollectionDialog);
  const tagsOpen = usePrefs((s) => s.tagsOpen);
  const setPrefs = usePrefs((s) => s.set);
  const topLevel = childrenOf.get(null) ?? [];
  const now = useNow();

  const counts = {
    all: active.length,
    favorites: active.filter((b) => b.isFavorite).length,
    recent: active.filter((b) => now - b.createdAt < 7 * DAY).length,
    reading: active.filter((b) => b.inReadingList && !b.isRead).length,
    archived: bookmarks.length - active.length,
  };
  const backupStale = bookmarks.length > 0 && (!lastBackupAt || now - lastBackupAt > 14 * DAY);
  const usedTags = tags.filter((t) => t.count > 0).slice(0, 12);

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 shrink-0 items-center", collapsed ? "justify-center px-2" : "justify-between pl-5 pr-3")}>
        {!collapsed && (
          <Link href="/" onClick={onNavigate} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
            <Logo />
          </Link>
        )}
        {onToggleCollapse && (
          <Tooltip label={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="grid size-8 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-hover hover:text-ink"
            >
              {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            </button>
          </Tooltip>
        )}
      </div>

      <nav aria-label="Main" className={cn("scrollbar-none flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-3", collapsed ? "items-center px-2" : "px-3")}>
        <div className="flex flex-col gap-px">
          <NavRow href="/" icon={<LayoutDashboard />} label="Dashboard" collapsed={collapsed} onNavigate={onNavigate} />
          <NavRow href="/bookmarks" icon={<Library />} label="All bookmarks" count={counts.all} collapsed={collapsed} onNavigate={onNavigate} />
          <NavRow href="/favorites" icon={<Star />} label="Favorites" count={counts.favorites} collapsed={collapsed} onNavigate={onNavigate} />
          <NavRow href="/recent" icon={<Clock />} label="Recently added" count={counts.recent} collapsed={collapsed} onNavigate={onNavigate} />
          <NavRow href="/reading" icon={<BookOpen />} label="Reading list" count={counts.reading} collapsed={collapsed} onNavigate={onNavigate} />
          <NavRow href="/archived" icon={<Archive />} label="Archived" count={counts.archived} collapsed={collapsed} onNavigate={onNavigate} />
        </div>

        <div className={cn("mt-6", collapsed && "mt-4 border-t border-line pt-4")}>
          {!collapsed && (
            <div className="mb-1 flex h-7 items-center justify-between pl-2.5 pr-1">
              <h2 className="text-xs font-medium text-ink-3">Collections</h2>
              <Tooltip label="New collection">
                <button
                  type="button"
                  onClick={() => openCollectionDialog()}
                  aria-label="New collection"
                  className="grid size-6 place-items-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
                >
                  <Plus className="size-4" />
                </button>
              </Tooltip>
            </div>
          )}
          {collapsed ? (
            <div className="flex flex-col items-center gap-px">
              {topLevel.map((c) => (
                <CollectionRow key={c.id} c={c} depth={0} collapsed onNavigate={onNavigate} />
              ))}
              <UnsortedRow collapsed onNavigate={onNavigate} />
            </div>
          ) : (
            <ul className="flex flex-col gap-px">
              {topLevel.map((c) => (
                <CollectionRow key={c.id} c={c} depth={0} collapsed={false} onNavigate={onNavigate} />
              ))}
              <UnsortedRow collapsed={false} onNavigate={onNavigate} />
              {topLevel.length === 0 && (
                <li>
                  <button type="button" onClick={() => openCollectionDialog()} className={cn(ROW, ROW_IDLE, "w-full")}>
                    <FolderPlus className="size-4 text-ink-3" />
                    Create a collection
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>

        <SmartSection collapsed={collapsed} onNavigate={onNavigate} />

        {!collapsed && usedTags.length > 0 && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setPrefs({ tagsOpen: !tagsOpen })}
              aria-expanded={tagsOpen}
              className="mb-1 flex h-7 w-full items-center gap-1 rounded-md pl-2.5 pr-1 text-xs font-medium text-ink-3 hover:text-ink-2"
            >
              Tags
              <ChevronRight className={cn("size-3.5 transition-transform duration-150", tagsOpen && "rotate-90")} />
            </button>
            {tagsOpen && (
              <ul className="flex flex-col gap-px">
                {usedTags.map((t) => (
                  <li key={t.name}>
                    <NavRow
                      href={`/bookmarks?tag=${encodeURIComponent(t.name)}`}
                      icon={<Hash />}
                      label={t.name}
                      count={t.count}
                      collapsed={false}
                      onNavigate={onNavigate}
                    />
                  </li>
                ))}
                <li>
                  <Link href="/settings#tags" onClick={onNavigate} className={cn(ROW, "text-ink-3 hover:bg-hover hover:text-ink")}>
                    <span className="w-4" />
                    Manage tags
                  </Link>
                </li>
              </ul>
            )}
          </div>
        )}
      </nav>

      <div className={cn("flex shrink-0 flex-col gap-px border-t border-line py-3", collapsed ? "items-center px-2" : "px-3")}>
        <NavRow href="/import" icon={<Upload />} label="Import bookmarks" collapsed={collapsed} onNavigate={onNavigate} />
        <NavRow href="/backup" icon={<DatabaseBackup />} label="Backup & export" collapsed={collapsed} onNavigate={onNavigate} badge={backupStale} />
        <NavRow href="/settings" icon={<Settings />} label="Settings" collapsed={collapsed} onNavigate={onNavigate} />
        <SignOutRow collapsed={collapsed} />
      </div>
    </div>
  );
}
