"use client";

import { Archive, ArrowUpRight, CircleCheck, Inbox, Search, SkipForward, Sparkles, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLibrary } from "@/hooks/use-library";
import { moveBookmarks, recordVisit, setArchived } from "@/lib/repo";
import { suggestCollections } from "@/lib/suggest";
import type { Collection } from "@/lib/types";
import { UNSORTED_ID } from "@/lib/types";
import { cn, isEditableTarget, pluralize } from "@/lib/utils";
import { Favicon } from "@/components/bookmarks/favicon";
import { CollectionIcon } from "@/components/collections/collection-icon";
import { Button } from "@/components/ui/button";
import { EmptyState, Kbd } from "@/components/ui/misc";

type Step = { id: string; kind: "move" | "archive" | "skip"; prev: string | null };

export function SortView() {
  const params = useSearchParams();
  const router = useRouter();
  const from = params.get("from") || UNSORTED_ID;
  const lib = useLibrary();
  const source = from === UNSORTED_ID ? null : lib.collectionsById.get(from);
  const sourceName = from === UNSORTED_ID ? "Unsorted" : (source?.name ?? "Collection");

  // Snapshot the queue once so items don't jump around while sorting.
  const [queue] = useState(() =>
    lib.active
      .filter((b) =>
        from === UNSORTED_ID ? !b.collectionId || !lib.collectionsById.has(b.collectionId) : b.collectionId === from,
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((b) => b.id),
  );
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<Step[]>([]);
  const [filter, setFilter] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);

  const current = index < queue.length ? lib.byId.get(queue[index]) : undefined;
  const filed = history.filter((h) => h.kind !== "skip").length;

  const suggestions = useMemo(
    () =>
      current
        ? suggestCollections(lib.suggestions, current, 3).filter((s) => s.collectionId !== from)
        : [],
    [current, lib.suggestions, from],
  );

  const choices = useMemo(() => {
    const pool = lib.collections.filter((c) => c.id !== from);
    const q = filter.trim().toLowerCase();
    if (q) return pool.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 9);
    const top = suggestions.map((s) => lib.collectionsById.get(s.collectionId)).filter((c): c is Collection => !!c);
    const rest = pool
      .filter((c) => !top.some((t) => t.id === c.id))
      .sort((a, b) => (lib.counts.get(b.id) ?? 0) - (lib.counts.get(a.id) ?? 0));
    return [...top, ...rest].slice(0, 9);
  }, [lib.collections, lib.collectionsById, lib.counts, suggestions, filter, from]);

  const advance = useCallback(() => {
    setFilter("");
    setIndex((i) => i + 1);
  }, []);

  const file = useCallback(
    async (collectionId: string) => {
      if (!current) return;
      setHistory((h) => [...h, { id: current.id, kind: "move", prev: current.collectionId }]);
      await moveBookmarks([current.id], collectionId);
      advance();
    },
    [current, advance],
  );

  const archive = useCallback(async () => {
    if (!current) return;
    setHistory((h) => [...h, { id: current.id, kind: "archive", prev: current.collectionId }]);
    await setArchived([current.id], true);
    advance();
  }, [current, advance]);

  const skip = useCallback(() => {
    if (!current) return;
    setHistory((h) => [...h, { id: current.id, kind: "skip", prev: current.collectionId }]);
    advance();
  }, [current, advance]);

  const undo = useCallback(async () => {
    const last = history.at(-1);
    if (!last) return;
    if (last.kind === "move") await moveBookmarks([last.id], last.prev);
    if (last.kind === "archive") await setArchived([last.id], false);
    setHistory((h) => h.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
  }, [history]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]") || e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !isEditableTarget(e.target)) {
          e.preventDefault();
          void undo();
        }
        return;
      }
      const typing = isEditableTarget(e.target);
      if (typing && e.key === "Enter" && choices[0]) {
        e.preventDefault();
        void file(choices[0].id);
        return;
      }
      if (typing && e.key === "Escape") {
        setFilter("");
        (e.target as HTMLElement).blur();
        return;
      }
      if (typing) return;
      if (/^[1-9]$/.test(e.key)) {
        const c = choices[Number(e.key) - 1];
        if (c) {
          e.preventDefault();
          void file(c.id);
        }
      } else if (e.key === " " || e.key.toLowerCase() === "s") {
        e.preventDefault();
        skip();
      } else if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        void archive();
      } else if (e.key.toLowerCase() === "u") {
        e.preventDefault();
        void undo();
      } else if (e.key.toLowerCase() === "o" && current) {
        e.preventDefault();
        void recordVisit(current.id);
        window.open(current.url, "_blank", "noopener,noreferrer");
      } else if (e.key === "/") {
        e.preventDefault();
        filterRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choices, file, skip, archive, undo, current]);

  const progress = queue.length ? Math.min(index, queue.length) / queue.length : 1;

  if (!queue.length) {
    return (
      <EmptyState
        icon={<Inbox />}
        art="inbox"
        title={`Nothing to sort in ${sourceName}.`}
        description="Everything here is already filed."
        actions={
          <Button asChild>
            <Link href="/">Back to dashboard</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-[980px]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-3">Sorting {sourceName}</p>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-ink">
            {current ? `${Math.min(index + 1, queue.length)} of ${queue.length}` : "All done"}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" disabled={!history.length} onClick={() => void undo()}>
            <Undo2 />
            Undo
          </Button>
          <Button onClick={() => router.push(from === UNSORTED_ID ? `/collection?id=${UNSORTED_ID}` : `/collection?id=${from}`)}>
            <X />
            Finish
          </Button>
        </div>
      </header>

      <div className="mb-8 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={index}>
        <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
      </div>

      {!current ? (
        <section className="flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
            <CircleCheck className="size-6" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">
            {filed ? `Filed ${pluralize(filed, "link")}` : "You went through everything"}
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            {history.filter((h) => h.kind === "skip").length
              ? `${pluralize(history.filter((h) => h.kind === "skip").length, "link")} skipped. They're still in ${sourceName}.`
              : `${sourceName} is clear.`}
          </p>
          <div className="mt-6 flex gap-2">
            <Button asChild variant="primary">
              <Link href="/">Back to dashboard</Link>
            </Button>
            {history.length > 0 && (
              <Button onClick={() => void undo()}>
                <Undo2 />
                Undo last
              </Button>
            )}
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <article key={current.id} className="animate-in self-start rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
            <div className="flex items-start gap-4">
              <Favicon domain={current.domain} size="lg" />
              <div className="min-w-0 flex-1">
                <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.015em] text-ink">{current.title}</h2>
                <p className="mt-1 break-all text-sm text-ink-3">{current.url.replace(/^https?:\/\//, "")}</p>
              </div>
            </div>
            {current.description && <p className="mt-5 text-[14.5px] leading-6 text-ink-2">{current.description}</p>}
            {(current.tags.length > 0 || current.folderPath) && (
              <div className="mt-5 flex flex-wrap items-center gap-1.5">
                {current.folderPath && (
                  <span className="rounded-md border border-line px-2 py-0.5 text-xs text-ink-3">From folder: {current.folderPath}</span>
                )}
                {current.tags.map((t) => (
                  <span key={t} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-2">
                    {t}
                  </span>
                ))}
              </div>
            )}
            {suggestions[0] && (
              <p className="mt-6 flex items-center gap-2 rounded-lg bg-pale px-3 py-2 text-sm text-deep">
                <Sparkles className="size-4 shrink-0 text-accent" />
                <span>
                  Suggested: <span className="font-medium">{lib.collectionsById.get(suggestions[0].collectionId)?.name}</span>.{" "}
                  <span className="text-deep/70">{suggestions[0].reason}.</span>
                </span>
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
              <Button
                variant="ghost"
                onClick={() => {
                  void recordVisit(current.id);
                  window.open(current.url, "_blank", "noopener,noreferrer");
                }}
              >
                <ArrowUpRight />
                Open <Kbd className="ml-1">O</Kbd>
              </Button>
              <Button variant="ghost" onClick={skip}>
                <SkipForward />
                Skip <Kbd className="ml-1">Space</Kbd>
              </Button>
              <Button variant="ghost" onClick={() => void archive()}>
                <Archive />
                Archive <Kbd className="ml-1">A</Kbd>
              </Button>
            </div>
          </article>

          <aside aria-label="File into a collection" className="flex flex-col gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <input
                ref={filterRef}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Find a collection…"
                aria-label="Find a collection"
                className="h-9 w-full rounded-lg border border-line bg-surface pl-8 pr-8 text-base text-ink outline-none focus:border-accent focus:ring-[3px] focus:ring-[var(--ring)] sm:text-sm"
              />
              <Kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">/</Kbd>
            </div>
            <ol className="flex flex-col gap-1">
              {choices.map((c, i) => {
                const suggested = suggestions.some((s) => s.collectionId === c.id) && !filter;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => void file(c.id)}
                      className={cn(
                        "flex h-11 w-full items-center gap-3 rounded-xl border px-3 text-left text-sm transition-colors",
                        i === 0 && suggested
                          ? "border-accent bg-pale text-deep ring-1 ring-accent"
                          : suggested
                            ? "border-soft bg-pale/50 text-ink hover:bg-pale"
                            : "border-line bg-surface text-ink hover:border-line-strong hover:bg-hover",
                      )}
                    >
                      <Kbd className="shrink-0">{i + 1}</Kbd>
                      <CollectionIcon icon={c.icon} color={c.color} size="xs" />
                      <span className="flex-1 truncate font-medium">{c.name}</span>
                      {suggested && <Sparkles className="size-3.5 shrink-0 text-accent" aria-label="Suggested" />}
                    </button>
                  </li>
                );
              })}
              {choices.length === 0 && <li className="px-2 py-4 text-sm text-ink-3">No collections match.</li>}
            </ol>
            <p className="mt-2 px-1 text-xs leading-5 text-ink-3">
              Press <Kbd>1</Kbd>–<Kbd>9</Kbd> to file, <Kbd>U</Kbd> to undo. Type to find another collection, then Enter.
            </p>
            {filed > 0 && <p className="px-1 text-xs font-medium text-ink-2">{pluralize(filed, "link")} filed this session</p>}
          </aside>
        </div>
      )}
    </div>
  );
}
