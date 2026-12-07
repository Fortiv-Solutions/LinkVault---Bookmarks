"use client";

import { Dialog as D } from "radix-ui";
import { Home, Library, Menu, Plus, Search, Star } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Toaster } from "sonner";
import { LibraryProvider, useLibrary } from "@/hooks/use-library";
import { ensureDefaults } from "@/lib/repo";
import { cn, isMac } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { BookmarkDialog } from "@/components/dialogs/bookmark-dialog";
import {
  CollectionDialog,
  ConfirmDialog,
  DeleteCollectionDialog,
  MoveDialog,
  TagsDialog,
} from "@/components/dialogs/collection-dialogs";
import { CommandPalette } from "@/components/search/command-palette";
import { DuplicatesDialog } from "@/components/dialogs/duplicates-dialog";
import { SmartDialog } from "@/components/dialogs/smart-dialog";
import { runAutoBackupIfDue } from "@/lib/auto-backup";
import { Button } from "@/components/ui/button";
import { Kbd, TooltipProvider } from "@/components/ui/misc";
import { Capture } from "./capture";
import { Logo } from "./logo";
import { AppSkeleton, PageSkeleton } from "./skeleton";
import { SidebarContent } from "./sidebar";
import { ThemeSync, ThemeToggle, useResolvedTheme } from "./theme";

const noop = () => () => {};

function useMediaQuery(q: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(q);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(q).matches,
    () => false,
  );
}

