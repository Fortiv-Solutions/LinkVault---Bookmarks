"use client";

import { Check, Monitor, Moon, Pencil, Settings as SettingsIcon, Sun, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useLibrary } from "@/hooks/use-library";
import { logout } from "@/lib/auth/actions";
import { SCHEMA_VERSION } from "@/lib/db";
import { autoOrganizeUnsorted } from "@/lib/classify";
import { clearAllData, deleteTag, renameTag } from "@/lib/repo";
import { loadSampleLibrary, removeSampleBookmarks } from "@/lib/sample-data";
import { isMac, pluralize } from "@/lib/utils";
import { usePrefs } from "@/state/prefs";
import { useUI } from "@/state/ui";
import { PageHeader, PageIcon } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd, Segmented, Switch } from "@/components/ui/misc";
import { SaveToLinkVaultButton } from "@/components/shell/save-button";

export function SettingsView() {
  const prefs = usePrefs();

  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader icon={<PageIcon><SettingsIcon /></PageIcon>} title="Settings" description="Preferences are saved in this browser." />

      <Group title="Appearance">
        <Row label="Theme" hint="System follows your device setting.">
          <Segmented
            label="Theme"
            value={prefs.theme}
            onChange={(theme) => prefs.set({ theme })}
            options={[
              { value: "light", label: "Light", icon: <Sun /> },
              { value: "dark", label: "Dark", icon: <Moon /> },
              { value: "system", label: "System", icon: <Monitor /> },
            ]}
          />
        </Row>
        <Row label="Default layout" hint="Used on every bookmark list.">
          <Segmented
            label="Default layout"
            value={prefs.view}
            onChange={(view) => prefs.set({ view })}
            options={[
              { value: "grid", label: "Grid" },
              { value: "list", label: "List" },
            ]}
          />
        </Row>
        <Row label="Density" hint="Compact fits about 40% more bookmarks on screen.">
          <Segmented
            label="Density"
            value={prefs.density}
            onChange={(density) => prefs.set({ density })}
            options={[
              { value: "comfortable", label: "Comfortable" },
              { value: "compact", label: "Compact" },
            ]}
          />
        </Row>
        <Row
          label="Show website icons"
          htmlFor="pref-favicons"
          hint="Icons come from Google's favicon service, which receives the domains of your bookmarks. Turn this off to show lettered icons instead."
        >
          <Switch id="pref-favicons" checked={prefs.showFavicons} onCheckedChange={(v) => prefs.set({ showFavicons: v })} />
        </Row>
      </Group>

      <Group title="Behavior">
        <Row
          label="Organize new bookmarks automatically"
          htmlFor="pref-auto"
          hint="When you save a link without choosing a collection, LinkVault files it and adds tags based on the site, its title and how you filed similar links. This runs entirely in your browser."
        >
          <Switch id="pref-auto" checked={prefs.autoClassify} onCheckedChange={(v) => prefs.set({ autoClassify: v })} />
        </Row>
        <Row label="Organize Unsorted links now" hint="Files the links that have no collection. Anything it isn't sure about stays Unsorted.">
          <OrganizeNowButton />
        </Row>
        <Row label="Open links in a new tab" htmlFor="pref-newtab" hint="Ctrl or ⌘ click always opens a new tab.">
          <Switch id="pref-newtab" checked={prefs.openInNewTab} onCheckedChange={(v) => prefs.set({ openInNewTab: v })} />
        </Row>
      </Group>

      <Group title="Save from any page">
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
          <p className="max-w-lg text-sm text-ink-2">
            Drag this button to your browser&rsquo;s bookmarks bar. On any website, click it to save the page with its real title and description, suggested collection included.
          </p>
          <SaveToLinkVaultButton />
          <p className="text-xs text-ink-3">
            Tip: you can also paste a link anywhere in LinkVault (outside a text box) to start saving it.
          </p>
        </div>
      </Group>

      <Group title="Account">
        <Row label="Sign out" hint="Signs you out on this device. Your bookmarks stay in this browser and come back when you sign in again.">
          <form action={logout}>
            <Button type="submit" size="sm">
              Sign out
            </Button>
          </form>
        </Row>
      </Group>

      <TagManager />
      <Shortcuts />
      <DataSection />

      <p className="mt-12 text-center text-xs text-ink-3">
        LinkVault, data schema v{SCHEMA_VERSION}. Everything worth saving. One place.
      </p>
    </div>
  );
}

function OrganizeNowButton() {
  const { unsortedCount } = useLibrary();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      disabled={busy || unsortedCount === 0}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await autoOrganizeUnsorted();
          if (r.filed) toast.success(`Filed ${pluralize(r.filed, "link")}`, { description: r.filed < r.checked ? `${r.checked - r.filed} left in Unsorted.` : undefined });
          else toast("Nothing matched confidently", { description: "Those links stay in Unsorted. You can sort them one by one." });
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Organizing…" : unsortedCount === 0 ? "Nothing to organize" : `Organize ${pluralize(unsortedCount, "link")}`}
    </Button>
  );
}

function Group({ title, id, description, children }: { title: string; id?: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-24 first-of-type:mt-0">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">{children}</div>
    </section>
  );
}

