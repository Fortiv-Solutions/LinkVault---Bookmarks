"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { CircleCheck, DatabaseBackup, FileCode2, FileJson, HardDrive, TriangleAlert, Upload } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useLibrary } from "@/hooks/use-library";
import { useNow } from "@/hooks/use-now";
import { BackupError, parseBackup, previewMerge, type BackupFile, type RestoreSummary } from "@/lib/backup";
import { db } from "@/lib/db";
import { exportHtml, exportJson, scopeData } from "@/lib/export";
import { DAY, longDate, relativeTime } from "@/lib/time";
import { cn, pluralize } from "@/lib/utils";
import { CollectionIcon } from "@/components/collections/collection-icon";
import { PageHeader, PageIcon } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox, Segmented } from "@/components/ui/misc";
import { AutoBackupSection } from "./auto-backup-section";
import { JsonPreview } from "./import-view";

export function BackupView() {
  const lib = useLibrary();
  const tags = useLiveQuery(() => db.tags.toArray(), []) ?? [];
  const [includeArchived, setIncludeArchived] = useState(true);
  const all = { bookmarks: lib.bookmarks, collections: lib.collections, tags };
  const archivedCount = lib.bookmarks.length - lib.active.length;

  const last = lib.lastBackupAt;
  const now = useNow();
  const stale = lib.bookmarks.length > 0 && (!last || now - last > 14 * DAY);

  const downloadJson = async () => {
    await exportJson({ ...scopeData({ collectionIds: null, includeArchived }, all), smart: lib.smart }, "backup");
    toast.success("Backup downloaded", { description: "Keep it somewhere outside this browser, like a cloud drive." });
  };
  const downloadHtml = async () => {
    await exportHtml(scopeData({ collectionIds: null, includeArchived }, all), "bookmarks");
    toast.success("Bookmarks file downloaded");
  };

  return (
    <div className="mx-auto max-w-[920px]">
      <PageHeader
        icon={<PageIcon><DatabaseBackup /></PageIcon>}
        title="Backup & export"
        description="Download your library, move it to another browser, or restore a backup."
      />

      <div
        className={cn(
          "flex gap-3 rounded-xl border p-4",
          stale ? "border-warning/30 bg-warning-soft" : "border-soft bg-pale",
        )}
      >
        {stale ? (
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
        ) : (
          <HardDrive className="mt-0.5 size-5 shrink-0 text-brand dark:text-accent" />
        )}
        <div className="text-sm">
          <p className="font-medium text-ink">
            Your bookmarks are stored locally in this browser. Export regular backups to protect your data.
          </p>
          <p className="mt-1 text-ink-2">
            Nothing is synced to the cloud. Clearing site data, uninstalling the browser or using another device will not bring them with you.{" "}
            {last ? (
              <>
                Last backup: <span className="font-medium text-ink" title={longDate(last)}>{relativeTime(last)}</span>.
              </>
            ) : (
              <span className="font-medium text-ink">You haven&rsquo;t made a backup yet.</span>
            )}
          </p>
        </div>
      </div>

      <Section title="Export your whole library" description={`${pluralize(lib.bookmarks.length, "bookmark")} in ${pluralize(lib.collections.length, "collection")}.`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <ExportCard
            icon={<FileJson />}
            title="LinkVault backup (.json)"
            body="Everything: collections, tags, notes, favorites, pins, reading list and archive. Use it to restore LinkVault."
            action={
              <Button variant="primary" onClick={() => void downloadJson()} disabled={!lib.bookmarks.length && !lib.collections.length}>
                Download backup
              </Button>
            }
          />
          <ExportCard
            icon={<FileCode2 />}
            title="Browser bookmarks (.html)"
            body="Collections become folders. Import it into Chrome, Edge, Firefox or Safari."
            action={
              <Button onClick={() => void downloadHtml()} disabled={!lib.bookmarks.length}>
                Download HTML
              </Button>
            }
          />
        </div>
        {archivedCount > 0 && (
          <label className="mt-3 flex items-center gap-2.5 text-sm text-ink-2">
            <Checkbox label="Include archived bookmarks" checked={includeArchived} onCheckedChange={setIncludeArchived} />
            Include {pluralize(archivedCount, "archived bookmark")}
          </label>
        )}
      </Section>

      <Section title="Automatic backups" description="Hands-free protection: a fresh backup every day, kept in a folder you choose.">
        <AutoBackupSection />
      </Section>

      <CollectionExport all={all} />

      <RestoreSection />
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ExportCard({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action: ReactNode }) {
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface p-5">
      <span className="grid size-9 place-items-center rounded-lg bg-pale text-brand dark:text-accent [&_svg]:size-[18px]">{icon}</span>
      <p className="mt-3 text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 flex-1 text-sm text-ink-2">{body}</p>
      <div className="mt-4">{action}</div>
    </div>
  );
}

function CollectionExport({ all }: { all: Parameters<typeof scopeData>[1] }) {
  const { tree, counts } = useLibrary();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [format, setFormat] = useState<"html" | "json">("html");
  const count = useMemo(
    () => (picked.size ? scopeData({ collectionIds: [...picked], includeArchived: false }, all).bookmarks.length : 0),
    [picked, all],
  );
  if (!tree.length) return null;

  const run = async () => {
    const data = scopeData({ collectionIds: [...picked], includeArchived: false }, all);
    const label = picked.size === 1 ? "collection" : "collections";
    if (format === "html") await exportHtml(data, label);
    else await exportJson(data, label);
    toast.success(`Exported ${pluralize(data.bookmarks.length, "bookmark")}`);
  };

  return (
    <Section title="Export selected collections" description="Share a set of links, or move part of your library. Sub-collections are included.">
      <div className="rounded-xl border border-line bg-surface">
        <ul className="max-h-[320px] overflow-y-auto p-2">
          {tree.map(({ collection: c, depth }) => (
            <li key={c.id}>
              <label className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg pr-2 hover:bg-hover/70" style={{ paddingLeft: 8 + depth * 20 }}>
                <Checkbox
                  label={`Export ${c.name}`}
                  checked={picked.has(c.id)}
                  onCheckedChange={(v) =>
                    setPicked((s) => {
                      const next = new Set(s);
                      if (v) next.add(c.id);
                      else next.delete(c.id);
                      return next;
                    })
                  }
                />
                <CollectionIcon icon={c.icon} color={c.color} size="xs" />
                <span className="flex-1 truncate text-sm text-ink">{c.name}</span>
                <span className="tabular text-xs text-ink-3">{counts.get(c.id) ?? 0}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3 border-t border-line p-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setPicked(picked.size === tree.length ? new Set() : new Set(tree.map((t) => t.collection.id)))}>
              {picked.size === tree.length ? "Select none" : "Select all"}
            </Button>
            <Segmented
              label="Export format"
              size="sm"
              value={format}
              onChange={setFormat}
              options={[
                { value: "html", label: "HTML" },
                { value: "json", label: "JSON" },
              ]}
            />
          </div>
          <Button variant="primary" className="sm:ml-auto" disabled={!picked.size} onClick={() => void run()}>
            {picked.size ? `Export ${pluralize(count, "bookmark")}` : "Choose collections to export"}
          </Button>
        </div>
      </div>
    </Section>
  );
}

function RestoreSection() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<
    | { kind: "idle"; error?: string }
    | { kind: "preview"; file: File; backup: BackupFile; preview: RestoreSummary }
    | { kind: "done"; title: string; detail: string }
  >({ kind: "idle" });

  const onFile = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      setState({ kind: "preview", file, backup, preview: await previewMerge(backup) });
    } catch (e) {
      setState({ kind: "idle", error: e instanceof BackupError ? e.message : "This file couldn't be read." });
    }
  };

  return (
    <Section title="Restore from a backup" description="Choose a LinkVault .json backup. You'll see what changes before anything is written.">
      {state.kind === "preview" ? (
        <JsonPreview
          file={state.file}
          backup={state.backup}
          preview={state.preview}
          onCancel={() => setState({ kind: "idle" })}
          onDone={(title, detail) => setState({ kind: "done", title, detail })}
        />
      ) : state.kind === "done" ? (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
          <CircleCheck className="size-5 text-success" />
          <div className="flex-1 text-sm">
            <p className="font-medium text-ink">{state.title}</p>
            <p className="text-ink-2">{state.detail}</p>
          </div>
          <Button size="sm" onClick={() => setState({ kind: "idle" })}>
            Done
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
          <span className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2">
            <Upload className="size-4" />
          </span>
          <p className="flex-1 text-sm text-ink-2">
            Merging keeps everything you have and adds what&rsquo;s missing. Replacing restores the backup exactly.
            {state.error && <span className="mt-1 block text-danger">{state.error}</span>}
          </p>
          <Button onClick={() => inputRef.current?.click()}>Choose backup file</Button>
          <input
            ref={inputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a backup file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
              e.target.value = "";
            }}
          />
        </div>
      )}
    </Section>
  );
}