/**
 * Everything lives in IndexedDB, so the app renders only in the browser.
 * The server sends a light splash that matches the final layout's colors.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return <AppSkeleton />;
  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={200}>
      <LibraryProvider>
        <ThemeSync />
        <Boot />
        <Suspense fallback={<AppSkeleton />}>
          <Frame>{children}</Frame>
          <Capture />
          <SmartDialog />
          <DuplicatesDialog />
          <BookmarkDialog />
          <CollectionDialog />
          <DeleteCollectionDialog />
          <MoveDialog />
          <TagsDialog />
          <ConfirmDialog />
          <CommandPalette />
        </Suspense>
        <ThemedToaster />
      </LibraryProvider>
    </TooltipProvider>
  );
}

function Boot() {
  useEffect(() => {
    void ensureDefaults();
    void runAutoBackupIfDue();
    // Ask the browser not to evict our IndexedDB under storage pressure.
    void navigator.storage?.persist?.().catch(() => {});
  }, []);
  return null;
}

function ThemedToaster() {
  const theme = useResolvedTheme();
  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      offset={{ bottom: 24, right: 24 }}
      mobileOffset={{ bottom: 88 }}
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border-line !bg-surface !text-ink !shadow-pop !font-sans !text-sm",
          description: "!text-ink-2",
          actionButton: "!bg-pale !text-deep !font-medium !rounded-md",
        },
      }}
    />
  );
}

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const collapsedPref = usePrefs((s) => s.sidebarCollapsed);
  const setPrefs = usePrefs((s) => s.set);
  const isDesktop = useMediaQuery("(min-width: 1280px)");
  const { ready } = useLibrary();
  const [tabletOpen, setTabletOpen] = useState(false);

  // Close the tablet overlay whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setTabletOpen(false);
  }

  const collapsed = isDesktop ? collapsedPref : true;

  return (
    <div className="flex min-h-dvh">
      {/* Desktop + tablet sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 border-r border-line bg-surface transition-[width] duration-200 md:block",
          collapsed ? "w-[60px]" : "w-[248px]",
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={() => (isDesktop ? setPrefs({ sidebarCollapsed: !collapsedPref }) : setTabletOpen(true))}
        />
      </aside>

      {/* Tablet: expanded sidebar floats over content */}
      {!isDesktop && (
        <D.Root open={tabletOpen} onOpenChange={setTabletOpen}>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-40 hidden bg-[var(--overlay)] data-[state=open]:animate-fade md:block" />
            <D.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 hidden w-[264px] border-r border-line bg-surface shadow-pop outline-none data-[state=open]:animate-drawer md:block"
            >
              <D.Title className="sr-only">Navigation</D.Title>
              <SidebarContent onToggleCollapse={() => setTabletOpen(false)} onNavigate={() => setTabletOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main" className="mx-auto w-full max-w-[1500px] flex-1 px-4 pb-32 pt-5 sm:px-6 md:pb-16 md:pt-6 lg:px-10">
          {ready ? children : <PageSkeleton />}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}

function Topbar() {
  const pathname = usePathname();
  const setCommandOpen = useUI((s) => s.setCommandOpen);
  const openAddBookmark = useUI((s) => s.openAddBookmark);
  const setMobileNavOpen = useUI((s) => s.setMobileNavOpen);
  const onDashboard = pathname === "/";
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/75">
      <div className="mx-auto flex h-14 w-full max-w-[1500px] items-center gap-3 px-4 sm:px-6 md:h-16 lg:px-10">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation"
          className="-ml-1.5 grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-hover md:hidden"
        >
          <Menu className="size-5" />
        </button>
        <Link href="/" className="md:hidden" aria-label="LinkVault home">
          <Logo />
        </Link>

        {onDashboard ? (
          <p className="hidden text-sm text-ink-3 md:block">{today}</p>
        ) : (
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden h-9 w-full max-w-[440px] items-center gap-2.5 rounded-lg border border-line bg-surface px-3 text-sm text-ink-3 shadow-[0_1px_2px_rgb(14_27_51/0.03)] transition-colors hover:border-line-strong md:flex"
          >
            <Search className="size-4" />
            <span className="flex-1 truncate text-left">Search links, websites, collections, tags...</span>
            <span className="flex gap-1">
              <Kbd>{isMac() ? "⌘" : "Ctrl"}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Search"
            className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-hover md:hidden"
          >
            <Search className="size-[18px]" />
          </button>
          <ThemeToggle />
          {!onDashboard && (
            <Button variant="primary" size="md" onClick={() => openAddBookmark()} className="hidden md:inline-flex">
              <Plus />
              Add bookmark
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function MobileNav() {
  const pathname = usePathname();
  const open = useUI((s) => s.mobileNavOpen);
  const setOpen = useUI((s) => s.setMobileNavOpen);
  const setCommandOpen = useUI((s) => s.setCommandOpen);
  const openAddBookmark = useUI((s) => s.openAddBookmark);

  const tabs = [
    { href: "/", label: "Home", icon: Home },
    { href: "/bookmarks", label: "Library", icon: Library },
    { href: "#search", label: "Search", icon: Search },
    { href: "/favorites", label: "Favorites", icon: Star },
    { href: "#menu", label: "More", icon: Menu },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => openAddBookmark()}
        aria-label="Add bookmark"
        className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-30 grid size-13 place-items-center rounded-2xl bg-brand text-brand-fg shadow-[0_8px_24px_-6px_rgb(4_79_172/0.55)] transition-transform active:scale-95 md:hidden"
      >
        <Plus className="size-6" />
      </button>

      <nav
        aria-label="Primary"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md md:hidden"
      >
        <ul className="grid h-16 grid-cols-5">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active = href === pathname;
            const cls = cn(
              "flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
              active ? "text-brand dark:text-accent" : "text-ink-3 active:text-ink",
            );
            return (
              <li key={href}>
                {href.startsWith("#") ? (
                  <button type="button" className={cls} onClick={() => (href === "#search" ? setCommandOpen(true) : setOpen(true))}>
                    <Icon className="size-5" />
                    {label}
                  </button>
                ) : (
                  <Link href={href} className={cls} aria-current={active ? "page" : undefined}>
                    <Icon className={cn("size-5", active && label === "Favorites" && "fill-current")} />
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] data-[state=open]:animate-fade md:hidden" />
          <D.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 w-[min(300px,86vw)] border-r border-line bg-surface shadow-pop outline-none data-[state=open]:animate-drawer md:hidden"
          >
            <D.Title className="sr-only">Navigation</D.Title>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}