function Row({ label, hint, htmlFor, children }: { label: string; hint?: ReactNode; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
          {label}
        </label>
        {hint && <p className="mt-0.5 max-w-md text-xs text-ink-3">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function TagManager() {
  const { tags } = useLibrary();
  const confirm = useUI((s) => s.confirm);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  // Jump to this section when arriving from a "Manage tags" link.
  useEffect(() => {
    if (window.location.hash === "#tags") document.getElementById("tags")?.scrollIntoView({ block: "start" });
  }, []);

  const commit = async () => {
    if (editing && draft.trim() && draft.trim() !== editing) {
      await renameTag(editing, draft);
      toast.success(`Renamed tag to "${draft.trim()}"`);
    }
    setEditing(null);
  };

  return (
    <Group
      id="tags"
      title="Tags"
      description={tags.length ? `${pluralize(tags.length, "tag")}. Renaming a tag updates every bookmark that uses it.` : undefined}
    >
      {tags.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-3">No tags yet. Add tags when you save or edit a bookmark.</p>
      ) : (
        <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
          {tags.map((t) => (
            <li key={t.name} className="group flex h-11 items-center gap-3 px-4 sm:px-5">
              {editing === t.name ? (
                <form
                  className="flex flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void commit();
                  }}
                >
                  <Input
                    autoFocus
                    value={draft}
                    aria-label={`New name for ${t.name}`}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(null))}
                    className="h-8"
                  />
                  <Button type="submit" size="icon-sm" variant="primary" aria-label="Save tag name">
                    <Check />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Cancel" onClick={() => setEditing(null)}>
                    <X />
                  </Button>
                </form>
              ) : (
                <>
                  <Link href={`/bookmarks?tag=${encodeURIComponent(t.name)}`} className="flex-1 truncate text-sm text-ink hover:text-brand dark:hover:text-accent">
                    {t.name}
                  </Link>
                  <span className="tabular text-xs text-ink-3">{pluralize(t.count, "bookmark")}</span>
                  <div className="flex gap-0.5 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Rename ${t.name}`}
                      onClick={() => {
                        setEditing(t.name);
                        setDraft(t.name);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${t.name}`}
                      className="hover:text-danger"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Delete the tag "${t.name}"?`,
                          description: t.count
                            ? `It will be removed from ${pluralize(t.count, "bookmark")}. The bookmarks themselves stay.`
                            : "No bookmarks use this tag.",
                          confirmLabel: "Delete tag",
                          tone: "danger",
                        });
                        if (ok) {
                          await deleteTag(t.name);
                          toast.success("Tag deleted");
                        }
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Group>
  );
}

function Shortcuts() {
  const mod = isMac() ? "⌘" : "Ctrl";
  const rows: [string, string[]][] = [
    ["Search everything", [mod, "K"]],
    ["Search this list", ["/"]],
    ["Add a bookmark", ["N"]],
    ["Save the bookmark form", [mod, "Enter"]],
    ["Move between bookmarks", ["↑", "↓"]],
    ["Select bookmark", ["X"]],
    ["Select a range", ["Shift", "Click"]],
    ["Edit, favorite, pin", ["E", "F", "P"]],
    ["Delete bookmark", ["Del"]],
    ["Close dialogs, clear selection", ["Esc"]],
  ];
  return (
    <Group title="Keyboard shortcuts">
      <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
        {rows.map(([label, keys]) => (
          <li key={label} className="flex h-10 items-center justify-between gap-3 px-4 text-sm text-ink-2 sm:border-b sm:border-line sm:px-5 sm:[&:nth-last-child(-n+2)]:border-b-0 sm:odd:border-r">
            {label}
            <span className="flex gap-1">
              {keys.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Group>
  );
}

function DataSection() {
  const { bookmarks } = useLibrary();
  const confirm = useUI((s) => s.confirm);
  const [usage, setUsage] = useState<{ used: number; persisted: boolean } | null>(null);
  const sampleCount = bookmarks.filter((b) => b.source === "sample").length;

  useEffect(() => {
    void (async () => {
      const est = await navigator.storage?.estimate?.();
      const persisted = (await navigator.storage?.persisted?.()) ?? false;
      setUsage({ used: est?.usage ?? 0, persisted });
    })();
  }, [bookmarks.length]);

  return (
    <Group title="Data">
      <Row
        label="Storage"
        hint={
          usage
            ? `${(usage.used / 1024 / 1024).toFixed(1)} MB used in this browser. ${usage.persisted ? "Protected from automatic cleanup." : "The browser may clear it under storage pressure, so keep backups."}`
            : "Checking…"
        }
      >
        <Button asChild size="sm">
          <Link href="/backup">Back up now</Link>
        </Button>
      </Row>
      <Row
        label="Sample library"
        hint={sampleCount ? `${pluralize(sampleCount, "sample bookmark")} in your library.` : "Load example bookmarks to try LinkVault. You can remove them in one click."}
      >
        {sampleCount ? (
          <Button
            size="sm"
            onClick={async () => {
              const n = await removeSampleBookmarks();
              toast.success(`Removed ${pluralize(n, "sample bookmark")}`);
            }}
          >
            Remove sample bookmarks
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={async () => {
              const n = await loadSampleLibrary();
              toast.success(n ? `Loaded ${pluralize(n, "sample bookmark")}` : "The sample links are already in your library");
            }}
          >
            Load sample library
          </Button>
        )}
      </Row>
      <Row
        label="Clear all data"
        hint="Permanently deletes every bookmark, collection, tag and import record in this browser. The starter collections are recreated."
      >
        <Button
          size="sm"
          variant="danger-ghost"
          className="border border-danger/30"
          onClick={async () => {
            const ok = await confirm({
              title: "Delete everything in LinkVault?",
              description: `This permanently removes ${pluralize(bookmarks.length, "bookmark")} and all collections, tags and history from this browser. It can't be undone. Download a backup first if you might need them.`,
              confirmLabel: "Delete everything",
              tone: "danger",
              typeToConfirm: "DELETE",
            });
            if (!ok) return;
            await clearAllData();
            toast.success("All data cleared");
          }}
        >
          Clear all data
        </Button>
      </Row>
    </Group>
  );
}
