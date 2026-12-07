"use client";

import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronRight,
  CircleCheck,
  FileJson,
  FileText,
  Folder,
  FolderTree,
  RotateCcw,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useLibrary } from "@/hooks/use-library";
import { BackupError, parseBackup, previewMerge, restoreBackup, type BackupFile, type RestoreSummary } from "@/lib/backup";
import { db } from "@/lib/db";
import {
  allFolders,
  allLinks,
  BookmarkParseError,
  parseNetscapeHtml,
  type ParsedBookmarkFile,
  type ParsedFolder,
} from "@/lib/import/netscape";
import { usePrefs } from "@/state/prefs";
import { commitImport, findDuplicates, planImport, type DuplicateKind, type ImportOptions } from "@/lib/import/plan";
import { longDate, relativeTime } from "@/lib/time";
import { cn, pluralize } from "@/lib/utils";
import { useUI } from "@/state/ui";
import { PageHeader, PageIcon } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Checkbox, Segmented } from "@/components/ui/misc";

type Stage =
  | { kind: "idle" }
  | { kind: "html"; file: File; parsed: ParsedBookmarkFile }
  | { kind: "json"; file: File; backup: BackupFile; preview: RestoreSummary }
  | { kind: "done"; title: string; detail: string };

const MAX_BYTES = 50 * 1024 * 1024;

export function ImportView() {
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    if (file.size > MAX_BYTES) {
      setError("This file is larger than 50 MB. Export bookmarks only, without browsing history.");
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const looksJson = /\.json$/i.test(file.name) || text.trimStart().startsWith("{");
      if (looksJson) {
        const backup = parseBackup(text);
        setStage({ kind: "json", file, backup, preview: await previewMerge(backup) });
      } else {
        setStage({ kind: "html", file, parsed: parseNetscapeHtml(text) });
      }
    } catch (e) {
      setError(
        e instanceof BookmarkParseError || e instanceof BackupError
          ? e.message
          : "This file couldn't be read. Choose a bookmarks .html export or a LinkVault .json backup.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[920px]">
      <PageHeader
        icon={<PageIcon><Upload /></PageIcon>}
        title="Import your bookmarks"
        description="Bring in a Chrome export, any browser's HTML bookmarks file, or a LinkVault backup."
      />

      {stage.kind === "idle" && <DropZone onFile={handleFile} busy={busy} error={error} />}
      {stage.kind === "html" && (
        <HtmlPreview
          file={stage.file}
          parsed={stage.parsed}
          onCancel={() => setStage({ kind: "idle" })}
          onDone={(title, detail) => setStage({ kind: "done", title, detail })}
        />
      )}
      {stage.kind === "json" && (
        <JsonPreview
          file={stage.file}
          backup={stage.backup}
          preview={stage.preview}
          onCancel={() => setStage({ kind: "idle" })}
          onDone={(title, detail) => setStage({ kind: "done", title, detail })}
        />
      )}
      {stage.kind === "done" && (
        <section className="flex flex-col items-center rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
            <CircleCheck className="size-6" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">{stage.title}</h2>
          <p className="mt-1 max-w-md text-sm text-ink-2">{stage.detail}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button asChild variant="primary">
              <Link href="/bookmarks">View library</Link>
            </Button>
            <SortImportedButton />
            <Button onClick={() => setStage({ kind: "idle" })}>Import another file</Button>
          </div>
        </section>
      )}

      <ImportHistory />
    </div>
  );
}

function SortImportedButton() {
  const { unsortedCount } = useLibrary();
  if (!unsortedCount) return null;
  return (
    <Button asChild>
      <Link href="/sort">Sort {pluralize(unsortedCount, "unsorted link")}</Link>
    </Button>
  );
}

/* Drop zone --------------------------------------------------------------- */

function DropZone({ onFile, busy, error }: { onFile: (f: File) => void; busy: boolean; error: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFile(f);
  };

  return (
    <>
      <div
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex flex-col items-center rounded-2xl border-[1.5px] border-dashed bg-surface px-6 py-14 text-center transition-colors duration-150 sm:py-16",
          over ? "border-accent bg-pale/60" : "border-line-strong",
        )}
      >
        <span className={cn("grid size-12 place-items-center rounded-xl border transition-colors", over ? "border-soft bg-surface text-brand" : "border-line bg-surface-2 text-ink-2")}>
          <Upload className="size-5" />
        </span>
        <p className="mt-4 text-[15px] font-medium text-ink">
          {busy ? "Reading file…" : over ? "Drop to preview" : "Drag your Chrome bookmark export here, or browse files."}
        </p>
        <p className="mt-1 text-sm text-ink-3">Accepts .html bookmark exports and LinkVault .json backups. Nothing is imported until you confirm.</p>
        <Button variant="primary" className="mt-5" disabled={busy} onClick={() => inputRef.current?.click()}>
          Browse files
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".html,.htm,.json,text/html,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a bookmarks file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <HelpCard icon={<FileText />} title="From Chrome">
          Go to <code className="rounded bg-surface-2 px-1 text-[12.5px] text-ink">chrome://bookmarks</code>, open the menu at the top right and choose{" "}
          <span className="font-medium text-ink">Export bookmarks</span>. Edge, Brave, Firefox and Safari exports work too.
        </HelpCard>
        <HelpCard icon={<FileJson />} title="From a LinkVault backup">
          Choose a .json file made on the Backup &amp; Export page. You can merge it with your library or replace everything.
        </HelpCard>
      </div>
    </>
  );
}

function HelpCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border border-line bg-surface p-4">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-pale text-brand dark:text-accent [&_svg]:size-4">{icon}</span>
      <div>
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-sm text-ink-2">{children}</p>
      </div>
    </div>
  );
}

/* HTML preview ------------------------------------------------------------ */

function HtmlPreview({
  file,
  parsed,
  onCancel,
  onDone,
}: {
  file: File;
  parsed: ParsedBookmarkFile;
  onCancel: () => void;
  onDone: (title: string, detail: string) => void;
}) {
  const { bookmarks, collections, tree } = useLibrary();
  const [busy, setBusy] = useState(false);
  const existingKeys = useMemo(() => new Set(bookmarks.map((b) => b.urlKey)), [bookmarks]);
  // Freeze duplicate detection at preview time so it doesn't shift while importing.
  const [duplicates] = useState(() => findDuplicates(parsed, existingKeys));
  const links = useMemo(() => allLinks(parsed.root), [parsed]);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(links.filter((l) => !duplicates.has(l.id)).map((l) => l.id)),
  );
  const [options, setOptions] = useState<ImportOptions>({
    folderMode: "recreate",
    targetCollectionId: null,
    flattenBrowserRoots: true,
  });
  const hasBrowserRoots = parsed.root.folders.some((f) => f.isBrowserRoot);
  const looseLinks = parsed.root.links.length + (options.flattenBrowserRoots ? parsed.root.folders.filter((f) => f.isBrowserRoot).reduce((n, f) => n + f.links.length, 0) : 0);

  const plan = useMemo(
    () => planImport(parsed, selected, options, collections, duplicates, parsed.isChrome ? "chrome-import" : "html-import"),
    [parsed, selected, options, collections, duplicates],
  );

  const dupCount = duplicates.size;
  const importable = links.length - dupCount;

  const run = async () => {
    setBusy(true);
    try {
      const record = await commitImport(plan, {
        fileName: file.name,
        source: parsed.isChrome ? "chrome-html" : "netscape-html",
        skipped: parsed.unsupported,
        autoClassify: usePrefs.getState().autoClassify,
      });
      toast.success(`Imported ${pluralize(record.added, "bookmark")}`);
      const parts = [
        record.collectionsCreated ? `${pluralize(record.collectionsCreated, "new collection")} created` : null,
        record.duplicates ? `${pluralize(record.duplicates, "duplicate")} skipped` : null,
        record.autoFiled ? `${pluralize(record.autoFiled, "link")} filed automatically` : null,
      ].filter(Boolean);
      onDone(`Imported ${pluralize(record.added, "bookmark")}`, parts.length ? `${parts.join(". ")}.` : "Everything is in your library.");
    } catch {
      toast.error("The import failed and nothing was changed. Try again, or export the file from your browser again.");
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <span className="grid size-9 place-items-center rounded-lg bg-pale text-brand dark:text-accent">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{file.name}</p>
          <p className="text-xs text-ink-3">
            {parsed.isChrome ? "Chrome bookmarks export" : "Browser bookmarks file"}, {(file.size / 1024).toFixed(0)} KB
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <RotateCcw />
          Choose another file
        </Button>
      </div>

      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-4">
        <Metric label="Links detected" value={links.length} />
        <Metric label="Folders detected" value={parsed.folderCount} />
        <Metric label="Duplicate links" value={dupCount} tone={dupCount ? "warning" : undefined} />
        <Metric label="Selected to import" value={plan.bookmarks.length} tone="brand" />
      </dl>
      {(parsed.unsupported > 0 || dupCount > 0) && (
        <p className="-mt-2 text-sm text-ink-2">
          {dupCount > 0 && `${pluralize(dupCount, "duplicate")} will be skipped because ${dupCount === 1 ? "it's" : "they're"} already in your library or repeated in the file. `}
          {parsed.unsupported > 0 && `${pluralize(parsed.unsupported, "bookmarklet or browser page", "bookmarklets or browser pages")} can't be imported.`}
        </p>
      )}

      <div className="rounded-xl border border-line bg-surface">
        <div className="flex flex-col gap-4 border-b border-line p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-ink">Folders</p>
              <p className="text-xs text-ink-3">Recreating keeps your folder structure as nested collections.</p>
            </div>
            <Segmented
              label="Folder handling"
              value={options.folderMode}
              onChange={(folderMode) => setOptions((o) => ({ ...o, folderMode }))}
              options={[
                { value: "recreate", label: "Recreate as collections" },
                { value: "single", label: "One collection" },
              ]}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(options.folderMode === "single" || looseLinks > 0) && (
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-ink">{options.folderMode === "single" ? "Import everything into" : "Links outside folders go to"}</span>
                <Select
                  value={options.targetCollectionId ?? ""}
                  onChange={(e) => setOptions((o) => ({ ...o, targetCollectionId: e.target.value || null }))}
                >
                  <option value="">Unsorted</option>
                  {tree.map(({ collection: c, depth }) => (
                    <option key={c.id} value={c.id}>
                      {" ".repeat(depth * 2)}
                      {c.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {options.folderMode === "recreate" && hasBrowserRoots && (
              <label className="flex items-start gap-2.5 self-end rounded-lg py-2 text-sm text-ink-2">
                <Checkbox
                  label="Skip browser root folders"
                  checked={options.flattenBrowserRoots}
                  onCheckedChange={(v) => setOptions((o) => ({ ...o, flattenBrowserRoots: v }))}
                  className="mt-0.5"
                />
                <span>
                  Skip &ldquo;Bookmarks bar&rdquo; and &ldquo;Other bookmarks&rdquo; so the folders inside them become top-level collections.
                </span>
              </label>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
          <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
            <FolderTree className="size-4 text-ink-3" />
            Import preview
          </h3>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set(links.filter((l) => !duplicates.has(l.id)).map((l) => l.id)))}>
              Select all
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Select none
            </Button>
          </div>
        </div>
        <div className="max-h-[440px] overflow-y-auto px-2 pb-3 sm:px-3" role="tree" aria-label="Bookmarks in file">
          {parsed.root.links.length > 0 && (
            <LinkList links={parsed.root.links} depth={0} selected={selected} setSelected={setSelected} duplicates={duplicates} />
          )}
          {parsed.root.folders.map((f) => (
            <FolderNode key={f.id} folder={f} depth={0} selected={selected} setSelected={setSelected} duplicates={duplicates} defaultOpen={f.isBrowserRoot} />
          ))}
        </div>
      </div>

      <div className="sticky bottom-[76px] z-10 -mx-1 flex flex-col gap-3 rounded-xl border border-line bg-surface/95 p-3 shadow-pop backdrop-blur sm:flex-row sm:items-center md:bottom-4">
        <p className="flex-1 px-1 text-sm text-ink-2">
          {plan.bookmarks.length > 0 ? (
            <>
              <span className="font-medium text-ink">{pluralize(plan.bookmarks.length, "bookmark")}</span>
              {plan.collections.length > 0 && <> into {pluralize(plan.collections.length, "new collection")}</>}
              {importable > plan.bookmarks.length && <span className="text-ink-3">. {importable - plan.bookmarks.length} deselected</span>}
            </>
          ) : (
            "Select at least one bookmark to import."
          )}
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void run()} disabled={busy || plan.bookmarks.length === 0} className="flex-1 sm:flex-none">
            {busy ? "Importing…" : `Import ${pluralize(plan.bookmarks.length, "bookmark")}`}
          </Button>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone?: "warning" | "brand" }) {
  return (
    <div className="border-line px-4 py-3.5 [&:nth-child(-n+2)]:border-b sm:border-r sm:[&:nth-child(-n+2)]:border-b-0 sm:last:border-r-0 [&:nth-child(odd)]:border-r">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd
        className={cn(
          "tabular mt-0.5 text-xl font-semibold tracking-[-0.02em]",
          tone === "warning" ? "text-warning" : tone === "brand" ? "text-brand dark:text-accent" : "text-ink",
        )}
      >
        {value.toLocaleString()}
      </dd>
    </div>
  );
}

interface TreeProps {
  selected: Set<string>;
  setSelected: (fn: (s: Set<string>) => Set<string>) => void;
  duplicates: Map<string, DuplicateKind>;
  depth: number;
}

function FolderNode({ folder, defaultOpen, ...p }: TreeProps & { folder: ParsedFolder; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const ids = useMemo(() => allLinks(folder).filter((l) => !p.duplicates.has(l.id)).map((l) => l.id), [folder, p.duplicates]);
  const total = useMemo(() => allLinks(folder).length, [folder]);
  const subfolders = useMemo(() => allFolders(folder).length, [folder]);
  const picked = ids.filter((id) => p.selected.has(id)).length;
  const state = picked === 0 ? false : picked === ids.length ? true : "indeterminate";

  return (
    <div role="treeitem" aria-expanded={open} aria-selected={state === true}>
      <div className="flex h-9 items-center gap-2 rounded-lg pr-2 hover:bg-hover/70" style={{ paddingLeft: 4 + p.depth * 20 }}>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={open ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
          className="grid size-6 place-items-center rounded-md text-ink-3 hover:bg-line hover:text-ink"
        >
          <ChevronRight className={cn("size-4 transition-transform duration-150", open && "rotate-90")} />
        </button>
        <Checkbox
          label={`Import folder ${folder.name}`}
          checked={state}
          disabled={ids.length === 0}
          onCheckedChange={() =>
            p.setSelected((s) => {
              const next = new Set(s);
              if (state === true) ids.forEach((id) => next.delete(id));
              else ids.forEach((id) => next.add(id));
              return next;
            })
          }
        />
        <Folder className="size-4 shrink-0 text-sky" fill="currentColor" fillOpacity={0.25} />
        <button type="button" onClick={() => setOpen(!open)} className="min-w-0 flex-1 truncate text-left text-sm font-medium text-ink">
          {folder.name}
          {folder.isBrowserRoot && <span className="ml-2 text-xs font-normal text-ink-3">Browser folder</span>}
        </button>
        <span className="tabular shrink-0 text-xs text-ink-3">
          {picked !== ids.length && `${picked} of `}
          {pluralize(total, "link")}
          {subfolders > 0 && <span className="hidden sm:inline">, {pluralize(subfolders, "folder")}</span>}
        </span>
      </div>
      {open && (
        <div role="group">
          {folder.folders.map((f) => (
            <FolderNode key={f.id} folder={f} {...p} depth={p.depth + 1} />
          ))}
          <LinkList links={folder.links} {...p} depth={p.depth + 1} />
        </div>
      )}
    </div>
  );
}

function LinkList({ links, depth, selected, setSelected, duplicates }: TreeProps & { links: ParsedFolder["links"] }) {
  const [limit, setLimit] = useState(100);
  return (
    <>
      {links.slice(0, limit).map((l) => {
        const dup = duplicates.get(l.id);
        return (
          <label
            key={l.id}
            role="treeitem"
            aria-selected={selected.has(l.id)}
            className={cn("flex h-8 items-center gap-2 rounded-lg pr-2 hover:bg-hover/70", dup && "opacity-60")}
            style={{ paddingLeft: 4 + depth * 20 + 32 }}
          >
            <Checkbox
              label={`Import ${l.title}`}
              checked={!dup && selected.has(l.id)}
              disabled={!!dup}
              onCheckedChange={(v) =>
                setSelected((s) => {
                  const next = new Set(s);
                  if (v) next.add(l.id);
                  else next.delete(l.id);
                  return next;
                })
              }
            />
            <span className="min-w-0 flex-1 truncate text-sm text-ink">{l.title}</span>
            {dup ? (
              <span className="shrink-0 rounded-md bg-warning-soft px-1.5 py-0.5 text-2xs font-medium text-warning">
                {dup === "existing" ? "Already saved" : "Repeated in file"}
              </span>
            ) : (
              <span className="hidden max-w-[220px] shrink-0 truncate text-xs text-ink-3 sm:block">{l.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
            )}
          </label>
        );
      })}
      {links.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + 200)}
          className="ml-12 h-8 text-sm font-medium text-brand hover:underline dark:text-accent"
          style={{ marginLeft: 4 + depth * 20 + 32 }}
        >
          Show {Math.min(200, links.length - limit)} more
        </button>
      )}
    </>
  );
}

/* JSON preview ------------------------------------------------------------ */

export function JsonPreview({
  file,
  backup,
  preview,
  onCancel,
  onDone,
}: {
  file: File;
  backup: BackupFile;
  preview: RestoreSummary;
  onCancel: () => void;
  onDone: (title: string, detail: string) => void;
}) {
  const confirm = useUI((s) => s.confirm);
  const { bookmarks } = useLibrary();
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (mode === "replace") {
      const ok = await confirm({
        title: "Replace your whole library?",
        description: `Your ${pluralize(bookmarks.length, "bookmark")} and all collections will be deleted and replaced with this backup. Export a backup first if you might need them.`,
        confirmLabel: "Replace library",
        tone: "danger",
        typeToConfirm: "REPLACE",
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const r = await restoreBackup(backup, mode, file.name);
      toast.success(`Restored ${pluralize(r.added, "bookmark")}`);
      onDone(
        `Restored ${pluralize(r.added, "bookmark")}`,
        [
          r.collectionsAdded ? `${pluralize(r.collectionsAdded, "collection")} added` : null,
          r.duplicates ? `${pluralize(r.duplicates, "duplicate")} skipped` : null,
        ]
          .filter(Boolean)
          .join(". ") || "Your library is up to date.",
      );
    } catch {
      toast.error("The restore failed and nothing was changed.");
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <span className="grid size-9 place-items-center rounded-lg bg-pale text-brand dark:text-accent">
          <FileJson className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{file.name}</p>
          <p className="text-xs text-ink-3">LinkVault backup from {longDate(Date.parse(backup.exportedAt))}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <RotateCcw />
          Choose another file
        </Button>
      </div>

      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-4">
        <Metric label="Bookmarks in backup" value={backup.bookmarks.length} />
        <Metric label="Collections" value={backup.collections.length} />
        <Metric label="Already in library" value={preview.duplicates} tone={preview.duplicates ? "warning" : undefined} />
        <Metric label="New bookmarks" value={preview.added} tone="brand" />
      </dl>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Restore mode</legend>
        <ModeCard
          checked={mode === "merge"}
          onSelect={() => setMode("merge")}
          title="Merge with my library"
          body={`Adds ${pluralize(preview.added, "new bookmark")} and ${pluralize(preview.collectionsAdded, "collection")}. Nothing you have is changed or removed.`}
        />
        <ModeCard
          checked={mode === "replace"}
          onSelect={() => setMode("replace")}
          danger
          title="Replace everything"
          body={`Deletes your current ${pluralize(bookmarks.length, "bookmark")} and restores the backup exactly as it was.`}
        />
      </fieldset>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant={mode === "replace" ? "danger" : "primary"} disabled={busy} onClick={() => void run()}>
          {busy ? "Restoring…" : mode === "replace" ? "Replace library" : `Restore ${pluralize(preview.added, "bookmark")}`}
        </Button>
      </div>
    </section>
  );
}

function ModeCard({ checked, onSelect, title, body, danger }: { checked: boolean; onSelect: () => void; title: string; body: string; danger?: boolean }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-xl border bg-surface p-4 transition-colors",
        checked ? (danger ? "border-danger ring-1 ring-danger" : "border-accent ring-1 ring-accent") : "border-line hover:border-line-strong",
      )}
    >
      <input type="radio" name="restore-mode" checked={checked} onChange={onSelect} className="mt-1 size-4 accent-[var(--brand)]" />
      <span>
        <span className={cn("block text-sm font-medium", danger && checked ? "text-danger" : "text-ink")}>{title}</span>
        <span className="mt-0.5 block text-sm text-ink-2">{body}</span>
      </span>
    </label>
  );
}

/* History ----------------------------------------------------------------- */

function ImportHistory() {
  const history = useLiveQuery(() => db.imports.orderBy("createdAt").reverse().limit(8).toArray(), []);
  if (!history?.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-[15px] font-semibold text-ink">Import history</h2>
      <ul className="overflow-hidden rounded-xl border border-line bg-surface">
        {history.map((h) => (
          <li key={h.id} className="flex items-center gap-3 border-b border-line px-4 py-3 text-sm last:border-b-0">
            <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-ink-3">
              {h.source === "json" ? <FileJson className="size-4" /> : <FileText className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink">{h.fileName}</p>
              <p className="text-xs text-ink-3" title={longDate(h.createdAt)}>
                {relativeTime(h.createdAt)}
              </p>
            </div>
            <p className="tabular text-right text-xs text-ink-2">
              <span className="font-medium text-ink">{h.added.toLocaleString()}</span> added
              {h.duplicates > 0 && <span className="block text-ink-3">{h.duplicates} duplicates skipped</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
