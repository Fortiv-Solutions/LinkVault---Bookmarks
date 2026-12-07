"use client";

import { X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { useLibrary } from "@/hooks/use-library";
import { cn, normalizeTag, uniqueTags } from "@/lib/utils";

/** Chip-style tag editor with suggestions from tags already in the library. */
export function TagInput({
  value,
  onChange,
  id,
  placeholder = "Add tags…",
  autoFocus,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  id?: string;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { tags } = useLibrary();
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const suggestions = useMemo(() => {
    const q = draft.trim().toLowerCase();
    const taken = new Set(value.map((t) => t.toLowerCase()));
    return tags
      .filter((t) => !taken.has(t.name.toLowerCase()) && (!q || t.name.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [draft, tags, value]);

  const add = (raw: string) => {
    const parts = raw.split(",").map(normalizeTag).filter(Boolean);
    if (!parts.length) return;
    // Reuse the existing casing of a known tag.
    const known = new Map(tags.map((t) => [t.name.toLowerCase(), t.name]));
    onChange(uniqueTags([...value, ...parts.map((p) => known.get(p.toLowerCase()) ?? p)]));
    setDraft("");
    setHighlight(0);
  };

  const open = focused && suggestions.length > 0;

  return (
    <div className="relative">
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2 py-1.5 transition-[border-color,box-shadow] duration-150",
          focused && "border-accent ring-[3px] ring-[var(--ring)]",
        )}
      >
        {value.map((t) => (
          <span key={t} className="inline-flex h-6 items-center gap-1 rounded-md bg-pale pl-2 pr-1 text-xs font-medium text-deep">
            {t}
            <button
              type="button"
              aria-label={`Remove tag ${t}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange(value.filter((v) => v !== t));
              }}
              className="grid size-4 place-items-center rounded text-deep/70 hover:bg-soft hover:text-deep"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={draft}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          placeholder={value.length ? "" : placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            if (draft.trim()) add(draft);
          }}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(",")) add(v);
            else {
              setDraft(v);
              setHighlight(0);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              if (draft.trim() || open) e.preventDefault();
              if (open && suggestions[highlight] && draft.trim() !== suggestions[highlight].name) {
                if (!draft.trim() || suggestions[highlight].name.toLowerCase().startsWith(draft.trim().toLowerCase())) {
                  add(suggestions[highlight].name);
                  return;
                }
              }
              if (draft.trim()) add(draft);
            } else if (e.key === "Tab" && open && draft.trim() && suggestions[highlight]) {
              e.preventDefault();
              add(suggestions[highlight].name);
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            } else if (e.key === "ArrowDown" && open) {
              e.preventDefault();
              setHighlight((h) => (h + 1) % suggestions.length);
            } else if (e.key === "ArrowUp" && open) {
              e.preventDefault();
              setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length);
            } else if (e.key === "Escape" && open) {
              e.stopPropagation();
              setFocused(false);
            }
          }}
          className="h-6 min-w-[100px] flex-1 bg-transparent px-1 text-base text-ink outline-none sm:text-sm"
        />
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-pop animate-pop"
        >
          {suggestions.map((t, i) => (
            <li
              key={t.name}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => {
                e.preventDefault();
                add(t.name);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={cn(
                "flex h-8 cursor-default items-center justify-between rounded-md px-2 text-sm",
                i === highlight && "bg-hover",
              )}
            >
              <span>{t.name}</span>
              <span className="tabular text-xs text-ink-3">{t.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
