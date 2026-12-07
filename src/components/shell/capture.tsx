"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { normalizeUrl } from "@/lib/url";
import { isEditableTarget } from "@/lib/utils";
import { useUI } from "@/state/ui";

const CAPTURE_KEYS = ["add", "title", "desc", "popup"];

/**
 * Two quick ways to save a link:
 * 1. The "Save to LinkVault" browser button opens /?add=<url>&title=…&desc=…
 * 2. Pasting a URL anywhere outside a text field opens the save form.
 */
export function Capture() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const add = params.get("add");
  useEffect(() => {
    if (!add) return;
    useUI.getState().openAddBookmark({
      url: add,
      title: params.get("title") ?? undefined,
      description: params.get("desc") ?? undefined,
      fromPopup: params.get("popup") === "1",
    });
    const rest = new URLSearchParams(params.toString());
    CAPTURE_KEYS.forEach((k) => rest.delete(k));
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
  }, [add, params, pathname, router]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target) || document.querySelector("[role=dialog]")) return;
      const text = e.clipboardData?.getData("text/plain").trim() ?? "";
      if (!text || /\s/.test(text) || text.length > 2048) return;
      if (!/^https?:\/\//i.test(text) && !/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text)) return;
      const check = normalizeUrl(text);
      if (!check.ok) return;
      e.preventDefault();
      useUI.getState().openAddBookmark({ url: check.url });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  return null;
}

/** The bookmarklet source for the "Save to LinkVault" button. */
export function bookmarkletFor(origin: string) {
  const code = `(function(){var d=document,m=d.querySelector('meta[name="description"],meta[property="og:description"]'),u='${origin}/?add='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(d.title||'')+'&desc='+encodeURIComponent(m?(m.content||'').slice(0,500):'')+'&popup=1';var w=window.open(u,'linkvault','width=640,height=800');if(!w)location.href=u;})();`;
  return `javascript:${code}`;
}
